// Eşitleme: uygulamanın gerçek birleştirme kodu (src/lib/sync.js) ↔ gerçek HTTP ↔ gerçek PostgreSQL.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import pg from 'pg';
import { connection } from '../env.mjs';
import { migrate } from '../migrate.mjs';
import { createAuth } from '../auth.mjs';
import { createApp } from '../http.mjs';
import { createLimiter } from '../limit.mjs';
import { createSync } from '../sync.mjs';
import { newSync, noteChanges, nextBatch, ack, applyPull, restoreMissing, rejoin, pending, rowsOf, markDeleted } from '../../src/lib/sync.js';
import { removeBook, newBook } from '../../src/lib/library.js';

const DB = 'sayfa_test_sync';
let root, admin, pool, server, url, n = 0;
const logs = [];

const post = async (path, body, token) => {
  const r = await fetch(url + path, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token }, body: JSON.stringify(body) });
  return { status: r.status, ...(await r.json()) };
};
const account = () => post('/v1/signup', { email: `k${++n}@example.com`, password: 'uzun-bir-şifre' });
const phone = (acc) => ({ lang: 'tr', goalMin: 20, yearGoal: 24, theme: 'auto', remind: { on: false, time: '21:30' }, books: [], sessions: [], freezes: [], freezeUse: {},
  timer: { bookId: null, accum: 0, running: false }, current: null, sync: newSync(acc) });
const raw = (acc, o) => post('/v1/sync', { epoch: null, cursor: 0, now: Date.now(), changes: [], ...o }, acc.token);
async function sync(S, rejected = []) {
  for (let i = 0; i < 50; i++) {
    noteChanges(S); restoreMissing(S); noteChanges(S);
    const y = S.sync, changes = nextBatch(S), r = await post('/v1/sync', { epoch: y.epoch, cursor: y.cursor, now: Date.now(), changes }, y.token);
    assert.equal(r.status, 200, r.error);
    if (r.reset) { rejoin(S, r.epoch); continue; }
    y.epoch = r.epoch; y.cursor = r.cursor;
    if (!r.applied) { applyPull(S, r.rows); continue; }
    rejected.push(...r.rejected); ack(S, changes, r.rejected);
    if (!changes.length) return;
  }
  assert.fail('eşitleme durulmadı');
}
const same = (a, b) => assert.deepEqual([...rowsOf(a)].sort(), [...rowsOf(b)].sort());

before(async () => {
  root = new pg.Client(connection('admin')); await root.connect();
  await root.query(`drop database if exists ${DB} with (force)`); await root.query(`create database ${DB}`);
  await migrate(DB);
  admin = new pg.Client(connection('admin', DB)); await admin.connect();
  pool = new pg.Pool(connection('app', DB));
  const limiter = createLimiter();
  server = createApp({ auth: createAuth({ pool, limiter, sendCode: async () => {} }), sync: createSync({ pool, limiter }), log: (...a) => logs.push(a.join(' ')) });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  url = `http://127.0.0.1:${server.address().port}`;
});
after(async () => {
  server?.closeAllConnections(); server?.close(); await pool?.end(); await admin?.end();
  await root?.query(`drop database if exists ${DB} with (force)`); await root?.end();
});

test('bütün alanlar veritabanından kayıpsız geçer', async () => {
  const acc = await account(), a = phone(acc), b = phone(acc);
  a.goalMin = 35; a.theme = 'night'; a.freezes.push('2026-12-08');
  a.books.push({ ...newBook({ id: 'k1', title: 'Iğdır’ın “İşi” \\ \n 📚', author: 'Şükrü Öğüç', pages: 412, status: 'done', isbn: '978', cover: 'https://x/y.jpg' }, 1797711661777),
    reflection: ['Bir', '', 'İki'], rating: 4, source: 'goodreads', yeniAlan: { z: 1, a: [true, null, { y: 2, b: 'x' }] }, quotes: [{ id: 'q1', text: 'Satır\niki', page: 'xii', at: 1797711661001 }, { id: 'q2', text: 'tarihsiz', page: '' }] });
  a.sessions.push({ id: 's1', bookId: 'k1', start: 1797711660123, end: 1797711661999, min: 31, from: 3, to: 9 }, { id: 's2', bookTitle: 'Silinmiş', start: -5000, min: 1, from: 0, to: 0 });
  await sync(a); await sync(b);
  assert.deepEqual(b.books, a.books); assert.deepEqual(b.sessions, a.sessions); same(a, b);
  assert.equal(pending(a), 0); assert.equal(pending(b), 0);
});

