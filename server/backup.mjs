// npm run db:backup — backups/sayfa-TARİH.dump yazar (repoya girmez). Geri yükleme: server/README.md
import { spawnSync } from 'node:child_process';
import { mkdirSync, openSync, closeSync, renameSync, rmSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const d = new Date(), p = (n) => String(n).padStart(2, '0');
const name = `sayfa-${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}.dump`;
mkdirSync(root + 'backups', { recursive: true, mode: 0o700 });
const file = `${root}backups/${name}`, tmp = file + '.yarim';
const fd = openSync(tmp, 'w', 0o600);
const r = spawnSync('docker', ['compose', 'exec', '-T', 'db', 'pg_dump', '-U', 'sayfa_admin', '-Fc', 'sayfa'], { cwd: root, stdio: ['ignore', fd, 'inherit'] });
closeSync(fd);
if (r.status !== 0 || !statSync(tmp).size) { rmSync(tmp); console.error('Yedek alınamadı (veritabanı açık mı? npm run db:up).'); process.exit(1); }
renameSync(tmp, file);   // yarım kalan dosya yedek sanılmasın
console.log(`Yedek: backups/${name} (${Math.ceil(statSync(file).size / 1024)} KB)`);
