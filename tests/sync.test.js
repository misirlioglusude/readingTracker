import { describe, it, expect } from 'vitest';
import { newSync, noteChanges, markDeleted, applyPull, nextBatch, ack, restoreMissing, rejoin, pending, rowsOf } from '../src/lib/sync.js';
import { removeBook, newBook } from '../src/lib/library.js';
import { S as live, reset, replace, undoRestore, backupJson, save, migrate } from '../src/store.js';

/* ---------- sahte sunucu ve telefonlar: gerçek sunucuyla aynı kural (imleç güncel değilse önce al, sonra gönder) ---------- */
let T = 1000;
const tick = () => ++T;
function server() {
  const rows = new Map(); let rev = 0;
  return {
    rows, live: (k) => [...rows.values()].filter((r) => r.k === k && !r.del),
    call(cursor, changes) {
      if (cursor < rev) return { applied: false, cursor: rev, rows: JSON.parse(JSON.stringify([...rows.values()].filter((r) => r.rev > cursor))) };
      if (changes.length) { rev++; for (const c of changes) rows.set(`${c.k}:${c.id}`, JSON.parse(JSON.stringify({ ...c, rev }))); }
      return { applied: true, cursor: rev };
    }
  };
}
const phone = (o = {}) => ({ lang: 'tr', goalMin: 20, yearGoal: 24, theme: 'auto', remind: { on: false, time: '21:30' }, books: [], sessions: [], freezes: [], freezeUse: {},
  timer: { bookId: null, startedAt: 0, accum: 0, running: false, firstStartedAt: 0 }, current: null, sync: newSync({ token: 't', user: { id: 'u', email: 'a@b.co' } }), ...o });
const edit = (S, fn) => { tick(); fn(S); noteChanges(S, T); };
function sync(S, srv) {
  for (let i = 0; i < 50; i++) {
    tick(); noteChanges(S, T); restoreMissing(S); noteChanges(S, T);
    const batch = nextBatch(S), r = srv.call(S.sync.cursor, batch);
    if (r.applied) { ack(S, batch, [], T); S.sync.cursor = r.cursor; if (!batch.length) return; }
    else { applyPull(S, r.rows, T); S.sync.cursor = r.cursor; }
  }
  throw new Error('eşitleme durulmadı');
}
const settle = (srv, ...ps) => { for (let i = 0; i < 3; i++) for (const p of ps) sync(p, srv); };
const plain = (S) => { const m = [...rowsOf(S)].sort(); return m; };
const addB = (S, id, title = 'Kar', o = {}) => edit(S, () => S.books.push({ ...newBook({ id, title, author: 'Orhan Pamuk', pages: 400, status: 'reading' }, T), ...o }));
const B = (S, id) => S.books.find((b) => b.id === id);
/** Aynı hesaba bağlı, aynı kitabı gören iki telefon. */
function pair() {
  const srv = server(), a = phone(), b = phone();
  addB(a, 'k'); edit(a, () => { B(a, 'k').quotes.push({ id: 'q', text: 'Bir alıntı', page: '3', at: T }); a.sessions.push({ id: 's', bookId: 'k', start: T, end: T + 6e5, min: 10, from: 0, to: 12 }); });
  settle(srv, a, b);
  return { srv, a, b };
}

