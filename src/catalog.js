// Ücretsiz kitaplık: paketteki kitapları (public/books/) okur. İnternet gerekmez; aynı adresten (self) gelir, CSP değişmez.
// Kitap dosyaları (<id>.book, gzip'li JSON) büyük olabilir: yalnız açılan kitap belleğe alınır, son açılan tutulur.

let index = null;
let last = null;   // { id, book }

const url = (f) => new URL('books/' + f, document.baseURI).href;

/** Katalog listesi (kitapların meta bilgisi, metinleri yok). */
export async function loadIndex() {
  if (index) return index;
  const r = await fetch(url('index.json'));
  if (!r.ok) throw new Error('catalog ' + r.status);
  const j = await r.json();
  index = (j.books || []).filter((b) => b && typeof b.id === 'string' && /^[a-z0-9-]+$/.test(b.id) && typeof b.title === 'string');
  return index;
}

export const indexNow = () => index;
export const metaOf = (id) => (index || []).find((b) => b.id === id) || null;

/** Kitap dosyaları gzip'li (scripts/catalog/build.mjs). iOS 16.4+ / Android WebView 80+ açar; eskisinde hata → "açılamadı". */
async function gunzip(buf) {
  if (typeof DecompressionStream === 'undefined') throw new Error('no DecompressionStream');
  const stream = new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'));
  return new Response(stream).text();
}

/** Bir kitabın metni: { ch: [{ t, p: [string | { n, a?, t }] }] } */
export async function loadBook(id) {
  if (last && last.id === id) return last.book;
  if (!/^[a-z0-9-]+$/.test(id)) throw new Error('bad id');
  const r = await fetch(url(id + '.book'));
  if (!r.ok) throw new Error('book ' + r.status);
  const book = JSON.parse(await gunzip(await r.arrayBuffer()));
  if (!Array.isArray(book.ch) || !book.ch.length) throw new Error('empty book');
  last = { id, book };
  return book;
}
