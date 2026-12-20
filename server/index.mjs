// npm run server — giriş sunucusu. Yalnız bu Mac'ten erişilir (127.0.0.1).
import pg from 'pg';
import { createAuth, CODE_MINUTES } from './auth.mjs';
import { connection, loadEnv } from './env.mjs';
import { createApp } from './http.mjs';
import { createAppleRevoker, createVerifier } from './identity.mjs';
import { createLimiter } from './limit.mjs';
import { createSync } from './sync.mjs';

const env = loadEnv();
if (env.NODE_ENV === 'production') {
  // Sıfırlama kodunu ekrana yazan bu sürüm yayına çıkmamalı.
  console.error('Yayın için önce e-posta servisi gerekir (sendCode). Bkz. plan "Yayından önce".');
  process.exit(1);
}
const pool = new pg.Pool({ ...connection('app'), max: 10, connectionTimeoutMillis: 5000 });
pool.on('error', (e) => console.error('veritabanı bağlantısı koptu:', e.message));
try { await pool.query('select 1 from users limit 0'); } catch (e) {
  console.error(`Veritabanına ulaşılamadı (${e.code || e.message}). Önce: npm run db:up`);
  process.exit(1);
}
const sendCode = async (email, code) => console.log(`\n[yerel] ${email} için sıfırlama kodu: ${code}  (${CODE_MINUTES} dakika)\n`);
const limiter = createLimiter();
// İstemci kimlikleri gizli değildir; uygulamayla aynı .env satırlarından okunur. Boşsa o giriş kapalı.
const APPLE_APP = 'com.sayfadefteri.app';
const verifyIdentity = createVerifier({ audiences: {
  google: [env.VITE_GOOGLE_WEB_CLIENT_ID, env.VITE_GOOGLE_IOS_CLIENT_ID].filter(Boolean),
  apple: env.VITE_APPLE_SIGN_IN === '1' ? [APPLE_APP] : []
} });
const revokeApple = createAppleRevoker({ teamId: env.APPLE_TEAM_ID, keyId: env.APPLE_KEY_ID, privateKey: env.APPLE_PRIVATE_KEY, clientId: APPLE_APP });
const server = createApp({ auth: createAuth({ pool, limiter, sendCode, verifyIdentity, revokeApple }), sync: createSync({ pool, limiter }) });
const port = +(env.SERVER_PORT || 8787);
server.on('error', (e) => { console.error(e.code === 'EADDRINUSE' ? `${port} portu dolu; sunucu zaten açık olabilir.` : e.message); process.exit(1); });
server.listen(port, '127.0.0.1', () => console.log(`Sunucu hazır: http://127.0.0.1:${port}  (durdurmak için Ctrl+C)`));
for (const s of ['SIGINT', 'SIGTERM']) process.once(s, () => { server.close(async () => { await pool.end(); process.exit(0); }); server.closeIdleConnections(); });
