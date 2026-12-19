// Şifre özeti (scrypt, kullanıcıya özel tuz) ve rastgele anahtarlar. Düz şifre hiçbir yere yazılmaz.
import { createHash, randomBytes, randomInt, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';

const derive = promisify(scrypt);
const P = { N: 2 ** 15, r: 8, p: 3 };   // OWASP önerisi; özetin içinde yazılı, ileride artırılabilir
const run = (pw, salt, o) => derive(pw.normalize('NFKC'), salt, 32, { ...o, maxmem: 256 * o.N * o.r });

export async function hashPassword(pw) {
  const salt = randomBytes(16);
  return ['scrypt', P.N, P.r, P.p, salt.toString('base64'), (await run(pw, salt, P)).toString('base64')].join('$');
}
export async function verifyPassword(pw, stored) {
  const [kind, N, r, p, salt, hash] = String(stored).split('$');
  if (kind !== 'scrypt') return false;
  const want = Buffer.from(hash, 'base64');
  const got = await run(pw, Buffer.from(salt, 'base64'), { N: +N, r: +r, p: +p });
  return want.length === got.length && timingSafeEqual(want, got);
}

export const sha256 = (s) => createHash('sha256').update(s).digest();
export const newToken = () => randomBytes(32).toString('base64url');

const ABC = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';   // karışan harfler yok (0/O, 1/I/L)
/** Elle yazılabilen sıfırlama kodu: "ABCD-EFGH-JKMN" (~59 bit). */
export const newCode = () => Array.from({ length: 12 }, () => ABC[randomInt(ABC.length)]).join('').replace(/(.{4})(?=.)/g, '$1-');
export const cleanCode = (s) => String(s).toUpperCase().replace(/[^A-Z0-9]/g, '');
