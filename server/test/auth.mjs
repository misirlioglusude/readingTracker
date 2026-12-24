// Giriş sunucusu: gerçek HTTP istekleri ve ayrı bir veritabanı (sayfa_test_auth).
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { request } from 'node:http';
import pg from 'pg';
import { connection } from '../env.mjs';
import { migrate } from '../migrate.mjs';
import { createAuth } from '../auth.mjs';
import { clientIp, createApp } from '../http.mjs';
import { createLimiter, ipKey } from '../limit.mjs';
import { cleanCode, hashPassword, newCode, verifyPassword } from '../password.mjs';

const DB = 'sayfa_test_auth', PW = 'uzun-bir-şifre', PW2 = 'bambaşka-şifre-2';
let root, admin, pool, server, url, clock = 0;
const codes = [], logs = [];
const limiter = createLimiter(() => Date.now() + clock);

const call = async (method, path, { body, token, headers } = {}) => {
  const r = await fetch(url + path, { method, headers: { ...(body ? { 'Content-Type': 'application/json' } : {}), ...(token ? { Authorization: 'Bearer ' + token } : {}), ...headers }, body: body && JSON.stringify(body) });
  const text = await r.text();
  return { status: r.status, headers: r.headers, ...(text ? JSON.parse(text) : {}) };
};
const post = (path, body, token) => call('POST', path, { body, token });
const me = async (token) => (await call('GET', '/v1/me', { token })).status;
const newUser = async (email) => { const r = await post('/v1/signup', { email, password: PW }); assert.equal(r.status, 201); return r; };
const askCode = async (email) => {
  const n = codes.length; assert.equal((await post('/v1/password/forgot', { email })).status, 202);
  for (let i = 0; i < 100 && codes.length === n; i++) await new Promise((r) => setTimeout(r, 10));
  assert.equal(codes.length, n + 1); return codes.at(-1).code;
};
const nextHour = () => { clock += 61 * 60e3; };

before(async () => {
  root = new pg.Client(connection('admin')); await root.connect();
  await root.query(`drop database if exists ${DB} with (force)`); await root.query(`create database ${DB}`);
  await migrate(DB);
  admin = new pg.Client(connection('admin', DB)); await admin.connect();
  pool = new pg.Pool(connection('app', DB));
  server = createApp({ auth: createAuth({ pool, limiter, sendCode: async (email, code) => { codes.push({ email, code }); } }), log: (...a) => logs.push(a.join(' ')) });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  url = `http://127.0.0.1:${server.address().port}`;
});
after(async () => {
  server?.closeAllConnections(); server?.close(); await pool?.end(); await admin?.end();
  await root?.query(`drop database if exists ${DB} with (force)`); await root?.end();
});

test('kayıt → ben kimim → çıkış; çıkınca anahtar geçmez', async () => {
  const a = await newUser('  Ayse@Example.com ');
  assert.equal(a.user.email, 'ayse@example.com');
  assert.equal(await me(a.token), 200);
  assert.equal((await post('/v1/logout', undefined, a.token)).status, 204);
  assert.equal(await me(a.token), 401);
});

test('veritabanında düz şifre, anahtar ya da kod yok', async () => {
  const a = await newUser('duz@example.com'); const code = await askCode('duz@example.com');
  const dump = JSON.stringify([(await admin.query('select * from users')).rows, (await admin.query("select encode(token_hash, 'escape') from auth_sessions")).rows, (await admin.query("select encode(code_hash, 'escape') from reset_codes")).rows]);
  for (const s of [PW, a.token, code, cleanCode(code)]) assert.ok(!dump.includes(s));
  assert.match(dump, /scrypt\$32768\$8\$3\$/);
});

test('giriş: büyük harfli e-posta olur; yanlış şifre ile kayıtsız e-posta aynı yanıtı alır', async () => {
  await newUser('giris@example.com');
  const ok = await post('/v1/login', { email: 'GIRIS@example.com', password: PW });
  assert.equal(ok.status, 200); assert.equal(await me(ok.token), 200);
  const bad = await post('/v1/login', { email: 'giris@example.com', password: 'yanlış-şifre-1' });
  const none = await post('/v1/login', { email: 'yok@example.com', password: PW });
  assert.deepEqual([bad.status, bad.error], [401, 'bad_login']); assert.deepEqual([none.status, none.error], [401, 'bad_login']);
});

