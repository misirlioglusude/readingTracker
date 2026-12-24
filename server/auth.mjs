// Hesap işlemleri. HTTP bilmez; hatalar ApiError (durum + kod), metni uygulama kendi dilinde yazar.
import { createOnce } from './limit.mjs';
import { cleanCode, hashPassword, newCode, newToken, sha256, verifyPassword } from './password.mjs';

export class ApiError extends Error {
  constructor(status, code, retryAfter = 0, data = null) { super(code); this.status = status; this.code = code; this.retryAfter = retryAfter; this.data = data; }
}

const MIN = 60e3, HOUR = 60 * MIN;
export const SESSION_DAYS = 90, CODE_MINUTES = 30, SOCIAL_MS = 10 * MIN, PASSWORD_MIN = 10, PASSWORD_MAX = 200;

const cleanEmail = (v) => {
  const e = typeof v === 'string' ? v.trim().toLowerCase() : '';
  if (e.length > 254 || !/^[^\s@\p{Cc}]+@[^\s@\p{Cc}]+\.[^\s@\p{Cc}]+$/u.test(e)) throw new ApiError(400, 'bad_email');
  return e;
};
const newPassword = (v, email = '') => {
  if (typeof v !== 'string' || [...v].length < PASSWORD_MIN) throw new ApiError(400, 'password_short');
  if (v.length > PASSWORD_MAX) throw new ApiError(400, 'password_long');
  if (isWeak(v, email)) throw new ApiError(400, 'password_weak');
  return v;
};
/** İlk denenecek şifreler: tek/iki/üç harfin tekrarı, düz sıra, çok bilinenler, e-postanın kendisi. */
const COMMON = ['password', 'passw0rd', 'qwerty', 'qwertyuiop', 'asdfghjkl', 'iloveyou', 'letmein', 'welcome', 'admin', 'sifre', 'şifre', 'parola', 'sayfa', 'galatasaray', 'fenerbahce', 'fenerbahçe', 'besiktas', 'beşiktaş', 'trabzonspor', 'istanbul', 'türkiye', 'turkiye', 'seniseviyorum'];
function isWeak(v, email) {
  const p = v.toLowerCase(), word = p.replace(/[\d\s!.,?*_-]+$/, '');
  return new Set(p).size <= 3 || '01234567890123456789'.includes(p) || '98765432109876543210'.includes(p)
    || COMMON.includes(p) || COMMON.includes(word) || (email && (p === email || word === email.split('@')[0]));
}
const givenPassword = (v) => (typeof v === 'string' && v.length <= PASSWORD_MAX ? v : '');

/**
 * @param pool pg.Pool ('app' rolü)
 * @param limiter createLimiter()
 * @param sendCode async (email, kod) — yerelde ekrana yazar, yayında e-posta servisi; null ise sıfırlama kapalı (mail_off)
 * @param verifyIdentity createVerifier() (Google/Apple); yoksa bu girişler kapalı
 * @param revokeApple createAppleRevoker() ya da null
 */
