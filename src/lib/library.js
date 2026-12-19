// Kitaplık: arama ve sıralama. Saf fonksiyonlar; testleri tests/library.test.js

/**
 * Arama için katlama: büyük/küçük harf ve Türkçe karakter farkı yok.
 * "Işık", "IŞIK", "ışık", "isik" → "isik"; "İstanbul" → "istanbul"; "Çalıkuşu" → "calikusu".
 */
export function fold(s) {
  return String(s || '')
    .toLocaleLowerCase('tr').replace(/ı/g, 'i')
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
}

/** Kitap adı ya da yazarda geçen kitaplar. Sorgudaki her kelime (sırası önemsiz) adda ya da yazarda geçmeli. */
export function searchLibrary(books, query) {
  const words = fold(query).split(' ').filter(Boolean);
  if (!words.length) return books;
  return books.filter((b) => {
    const hay = ' ' + fold(b.title) + ' ' + fold(b.author) + ' ';
    return words.every((w) => hay.includes(w));
  });
}

/** Yeni kitap kaydı (elle, aramadan ya da öneriden); tek biçim. */
export function newBook({ id, title, author = '', pages = 0, status = 'tbr', isbn = '', cover = '' }, now = Date.now()) {
  const done = status === 'done';
  return { id, title, author, pages, status, page: done ? pages : 0, isbn, cover, rating: 0, quotes: [], added: now, finished: done ? now : null };
}

export const SORTS = ['recent', 'title', 'author', 'progress'];

/** Okuma ilerlemesi 0–1. Bitmiş kitap 1; sayfa sayısı bilinmeyen kitap -1 (en sona). */
export function progressOf(b) {
  if (b.status === 'done') return 1;
  if (!b.pages) return -1;
  return Math.min(1, Math.max(0, (b.page || 0) / b.pages));
}

/**
 * Sıralama (yeni dizi döner):
 *  recent   son eklenen önce
 *  title    kitap adı A→Z (dile göre harf sırası: Türkçede C, Ç, … O, Ö)
 *  author   yazar A→Z, sonra kitap adı; yazarı boş olanlar en sonda
 *  progress okuma ilerlemesi çoktan aza; sayfa sayısı bilinmeyenler en sonda
 */
export function sortLibrary(books, key, locale = 'tr') {
  const col = new Intl.Collator(locale, { sensitivity: 'base', numeric: true });
  const byTitle = (a, b) => col.compare(a.title || '', b.title || '');
  const cmp = {
    recent: (a, b) => (b.added || 0) - (a.added || 0) || byTitle(a, b),
    title: byTitle,
    author: (a, b) => (!a.author - !b.author) || col.compare(a.author || '', b.author || '') || byTitle(a, b),
    progress: (a, b) => progressOf(b) - progressOf(a) || byTitle(a, b)
  }[SORTS.includes(key) ? key : 'recent'];
  return [...books].sort(cmp);
}

/**
 * Kitabı kitaplıktan siler; okuma geçmişi KORUNUR. Kitabın oturumları silinmez (seri, takvim ve istatistiklerde
 * sayılmaya devam eder) ve kitabın adı her oturuma `bookTitle` olarak yazılır (takvimde "Ad (silinmiş kitap)").
 * Geriye uyumlu: `bookTitle` yalnız silinen kitapların oturumlarında bulunur; eski kayıtlarda yoksa "Silinmiş kitap".
 * @returns silinen kitap ya da null
 */
export function removeBook(state, id) {
  const b = state.books.find((x) => x.id === id);
  if (!b) return null;
  for (const s of state.sessions) if (s.bookId === id && !s.bookTitle) s.bookTitle = b.title;
  state.books = state.books.filter((x) => x.id !== id);
  return b;
}

/**
 * Kitap silme onayındaki cümleler (i18n anahtarı + değişkenler), sırasıyla. Bitirilmiş kitapta ayrıca bitirilen kitap
 * sayılarından ve yıllık raftan da çıkacağı söylenir (bitiş bilgisi saklanmaz; bkz. CLAUDE.md "Kitap silinince").
 * @returns {{ lead: [string, object][], keep: [string, object][] }}
 */
export function deleteBookNotes(book, nSessions) {
  const lead = [['delBookLead', { t: book.title }]];
  if (book.status === 'done') lead.push(['delBookFinished', {}]);
  return { lead, keep: [['delBookKeep', {}], ['delBookKeepSub', { n: nSessions }]] };
}
