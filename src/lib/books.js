// Kitap arama: önce Google Books; hata verir (kota, kesinti) ya da sonuç bulamazsa Open Library.
// İkisi de Türkçe baskılarda eksik kalabilir; elle ekleme her zaman açık kalmalı.
// Anahtarsız Google Books'un günlük kotası tüm dünyayla ortak ve sık dolar: .env'de VITE_GOOGLE_BOOKS_KEY varsa o kullanılır.
// İleride: kullanıcıların elle eklediği kitaplar ortak Türkçe veritabanına gidecek (bkz. CLAUDE.md "Yol haritası").

const GOOGLE = 'https://www.googleapis.com/books/v1/volumes';
const OPENLIB = 'https://openlibrary.org/search.json';

async function getJson(url, ms = 8000) {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), ms);
  try {
    const res = await fetch(url, { signal: ctl.signal });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    return await res.json();
  } finally { clearTimeout(timer); }
}

/** Ağdan gelen sayfa sayısı her zaman sayı olsun (HTML'e ve hesaplara olduğu gibi giriyor). */
const pageCount = (v) => Math.min(100000, Math.max(0, parseInt(v, 10) || 0));

export function normalizeVolume(v) {
  const info = v.volumeInfo || {};
  const ids = info.industryIdentifiers || [];
  const isbn = (ids.find((x) => x.type === 'ISBN_13') || ids[0] || {}).identifier || '';
  return {
    title: info.title ? info.title + (info.subtitle ? ': ' + info.subtitle : '') : '',
    author: (info.authors || []).join(', '),
    pages: pageCount(info.pageCount),
    isbn,
    cover: ((info.imageLinks || {}).thumbnail || '').replace('http:', 'https:')
  };
}

/** Open Library kaydı. Eser başlığı özgün dilde olabilir ("Snow"); istenen dildeki baskı varsa onun adı ve kapağı alınır ("Kar"). */
export function normalizeDoc(d) {
  const ed = ((d.editions || {}).docs || [])[0] || {};
  const cover = ed.cover_i || d.cover_i;
  return {
    title: String(ed.title || d.title || '').replace(/[\s.]+$/, ''),
    author: [...new Set(d.author_name || [])].slice(0, 2).join(', '),
    pages: pageCount(d.number_of_pages_median),
    isbn: (ed.isbn || []).find((x) => x.length === 13) || '',
    cover: cover > 0 ? `https://covers.openlibrary.org/b/id/${cover}-M.jpg` : '',
    subjects: d.subject || [],
    langs: ed.language || []   // bu baskının dilleri (öneride yalnız istenen dildeki baskılar)
  };
}

export async function searchOpenLibrary(query, { lang = 'tr', limit = 10, sort = '' } = {}) {
  const fields = 'key,title,author_name,number_of_pages_median,cover_i,subject,editions,editions.*';
  const j = await getJson(`${OPENLIB}?q=${encodeURIComponent(query)}&lang=${lang}&limit=${limit}${sort ? '&sort=' + sort : ''}&fields=${fields}`, 12000);
  return (j.docs || []).map(normalizeDoc).filter((b) => b.title);
}

async function searchGoogle(query) {
  const key = import.meta.env.VITE_GOOGLE_BOOKS_KEY;
  const j = await getJson(`${GOOGLE}?maxResults=10&printType=books&q=${encodeURIComponent(query)}${key ? '&key=' + encodeURIComponent(key) : ''}`);
  return (j.items || []).map(normalizeVolume).filter((b) => b.title);
}

export async function searchBooks(query, { lang } = {}) {
  const found = await searchGoogle(query).catch(() => []);
  return found.length ? found : searchOpenLibrary(query, { lang });
}

export const searchIsbn = (isbn) => searchBooks('isbn:' + String(isbn).replace(/[^0-9Xx]/g, ''));
