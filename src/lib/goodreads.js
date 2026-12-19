// Goodreads "Export Library" CSV dosyasını Sayfa kitaplarına çevirir. ÜCRETSİZ özellik (bkz. CLAUDE.md).
// Testleri: tests/goodreads.test.js
import { parseCSV, csvComplete } from './csv.js';

const SHELF = { read: 'done', 'currently-reading': 'reading', 'to-read': 'tbr' };

/** Goodreads ISBN alanları ="0441013597" biçiminde gelir. */
const clean = (v) => String(v || '').replace(/^="?/, '').replace(/"$/, '').trim();

function parseDate(s) {
  s = clean(s);
  if (!s) return null;
  const m = s.match(/^(\d{4})[/-](\d{1,2})[/-](\d{1,2})$/);
  if (m) return new Date(+m[1], +m[2] - 1, +m[3], 12).getTime();
  const t = Date.parse(s);
  return Number.isNaN(t) ? null : t;
}

const stripBom = (txt) => String(txt || '').replace(/^\uFEFF/, '');

/** Başlık satırının sütun adları (tırnaklı başlıklar da doğru okunur). */
function headerOf(txt) {
  const line = stripBom(txt).split(/\r?\n/, 1)[0] || '';
  return (parseCSV(line)[0] || []).map((h) => h.trim());
}

/** Goodreads dışa aktarımı mı: "Title" ve "Exclusive Shelf" sütunları (birebir) olmalı. */
export function isGoodreadsCSV(txt) {
  const h = headerOf(txt);
  return h.includes('Title') && h.includes('Exclusive Shelf');
}

/**
 * Seçilen dosya ne? Goodreads rehberinde yanlış dosyaya açık hata vermek için.
 * @returns 'goodreads' | 'broken' (Goodreads ama yarım/bozuk: kapanmayan tırnak) | 'backup' (Sayfa JSON yedeği) | 'other'
 */
export function detectImportFile(txt) {
  const s = stripBom(txt).trim();
  if (s.startsWith('{')) {
    try { const j = JSON.parse(s); if (j && Array.isArray(j.books)) return 'backup'; } catch (e) { /* JSON değil */ }
    return 'other';
  }
  if (!isGoodreadsCSV(s)) return 'other';
  return csvComplete(s) ? 'goodreads' : 'broken';
}

/**
 * Eşleştirme anahtarı: büyük/küçük harf (Türkçe İ/ı dahil), aksan, noktalama ve Goodreads seri eki "(Dune, #1)" önemsiz.
 * "INTO THE WILD" = "Into the Wild", "Kürk Mantolu Madonna" = "KÜRK MANTOLU MADONNA".
 */
export function normKey(s) {
  return String(s || '')
    .replace(/\s*\([^)]*#\s*[\d.]+\)\s*$/, '')   // seri eki
    .toLocaleLowerCase('tr').replace(/ı/g, 'i')  // "I" Türkçede ı olur; İngilizce başlıklar için i'ye eşitle
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
}

export const isbnKey = (v) => String(v || '').replace(/[^0-9Xx]/g, '').toUpperCase();

/** Kitaplıktaki kitaplar için tekrar denetimi: aynı ISBN ya da aynı başlık + (aynı yazar veya yazarı boş). */
function dupIndex(books) {
  const isbns = new Set();
  const byTitle = new Map();   // başlık → yazar anahtarları
  const add = (b) => {
    const i = isbnKey(b.isbn);
    if (i) isbns.add(i);
    const t = normKey(b.title);
    if (!byTitle.has(t)) byTitle.set(t, []);
    byTitle.get(t).push(normKey(b.author));
  };
  const has = (b) => {
    const i = isbnKey(b.isbn);
    if (i && isbns.has(i)) return true;
    const as = byTitle.get(normKey(b.title));
    if (!as) return false;
    const a = normKey(b.author);
    return as.some((x) => !x || !a || x === a);
  };
  books.forEach(add);
  return { add, has };
}

/**
 * Aktarım planı ve özeti. Kitaplıkta zaten olan (ya da dosyada ikinci kez geçen) kitaplar atlanır.
 * @param {string} txt CSV metni
 * @param {Array<{title:string, author?:string, isbn?:string}|string>} have kitaplıktaki kitaplar (ya da yalnız başlıklar)
 * @returns {{books:object[], added:number, existing:number, skipped:number, counts:{done:number, reading:number, tbr:number}}}
 *   skipped: kayık (başlıktan fazla hücreli) satırlar; verisi yanlış sütunlara düştüğü için aktarılmaz
 */
export function planGoodreadsImport(txt, have = [], uid) {
  const idx = dupIndex(have.map((b) => (typeof b === 'string' ? { title: b } : b)));
  let existing = 0;
  const skipped = { n: 0 };
  const books = importGoodreads(txt, (b) => {
    if (idx.has(b)) { existing++; return true; }
    idx.add(b);
    return false;
  }, uid, skipped);
  const counts = { done: 0, reading: 0, tbr: 0 };
  for (const b of books) counts[b.status] = (counts[b.status] || 0) + 1;
  return { books, added: books.length, existing, skipped: skipped.n, counts };
}

/**
 * @param {string} txt CSV metni
 * @param {(book:{title:string, author:string, isbn:string})=>boolean} exists true dönerse kitap atlanır
 * @param {()=>string} uid kimlik üretici
 * @param {{n:number}} [skipped] kayık satır sayacı
 */
export function importGoodreads(txt, exists = () => false, uid = () => Math.random().toString(36).slice(2), skipped = { n: 0 }) {
  const rows = parseCSV(stripBom(txt));
  if (!rows.length) return [];
  const head = rows.shift().map((h) => h.trim());
  const col = {};
  for (const k of ['Title', 'Author', 'ISBN', 'ISBN13', 'My Rating', 'Number of Pages', 'Date Read', 'Date Added', 'Exclusive Shelf']) col[k] = head.indexOf(k);
  const out = [];
  for (const r of rows) {
    // Tırnaksız virgül (elle düzenlenmiş dosya) sütunları kaydırır: başlık "Kürk Mantolu Madonna (Seri" olur, raf tarih olur.
    if (r.length > head.length && r.slice(head.length).some((x) => x.trim())) { skipped.n++; continue; }
    const g = (k) => (col[k] < 0 ? '' : clean(r[col[k]]));
    const title = g('Title');
    if (!title) continue;
    const author = g('Author');
    const isbn = g('ISBN13') || g('ISBN');
    if (exists({ title, author, isbn })) continue;
    const status = SHELF[g('Exclusive Shelf')] || 'tbr';
    const pages = Math.max(0, parseInt(g('Number of Pages'), 10) || 0);
    const read = parseDate(g('Date Read'));
    const added = parseDate(g('Date Added')) || Date.now();
    out.push({
      id: uid(), title, author, pages, status,
      page: status === 'done' ? pages : 0,
      isbn, cover: '',
      rating: Math.min(5, Math.max(0, parseInt(g('My Rating'), 10) || 0)),
      quotes: [], added,
      finished: status === 'done' ? (read || added) : null,
      source: 'goodreads'
    });
  }
  return out;
}
