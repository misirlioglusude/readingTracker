// Tablolar ve satır güvenliği. Gerçek veriye dokunmaz: her çalışmada sayfa_test veritabanını kurar ve siler.
//   npm run test:server   (önce npm run db:up)
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import pg from 'pg';
import { connection } from '../env.mjs';
import { migrate } from '../migrate.mjs';

const DB = 'sayfa_test';
const DATA = ['profiles', 'books', 'reading_sessions', 'quotes', 'freezes', 'tombstones'];
let root, admin, app, ayse, ali;

/** Sunucunun yapacağı gibi: tek işlem, başında kullanıcı ayarlanır. */
async function as(user, fn) {
  await app.query('begin');
  try {
    if (user) await app.query("select set_config('app.user_id', $1, true)", [user]);
    const r = await fn((q, v) => app.query(q, v));
    await app.query('commit');
    return r;
  } catch (e) { await app.query('rollback'); throw e; }
}
const addBook = (q, user, id, title = 'Kar') => q('insert into books (user_id, id, title, added_at) values ($1, $2, $3, now())', [user, id, title]);

before(async () => {
  root = new pg.Client(connection('admin')); await root.connect();
  await root.query(`drop database if exists ${DB} with (force)`);
  await root.query(`create database ${DB}`);
  assert.deepEqual(await migrate(DB), ['001_baslangic.sql', '002_esitleme.sql', '003_google_apple.sql']);
  admin = new pg.Client(connection('admin', DB)); await admin.connect();
  app = new pg.Client(connection('app', DB)); await app.connect();
  const add = async (e) => (await app.query('insert into users (email, password_hash) values ($1, $2) returning id', [e, 'x'])).rows[0].id;
  ayse = await add('ayse@example.com'); ali = await add('ali@example.com');
  for (const u of [ayse, ali]) await as(u, async (q) => {
    await addBook(q, u, 'b1', u === ayse ? 'Ayşe’nin kitabı' : 'Ali’nin kitabı');   // aynı id, iki kullanıcı
    await q('insert into profiles (user_id) values ($1)', [u]);
    await q("insert into reading_sessions (user_id, id, book_id, started_at, minutes) values ($1, 's1', 'b1', now(), 20)", [u]);
    await q("insert into quotes (user_id, id, book_id, body) values ($1, 'q1', 'b1', 'alıntı')", [u]);
    await q("insert into tombstones (user_id, kind, id, updated_at, rev) values ($1, 'book', 'x', now(), 1)", [u]);
    await q("insert into freezes (user_id, day) values ($1, '2026-12-01')", [u]);
  });
});
after(async () => {
  await app?.end(); await admin?.end();
  await root?.query(`drop database if exists ${DB} with (force)`);
  await root?.end();
});

test('kurulum tekrar çalışınca bir şey yapmaz', async () => assert.deepEqual(await migrate(DB), []));

test('sunucu rolü yönetici değil ve satır güvenliğini aşamaz', async () => {
  const { rows: [r] } = await admin.query("select rolsuper, rolbypassrls, rolcreatedb, rolcreaterole from pg_roles where rolname = 'sayfa_app'");
  assert.deepEqual(r, { rolsuper: false, rolbypassrls: false, rolcreatedb: false, rolcreaterole: false });
  await assert.rejects(app.query('alter table books disable row level security'), /must be owner/);
  await assert.rejects(app.query('create table kacak (id int)'), /permission denied/);
});

test('user_id taşıyan her tabloda satır güvenliği açık (hesap tabloları hariç)', async () => {
  const { rows } = await admin.query(`select c.relname, c.relrowsecurity and c.relforcerowsecurity as ok from pg_class c
    join pg_attribute a on a.attrelid = c.oid and a.attname = 'user_id' where c.relkind = 'r' and c.relnamespace = 'public'::regnamespace`);
  const open = rows.filter((r) => !r.ok).map((r) => r.relname).sort();
  assert.deepEqual(open, ['auth_sessions', 'reset_codes', 'user_identities']);
  assert.deepEqual(rows.filter((r) => r.ok).map((r) => r.relname).sort(), [...DATA].sort());
});

for (const tbl of DATA) test(`${tbl}: herkes yalnız kendi satırını görür, değiştirir, siler`, async () => {
  const seen = await as(ayse, (q) => q(`select user_id from ${tbl}`));
  assert.deepEqual(seen.rows, [{ user_id: ayse }]);
  assert.equal((await as(ayse, (q) => q(`update ${tbl} set updated_at = now() where user_id = $1`, [ali]))).rowCount, 0);
  assert.equal((await as(ayse, (q) => q(`delete from ${tbl} where user_id = $1`, [ali]))).rowCount, 0);
  await assert.rejects(as(ayse, (q) => q(`update ${tbl} set user_id = $1`, [ali])), /row-level security/);
  assert.equal((await as(null, (q) => q(`select * from ${tbl}`))).rowCount, 0, 'kullanıcı ayarlanmamışsa boş');
  assert.equal((await admin.query(`select * from ${tbl}`)).rowCount, 2, 'iki satır da yerinde');
});

test('başkasının adına kayıt eklenemez', async () => {
  await assert.rejects(as(ayse, (q) => addBook(q, ali, 'b9')), /row-level security/);
});

test('işlem bitince kullanıcı bağlantıda kalmaz', async () => {
  await as(ayse, (q) => q('select 1'));
  assert.equal((await app.query('select * from books')).rowCount, 0);
});

test('aynı e-posta büyük harfle ikinci kez alınamaz', async () => {
  await assert.rejects(app.query("insert into users (email, password_hash) values ('AYSE@example.com', 'x')"), /users_email/);
});

test('bozuk veri reddedilir; Türkçe harf ve milisaniye korunur', async () => {
  await assert.rejects(as(ayse, (q) => addBook(q, ayse, 'bos', '   ')), /check/);
  await assert.rejects(as(ayse, (q) => q("update books set rating = 6")), /check/);
  const at = 1797711661777;
  const { rows: [r] } = await as(ayse, (q) => q("insert into books (user_id, id, title, added_at) values ($1, 'tr', 'Iğdır’ın İşi', to_timestamp($2::float8 / 1000)) returning title, added_at", [ayse, at]));
  assert.equal(r.title, 'Iğdır’ın İşi'); assert.equal(r.added_at.getTime(), at);
});

test('hesap silinince yalnız o kullanıcının verisi gider', async () => {
  await app.query('delete from users where id = $1', [ali]);
  for (const tbl of DATA) {
    const { rows } = await admin.query(`select distinct user_id from ${tbl}`);
    assert.deepEqual(rows, [{ user_id: ayse }], tbl);
  }
});
