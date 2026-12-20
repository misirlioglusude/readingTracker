// Hesap ve eşitleme: ağ ve zamanlama. Birleştirme kuralları lib/sync.js'te (saf, testli).
// Uygulama hiçbir zaman beklemez: kayıt telefona yazılır, eşitleme arkadan gelir; internet yoksa sonra yeniden dener.
import { S, save, reset, hooks } from './store.js';
import { API_URL } from './config.js';
import { askIdentity } from './social.js';
import { newSync, noteChanges, restoreMissing, nextBatch, applyPull, ack, rejoin, pending } from './lib/sync.js';

export const syncAvailable = () => !!API_URL;
/** state: off (hesap yok) · idle · busy · offline · signin (oturum bitmiş, yeniden giriş gerekli) · error */
export const syncInfo = () => ({ state: !S.sync ? 'off' : !S.sync.token ? 'signin' : running ? 'busy' : failed || 'idle', email: S.sync && S.sync.email, lastAt: S.sync ? S.sync.lastAt : 0, pending: pending(S), parked: S.sync ? Object.keys(S.sync.parked).length : 0 });

/** Sunucu hatası: code sunucunun kısa kodu ('bad_login' …) ya da 'offline'. */
export class ApiFail extends Error { constructor(code, status = 0, data = {}) { super(code); this.code = code; this.status = status; this.data = data; } }

async function api(method, path, body, token) {
  const stop = new AbortController(), timer = setTimeout(() => stop.abort(), 30000);
  try {
    const r = await fetch(API_URL + path, { method, signal: stop.signal, credentials: 'omit', redirect: 'error',   // anahtar başka bir adrese taşınmasın
      headers: { ...(body ? { 'Content-Type': 'application/json' } : {}), ...(token ? { Authorization: 'Bearer ' + token } : {}) }, body: body && JSON.stringify(body) });
    const text = await r.text();
    let j = {}; try { j = text ? JSON.parse(text) : {}; } catch (e) { /* JSON olmayan hata sayfası */ }
    if (!r.ok) throw new ApiFail(j.error || 'server', r.status, j);
    return j;
  } catch (e) { throw e instanceof ApiFail ? e : new ApiFail('offline'); } finally { clearTimeout(timer); }
}

/* ---------- hesap ---------- */
/** how: telefondaki defter başka hesaba aitse 'merge' (yeni hesaba ekle) ya da 'replace' (telefonu temizle). */
async function connect(res, how) {
  const y = S.sync;
  if (y && y.userId === res.user.id) { y.token = res.token; y.email = res.user.email; y.methods = res.user.methods; }   // aynı hesap: kaldığı yerden
  else if (y && !how) {
    // Telefondaki defter başka bir hesaba ait: iki kişinin verisi sessizce karışmasın; ekran sorar.
    api('POST', '/v1/logout', undefined, res.token).catch(() => {});
    throw new ApiFail('other_account');
  } else {
    if (how === 'replace') { const { onboarded, introSeen } = S; reset(); Object.assign(S, { onboarded, introSeen }); }
    S.sync = newSync(res);
  }
  failed = null; save();
  return forced();
}
export async function signUp(email, password, how) {
  if (S.sync && !how) throw new ApiFail('other_account');   // önce sor: sonra vazgeçilirse boşuna hesap açılmış olmasın
  return connect(await api('POST', '/v1/signup', { email, password }), how);
}
export const signIn = async (email, password, how) => connect(await api('POST', '/v1/login', { email, password }), how);

/* ---------- Google / Apple ---------- */
async function identity(provider) {
  const { nonce } = await api('POST', '/v1/social/challenge');
  let who;
  try { who = await askIdentity(provider, nonce); } catch (e) { console.error('giriş penceresi:', e); throw new ApiFail('social'); }
  if (!who) throw new ApiFail('cancelled');
  return { provider, ...who };
}
/** Telefonda başka defter varken sorulacaksa giriş elde tutulur: kullanıcı seçince Google/Apple yeniden sorulmaz. */
async function connectSocial(res, how) {
  if (S.sync && S.sync.userId !== res.user.id && !how) throw new ApiFail('other_account', 0, { again: (h) => connectSocial(res, h) });
  await connect(res, how);
  return !!res.created;
}
/**
 * @returns yeni hesap mı açıldı. Hatalar: link_password (data.ticket: finishSocial ile şifre sorulur), link_other, other_account (data.again(how)), cancelled
 */
export async function socialSignIn(provider) {
  const { token } = await identity(provider);
  try { return await connectSocial(await api('POST', '/v1/social', { provider, token, create: !S.sync })); } catch (e) {
    // Telefonda bir hesabın defteri var, bu kişinin hesabı yok: seçmeden hesap açılmasın.
    if (e.code === 'new_account') throw new ApiFail('other_account', 0, { again: (how) => finishSocial(e.data.ticket, undefined, how) });
    throw e;
  }
}
export const finishSocial = async (ticket, password, how) => connectSocial(await api('POST', '/v1/social/finish', { ticket, password }), how);

