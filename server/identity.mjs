// Google / Apple kimliğini (ID token) doğrular. Kütüphanesiz: imza RS256, açık anahtarlar servisin kendi adresinden.
import { createPrivateKey, createPublicKey, sign, verify } from 'node:crypto';
import { ApiError } from './auth.mjs';

export const PROVIDERS = {
  google: { keys: 'https://www.googleapis.com/oauth2/v3/certs', iss: ['https://accounts.google.com', 'accounts.google.com'] },
  apple: { keys: 'https://appleid.apple.com/auth/keys', iss: ['https://appleid.apple.com'] }
};
const LEEWAY = 60, KEYS_MS = 60 * 60e3, RETRY_MS = 60e3;

const json = (part) => JSON.parse(Buffer.from(part, 'base64url').toString('utf8'));
const get = async (url) => {
  const r = await fetch(url, { signal: AbortSignal.timeout(8000), redirect: 'error' });
  if (!r.ok) throw new Error('HTTP ' + r.status);
  return r.json();
};

/**
 * @param audiences { google: [istemci kimlikleri], apple: [paket adı] }; boş olan servis kapalıdır
 * @returns async (provider, token, checkNonce) → { provider, sub, email }
 */
export function createVerifier({ audiences, fetchJson = get, now = Date.now, log = console.error }) {
  const cache = {};
  async function keyFor(provider, kid) {
    const c = cache[provider] ||= { at: -Infinity, keys: new Map() };
    const age = now() - c.at;
    // Bilinmeyen anahtar numarası servisi dakikada birden çok yormasın (uydurma token'la istek yağdırılamaz).
    if (age > KEYS_MS || (!c.keys.has(kid) && age > RETRY_MS)) {
      try {
        const { keys } = await fetchJson(PROVIDERS[provider].keys);
        c.keys = new Map(keys.filter((k) => k.kty === 'RSA').map((k) => [k.kid, createPublicKey({ key: k, format: 'jwk' })]));
        c.at = now();
      } catch (e) {
        log('kimlik anahtarları alınamadı:', provider, e.message);
        if (!c.keys.has(kid)) throw new ApiError(503, 'provider_down');
      }
    }
    return c.keys.get(kid);
  }

  return async function verifyIdentity(provider, token, checkNonce) {
    const p = Object.hasOwn(PROVIDERS, provider) ? PROVIDERS[provider] : null, aud = p && audiences[provider];
    if (!aud || !aud.length) throw new ApiError(400, 'provider_off');
    const bad = () => new ApiError(401, 'bad_identity');
    if (typeof token !== 'string' || token.length > 8000) throw bad();
    const parts = token.split('.');
    let head, body;
    try { if (parts.length !== 3) throw 0; head = json(parts[0]); body = json(parts[1]); } catch { throw bad(); }
    if (!head || !body || head.alg !== 'RS256' || typeof head.kid !== 'string') throw bad();   // "none" ve HS256 hileleri geçmez
    const key = await keyFor(provider, head.kid);
    if (!key || !verify('RSA-SHA256', Buffer.from(`${parts[0]}.${parts[1]}`), key, Buffer.from(parts[2], 'base64url'))) throw bad();
    if (!p.iss.includes(body.iss) || !aud.includes(body.aud)) throw bad();
    if (!(body.exp > now() / 1000 - LEEWAY) || typeof body.sub !== 'string' || !body.sub || body.sub.length > 255) throw bad();
    if (typeof body.nonce !== 'string' || !checkNonce(body.nonce)) throw bad();
    const verified = body.email_verified === true || body.email_verified === 'true';   // Apple metin de gönderebilir
    return { provider, sub: body.sub, email: verified && typeof body.email === 'string' ? body.email : '' };
  };
}

/** Hesap silinince Apple yetkisini geri alır (App Store 5.1.1(v)). Anahtar yoksa null döner: yerelde gerekmez. */
export function createAppleRevoker({ teamId, keyId, privateKey, clientId, post = fetch, now = Date.now }) {
  if (!teamId || !keyId || !privateKey) return null;
  const key = createPrivateKey(privateKey.replace(/\\n/g, '\n'));
  const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
  const secret = () => {
    const iat = Math.floor(now() / 1000);
    const text = `${b64({ alg: 'ES256', kid: keyId })}.${b64({ iss: teamId, iat, exp: iat + 300, aud: 'https://appleid.apple.com', sub: clientId })}`;
    return `${text}.${sign('sha256', Buffer.from(text), { key, dsaEncoding: 'ieee-p1363' }).toString('base64url')}`;
  };
  const send = async (path, form) => {
    const r = await post('https://appleid.apple.com/auth/' + path, { method: 'POST', signal: AbortSignal.timeout(8000), redirect: 'error',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ client_id: clientId, client_secret: secret(), ...form }) });
    if (!r.ok) throw new Error(`apple ${path}: HTTP ${r.status}`);
    return r;
  };
  return async function revoke(code) {
    const { refresh_token: token } = await (await send('token', { grant_type: 'authorization_code', code })).json();
    await send('revoke', { token, token_type_hint: 'refresh_token' });
  };
}