describe('iki telefon', () => {
  it('bir telefondaki her şey ötekine aynen gelir', () => {
    const { a, b } = pair();
    expect(b.books[0]).toEqual(a.books[0]); expect(b.sessions).toEqual(a.sessions);
    expect(pending(a)).toBe(0); expect(pending(b)).toBe(0);
  });
  it('aynı kitapta farklı alanlar değiştiyse ikisi de kalır', () => {
    const { srv, a, b } = pair();
    edit(a, () => { B(a, 'k').page = 90; }); edit(b, () => { B(b, 'k').rating = 5; });
    settle(srv, a, b);
    for (const p of [a, b]) expect(B(p, 'k')).toMatchObject({ page: 90, rating: 5 });
  });
  it('aynı alan değiştiyse, hangisi önce eşitlenirse eşitlensin son değişen geçer', () => {
    for (const order of [0, 1]) {
      const { srv, a, b } = pair();
      edit(a, () => { B(a, 'k').page = 50; }); edit(b, () => { B(b, 'k').page = 70; });
      settle(srv, ...(order ? [a, b] : [b, a]));
      expect([B(a, 'k').page, B(b, 'k').page]).toEqual([70, 70]);
    }
  });
  it('"bitti" eski sayfa bilgisiyle karışmaz', () => {
    const { srv, a, b } = pair();
    edit(b, () => { B(b, 'k').page = 120; }); edit(a, () => Object.assign(B(a, 'k'), { status: 'done', page: 400, finished: T }));
    settle(srv, b, a);
    expect(B(b, 'k')).toMatchObject({ status: 'done', page: 400 }); expect(B(b, 'k').finished).toBe(B(a, 'k').finished);
  });
  it('iki telefondaki oturumlar toplanır', () => {
    const { srv, a, b } = pair();
    for (const [p, id] of [[a, 's1'], [b, 's2']]) edit(p, () => p.sessions.push({ id, bookId: 'k', start: T, end: T, min: 5, from: 0, to: 0 }));
    settle(srv, a, b);
    for (const p of [a, b]) expect(p.sessions.map((s) => s.id).sort()).toEqual(['s', 's1', 's2']);
  });
  it('seri koruyucu günü gelince aylık hak da düşer', () => {
    const { srv, a, b } = pair();
    edit(a, () => { a.freezes.push('2026-12-08'); a.freezeUse['2026-12'] = 1; }); settle(srv, a, b);
    expect(b.freezes).toEqual(['2026-12-08']); expect(b.freezeUse['2026-12']).toBe(1);
  });
});

describe('silme', () => {
  const del = (p, id = 'k') => edit(p, () => { removeBook(p, id); markDeleted(p, 'book', id, T); });
  it('silinen kitap öteki telefondan da gider, okuma geçmişi adıyla kalır', () => {
    const { srv, a, b } = pair(); del(a); settle(srv, a, b);
    expect(b.books).toEqual([]); expect(b.sessions[0]).toMatchObject({ id: 's', bookTitle: 'Kar' });
    expect(srv.live('book')).toEqual([]); expect(srv.live('quote')).toEqual([]); expect(pending(a)).toBe(0);
  });
  it('silinen alıntı gider, kitap kalır', () => {
    const { srv, a, b } = pair();
    edit(a, () => { B(a, 'k').quotes = []; markDeleted(a, 'quote', 'q', T); }); settle(srv, a, b);
    expect(B(b, 'k').quotes).toEqual([]);
  });
  it('silmeden SONRA öteki telefonda eklenen alıntı, kitabı ve bütün alıntılarını geri getirir', () => {
    for (const order of [0, 1]) {
      const { srv, a, b } = pair();
      del(a); edit(b, () => B(b, 'k').quotes.push({ id: 'q2', text: 'Yeni', page: '', at: T }));
      settle(srv, ...(order ? [a, b] : [b, a]));
      for (const p of [a, b]) { expect(B(p, 'k').quotes.map((q) => q.id).sort()).toEqual(['q', 'q2']); expect(p.sessions[0].bookTitle).toBeUndefined(); }
    }
  });
  it('silmeden ÖNCE yapılan değişiklik silmeyi durdurmaz', () => {
    for (const order of [0, 1]) {
      const { srv, a, b } = pair();
      edit(b, () => { B(b, 'k').page = 33; }); del(a);
      settle(srv, ...(order ? [a, b] : [b, a]));
      expect([a.books.length, b.books.length]).toEqual([0, 0]);
    }
  });
  it('silmeden SONRA yapılan değişiklik kitabı yaşatır', () => {
    for (const order of [0, 1]) {
      const { srv, a, b } = pair();
      del(a); edit(b, () => { B(b, 'k').page = 33; });
      settle(srv, ...(order ? [a, b] : [b, a]));
      for (const p of [a, b]) { expect(B(p, 'k').page).toBe(33); expect(B(p, 'k').quotes).toHaveLength(1); }
    }
  });
  it('o an sayaç çalışan kitap altından çekilmez', () => {
    const { srv, a, b } = pair();
    b.timer = { bookId: 'k', startedAt: T, accum: 0, running: true, firstStartedAt: T };
    del(a); settle(srv, a, b);
    expect(B(b, 'k')).toBeTruthy(); expect(B(a, 'k')).toBeTruthy(); expect(b.timer.bookId).toBe('k');
  });
});

