// .env okuma ve ilk kurulumda veritabanı şifrelerini üretme. Var olan değerlere dokunmaz.
import { randomBytes } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync, chmodSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { parseEnv } from 'node:util';

const FILE = fileURLToPath(new URL('../.env', import.meta.url));
const SECRETS = ['DB_ADMIN_PASSWORD', 'DB_APP_PASSWORD'];

export function loadEnv() {
  return { ...(existsSync(FILE) ? parseEnv(readFileSync(FILE, 'utf8')) : {}), ...process.env };
}

/** Eksik şifreleri rastgele üretip .env'in sonuna ekler; şifreyi ekrana yazmaz. */
export function ensureSecrets() {
  const text = existsSync(FILE) ? readFileSync(FILE, 'utf8') : '';
  const have = parseEnv(text);
  const missing = SECRETS.filter((k) => !have[k]);
  if (!missing.length) return false;
  const kept = text.split('\n').filter((l) => !missing.some((k) => l.startsWith(k + '='))).join('\n').trimEnd();
  writeFileSync(FILE, `${kept ? kept + '\n' : ''}${missing.map((k) => `${k}=${randomBytes(24).toString('hex')}`).join('\n')}\n`, { mode: 0o600 });
  chmodSync(FILE, 0o600);
  return true;
}

/** role: 'admin' (yalnız tablo kurma/yedek) ya da 'app' (sunucu; satır güvenliğine tabi). */
export function connection(role = 'app', database = 'sayfa') {
  const env = loadEnv();
  const password = env[role === 'admin' ? 'DB_ADMIN_PASSWORD' : 'DB_APP_PASSWORD'];
  if (!password) throw new Error('.env içinde veritabanı şifresi yok: önce npm run db:up');
  return { host: env.DB_HOST || '127.0.0.1', port: +(env.DB_PORT || 5432), database, user: role === 'admin' ? 'sayfa_admin' : 'sayfa_app', password };
}