test('aynı anda eşitlenen iki telefon: hiçbir değişiklik kaybolmaz', async () => {
  const acc = await account(), ps = [phone(acc), phone(acc), phone(acc)];
  ps.forEach((p, i) => { for (let j = 0; j < 20; j++) p.books.push(newBook({ id: `b${i}_${j}`, title: `Kitap ${i}-${j}` })); });
  await Promise.all(ps.map((p) => sync(p))); await Promise.all(ps.map((p) => sync(p))); for (const p of ps) await sync(p);
  assert.equal(ps[0].books.length, 60); same(ps[0], ps[1]); same(ps[1], ps[2]);
});

test('silinen kitabın ve alıntının içeriği veritabanından gerçekten silinir', async () => {
  const acc = await account(), a = phone(acc), b = phone(acc);
  a.books.push({ ...newBook({ id: 'gizli', title: 'Özel kitap' }), quotes: [{ id: 'gq', text: 'çok özel söz', page: '' }] });
  await sync(a); await sync(b); removeBook(a, 'gizli'); markDeleted(a, 'book', 'gizli'); await sync(a); await sync(b);
  assert.equal(b.books.length, 0);
  for (const t of ['books', 'quotes']) assert.equal((await admin.query(`select 1 from ${t} where user_id = $1`, [acc.user.id])).rowCount, 0);
  assert.equal((await admin.query('select 1 from tombstones where user_id = $1', [acc.user.id])).rowCount, 2);
});

test('başka hesabın verisi ne görünür ne değişir; aynı kimlik çakışmaz', async () => {
  const x = await account(), y = await account(), a = phone(x), b = phone(y);
  a.books.push(newBook({ id: 'ayni', title: 'A’nın' })); b.books.push(newBook({ id: 'ayni', title: 'B’nin' }));
  await sync(a); await sync(b); markDeleted(b, 'book', 'ayni'); b.books = []; await sync(b); await sync(a);
  assert.equal(a.books[0].title, 'A’nın');
  assert.equal((await raw({ token: 'x'.repeat(43) })).status, 401);
});

test('bozuk satır yalnız kendisi reddedilir; bozuk istek 400', async () => {
  const acc = await account(), a = phone(acc), rejected = [];
  a.books.push(newBook({ id: 'iyi', title: 'İyi' }), { ...newBook({ id: 'dev', title: 'Dev' }), reflection: ['x'.repeat(70000), '', ''] }, { ...newBook({ id: 'durum', title: 'D' }), status: 'uydurma' });
  B: for (const b of a.books) if (b.id === 'dev') { b.quotes.push({ id: 'dq', text: 'kitabı yazılamayan alıntı', page: '' }); break B; }
  await sync(a, rejected);
  assert.deepEqual(rejected.map((r) => r.id).sort(), ['dev', 'dq', 'durum']); assert.equal(a.books.length, 3);
  const b = phone(acc); await sync(b); assert.deepEqual(b.books.map((k) => k.id), ['iyi']);
  const ch = { k: 'book', id: 'x', at: 1, data: {} };
  for (const o of [{ cursor: -1 }, { cursor: '0' }, { changes: {} }, { changes: [{ ...ch, k: 'users' }] }, { changes: [{ ...ch, k: 'constructor' }] }, { changes: [{ ...ch, id: '' }] }, { changes: [null] }, { changes: Array(501).fill(ch) }, { now: 'x' }]) {
    const r = await raw(acc, o); assert.deepEqual([r.status, r.error], [400, 'bad_sync']);
  }
});

