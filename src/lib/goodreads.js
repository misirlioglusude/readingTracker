// Goodreads "Export Library" CSV dosyasını Sayfa kitaplarına çevirir. ÜCRETSİZ özellik (bkz. CLAUDE.md).
import { parseCSV } from './csv.js';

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

export function isGoodreadsCSV(txt) {
  const first = String(txt).replace(/^﻿/, '').split(/\r?\n/, 1)[0] || '';
  return first.includes('Exclusive Shelf') && first.includes('Title');
}

/**
 * Seçilen dosya ne? Goodreads rehberinde yanlış dosyaya açık hata vermek için.
 * @returns 'goodreads' | 'backup' (Sayfa JSON yedeği) | 'other'
 */
export function detectImportFile(txt) {
  const s = String(txt || '').replace(/^\uFEFF/, '').trim();
  if (s.startsWith('{')) {
    try { const j = JSON.parse(s); if (j && Array.isArray(j.books)) return 'backup'; } catch (e) { /* JSON değil */ }
    return 'other';
  }
  return isGoodreadsCSV(s) ? 'goodreads' : 'other';
}

/**
 * Aktarım planı ve özeti. Var olan (ya da dosyada ikinci kez geçen) başlıklar atlanır; büyük/küçük harf ve boşluk önemsiz.
 * @param {string} txt CSV metni
 * @param {string[]} haveTitles kitaplıktaki başlıklar
 * @returns {{books:object[], added:number, existing:number, counts:{done:number, reading:number, tbr:number}}}
 */
export function planGoodreadsImport(txt, haveTitles = [], uid) {
  const norm = (x) => String(x).trim().toLocaleLowerCase('tr');
  const have = new Set(haveTitles.map(norm));
  let existing = 0;
  const books = importGoodreads(txt, (title) => {
    const k = norm(title);
    if (have.has(k)) { existing++; return true; }
    have.add(k);
    return false;
  }, uid);
  const counts = { done: 0, reading: 0, tbr: 0 };
  for (const b of books) counts[b.status] = (counts[b.status] || 0) + 1;
  return { books, added: books.length, existing, counts };
}

/**
 * @param {string} txt CSV metni
 * @param {(title:string)=>boolean} exists zaten kitaplıkta olanları atlamak için
 * @param {()=>string} uid kimlik üretici
 */
export function importGoodreads(txt, exists = () => false, uid = () => Math.random().toString(36).slice(2)) {
  const rows = parseCSV(txt);
  if (!rows.length) return [];
  const head = rows.shift().map((h) => h.trim());
  const ix = (n) => head.indexOf(n);
  const out = [];
  for (const r of rows) {
    const g = (k) => clean(r[ix(k)]);
    const title = g('Title');
    if (!title || exists(title)) continue;
    const status = SHELF[g('Exclusive Shelf')] || 'tbr';
    const pages = parseInt(g('Number of Pages'), 10) || 0;
    const read = parseDate(g('Date Read'));
    const added = parseDate(g('Date Added')) || Date.now();
    out.push({
      id: uid(), title, author: g('Author'), pages, status,
      page: status === 'done' ? pages : 0,
      isbn: g('ISBN13') || g('ISBN'), cover: '',
      rating: parseInt(g('My Rating'), 10) || 0,
      quotes: [], added,
      finished: status === 'done' ? (read || added) : null,
      source: 'goodreads'
    });
  }
  return out;
}
