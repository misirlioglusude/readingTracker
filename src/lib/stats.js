// Okuma istatistikleri. Hepsi saf fonksiyon: state alır, sayı döner. Testleri: tests/stats.test.js
import { dkey, addDays, fromKey, dayStart } from './dates.js';

/** Oturumdaki sayfa ilerlemesi; eski kayıtlarda from/to olmayabilir (NaN üretmesin). */
export const pagesOf = (s) => Math.max(0, (+s.to || 0) - (+s.from || 0));

/** Gün anahtarı → { min, pg } */
export function byDay(sessions) {
  const m = {};
  for (const s of sessions) {
    const k = dkey(s.start);
    m[k] = m[k] || { min: 0, pg: 0 };
    m[k].min += +s.min || 0;
    m[k].pg += pagesOf(s);
  }
  return m;
}

/** O gün seriyi sürdürüyor mu: okuma var ya da seri koruyucu kullanılmış. */
const counts = (m, freezes, k) => (m[k] && m[k].min > 0) || freezes.includes(k);

function runFrom(m, freezes, end) {
  let n = 0;
  let d = dayStart(end);
  while (counts(m, freezes, dkey(d))) { n++; d = addDays(d, -1); }
  return n;
}

/**
 * Güncel seri. Bugün henüz okunmadıysa seri dünden sayılır (gün bitmeden bozulmaz).
 * Seri koruyucu kullanılan günler okunmuş sayılır.
 */
export function streak(m, freezes = [], now = new Date()) {
  if (counts(m, freezes, dkey(now))) return runFrom(m, freezes, now);
  return runFrom(m, freezes, addDays(now, -1));
}

export function bestStreak(m, freezes = []) {
  const ks = [...new Set([...Object.keys(m).filter((k) => m[k].min > 0), ...freezes])].sort();
  let best = 0, cur = 0, prev = null;
  for (const k of ks) {
    const d = fromKey(k);
    cur = prev && Math.round((d - prev) / 864e5) === 1 ? cur + 1 : 1;
    best = Math.max(best, cur);
    prev = d;
  }
  return best;
}

/** Bugün okunmadıysa ve dün okunduysa seri "tehlikede". */
export function streakAtRisk(m, freezes = [], now = new Date()) {
  return !counts(m, freezes, dkey(now)) && streak(m, freezes, now) > 0;
}

/** Son 14 günde bu kitap için günlük ortalama sayfa. */
export function pace(sessions, bookId, now = Date.now()) {
  const since = now - 14 * 864e5;
  let pg = 0;
  for (const s of sessions) if (s.bookId === bookId && s.start > since) pg += pagesOf(s);
  return pg / 14;
}

export function etaDays(book, sessions, now) {
  if (!book.pages) return null;
  const p = pace(sessions, book.id, now);
  if (p <= 0) return null;
  return Math.max(1, Math.ceil((book.pages - book.page) / p));
}

/** Sayfa/dakika ortalaması (sayfa bilgisi olan oturumlardan). */
export function speed(sessions) {
  let pg = 0, mn = 0;
  for (const s of sessions) {
    const d = pagesOf(s);
    // Dakikada 5 sayfadan hızlısı gerçek dışı (oturum sonunda sayfa toplu güncellenmiş): hesaba katma.
    if (d > 0 && s.min > 0 && d / s.min <= 5) { pg += d; mn += s.min; }
  }
  return mn ? pg / mn : 0;
}

export function finishedIn(books, year) {
  return books.filter((b) => b.status === 'done' && b.finished && new Date(b.finished).getFullYear() === year);
}

/** Bitirilen kitapları yıllara göre say (Goodreads geçmişi dahil). */
export function finishedByYear(books) {
  const y = {};
  for (const b of books) if (b.status === 'done' && b.finished) {
    const k = new Date(b.finished).getFullYear();
    y[k] = (y[k] || 0) + 1;
  }
  return y;
}