test('aynı e-posta ikinci kez (aynı anda da) kaydolamaz', async () => {
  const r = await Promise.all([1, 2, 3].map(() => post('/v1/signup', { email: 'ayni@example.com', password: PW })));
  assert.deepEqual(r.map((x) => x.status).sort(), [201, 409, 409]);
});

test('geçersiz girdiler', async () => {
  for (const [body, code] of [[{ email: 'x', password: PW }, 'bad_email'], [{ email: 'a\u0000@b.co', password: PW }, 'bad_email'], [{ email: { a: 1 }, password: PW }, 'bad_email'],
    [{ email: 'k@b.co', password: 'kısa' }, 'password_short'], [{ email: 'k@b.co', password: ['uzun-bir-dizi'] }, 'password_short'], [{ email: 'k@b.co', password: 'x'.repeat(201) }, 'password_long']]) {
    const r = await post('/v1/signup', body); assert.deepEqual([r.status, r.error], [400, code]);
  }
  const raw = (body, type = 'application/json') => fetch(url + '/v1/login', { method: 'POST', headers: { 'Content-Type': type }, body }).then((r) => r.status);
  assert.equal(await raw('{bozuk'), 400); assert.equal(await raw('null'), 400); assert.equal(await raw('{}', 'text/plain'), 415);
  assert.equal(await raw(JSON.stringify({ email: 'x'.repeat(20000) })), 413);
  assert.equal((await call('GET', '/constructor')).status, 404);
  for (const token of ['', 'x', 'A'.repeat(43), "' or 1=1 --"]) assert.equal(await me(token), 401);
});

test('çok denemede kilit: doğru şifre de bekler, süre geçince açılır', async () => {
  nextHour(); await newUser('kilit@example.com');
  const tries = await Promise.all(Array.from({ length: 12 }, () => post('/v1/login', { email: 'kilit@example.com', password: 'yanlış-şifre-1' })));
  assert.equal(tries.filter((r) => r.status === 429).length, 2);
  const r = await post('/v1/login', { email: 'kilit@example.com', password: PW });
  assert.equal(r.status, 429); assert.ok(+r.headers.get('retry-after') > 0);
  nextHour();
  assert.equal((await post('/v1/login', { email: 'kilit@example.com', password: PW })).status, 200);
});

test('şifre değiştirme: eski şifre gerekir, diğer cihazlar çıkar, bu cihaz kalır', async () => {
  const a = await newUser('degis@example.com'), b = await post('/v1/login', { email: 'degis@example.com', password: PW });
  assert.equal((await post('/v1/password/change', { current: 'yanlış', password: PW2 }, a.token)).error, 'bad_password');
  assert.equal((await post('/v1/password/change', { current: PW, password: PW2 }, a.token)).status, 204);
  assert.deepEqual([await me(a.token), await me(b.token)], [200, 401]);
  assert.equal((await post('/v1/login', { email: 'degis@example.com', password: PW })).status, 401);
  assert.equal((await post('/v1/login', { email: 'degis@example.com', password: PW2 })).status, 200);
});

test('sıfırlama: kod bir kez geçer, bütün oturumlar kapanır', async () => {
  nextHour(); const a = await newUser('sifir@example.com'); const code = await askCode('sifir@example.com');
  const body = { email: 'sifir@example.com', code: code.toLowerCase().replaceAll('-', ' '), password: PW2 };   // küçük harf ve boşlukla yazılsa da
  const both = await Promise.all([post('/v1/password/reset', body), post('/v1/password/reset', body)]);
  assert.deepEqual(both.map((r) => r.status).sort(), [200, 400]);
  assert.equal(await me(a.token), 401);
  assert.equal(await me(both.find((r) => r.status === 200).token), 200);
  assert.equal((await post('/v1/login', { email: 'sifir@example.com', password: PW2 })).status, 200);
});