export const forgotPassword = (email) => api('POST', '/v1/password/forgot', { email });
export const resetPassword = async (email, code, password) => connect(await api('POST', '/v1/password/reset', { email, code, password }));
export const changePassword = (current, password) => authed('/v1/password/change', { current, password });

/** Oturum sunucuda bitti: giriş ekranı okumanın ortasında kendiliğinden açılmasın; Ayarlar'daki kart girişe çağırır. */
const expired = (y) => { y.token = null; S.guest = true; save(); };

/** Oturum gerektiren istek; oturum sunucuda bitmişse telefonda da "giriş gerekli" olur. */
async function authed(path, body) {
  const y = S.sync;
  try { return await api('POST', path, body, y.token); } catch (e) { if (e.status === 401) { expired(y); tell(); } throw e; }
}
/**
 * Çıkış: defter telefonda kalır; aynı hesaba dönülünce kaldığı yerden sürer.
 * keepIfPending: hesaba ulaşmamış değişiklik varsa çıkma, hata at (ardından telefon temizlenecekse hiçbir şey kaybolmasın).
 */
export async function signOut({ keepIfPending = false } = {}) {
  if (!S.sync || !S.sync.token) return;
  await forced();
  if (keepIfPending && (!S.sync || !S.sync.token || pending(S) || failed || Object.keys(S.sync.parked).length)) throw new ApiFail('pending');
  const { token } = S.sync;
  S.sync.token = null; S.guest = false; save();   // giriş ekranına döner
  if (token) await api('POST', '/v1/logout', undefined, token).catch(() => {});
}
/** Hesabı ve sunucudaki defteri siler; telefondaki defter kalır. */
export async function deleteAccount(password) {
  await authed('/v1/account/delete', { password });
  S.sync = null; S.guest = false; save();
}
/** Şifresiz hesapta (ya da istenirse) silmeyi Google/Apple girişi onaylar. */
export async function deleteAccountSocial(provider) {
  await authed('/v1/account/delete', await identity(provider));
  S.sync = null; S.guest = false; save();
}

/* ---------- eşitleme ---------- */
let running = null, again = null, failed = null;
let view = { calm: () => true, changed: () => {}, state: () => {} };
let force = 0;
const calm = () => force > 0 || view.calm();
const tell = () => { if (view.state) view.state(); };
/** Kullanıcının başlattığı eşitleme (giriş, çıkış): açık pencereye bakmadan hemen. */
async function forced() { force++; try { if (running) await running; await syncNow(); } finally { force--; } }

function later(ms) { clearTimeout(again); again = setTimeout(syncNow, ms); }

/** Şimdi eşitle (zaten sürüyorsa onu bekler). Hata atmaz; sonuç syncInfo()'da. */
export function syncNow() {
  if (!API_URL || !S.sync || !S.sync.token) return Promise.resolve();
  if (!running) { running = run().catch((e) => {
    if (e.status === 401 && S.sync) expired(S.sync); else { failed = e.code === 'offline' ? 'offline' : 'error'; later(60000); }
    if (!(e instanceof ApiFail)) console.error('eşitleme:', e);
  }).finally(() => { running = null; tell(); }); tell(); }
  return running;
}

async function run() {
  const y = S.sync, { token } = y;
  let touched = false;
  const done = () => { if (touched) view.changed(); };
  try {
    for (let i = 0; i < 500; i++) {
      // Açık pencere ya da yazılan alan varken defter altından değişmesin: bekle. Yarım kalan istek zararsız, tekrar gider.
      if (!calm()) { later(5000); return; }
      noteChanges(S);
      if (restoreMissing(S)) { touched = true; save(); }
      const changes = nextBatch(S), sentAt = Date.now();
      const r = await api('POST', '/v1/sync', { epoch: y.epoch, cursor: y.cursor, now: sentAt, changes }, token);
      if (S.sync !== y || y.token !== token) return;   // bu sırada çıkış yapıldı ya da veriler silindi
      if (r.reset) { rejoin(S, r.epoch); save(); continue; }
      if (!r.applied) {
        if (!calm()) { later(5000); return; }
        const skew = Date.now() - r.now;
        touched = applyPull(S, r.rows.map((x) => ({ ...x, at: x.at + skew }))) || touched;
      } else ack(S, changes, r.rejected);
      y.epoch = r.epoch; y.cursor = r.cursor;   // defterle aynı kayıtta yazılır: biri eski biri yeni kalamaz
      if (r.applied && !changes.length) { y.lastAt = Date.now(); failed = null; save(); return; }
      save();
    }
  } finally { done(); }
}

/** main.js açılışta bir kez çağırır. @param v { calm, changed, state } */
export function startSync(v) {
  view = v;
  if (!API_URL) return;
  hooks.saved = () => { if (!running && S.sync && S.sync.token && pending(S)) later(2500); };
  window.addEventListener('online', () => syncNow());
  setInterval(() => { if (!document.hidden) syncNow(); }, 5 * 60000);
  syncNow();
}
