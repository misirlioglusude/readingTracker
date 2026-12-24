// HTTP katmanı: yollar, gövde sınırı, izinli kaynaklar, hata biçimi { error: kod }. Anahtar "Authorization: Bearer …" ile gelir.
import { createServer } from 'node:http';
import { isIP } from 'node:net';
import { ApiError } from './auth.mjs';
import { ipKey } from './limit.mjs';

// Uygulamanın adresleri: iOS, Android, geliştirme. Başka bir web sayfası sunucuyu tarayıcıdan kullanamaz.
const ORIGINS = new Set(['capacitor://localhost', 'https://localhost', 'http://localhost:5173']);
const MAX_BODY = 16 * 1024, MAX_SYNC = 8 * 1024 * 1024;

async function readJson(req, max) {
  if (!/^application\/json\b/i.test(req.headers['content-type'] || '')) throw new ApiError(415, 'json_only');
  let size = 0; const parts = [];
  for await (const c of req) { size += c.length; if (size > max) throw new ApiError(413, 'too_large'); parts.push(c); }
  let j; try { j = JSON.parse(Buffer.concat(parts).toString('utf8')); } catch { throw new ApiError(400, 'bad_json'); }
  if (!j || typeof j !== 'object' || Array.isArray(j)) throw new ApiError(400, 'bad_json');
  return j;
}

/**
 * Deneme sınırının sayacağı adres. Yayında istek aynı makinedeki nginx'ten gelir; gerçek adres onun yazdığı X-Real-IP'dedir.
 * Başlığa yalnız trustProxy açıkken ve bağlantı bu makineden geldiyse güvenilir (yoksa herkes adresini uydurabilir).
 */
export function clientIp(req, trustProxy = false) {
  const direct = req.socket.remoteAddress, real = req.headers['x-real-ip'];
  const local = direct === '127.0.0.1' || direct === '::1' || direct === '::ffff:127.0.0.1';
  return trustProxy && local && isIP(real || '') ? real : direct;
}

export function createApp({ auth, sync, log = console.error, origins = ORIGINS, trustProxy = false }) {
  const background = (p) => { p.catch((e) => log('arka plan hatası:', e.code || '', e.message)); };
  // [oturum gerekli mi, gövde var mı, iş, gövde sınırı]
  const routes = {
    'GET /health': [false, false, async () => [200, { ok: true }]],
    'POST /v1/signup': [false, true, async ({ body, ip }) => [201, await auth.signup(body, ip)]],
    'POST /v1/login': [false, true, async ({ body, ip }) => [200, await auth.login(body, ip)]],
    'POST /v1/social/challenge': [false, false, async ({ ip }) => [200, auth.challenge(ip)]],
    'POST /v1/social': [false, true, async ({ body, ip }) => [200, await auth.social(body, ip)]],
    'POST /v1/social/finish': [false, true, async ({ body, ip }) => [200, await auth.finishSocial(body, ip)]],
    'POST /v1/password/forgot': [false, true, async ({ body, ip }) => { background(auth.forgot(body, ip)); return [202, { ok: true }]; }],
    'POST /v1/password/reset': [false, true, async ({ body, ip }) => [200, await auth.reset(body, ip)]],
    'GET /v1/me': [true, false, async ({ user }) => [200, { user: await auth.me(user) }]],
    'POST /v1/logout': [true, false, async ({ user }) => { await auth.logout(user); return [204]; }],
    'POST /v1/password/change': [true, true, async ({ user, body }) => { await auth.changePassword(user, body); return [204]; }],
    'POST /v1/sync': [true, true, async ({ user, body }) => [200, await sync(user, body)], MAX_SYNC],
    'POST /v1/account/delete': [true, true, async ({ user, body, ip }) => { await auth.deleteAccount(user, body, ip); return [204]; }]
  };

  const server = createServer(async (req, res) => {
    const origin = req.headers.origin;
    const head = { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', Vary: 'Origin' };
    if (origins.has(origin)) head['Access-Control-Allow-Origin'] = origin;
    const send = (status, body, extra) => {
      if (!req.complete) head.Connection = 'close';   // gövdesi okunmadan yanıtlanan istek
      res.writeHead(status, { ...head, ...(body ? { 'Content-Type': 'application/json; charset=utf-8' } : {}), ...extra });
      res.end(body ? JSON.stringify(body) : undefined);
    };
    try {
      if (origin && !origins.has(origin)) throw new ApiError(403, 'bad_origin');
      if (req.method === 'OPTIONS') {
        return send(204, null, { 'Access-Control-Allow-Methods': 'GET, POST', 'Access-Control-Allow-Headers': 'Authorization, Content-Type', 'Access-Control-Max-Age': '600' });
      }
      const key = `${req.method} ${req.url.split('?')[0]}`;
      if (!Object.hasOwn(routes, key)) throw new ApiError(404, 'not_found');
      const [needUser, needBody, run, max = MAX_BODY] = routes[key];
      const user = needUser ? await auth.authenticate((/^Bearer (.+)$/.exec(req.headers.authorization || '') || [])[1]) : null;
      const body = needBody ? await readJson(req, max) : null;
      send(...await run({ user, body, ip: ipKey(clientIp(req, trustProxy)) }));
    } catch (e) {
      if (res.headersSent || res.destroyed) return;
      if (e instanceof ApiError) return send(e.status, { error: e.code, ...e.data }, e.retryAfter ? { 'Retry-After': String(e.retryAfter) } : {});
      log('sunucu hatası:', req.method, req.url.split('?')[0], e.code || '', e.message);   // gövde (şifre) asla yazılmaz
      send(500, { error: 'server' });
    }
  });
  server.requestTimeout = 15000; server.headersTimeout = 10000;
  return server;
}