test('sıfırlama: eski, süresi geçmiş, başkasının kodu geçmez; kısa şifre kodu harcamaz', async () => {
  nextHour(); await newUser('k1@example.com'); await newUser('k2@example.com');
  const first = await askCode('k1@example.com'), second = await askCode('k1@example.com');
  const reset = (email, code, password = PW2) => post('/v1/password/reset', { email, code, password });
  assert.equal((await reset('k1@example.com', first)).error, 'bad_code');
  assert.equal((await reset('k2@example.com', second)).error, 'bad_code');
  assert.equal((await reset('k1@example.com', second, 'kısa')).error, 'password_short');
  await admin.query("update reset_codes set expires_at = now() - interval '1 second'");
  assert.equal((await reset('k1@example.com', second)).error, 'bad_code');
  await admin.query("update reset_codes set expires_at = now() + interval '1 minute'");
  assert.equal((await reset('k1@example.com', second)).status, 200);
});

test('şifremi unuttum: kayıtsız e-postada aynı yanıt, kod üretilmez; saatte 3 istek', async () => {
  nextHour(); const n = codes.length;
  const r = await post('/v1/password/forgot', { email: 'hicyok@example.com' });
  assert.deepEqual([r.status, r.ok], [202, true]);
  await new Promise((s) => setTimeout(s, 100)); assert.equal(codes.length, n);
  for (const s of [202, 202, 429]) assert.equal((await post('/v1/password/forgot', { email: 'hicyok@example.com' })).status, s);
});

test('hesap silme: şifre gerekir; veriler gider, anahtar geçmez, e-posta yeniden alınabilir', async () => {
  nextHour(); const a = await newUser('sil@example.com'), b = await newUser('kal@example.com');
  for (const u of [a, b]) await admin.query("insert into books (user_id, id, title, added_at) values ($1, 'b1', 'Kar', now())", [u.user.id]);
  assert.equal((await post('/v1/account/delete', { password: 'yanlış-şifre-1' }, a.token)).status, 403);
  assert.equal((await post('/v1/account/delete', { password: PW }, a.token)).status, 204);
  assert.deepEqual([await me(a.token), await me(b.token)], [401, 200]);
  assert.deepEqual((await admin.query('select user_id from books')).rows, [{ user_id: b.user.id }]);
  await newUser('sil@example.com');
});

test('oturum süresi: biten geçmez, kullanılan uzar', async () => {
  const a = await newUser('sure@example.com');
  const set = (i) => admin.query(`update auth_sessions set expires_at = now() + interval '${i}' where user_id = $1`, [a.user.id]);
  await set('5 days'); assert.equal(await me(a.token), 200);
  const { rows: [r] } = await admin.query("select expires_at > now() + interval '89 days' as ok from auth_sessions where user_id = $1", [a.user.id]);
  assert.ok(r.ok);
  await set('-1 second'); assert.equal(await me(a.token), 401);
});

test('yabancı web sayfası kullanamaz; uygulama kullanabilir', async () => {
  const bad = await call('GET', '/health', { headers: { Origin: 'https://kotu.example' } });
  assert.equal(bad.status, 403); assert.equal(bad.headers.get('access-control-allow-origin'), null);
  const ok = await call('OPTIONS', '/v1/login', { headers: { Origin: 'capacitor://localhost' } });
  assert.equal(ok.status, 204); assert.equal(ok.headers.get('access-control-allow-origin'), 'capacitor://localhost');
  assert.match(ok.headers.get('access-control-allow-headers'), /Authorization/);
});

test('kod ve şifre yardımcıları', async () => {
  assert.match(newCode(), /^[2-9A-HJKMNP-Z]{4}(-[2-9A-HJKMNP-Z]{4}){2}$/);
  const h = await hashPassword('şifre-é-uzun'); assert.ok(await verifyPassword('şifre-é-uzun'.normalize('NFD'), h));   // klavyeye göre farklı kodlanan harf
  assert.notEqual(h, await hashPassword('şifre-é-uzun')); assert.equal(await verifyPassword('x', 'bozuk'), false);
});

test('yarıda kesilen istek sunucuyu düşürmez', async () => {
  await new Promise((r) => { const q = request(url + '/v1/login', { method: 'POST', headers: { 'Content-Type': 'application/json', 'Content-Length': 100 } }); q.on('error', r); q.write('{"email"'); setTimeout(() => q.destroy(new Error('kes')), 50); });
  assert.equal((await call('GET', '/health')).status, 200);
});

test('beklenmeyen hata yok; günlükte şifre yok', () => {
  assert.deepEqual(logs.filter((l) => !/aborted|ECONNRESET/.test(l)), []);
  assert.ok(!logs.join().includes(PW));
});

