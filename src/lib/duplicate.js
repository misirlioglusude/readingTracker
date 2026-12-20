// Kitaplıkta aynı kitap var mı? Saf: tests/duplicate.test.js. Kural Goodreads aktarımıyla aynı: ISBN ya da ad + yazar.
import { normKey, isbnKey } from './goodreads.js';

export function findSame(books, { title, author = '', isbn = '' }) {
  const i = isbnKey(isbn), n = normKey(title), a = normKey(author);
  return books.find((b) => (i && isbnKey(b.isbn) === i) || (n && normKey(b.title) === n && (!a || !normKey(b.author) || normKey(b.author) === a))) || null;
}
