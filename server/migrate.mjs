// Tabloları kurar: migrations/*.sql dosyalarından uygulanmamış olanları sırayla, her birini tek işlemde çalıştırır.
// Uygulanmış bir dosyayı DEĞİŞTİRME; yeni numarayla yeni dosya ekle (değişirse burada hata verir).
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import pg from 'pg';
import { connection } from './env.mjs';

const DIR = new URL('./migrations/', import.meta.url);

export async function migrate(database = 'sayfa') {
  const db = new pg.Client(connection('admin', database));
  await db.connect();
  const done = [];
  try {
    await db.query('select pg_advisory_lock(7412)');   // iki kurulum aynı anda çalışmasın
    // Sunucunun kullandığı rol: yönetici değil, tablo sahibi değil, satır güvenliğini aşamaz.
    const { password } = connection('app');
    const { rows: [q] } = await db.query(`select format(
      case when exists (select from pg_roles where rolname = 'sayfa_app') then 'alter' else 'create' end
      || ' role sayfa_app login nosuperuser nocreatedb nocreaterole nobypassrls password %L', $1::text) as sql`, [password]);
    await db.query(q.sql);
    await db.query('create table if not exists schema_migrations (name text primary key, hash text not null, applied_at timestamptz not null default now())');
    const { rows } = await db.query('select name, hash from schema_migrations');
    const old = new Map(rows.map((r) => [r.name, r.hash]));
    for (const name of readdirSync(DIR).filter((f) => f.endsWith('.sql')).sort()) {
      const sql = readFileSync(new URL(name, DIR), 'utf8');
      const hash = createHash('sha256').update(sql).digest('hex');
      if (old.has(name)) {
        if (old.get(name) !== hash) throw new Error(`${name} uygulandıktan sonra değiştirilmiş; yeni bir dosya ekle`);
        continue;
      }
      await db.query('begin');
      try {
        await db.query(sql);
        await db.query('insert into schema_migrations (name, hash) values ($1, $2)', [name, hash]);
        await db.query('commit');
      } catch (e) { await db.query('rollback'); throw new Error(`${name}: ${e.message}`); }
      done.push(name);
    }
  } finally { await db.end(); }
  return done;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const done = await migrate();
  console.log(done.length ? `Uygulandı: ${done.join(', ')}` : 'Tablolar güncel.');
}