describe('ilk giriş', () => {
  it('aynı kitap iki telefonda ayrı eklenmişse tek olur; oturum, alıntı ve sayaç onu izler, bilgi kaybolmaz', () => {
    const srv = server(), a = phone(), b = phone();
    addB(a, 'a1', 'Kürk Mantolu Madonna', { rating: 4, page: 50 });
    addB(b, 'b1', 'KÜRK MANTOLU MADONNA', { status: 'done', page: 160, pages: 160, finished: 77, isbn: '978' });
    edit(b, () => { B(b, 'b1').quotes.push({ id: 'qb', text: 'x', page: '', at: T }); b.sessions.push({ id: 'sb', bookId: 'b1', start: T, end: T, min: 5, from: 0, to: 0 }); b.timer = { bookId: 'b1', startedAt: T, accum: 0, running: true }; b.current = 'b1'; });
    settle(srv, a, b);
    for (const p of [a, b]) {
      expect(p.books).toHaveLength(1);
      expect(p.books[0]).toMatchObject({ id: 'a1', rating: 4, status: 'done', finished: 77, isbn: '978' });
      expect(p.books[0].quotes).toHaveLength(1); expect(p.sessions[0].bookId).toBe('a1');
    }
    expect(b.timer.bookId).toBe('a1'); expect(b.current).toBe('a1'); expect(srv.live('book')).toHaveLength(1);
  });
  it('yazarı farklı aynı adlı kitaplar birleşmez', () => {
    const srv = server(), a = phone(), b = phone();
    addB(a, 'a1', 'Seçme Şiirler', { author: 'Nâzım Hikmet' }); addB(b, 'b1', 'Seçme Şiirler', { author: 'Cemal Süreya' });
    settle(srv, a, b); expect(a.books).toHaveLength(2);
  });
  it('yeni telefonda hesaptaki ayarlar geçerli olur; hatırlatma kendiliğinden açılmaz', () => {
    const srv = server(), a = phone(), b = phone();
    edit(a, () => { a.goalMin = 45; a.remind = { on: true, time: '08:00' }; }); settle(srv, a, b);
    expect(b.goalMin).toBe(45); expect(b.remind).toEqual({ on: false, time: '08:00' });
  });
});

describe('kaza hesabı boşaltamaz', () => {
  it('kaydı bozulup boş açılan telefon, hesaptaki defteri ve ayarları geri alır; silme göndermez', () => {
    const { srv, a, b } = pair(); edit(a, () => { a.goalMin = 35; }); settle(srv, a, b);
    const want = plain(b);
    Object.assign(b, { ...phone(), sync: b.sync }); settle(srv, b, a);
    expect(plain(b)).toEqual(want); expect(plain(a)).toEqual(want);
  });
  it('sunucu yedekten eski hâline dönmüşse telefonlar eksikleri yeniden gönderir', () => {
    const { a, b } = pair(); const yeni = server();
    for (const p of [a, b]) rejoin(p, 'e2'); settle(yeni, a, b);
    expect(yeni.live('book')).toHaveLength(1); expect(a.books).toHaveLength(1); expect(plain(a)).toEqual(plain(b));
  });
  it('yanıtı kaybolan gönderim tekrarlanınca çift kayıt olmaz', () => {
    const srv = server(), a = phone(); addB(a, 'k');
    srv.call(0, nextBatch(a)); sync(a, srv);
    expect(srv.live('book')).toHaveLength(1); expect(a.books).toHaveLength(1); expect(pending(a)).toBe(0);
  });
  it('sunucunun yazamadığı satır telefonda kalır, değişince yeniden denenir', () => {
    const a = phone(); addB(a, 'k'); const batch = nextBatch(a);
    ack(a, batch, [{ k: 'book', id: 'k' }]);
    expect(nextBatch(a)).toEqual([]); expect(B(a, 'k')).toBeTruthy();
    edit(a, () => { B(a, 'k').page = 2; }); expect(nextBatch(a)).toHaveLength(1);
  });
});

