// Kitap önerisi: cihazda hesaplanır. Kitaplıktan sevilen yazarlar çıkarılır, Open Library'de o yazarların başka kitapları ve
// aynı türden çok eklenen kitaplar aranır; kitaplıkta olanlar elenir. Saf fonksiyonlar; testleri tests/recommend.test.js
import { normKey } from './goodreads.js';

/** Bir kitabın zevke katkısı: yüksek puan ve bitirmek artırır, yarım bırakmak ve düşük puan azaltır. */
export function weight(b) {
  if (b.rating) return [0, -2, -1, 1, 2, 3][b.rating] || 0;
  return { done: 1.5, reading: 1.5, tbr: 1, dnf: -1 }[b.status] || 0;
}

const firstAuthor = (b) => String(b.author || '').split(',')[0].trim();

/** Sevilen yazarlar, en sevilenden: [{ name, key, score }] */
export function tasteAuthors(books, max = 4) {
  const m = new Map();
  for (const b of books) {
    const name = firstAuthor(b), key = normKey(name);
    if (!key) continue;
    const a = m.get(key) || { name, key, score: 0 };
    a.score += weight(b);
    m.set(key, a);
  }
  return [...m.values()].filter((a) => a.score > 0).sort((a, b) => b.score - a.score).slice(0, max);
}

export const canRecommend = (books) => tasteAuthors(books, 1).length > 0;

const LANG = { tr: 'tur', en: 'eng' };
const quoted = (s) => '"' + s.replace(/["\\]/g, ' ').trim() + '"';
export const authorQuery = (name, lang) => `author:${quoted(name)} language:${LANG[lang] || 'tur'}`;
export const subjectQuery = (subject, lang) => `${subject ? `subject:${quoted(subject)} ` : ''}language:${LANG[lang] || 'tur'}`;

// Tür bilgisi taşımayan konu etiketleri
const VAGUE = /^(fiction|fiction, general|general|literature|literary|novels?|roman|books?|reading.*|large type.*|accessible.*|protected.*|in library|open library.*|translations?.*|translated.*|fiction \/ (general|literary)|fiction - general)$|[:=\d]/i;

/** Yazarların kitaplarında en çok geçen, anlamlı konu; yoksa ''. */
export function topSubject(lists) {
  const n = new Map();
  for (const l of lists) for (const b of l) for (const s of new Set(b.subjects || [])) if (s.length < 40 && !VAGUE.test(s)) n.set(s, (n.get(s) || 0) + 1);
  return [...n.entries()].filter((x) => x[1] > 1).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map((x) => x[0])[0] || '';
}

/** Alt başlık ve parantez eki tekrar sayılmasın: "Kar: Roman", "Kar (Cep Boy)" → "kar"; ilk cilt de kitabın kendisidir: "İnce Memed 1" */
export const titleKey = (title) => (normKey(String(title || '').split(/[:(]/)[0]) || normKey(title)).replace(/(.) (1|i)$/, '$1');

/**
 * Öneri listesi. groups: [{ why: 'author'|'genre'|'popular', author?: anahtar, books }]. Gruplardan sırayla birer kitap alınır
 * (tek yazar listeyi doldurmasın). Kitaplıktakiler, tekrarlar, kapaksızlar ve (yazar grubunda) başka yazarın kitapları elenir.
 */
export function pickRecs(groups, library, { max = 12, perAuthor = 3 } = {}) {
  const seen = new Set(library.map((b) => titleKey(b.title)));
  const count = new Map();
  const queues = groups.map((g) => ({ why: g.why, books: g.books.filter((b) => b.cover && /\p{Script=Latin}/u.test(firstAuthor(b)) && !(b.subjects || []).some((s) => /erotic/i.test(s)) && (!g.author || normKey(firstAuthor(b)) === g.author)) }));
  const out = [];
  while (out.length < max && queues.some((q) => q.books.length)) {
    for (const q of queues) {
      let b;
      while ((b = q.books.shift())) {
        const k = titleKey(b.title), a = normKey(firstAuthor(b));
        if (seen.has(k) || (count.get(a) || 0) >= perAuthor) continue;
        seen.add(k); count.set(a, (count.get(a) || 0) + 1);
        out.push({ ...b, author: firstAuthor(b), why: q.why });   // ikinci ad çoğu kez çevirmen
        break;
      }
      if (out.length >= max) break;
    }
  }
  return out;
}

/**
 * @param search (sorgu, {lang, limit, sort}) => Promise<kitap[]> (books.js searchOpenLibrary)
 * Yazar sorgularından bazıları düşerse kalanlarla sürer; hiçbiri çalışmazsa hata atar (internet yok).
 */
export async function recommend(library, { lang = 'tr', search }) {
  const authors = tasteAuthors(library);
  const res = await Promise.allSettled(authors.map((a) => search(authorQuery(a.name, lang), { lang, limit: 15, sort: 'readinglog' })));
  if (res.every((r) => r.status === 'rejected')) throw new Error('offline');
  const lists = res.map((r) => (r.status === 'fulfilled' ? r.value : []));
  const subject = topSubject(lists);
  const similar = await search(subjectQuery(subject, lang), { lang, limit: 30, sort: 'readinglog' }).catch(() => []);
  return pickRecs([
    ...authors.map((a, i) => ({ why: 'author', author: a.key, books: lists[i] })),
    { why: subject ? 'genre' : 'popular', books: similar }
  ].map((g) => ({ ...g, books: g.books.filter((b) => !b.langs || (b.langs.length === 1 && b.langs[0] === LANG[lang])) })), library);
}
