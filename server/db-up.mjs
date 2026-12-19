// npm run db:up — şifreler yoksa üretir, veritabanını başlatır, hazır olunca tabloları kurar. Tekrar çalıştırmak zararsız.
import { spawnSync } from 'node:child_process';
import { ensureSecrets } from './env.mjs';
import { migrate } from './migrate.mjs';

if (spawnSync('docker', ['info'], { stdio: 'ignore' }).status !== 0) {
  console.error('Docker çalışmıyor. Docker Desktop’ı aç ve tekrar dene.');
  process.exit(1);
}
if (ensureSecrets()) console.log('.env içine veritabanı şifreleri üretildi (repoya girmez).');
const cwd = new URL('..', import.meta.url);
const up = spawnSync('docker', ['compose', 'up', '-d', '--wait'], { cwd, stdio: 'inherit' });
if (up.status !== 0) process.exit(up.status || 1);
const done = await migrate();
console.log(done.length ? `Tablolar kuruldu: ${done.join(', ')}` : 'Tablolar güncel.');
console.log('Veritabanı hazır: 127.0.0.1:5432 (yalnız bu Mac).');