it('rastgele 300 senaryo: sonunda üç telefon ve sunucu aynı, hiçbir oturum kaybolmaz', () => {
  let seed = 7; const rnd = (n) => { seed = (seed * 1103515245 + 12345) % 2147483648; return Math.floor(seed / 65536) % n; };
  for (let run = 0; run < 300; run++) {
    const srv = server(), ps = [phone(), phone(), phone()]; const sess = new Set(); let n = 0;
    for (let i = 0; i < 25; i++) {
      const p = ps[rnd(3)], b = p.books[rnd(p.books.length || 1)], id = 'x' + run + '_' + n++;
      switch (rnd(8)) {
        case 0: addB(p, id, 'Kitap ' + rnd(5)); break;
        case 1: if (b) edit(p, () => { b.page = rnd(400); }); break;
        case 2: if (b) edit(p, () => b.quotes.push({ id, text: 'söz ' + rnd(4), page: '', at: T })); break;
        case 3: if (b) { sess.add(id); edit(p, () => p.sessions.push({ id, bookId: b.id, start: T, end: T, min: 1, from: 0, to: 0 })); } break;
        case 4: if (b) edit(p, () => { removeBook(p, b.id); markDeleted(p, 'book', b.id, T); }); break;
        case 5: if (b && b.quotes[0]) edit(p, () => { const q = b.quotes.shift(); markDeleted(p, 'quote', q.id, T); }); break;
        case 6: if (b) edit(p, () => { b.rating = rnd(6); }); break;
        default: sync(p, srv);
      }
    }
    settle(srv, ...ps);
    const first = plain(ps[0]);
    for (const p of ps) { expect(plain(p)).toEqual(first); expect(pending(p)).toBe(0); expect(new Set(p.books.map((b) => b.id)).size).toBe(p.books.length); expect(new Set(p.sessions.map((s) => s.id))).toEqual(sess); }
    expect(srv.live('book').length).toBe(ps[0].books.length);
    expect(srv.live('quote').length).toBe(ps[0].books.reduce((a, b) => a + b.quotes.length, 0));
  }
});

describe('depo ile birlikte', () => {
  it('yedek dosyasına oturum anahtarı girmez; geri yükleme ve geri alma hesabı koparmaz, hesapta olanı silmez', () => {
    reset(); live.books.push(newBook({ id: 'k', title: 'Kar' })); live.sync = newSync({ token: 'gizli', user: { id: 'u', email: 'a@b.co' } }); save();
    ack(live, nextBatch(live));
    expect(backupJson()).not.toContain('gizli');
    replace({ books: [{ id: 'z', title: 'Eski' }] });
    expect(live.sync.token).toBe('gizli'); expect(nextBatch(live).some((c) => c.del)).toBe(false);
    restoreMissing(live); expect(live.books.map((b) => b.id).sort()).toEqual(['k', 'z']);
    undoRestore(); expect(live.sync.token).toBe('gizli');
    reset(); expect(live.sync).toBe(null);
  });
  it('bozuk eşitleme kaydı defteri bozmaz', () => { expect(migrate({ books: [], sync: { userId: 'u' } }).sync).toBe(null); });
  it('10.000 satırda kayıt hızlı', () => {
    const S = phone(); for (let i = 0; i < 2000; i++) S.books.push(newBook({ id: 'b' + i, title: 'Kitap ' + i, author: 'Yazar' })); for (let i = 0; i < 8000; i++) S.sessions.push({ id: 's' + i, bookId: 'b1', start: i, end: i, min: 1, from: 0, to: 0 });
    noteChanges(S); ack(S, nextBatch(S, 1e9, 1e9));
    const t0 = performance.now(); for (let i = 0; i < 5; i++) noteChanges(S); const t = (performance.now() - t0) / 5;
    console.log('noteChanges 10.000 satır:', t.toFixed(1), 'ms'); expect(t).toBeLessThan(150);
  });
});
