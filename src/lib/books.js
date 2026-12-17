// Kitap arama: Google Books. Türkçe baskılarda eksik çıkabilir; elle ekleme her zaman açık kalmalı.
// İleride: kullanıcıların elle eklediği kitaplar ortak Türkçe veritabanına gidecek (bkz. CLAUDE.md "Yol haritası").

const API = 'https://www.googleapis.com/books/v1/volumes';

export function normalizeVolume(v) {
  const info = v.volumeInfo || {};
  const ids = info.industryIdentifiers || [];
  const isbn = (ids.find((x) => x.type === 'ISBN_13') || ids[0] || {}).identifier || '';
  return {
    title: info.title ? info.title + (info.subtitle ? ': ' + info.subtitle : '') : '',
    author: (info.authors || []).join(', '),
    pages: info.pageCount || 0,
    isbn,
    cover: ((info.imageLinks || {}).thumbnail || '').replace('http:', 'https:')
  };
}

export async function searchBooks(query, { lang } = {}) {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), 8000);
  try {
    const url = `${API}?maxResults=10&printType=books&q=${encodeURIComponent(query)}${lang ? '&langRestrict=' + lang : ''}`;
    const res = await fetch(url, { signal: ctl.signal });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const j = await res.json();
    return (j.items || []).map(normalizeVolume).filter((b) => b.title);
  } finally {
    clearTimeout(timer);
  }
}

export const searchIsbn = (isbn) => searchBooks('isbn:' + String(isbn).replace(/[^0-9Xx]/g, ''));
