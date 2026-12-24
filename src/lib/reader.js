// Ücretsiz kitaplık ve okuyucu: saf hesaplar. Testleri tests/reader.test.js
// Kitaplar paketin içindedir (public/books/, derleme: scripts/catalog/build.mjs). Kâğıt sayfası yok; sayfa
// sayısı harf sayısından hesaplanır ki sayaç, seri, hedef ve istatistik değişmeden çalışsın.
import { fold } from './library.js';

/** Bir "sayfa" kaç harf: ortalama bir roman sayfası. */
export const CHARS_PER_PAGE = 1800;

export const pagesFor = (chars) => Math.max(1, Math.round((+chars || 0) / CHARS_PER_PAGE));

/** Raf sırası: arayüz dilindeki kitaplar önce gelir (lang), raflar bu sırayla. */
export const CATS = ['dini', 'roman', 'oyku', 'siir', 'tiyatro', 'felsefe', 'tarih', 'cocuk'];

/**
 * Katalog süzme: dil (ya da 'all'), raf (ya da 'all'), arama (ad + yazar, Türkçe harf duyarsız).
 * Arayüz dilindeki kitaplar önce, sonra ada göre.
 */
export function filterCatalog(books, { lang = 'all', cat = 'all', q = '' } = {}, uiLang = 'tr') {
  const words = fold(q).split(' ').filter(Boolean);
  return books
    .filter((b) => (lang === 'all' || b.lang === lang) && (cat === 'all' || b.cat === cat))
    .filter((b) => {
      // Kesme işareti yokmuş gibi de aranır: "kuran" → "Kur'an", "musanin" → "Musa'nın"
      const raw = b.title + ' ' + b.author;
      const hay = ' ' + fold(raw) + ' ' + fold(raw.replace(/['’]/g, '')) + ' ';
      return words.every((w) => hay.includes(w));
    })
    .sort((a, b) => (a.lang === uiLang ? 0 : 1) - (b.lang === uiLang ? 0 : 1) || a.title.localeCompare(b.title, uiLang));
}

/** Kitapta görünen raflar (boş raf gösterilmez), CATS sırasıyla. */
export const catsOf = (books) => CATS.filter((c) => books.some((b) => b.cat === c));

/** Paragrafın harf sayısı: düz metin ya da ayet/verse { n, a?, t }. */
export const paraChars = (p) => (typeof p === 'string' ? p.length : String(p.t || '').length);

/** Her bölümün harf sayısı. */
export const chapterSizes = (book) => book.ch.map((c) => c.p.reduce((a, p) => a + paraChars(p), 0));

/** Kalınan yer: geçerli bölüm ve bölüm içi oran (0–1). Bozuk/eksik kayıt başa döner. */
export function clampPos(pos, nChapters) {
  const ch = Math.min(Math.max(0, Math.floor(+(pos && pos.ch) || 0)), Math.max(0, nChapters - 1));
  const y = Math.min(1, Math.max(0, +(pos && pos.y) || 0));
  return { ch, y };
}

/** Kitabın ne kadarı okundu (0–1): önceki bölümler + bu bölümün okunan kısmı. */
export function fractionAt(sizes, pos) {
  const total = sizes.reduce((a, x) => a + x, 0);
  if (!total) return 0;
  const { ch, y } = clampPos(pos, sizes.length);
  const before = sizes.slice(0, ch).reduce((a, x) => a + x, 0);
  return Math.min(1, (before + sizes[ch] * y) / total);
}

/** Okuyucudaki yerin karşılığı olan sayfa (1..pages). Son bölümün sonunda tam sayı. */
export function pageAt(sizes, pos, pages) {
  const f = fractionAt(sizes, pos);
  return Math.min(pages, Math.max(f > 0 ? 1 : 0, Math.round(f * pages)));
}

/** Kaydırma oranı: görünen alanın ALTI ölçülür; sona gelince 1 olur. */
export function scrollRatio(top, viewport, height) {
  if (height <= viewport) return 1;
  return Math.min(1, Math.max(0, (top + viewport) / height));
}

/** Yazı boyutu adımları (px). */
export const FONT_SIZES = [16, 18, 20, 23, 26];
export const fontIndex = (i) => Math.min(FONT_SIZES.length - 1, Math.max(0, Number.isInteger(+i) ? +i : 1));

/** Seçilen metin alıntı olabilir mi: boş değil, çok uzun değil (bir sayfa). Boşluklar sadeleşir. */
export function quoteFromSelection(text, max = 2000) {
  const t = String(text || '').replace(/\s+/g, ' ').trim();
  if (t.length < 2) return null;
  return t.length > max ? t.slice(0, max).replace(/\s+\S*$/, '') + '…' : t;
}

/** Katalog kitabının kitaplıktaki karşılığı. */
export const libraryBookFor = (books, catalogId) => books.find((b) => b.catalogId === catalogId) || null;