/** Bir ayın özeti: paylaşım kartı ve ay sonu özeti için. */
export function monthSummary(state, year, month) {
  const ss = state.sessions.filter((s) => { const d = new Date(s.start); return d.getFullYear() === year && d.getMonth() === month; });
  const minutes = ss.reduce((a, s) => a + s.min, 0);
  const pages = ss.reduce((a, s) => a + pagesOf(s), 0);
  const days = new Set(ss.map((s) => dkey(s.start))).size;
  const done = state.books.filter((b) => b.finished && new Date(b.finished).getFullYear() === year && new Date(b.finished).getMonth() === month);
  return { minutes, pages, days, books: done };
}

/* ---------- geçen ayla karşılaştırma ---------- */

/**
 * Son tamamlanmış ay ile ondan önceki ay. Değişim yalnız İKİ ayda da okuma (dakika) varsa verilir;
 * yoksa (ilk ay, ya da aylardan birinde hiç okuma yok) yalnız o ayın sayıları.
 * @returns {{year, month, prevYear, prevMonth, cur:{minutes,pages,books}, prev:object|null, delta:object|null, empty:boolean}}
 */
export function monthCompare(state, now = new Date()) {
  const c = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  const p = new Date(now.getFullYear(), now.getMonth() - 2, 1);
  const pack = (s) => ({ minutes: s.minutes, pages: s.pages, books: s.books.length });
  const cur = pack(monthSummary(state, c.getFullYear(), c.getMonth()));
  const prev = pack(monthSummary(state, p.getFullYear(), p.getMonth()));
  const comparable = cur.minutes > 0 && prev.minutes > 0;
  return {
    year: c.getFullYear(), month: c.getMonth(), prevYear: p.getFullYear(), prevMonth: p.getMonth(),
    cur, prev: comparable ? prev : null,
    delta: comparable ? { minutes: cur.minutes - prev.minutes, pages: cur.pages - prev.pages, books: cur.books - prev.books } : null,
    empty: !cur.minutes && !cur.pages && !cur.books
  };
}

/** Süre: 60 dakikadan azsa "45 dk", fazlaysa saat (en çok 1 ondalık): "12 sa", "12,5 sa". */
export function fmtDuration(min, L, locale = 'tr-TR') {
  const n = Math.abs(min);
  if (n < 60) return `${n} ${L.min}`;
  return `${new Intl.NumberFormat(locale, { maximumFractionDigits: 1 }).format(Math.round(n / 6) / 10)} ${L.hr}`;
}

const sign = (d) => (d > 0 ? '+' : d < 0 ? '−' : '±');

/**
 * Karşılaştırma satırının parçaları: [{ value, delta }] (delta yoksa null).
 * Metin hâli: "12 sa (+2 sa) · 480 sayfa (+60) · 3 kitap (−1)" ya da değişimsiz "12 sa · 480 sayfa · 3 kitap".
 * @param L { min:'dk', hr:'sa', pages:'sayfa', books:'kitap', page?:'page', book?:'book' } (tekil isteğe bağlı: İngilizce)
 */
export function monthParts(cmp, L, locale = 'tr-TR') {
  const num = (n) => new Intl.NumberFormat(locale).format(n);
  const unit = (n, one, many) => (n === 1 && one ? one : many);
  const d = cmp.delta;
  return [
    { value: fmtDuration(cmp.cur.minutes, L, locale), delta: d ? sign(d.minutes) + fmtDuration(d.minutes, L, locale) : null },
    { value: `${num(cmp.cur.pages)} ${unit(cmp.cur.pages, L.page, L.pages)}`, delta: d ? sign(d.pages) + num(Math.abs(d.pages)) : null },
    { value: `${num(cmp.cur.books)} ${unit(cmp.cur.books, L.book, L.books)}`, delta: d ? sign(d.books) + num(Math.abs(d.books)) : null }
  ];
}
export const monthLine = (cmp, L, locale) => monthParts(cmp, L, locale).map((x) => x.value + (x.delta ? ` (${x.delta})` : '')).join(' · ');

/* ---------- yıllık raf yerleşimi ---------- */

