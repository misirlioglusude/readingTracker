// Google / Apple ile giriş: gerçek HTTP, ayrı veritabanı (sayfa_test_social), kendi anahtarımızla imzalanmış kimlikler.
import { test, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { createHmac, generateKeyPairSync, sign, verify } from 'node:crypto';
import pg from 'pg';
import { connection } from '../env.mjs';
import { migrate } from '../migrate.mjs';
import { createAuth } from '../auth.mjs';
import { createApp } from '../http.mjs';
import { createAppleRevoker, createVerifier } from '../identity.mjs';
import { createLimiter, createOnce } from '../limit.mjs';

const DB = 'sayfa_test_social', PW = 'uzun-bir-şifre';
const good = generateKeyPairSync('rsa', { modulusLength: 2048 }), evil = generateKeyPairSync('rsa', { modulusLength: 2048 });
const ISS = { google: 'https://accounts.google.com', apple: 'https://appleid.apple.com' }, AUD = { google: 'web.apps', apple: 'com.sayfadefteri.app' };
let root, admin, pool, server, url, clock = 0, fetches = 0, down = false;
const codes = [], logs = [], revoked = [];
const now = () => Date.now() + clock, limiter = createLimiter(now);
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');

function idToken(provider, claims, { key = good.privateKey, head = {} } = {}) {
  const t = `${b64({ alg: 'RS256', kid: 'k1', ...head })}.${b64({ iss: ISS[provider], aud: AUD[provider], exp: now() / 1000 + 600, email_verified: true, ...claims })}`;
  return `${t}.${sign('sha256', Buffer.from(t), key).toString('base64url')}`;
}
const post = async (path, body, token) => {
  const r = await fetch(url + path, { method: 'POST', headers: { ...(body ? { 'Content-Type': 'application/json' } : {}), ...(token ? { Authorization: 'Bearer ' + token } : {}) }, body: body && JSON.stringify(body) });
  const text = await r.text(); return { status: r.status, ...(text ? JSON.parse(text) : {}) };
};
const nonce = async () => (await post('/v1/social/challenge')).nonce;
const make = async (provider, claims, o) => ({ provider, token: idToken(provider, { nonce: await nonce(), ...claims }, o) });
const enter = async (provider, claims, extra, o) => post('/v1/social', { ...await make(provider, claims, o), ...extra });
const me = (token) => fetch(url + '/v1/me', { headers: { Authorization: 'Bearer ' + token } }).then((r) => r.status);
const users = async (email) => (await admin.query('select count(*)::int as n from users where email = $1', [email])).rows[0].n;

before(async () => {
  root = new pg.Client(connection('admin')); await root.connect();
  await root.query(`drop database if exists ${DB} with (force)`); await root.query(`create database ${DB}`); await migrate(DB);
  admin = new pg.Client(connection('admin', DB)); await admin.connect(); pool = new pg.Pool(connection('app', DB));
  const log = (...a) => logs.push(a.join(' '));
  const verifyIdentity = createVerifier({ audiences: { google: ['web.apps', 'ios.apps'], apple: ['com.sayfadefteri.app'] }, now, log,
    fetchJson: async () => { fetches++; if (down) throw new Error('kapalı'); return { keys: [{ ...good.publicKey.export({ format: 'jwk' }), kid: 'k1', alg: 'RS256' }] }; } });
  server = createApp({ log, auth: createAuth({ pool, limiter, verifyIdentity, once: createOnce(now), log, revokeApple: async (c) => { revoked.push(c); }, sendCode: async (email, code) => { codes.push(code); } }) });
  await new Promise((r) => server.listen(0, '127.0.0.1', r)); url = `http://127.0.0.1:${server.address().port}`;
});
beforeEach(() => { clock += 61 * 60e3; });   // deneme sınırları testleri birbirine bağlamasın
after(async () => {
  server?.closeAllConnections(); server?.close(); await pool?.end(); await admin?.end();
  await root?.query(`drop database if exists ${DB} with (force)`); await root?.end();
});

test('ilk giriş hesap açar, sonraki aynı hesaba girer; e-posta değişse de kişi aynı', async () => {
  const a = await enter('google', { sub: 'g1', email: 'Ayse@Example.com' });
  assert.deepEqual([a.status, a.user.email, a.user.methods, a.created], [200, 'ayse@example.com', ['google'], true]);
  assert.equal(await me(a.token), 200);
  const b = await enter('google', { sub: 'g1', email: 'yeni@example.com', aud: 'ios.apps', iss: 'accounts.google.com' });
  assert.deepEqual([b.user.id, b.user.email, b.created], [a.user.id, 'ayse@example.com', undefined]);
});

test('sahte ya da uygunsuz kimlik geçmez', async () => {
  const c = { sub: 'kotu', email: 'kotu@example.com' };
  const cases = [
    [c, { key: evil.privateKey }], [{ ...c, aud: 'baska.uygulama' }], [{ ...c, aud: ['web.apps'] }], [{ ...c, iss: 'https://kotu.example' }], [{ ...c, iss: ISS.apple }],
    [{ ...c, exp: now() / 1000 - 120 }], [{ ...c, exp: undefined }], [{ ...c, exp: 'x' }], [{ ...c, sub: '' }], [{ ...c, sub: 5 }],
    [{ ...c, nonce: 'uydurma' }], [{ ...c, nonce: undefined }], [c, { head: { kid: 'yok' } }], [c, { head: { alg: 'none' } }], [c, { head: { alg: 'RS512' } }]
  ];
  for (const [claims, o] of cases) { const r = await enter('google', claims, {}, o); assert.deepEqual([r.status, r.error], [401, 'bad_identity'], JSON.stringify([claims, o?.head])); }
  // Açık anahtarı HMAC sırrı gibi kullanma hilesi
  const t = `${b64({ alg: 'HS256', kid: 'k1' })}.${b64({ ...c, iss: ISS.google, aud: 'web.apps', exp: now() / 1000 + 600, nonce: await nonce() })}`;
  const mac = createHmac('sha256', good.publicKey.export({ type: 'spki', format: 'pem' })).update(t).digest('base64url');
  for (const token of [`${t}.${mac}`, `${t}.`, t, '', 'a.b.c', null, {}, 'x'.repeat(9000)]) assert.equal((await post('/v1/social', { provider: 'google', token })).error, 'bad_identity');
  for (const provider of ['facebook', 'constructor', '__proto__', undefined]) assert.equal((await post('/v1/social', { provider, token: 'a.b.c' })).error, 'provider_off');
  assert.equal(await users('kotu@example.com'), 0);
});

test('aynı kimlik ikinci kez kullanılamaz; nonce 10 dakikada biter', async () => {
  const body = await make('google', { sub: 'g2', email: 'iki@example.com' });
  const both = await Promise.all([post('/v1/social', body), post('/v1/social', body)]);
  assert.deepEqual(both.map((r) => r.status).sort(), [200, 401]);
  const n = await nonce(); clock += 11 * 60e3;
  assert.equal((await post('/v1/social', { provider: 'google', token: idToken('google', { sub: 'g2', nonce: n }) })).error, 'bad_identity');
});

test('doğrulanmamış ya da olmayan e-postayla hesap açılmaz; var olan hesaba girilir', async () => {
  assert.equal((await enter('google', { sub: 'g3', email: 'dogrulanmamis@example.com', email_verified: false })).error, 'no_email');
  assert.equal((await enter('apple', { sub: 'a3' })).error, 'no_email');
  assert.equal((await enter('apple', { sub: 'a3', email: 'x@privaterelay.appleid.com', email_verified: 'true' })).status, 200);
  assert.equal((await enter('apple', { sub: 'a3' })).status, 200);
});

test('şifreli hesaba sessizce bağlanmaz: şifre sorulur, sonra iki yol da çalışır', async () => {
  const owner = await post('/v1/signup', { email: 'sifreli@example.com', password: PW });
  const r = await enter('google', { sub: 'g4', email: 'SIFRELI@example.com' });
  assert.deepEqual([r.status, r.error, r.email, r.token], [409, 'link_password', 'sifreli@example.com', undefined]);
  assert.equal((await post('/v1/social/finish', { ticket: r.ticket, password: 'yanlış-şifre-1' })).error, 'bad_login');
  assert.equal((await post('/v1/social/finish', { ticket: r.ticket })).error, 'bad_login');
  const ok = await post('/v1/social/finish', { ticket: r.ticket, password: PW });
  assert.deepEqual([ok.user.id, ok.user.methods], [owner.user.id, ['password', 'google']]);
  assert.equal((await post('/v1/social/finish', { ticket: r.ticket, password: PW })).error, 'ticket_old');
  assert.equal((await enter('google', { sub: 'g4', email: 'sifreli@example.com' })).user.id, owner.user.id);
  assert.equal((await post('/v1/login', { email: 'sifreli@example.com', password: PW })).status, 200);
  // Aynı hesaba ikinci bir Google kişisi bağlanamaz
  const other = await enter('google', { sub: 'g4-baska', email: 'sifreli@example.com' });
  assert.equal((await post('/v1/social/finish', { ticket: other.ticket, password: PW })).error, 'link_other');
});

test('bağlama şifresi denemeyle bulunamaz; uydurma ve eski bilet geçmez', async () => {
  await post('/v1/signup', { email: 'dene@example.com', password: PW });
  const r = await enter('google', { sub: 'g5', email: 'dene@example.com' }); let last;
  for (let i = 0; i < 11; i++) last = await post('/v1/social/finish', { ticket: r.ticket, password: 'yanlış-şifre-' + i });
  assert.equal(last.error, 'too_many');
  clock += 11 * 60e3;
  for (const ticket of [r.ticket, 'x', null, {}, undefined]) assert.equal((await post('/v1/social/finish', { ticket, password: PW })).error, 'ticket_old');
});

test('aynı e-posta öteki servisle açılmışsa onunla girilmesi istenir', async () => {
  await enter('google', { sub: 'g6', email: 'alti@example.com' });
  const r = await enter('apple', { sub: 'a6', email: 'alti@example.com' });
  assert.deepEqual([r.status, r.error, r.ticket], [409, 'link_other', undefined]);
});

test('create: false → hesap kullanıcı onaylayana kadar açılmaz', async () => {
  const r = await enter('google', { sub: 'g7', email: 'yedi@example.com' }, { create: false });
  assert.equal(r.error, 'new_account'); assert.equal(await users('yedi@example.com'), 0);
  const ok = await post('/v1/social/finish', { ticket: r.ticket });
  assert.deepEqual([ok.status, ok.created], [200, true]); assert.equal(await users('yedi@example.com'), 1);
});

test('şifresiz hesap: şifreyle girilemez ve silinemez; kodla şifre edinebilir', async () => {
  const a = await enter('google', { sub: 'g8', email: 'sekiz@example.com' });
  for (const password of ['', 'null', undefined, null, PW]) assert.equal((await post('/v1/login', { email: 'sekiz@example.com', password })).error, 'bad_login');
  assert.equal((await post('/v1/account/delete', { password: 'null' }, a.token)).error, 'bad_password');
  assert.equal((await post('/v1/account/delete', {}, a.token)).error, 'bad_password');
  assert.equal((await post('/v1/password/change', { current: '', password: PW }, a.token)).error, 'bad_password');
  await post('/v1/password/forgot', { email: 'sekiz@example.com' });
  for (let i = 0; i < 100 && !codes.length; i++) await new Promise((r) => setTimeout(r, 10));
  const r = await post('/v1/password/reset', { email: 'sekiz@example.com', code: codes.at(-1), password: PW });
  assert.deepEqual([r.user.id, r.user.methods], [a.user.id, ['password', 'google']]);
});

test('hesap silme: yalnız hesaba bağlı kişi onaylar; Apple yetkisi geri alınır', async () => {
  const a = await enter('apple', { sub: 'a9', email: 'dokuz@example.com' }), g = await enter('google', { sub: 'g9', email: 'g9@example.com' });
  assert.equal((await post('/v1/account/delete', await make('google', { sub: 'g9', email: 'g9@example.com' }), a.token)).error, 'wrong_identity');
  assert.equal((await post('/v1/account/delete', { provider: 'apple', token: 'a.b.c' }, a.token)).error, 'bad_identity');
  assert.equal(await me(a.token), 200);
  assert.equal((await post('/v1/account/delete', { ...await make('apple', { sub: 'a9' }), code: 'apple-kodu' }, a.token)).status, 204);
  assert.deepEqual([await me(a.token), await me(g.token), revoked], [401, 200, ['apple-kodu']]);
  assert.equal((await admin.query("select count(*)::int as n from user_identities where sub = 'a9'")).rows[0].n, 0);
});

test('anahtarlar saklanır; bilinmeyen anahtar servisi yormaz; servis kapalıyken de açık hata', async () => {
  await enter('google', { sub: 'g1' }); const n = fetches;
  for (let i = 0; i < 5; i++) await enter('google', { sub: 'g1' }, {}, { head: { kid: 'uydurma' + i } });
  assert.equal(fetches, n);
  clock += 61 * 60e3; down = true;
  assert.equal((await enter('google', { sub: 'g1' })).status, 200);   // eldeki anahtar geçerli
  assert.equal((await enter('google', { sub: 'g1' }, {}, { head: { kid: 'yeni' } })).error, 'provider_down');
  down = false;
});

test('Apple yetkisini geri alma isteği doğru imzalanır', async () => {
  const { privateKey, publicKey } = generateKeyPairSync('ec', { namedCurve: 'P-256' }), sent = [];
  const revoke = createAppleRevoker({ teamId: 'T', keyId: 'K', clientId: 'com.sayfadefteri.app', privateKey: privateKey.export({ type: 'pkcs8', format: 'pem' }).replaceAll('\n', '\\n'),
    post: async (u, o) => { sent.push([u, Object.fromEntries(o.body)]); return { ok: true, json: async () => ({ refresh_token: 'rt' }) }; } });
  await revoke('kod');
  assert.deepEqual(sent.map((s) => s[0]), ['https://appleid.apple.com/auth/token', 'https://appleid.apple.com/auth/revoke']);
  assert.equal(sent[0][1].code, 'kod'); assert.equal(sent[1][1].token, 'rt');
  const [h, b, s] = sent[0][1].client_secret.split('.');
  assert.ok(verify('sha256', Buffer.from(`${h}.${b}`), { key: publicKey, dsaEncoding: 'ieee-p1363' }, Buffer.from(s, 'base64url')));
  assert.equal(createAppleRevoker({}), null);
});

test('beklenmeyen sunucu hatası yok; günlükte kimlik ya da şifre yok', () => {
  assert.deepEqual(logs.filter((l) => !/kimlik anahtarları alınamadı/.test(l)), []);
});