export function createAuth({ pool, limiter, sendCode, verifyIdentity, revokeApple = null, once = createOnce(), log = console.error }) {
  // Kayıtlı olmayan e-postada da aynı süre şifre hesaplanır; süreden "bu kişi kayıtlı mı" anlaşılmasın.
  const dummy = hashPassword(newToken());
  const limit = (key, max, ms) => { const s = limiter.hit(key, max, ms); if (s) throw new ApiError(429, 'too_many', s); };

  async function tx(fn) {
    const c = await pool.connect();
    let broken;
    try { await c.query('begin'); const r = await fn(c); await c.query('commit'); return r; }
    catch (e) { await c.query('rollback').catch((x) => { broken = x; }); throw e; }
    finally { c.release(broken); }
  }

  /** Oturum yalnız şifre hâlâ aynıysa açılır: o sırada şifre sıfırlandıysa eski şifreyle oturum doğmaz. */
  async function openSession(db, user, hash) {
    const token = newToken();
    const r = await db.query(`insert into auth_sessions (token_hash, user_id, expires_at)
      select $1, id, now() + make_interval(days => $2) from (select id from users where id = $3 and password_hash is not distinct from $4 for share) u`, [sha256(token), SESSION_DAYS, user.id, hash]);
    if (!r.rowCount) throw new ApiError(401, 'bad_login');
    return { token, user: await describe(db, user) };
  }

  /** Uygulamanın bildiği hesap: hangi yollarla girilebildiği de (şifresiz hesapta "şifre değiştir" gösterilmesin). */
  async function describe(db, { id, email }) {
    const { rows: [u] } = await db.query(`select password_hash is not null as password,
      array(select provider from user_identities where user_id = users.id order by provider) as providers from users where id = $1`, [id]);
    return { id, email, methods: [...(u.password ? ['password'] : []), ...u.providers] };
  }

  /** E-posta + şifre denetimi; deneme sınırlarıyla. @returns kullanıcı satırı */
  async function checkPassword(e, password, ip) {
    limit('login-ip:' + ip, 60, 15 * MIN);
    limit(`login:${ip}:${e}`, 10, 15 * MIN);
    limit('login-user:' + e, 100, HOUR);   // çok adresten tek hesaba deneme
    const { rows: [u] } = await pool.query('select id, email, password_hash from users where lower(email) = $1', [e]);
    // Şifresiz (Google/Apple) hesapta da aynı süre ve aynı yanıt.
    const ok = await verifyPassword(givenPassword(password), u && u.password_hash ? u.password_hash : await dummy);
    if (!u || !u.password_hash || !ok) throw new ApiError(401, 'bad_login');
    limiter.clear(`login:${ip}:${e}`); limiter.clear('login-user:' + e);
    await pool.query('delete from auth_sessions where user_id = $1 and expires_at < now()', [u.id]);
    return u;
  }

  /** Telefonun gönderdiği Google/Apple kimliği. Nonce tek kullanımlık: çalınmış bir kimlik ikinci kez geçmez. */
  async function identity({ provider, token }, ip) {
    if (!verifyIdentity) throw new ApiError(400, 'provider_off');
    limit('social:' + ip, 60, 15 * MIN);
    return verifyIdentity(provider, token, (n) => once.take('nonce:' + n) === true);
  }
  const addIdentity = (db, who, userId) => db.query('insert into user_identities (provider, sub, user_id) values ($1, $2, $3)', [who.provider, who.sub, userId]);

  /** Girişli kullanıcının şifresini doğrular (şifre değiştirme, hesap silme). */
  async function confirm(user, password) {
    limit('confirm:' + user.id, 10, 15 * MIN);
    const { rows: [u] } = await pool.query('select password_hash from users where id = $1', [user.id]);
    if (!u || !(await verifyPassword(givenPassword(password), u.password_hash || await dummy)) || !u.password_hash) throw new ApiError(403, 'bad_password');
    limiter.clear('confirm:' + user.id);
    return u.password_hash;
  }

  return {
    async signup({ email, password }, ip) {
      limit('signup:' + ip, 20, HOUR);
      const e = cleanEmail(email), hash = await hashPassword(newPassword(password, e));
      try {
        return await tx(async (c) => {
          const { rows: [u] } = await c.query('insert into users (email, password_hash) values ($1, $2) returning id, email', [e, hash]);
          return openSession(c, u, hash);
        });
      } catch (x) { if (x.code === '23505') throw new ApiError(409, 'email_taken'); throw x; }
    },

    async login({ email, password }, ip) {
      let e; try { e = cleanEmail(email); } catch { limit('login-ip:' + ip, 60, 15 * MIN); throw new ApiError(401, 'bad_login'); }
      const u = await checkPassword(e, password, ip);
      return openSession(pool, u, u.password_hash);
    },

    /** Google/Apple girişinden önce: kimliğin içine yazılacak tek kullanımlık değer. */
    challenge(ip) {
      limit('challenge:' + ip, 60, 15 * MIN);
      const nonce = newToken(); once.put('nonce:' + nonce, true, SOCIAL_MS);
      return { nonce };
    },

    /**
     * Google/Apple ile giriş. Hesap sub ile bulunur. Bulunamazsa:
     *  - aynı e-postayla şifreli hesap var → link_password (bilet; finishSocial şifreyle bağlar). Sessizce BAĞLAMA: e-postalar doğrulanmıyor.
     *  - o hesap şifresiz → link_other (açıldığı servisle girilmeli)
     *  - hesap yok → açılır; create: false ise new_account (bilet): telefonda başka defter var, önce kullanıcı seçsin
     */
    async social(body, ip) {
      const who = await identity(body, ip);
      const { rows: [u] } = await pool.query('select u.id, u.email, u.password_hash from user_identities i join users u on u.id = i.user_id where i.provider = $1 and i.sub = $2', [who.provider, who.sub]);
      if (u) {
        await pool.query('delete from auth_sessions where user_id = $1 and expires_at < now()', [u.id]);
        return openSession(pool, u, u.password_hash);
      }
      if (!who.email) throw new ApiError(400, 'no_email');
      who.email = cleanEmail(who.email);
      const { rows: [same] } = await pool.query('select id, password_hash from users where lower(email) = $1', [who.email]);
      if (same && !same.password_hash) throw new ApiError(409, 'link_other');
      if (!same && body.create !== false) return this.createSocial(who, ip);
      const ticket = newToken(); once.put('ticket:' + ticket, { ...who, link: !!same }, SOCIAL_MS);
      throw new ApiError(409, same ? 'link_password' : 'new_account', 0, { ticket, email: who.email });
    },

    async createSocial(who, ip) {
      limit('signup:' + ip, 20, HOUR);
      try {
        return await tx(async (c) => {
          const { rows: [u] } = await c.query('insert into users (email) values ($1) returning id, email', [who.email]);
          await addIdentity(c, who, u.id);
          return { ...await openSession(c, u, null), created: true };
        });
      } catch (x) { if (x.code === '23505') throw new ApiError(409, 'email_taken'); throw x; }   // aynı anda iki istek
    },

    /** Biletle biten giriş: şifreyle bağlama ya da (kullanıcı onayından sonra) yeni hesap. */
    async finishSocial({ ticket, password }, ip) {
      const key = 'ticket:' + (typeof ticket === 'string' ? ticket : ''), who = once.get(key);
      if (!who) throw new ApiError(410, 'ticket_old');
      if (!who.link) { once.take(key); return this.createSocial(who, ip); }
      const u = await checkPassword(who.email, password, ip);   // yanlış şifrede bilet durur, yeniden denenir
      once.take(key);
      try {
        return await tx(async (c) => { await addIdentity(c, who, u.id); return openSession(c, u, u.password_hash); });
      } catch (x) { if (x.code === '23505') throw new ApiError(409, 'link_other'); throw x; }   // hesapta aynı servisten başka kişi bağlı
    },

    /** Anahtardan kullanıcı; geçersizse 401. Kullanıldıkça süre uzar (günde en çok bir yazma). */
    async authenticate(token) {
      if (typeof token !== 'string' || token.length !== 43) throw new ApiError(401, 'not_signed_in');
      const h = sha256(token);
      const { rows: [u] } = await pool.query(`select u.id, u.email, s.expires_at < now() + make_interval(days => $2) as extend
        from auth_sessions s join users u on u.id = s.user_id where s.token_hash = $1 and s.expires_at > now()`, [h, SESSION_DAYS - 1]);
      if (!u) throw new ApiError(401, 'not_signed_in');
      if (u.extend) await pool.query('update auth_sessions set expires_at = now() + make_interval(days => $2) where token_hash = $1', [h, SESSION_DAYS]);
      return { id: u.id, email: u.email, tokenHash: h };
    },

    me: (user) => describe(pool, user),

    logout: (user) => pool.query('delete from auth_sessions where token_hash = $1', [user.tokenHash]),

    /** Diğer cihazlardaki oturumlar kapanır, bu cihaz açık kalır. */
    async changePassword(user, { current, password }) {
      newPassword(password, user.email);
      const old = await confirm(user, current), hash = await hashPassword(password);
      await tx(async (c) => {
        const r = await c.query('update users set password_hash = $2 where id = $1 and password_hash = $3', [user.id, hash, old]);
        if (!r.rowCount) throw new ApiError(403, 'bad_password');
        await c.query('delete from auth_sessions where user_id = $1 and token_hash <> $2', [user.id, user.tokenHash]);
        await c.query('delete from reset_codes where user_id = $1', [user.id]);
      });
    },

    /** Hep aynı yanıt: e-postanın kayıtlı olup olmadığı söylenmez. İş, yanıttan sonra sürer (süreden de anlaşılmasın). */
    forgot({ email }, ip) {
      if (!sendCode) throw new ApiError(503, 'mail_off');   // gelmeyecek bir kodu bekletme; hesap var mı yok mu da söylenmez
      const e = cleanEmail(email);
      limit('forgot-ip:' + ip, 20, HOUR); limit('forgot:' + e, 3, HOUR);
      return (async () => {
        const { rows: [u] } = await pool.query('select id, email from users where lower(email) = $1', [e]);
        if (!u) return;
        const code = newCode();
        await tx(async (c) => {
          await c.query('select 1 from users where id = $1 for update', [u.id]);
          await c.query('delete from reset_codes where user_id = $1', [u.id]);   // yalnız son kod geçerli
          await c.query('insert into reset_codes (user_id, code_hash, expires_at) values ($1, $2, now() + make_interval(mins => $3))', [u.id, sha256(cleanCode(code)), CODE_MINUTES]);
        });
        await sendCode(u.email, code);
      })();
    },

    /** Tek kullanımlık kodla yeni şifre; bütün cihazlardaki oturumlar kapanır. */
    async reset({ email, code, password }, ip) {
      const e = cleanEmail(email);
      limit('reset-ip:' + ip, 60, HOUR); limit(`reset:${ip}:${e}`, 10, HOUR);   // adrese bağlı: başkası yanlış kod deneyerek sıfırlamanı kilitleyemesin
      const hash = await hashPassword(newPassword(password, e));
      return tx(async (c) => {
        const { rows: [r] } = await c.query(`update reset_codes r set used_at = now() from users u
          where u.id = r.user_id and lower(u.email) = $1 and r.code_hash = $2 and r.used_at is null and r.expires_at > now()
          returning u.id, u.email`, [e, sha256(cleanCode(typeof code === 'string' ? code.slice(0, 40) : ''))]);
        if (!r) throw new ApiError(400, 'bad_code');
        await c.query('update users set password_hash = $2 where id = $1', [r.id, hash]);
        await c.query('delete from auth_sessions where user_id = $1', [r.id]);
        return openSession(c, r, hash);
      });
    },

    /**
     * Hesap ve sunucudaki bütün okuma verisi silinir (on delete cascade). Onay: şifre ya da hesaba bağlı Google/Apple ile yeniden giriş.
     * code: Apple'ın tek kullanımlık yetki kodu; verilen yetki Apple tarafında da kapatılır.
     */
    async deleteAccount(user, { password, provider, token, code }, ip) {
      if (provider) {
        const who = await identity({ provider, token }, ip);
        const r = await pool.query('delete from users u using user_identities i where u.id = $1 and i.user_id = u.id and i.provider = $2 and i.sub = $3', [user.id, who.provider, who.sub]);
        if (!r.rowCount) throw new ApiError(403, 'wrong_identity');
        if (provider !== 'apple') return;
        // Hesap her durumda silindi; Apple'a ulaşılamaması kullanıcıyı bekletmesin ya da hata gibi görünmesin.
        if (revokeApple && typeof code === 'string' && code && code.length < 2000) revokeApple(code).catch((e) => log('Apple yetkisi geri alınamadı:', e.message));
        else log('Apple yetkisi geri alınmadı (anahtar ya da kod yok)');
        return;
      }
      const hash = await confirm(user, password);
      const r = await pool.query('delete from users where id = $1 and password_hash = $2', [user.id, hash]);
      if (!r.rowCount) throw new ApiError(403, 'bad_password');
    }
  };
}