/**
 * Yıllık rafın yerleşimi. 30 kitaba kadar tek raf; fazlası en çok 4 rafa eşit bölünür (360 px'te sırt ≥ ~9 px).
 * 104'ten büyük hedeflerde her sırt birden çok kitabı temsil eder (per). Hedef aşılırsa raf büyür.
 * @returns {{ rows:number[] (raf başına sırt), slots:number, filled:number, per:number }}
 */
export function shelfLayout(goal, done, { single = 30, perRow = 26, maxRows = 4 } = {}) {
  const total = Math.max(1, goal || 1, done || 0);
  const per = Math.max(1, Math.ceil(total / (perRow * maxRows)));
  const slots = Math.ceil(total / per);
  const nRows = slots <= single ? 1 : Math.ceil(slots / perRow);
  const each = Math.ceil(slots / nRows);
  const rows = Array.from({ length: nRows }, (_, i) => Math.min(each, slots - i * each)).filter((n) => n > 0);
  return { rows, slots, filled: Math.min(slots, Math.ceil((done || 0) / per)), per };
}

/* ---------- takvimde bir gün ---------- */

/**
 * Bir günün ("YYYY-MM-DD", yerel) oturumları: başlama sırasıyla kitap, dakika, sayfa aralığı.
 * Oturum başladığı güne aittir (byDay ile aynı kural). Kitabı silinmişse deleted: true ve title, silinirken
 * oturuma yazılan ad (`bookTitle`; çok eski kayıtlarda yoksa null).
 * @returns {{ items: {id, bookId, title, deleted, min, from, to, start}[], total:number, frozen:boolean }}
 */
export function daySessions(state, key) {
  const items = state.sessions.filter((s) => dkey(s.start) === key).sort((a, b) => a.start - b.start).map((s) => {
    const b = state.books.find((x) => x.id === s.bookId);
    return { id: s.id, bookId: s.bookId, title: b ? b.title : (s.bookTitle || null), deleted: !b, min: +s.min || 0, from: +s.from || 0, to: +s.to || 0, start: s.start };
  });
  return { items, total: items.reduce((a, x) => a + x.min, 0), frozen: (state.freezes || []).includes(key) };
}

/**
 * Takvimde dokunulan günün haftası: 18 haftalık takvimin sütunuyla aynı (Pazar başlar, Cumartesi biter).
 * Her gün: anahtar, dakika, o gün okunan kitaplar (tekrarsız, okuma sırasıyla; silinen kitap deleted:true),
 * gelecekteki günler future:true (takvimde kare yok, listede dokunulmaz).
 * @returns {{ key, min, books: {title, deleted}[], future }[]} 7 gün
 */
export function weekDays(state, key, now = new Date()) {
  const d0 = fromKey(key);
  const sun = addDays(d0, -d0.getDay());
  const today = dkey(now);
  return Array.from({ length: 7 }, (_, i) => {
    const k = dkey(addDays(sun, i));
    const d = daySessions(state, k);
    const seen = new Set();
    const books = [];
    for (const x of d.items) {
      const id = x.bookId + '|' + (x.title || '');
      if (seen.has(id)) continue;
      seen.add(id);
      books.push({ title: x.title, deleted: x.deleted });
    }
    return { key: k, min: d.total, books, future: k > today };
  });
}

/**
 * Yıllık hedef temposu: bugüne kadar bitirilmesi beklenen kitap sayısına göre fark (bitirilen − beklenen).
 * Beklenen, yılın başından değil uygulamaya başlanan günden sayılır (yeni kullanıcı geride görünmesin).
 * Eksi: tempoya yetişmek için gereken kitap; artı: tempodan önde. (Yıl sonu hedefine kalan DEĞİL.)
 */
export function goalPace(doneCount, goal, installedAt, now = new Date()) {
  const y = now.getFullYear();
  const y0 = new Date(y, 0, 1).getTime(), y1 = new Date(y + 1, 0, 1).getTime();
  const from = Math.max(y0, installedAt || y0);
  const expected = Math.floor((Math.max(1, goal) * (now - from)) / (y1 - y0));
  return doneCount - expected;
}