test('kolay tahmin edilen şifre kabul edilmez', async () => {
  nextHour();
  for (const password of ['aaaaaaaaaaaa', '1234567890', 'password123', 'galatasaray1905', 'ayselkaya12', 'AYSELKAYA@example.com'])
    assert.equal((await post('/v1/signup', { email: 'ayselkaya@example.com', password })).error, 'password_weak', password);
  const a = await newUser('kolay@example.com');
  assert.equal((await post('/v1/password/change', { current: PW, password: '1111111111' }, a.token)).error, 'password_weak');
  assert.equal((await post('/v1/signup', { email: 'ayselkaya@example.com', password: 'mavi defter kırmızı ayraç' })).status, 201);
});

test('sıfırlamayı başkası yanlış kodlarla kilitleyemez; çok adresten tek hesaba deneme sınırlı', async () => {
  nextHour();
  const auth = createAuth({ pool, limiter, sendCode: async (email, code) => { codes.push({ email, code }); } });
  await newUser('hedef@example.com');
  const code = await askCode('hedef@example.com');
  for (let i = 0; i < 12; i++) await auth.reset({ email: 'hedef@example.com', code: 'YANLIS', password: PW2 }, '10.0.0.1').catch(() => {});
  await assert.rejects(auth.reset({ email: 'hedef@example.com', code, password: PW2 }, '10.0.0.1'), { code: 'too_many' });
  assert.ok((await auth.reset({ email: 'hedef@example.com', code, password: PW2 }, '10.0.0.2')).token);
  for (let i = 0; i < 100; i++) limiter.hit('login-user:hedef@example.com', 100, 36e5);
  await assert.rejects(auth.login({ email: 'hedef@example.com', password: PW2 }, '10.0.0.3'), { code: 'too_many' });
});

test('sınır anahtarı: IPv4 tek adres, IPv6 /64 ağ', () => {
  assert.equal(ipKey('::ffff:127.0.0.1'), '127.0.0.1');
  assert.equal(ipKey('2001:db8:1:2:aaaa::1'), ipKey('2001:db8:1:2:bbbb:cccc:dddd:eeee'));
  assert.notEqual(ipKey('2001:db8:1:2::1'), ipKey('2001:db8:1:3::1'));
  assert.equal(ipKey('::1'), '0:0:0:0::/64');
  assert.equal(ipKey(undefined), '::/64');
});

test('ara sunucu arkasında gerçek adres; başlığa yalnız izin varsa ve bağlantı yerelse güvenilir', () => {
  const req = (remoteAddress, real) => ({ socket: { remoteAddress }, headers: real ? { 'x-real-ip': real } : {} });
  assert.equal(clientIp(req('127.0.0.1', '203.0.113.9'), true), '203.0.113.9');
  assert.equal(clientIp(req('::ffff:127.0.0.1', '2001:db8::1'), true), '2001:db8::1');
  assert.equal(clientIp(req('127.0.0.1', '203.0.113.9')), '127.0.0.1');
  assert.equal(clientIp(req('198.51.100.4', '203.0.113.9'), true), '198.51.100.4');
  assert.equal(clientIp(req('127.0.0.1', 'uydurma'), true), '127.0.0.1');
  assert.equal(clientIp(req('127.0.0.1'), true), '127.0.0.1');
});

test('ara sunucu arkasında bir kişinin denemeleri başkasını kilitlemez', async () => {
  const own = createLimiter();
  const s = createApp({ auth: createAuth({ pool, limiter: own, sendCode: null }), trustProxy: true });
  await new Promise((r) => s.listen(0, '127.0.0.1', r));
  const ask = (ip) => fetch(`http://127.0.0.1:${s.address().port}/v1/social/challenge`, { method: 'POST', headers: { 'X-Real-IP': ip } }).then((r) => r.status);
  try {
    let last; for (let i = 0; i < 2000 && last !== 429; i++) last = await ask('203.0.113.1');
    assert.equal(last, 429);
    assert.equal(await ask('203.0.113.2'), 200);
  } finally { s.closeAllConnections(); s.close(); }
});

test('e-posta servisi yokken sıfırlama açıkça kapalı; kod üretilmez', async () => {
  const auth = createAuth({ pool, limiter: createLimiter(), sendCode: null });
  assert.throws(() => auth.forgot({ email: 'hedef@example.com' }, '10.0.0.9'), { code: 'mail_off', status: 503 });
});