test('saati ileri giden telefonun değişikliği geleceğe yazılmaz', async () => {
  const acc = await account(), far = Date.now() + 864e5 * 400;
  await raw(acc, { now: far, changes: [{ k: 'freeze', id: '2026-12-01', at: far - 60e3, data: {} }] });
  const { rows } = await raw(acc);
  assert.ok(Math.abs(rows[0].at - (Date.now() - 60e3)) < 5000);
});

test('sunucu eski yedeğe dönünce telefonlar eksikleri yeniden gönderir', async () => {
  const acc = await account(), a = phone(acc);
  a.books.push(newBook({ id: 'e1', title: 'Eski' })); await sync(a);
  await admin.query('delete from books where user_id = $1', [acc.user.id]); await admin.query('update users set sync_epoch = gen_random_uuid() where id = $1', [acc.user.id]);
  await sync(a); const b = phone(acc); await sync(b);
  assert.equal(a.books.length, 1); assert.equal(b.books[0].title, 'Eski');
});

test('büyük defter: 3.000 kitap, 6.000 oturum', async () => {
  const acc = await account(), a = phone(acc), b = phone(acc);
  for (let i = 0; i < 3000; i++) a.books.push(newBook({ id: 'b' + i, title: 'Kitap ' + i, author: 'Yazar' }));
  for (let i = 0; i < 6000; i++) a.sessions.push({ id: 's' + i, bookId: 'b' + (i % 3000), start: 1.7e12 + i, end: 1.7e12 + i, min: 1, from: 0, to: 0 });
  const t0 = performance.now(); await sync(a); const t1 = performance.now(); await sync(b); const t2 = performance.now();
  console.log(`  gönderme ${Math.round(t1 - t0)} ms, yeni telefona alma ${Math.round(t2 - t1)} ms`); same(a, b);
});

test('beklenmeyen sunucu hatası yok', () => assert.deepEqual(logs, []));

test('oturum düzeltme ve silme öteki telefona geçer', async () => {
  const acc = await account(), A = phone(acc), B = phone(acc);
  A.sessions.push({ id: 's1', bookId: 'b', start: 1.7e12, end: 1.7e12 + 6e5, min: 10, from: 0, to: 5 }, { id: 's2', bookId: 'b', start: 1.7e12, end: 1.7e12 + 6e5, min: 10, from: 0, to: 5 });
  await sync(A); await sync(B); assert.equal(B.sessions.length, 2);
  Object.assign(A.sessions[0], { min: 25, to: 9 }); A.sessions.splice(1, 1); markDeleted(A, 'session', 's2');
  await sync(A); await sync(B);
  assert.deepEqual(B.sessions.map((s) => [s.id, s.min, s.to]), [['s1', 25, 9]]);
  same(A, B);
});

test('bir hesap sunucuyu dolduramaz: satır ve günlük bayt sınırı; silme yine çalışır', async () => {
  const acc = await account(), limiter = createLimiter(), user = { id: acc.user.id };
  const put = (id) => ({ k: 'session', id, at: Date.now(), data: { bookId: 'b', start: 1.7e12, min: 5, from: 0, to: 0 } });
  const go = createSync({ pool, limiter, maxRows: 3, maxBytes: 5000 });
  const r1 = await go(user, { epoch: null, cursor: 0, now: Date.now(), changes: ['a', 'b', 'c'].map(put) });
  assert.deepEqual(r1.rejected, []);
  const r2 = await go(user, { epoch: r1.epoch, cursor: r1.cursor, now: Date.now(), changes: [put('d')] });
  assert.deepEqual(r2.rejected, [{ k: 'session', id: 'd', why: 'full' }]);
  const r3 = await go(user, { epoch: r1.epoch, cursor: r2.cursor, now: Date.now(), changes: [{ k: 'session', id: 'a', at: Date.now(), del: true }] });
  assert.deepEqual(r3.rejected, []);
  const big = { ...put('e'), data: { ...put('e').data, extra: { x: 'x'.repeat(5000) } } };
  await assert.rejects(go(user, { epoch: r1.epoch, cursor: r3.cursor, now: Date.now(), changes: [big] }), { code: 'too_many' });
});
