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
