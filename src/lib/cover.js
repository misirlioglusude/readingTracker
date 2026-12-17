// Varsayılan (kâğıt) kapakta kitap adının yazı boyu: en uzun kelime kapağın iç genişliğine sığsın, kesilmesin.
// Saf; testleri tests/cover.test.js. Harf genişlikleri Newsreader kalın için temkinli (biraz geniş) tahmin.

const NARROW = /[iılıjtfr.,:;'’!|()\-\s]/;
const WIDE = /[mwMWĞÖÜÇŞ@%&]/;

/** Tarayıcıda ölçülen gerçek genişlik / tahmin oranı en çok ~1,16 (büyük harfli başlıklar); güvenlik payıyla 1,2. */
const SAFETY = 1.2;

/** Kelimenin "em" cinsinden yaklaşık genişliği (güvenlik payı dahil). */
export function wordEm(w) {
  return rawEm(w) * SAFETY;
}

function rawEm(w) {
  let em = 0;
  for (const ch of w) em += NARROW.test(ch) ? 0.32 : WIDE.test(ch) ? 0.86 : ch === ch.toLocaleUpperCase('tr') && ch !== ch.toLocaleLowerCase('tr') ? 0.7 : 0.54;
  return em;
}

// avail: iç genişlik (küçük 27 px, büyük 60 px) eksi küçük boyda piksel yuvarlama payı (tarayıcıda ölçüldü).
export const COVER = { sm: { avail: 24, base: 7, min: 5 }, lg: { avail: 56, base: 13, min: 9 } };

const VOWEL = /[aeıioöuüâîûAEIİOÖUÜÂÎÛ]/;

/**
 * Türkçe hece sınırlarına yumuşak tire (U+00AD) koyar: iki ünlü arasındaki son ünsüz sonraki heceye geçer
 * (ki-tap, Türk-çe, Tu-tu-na-ma-yan-lar). Tarayıcı yalnız gerekirse bu noktalardan "-" ile böler.
 */
export function softHyphens(word) {
  const v = [];
  for (let i = 0; i < word.length; i++) if (VOWEL.test(word[i])) v.push(i);
  const cuts = [];
  for (let k = 1; k < v.length; k++) {
    const c = v[k] - v[k - 1] - 1;
    cuts.push(c === 0 ? v[k] : v[k] - 1);
  }
  let out = '', last = 0;
  for (const c of cuts) { if (c - last >= 2 && word.length - c >= 2) { out += word.slice(last, c) + '\u00AD'; last = c; } }
  return out + word.slice(last);
}

/**
 * @returns {{ fs:number (px), brk:boolean }} brk: en küçük boyda bile sığmayan kelime var; o kelime hecelerinden
 *   tireyle bölünür (kesilmez). Normalde kelimeler bölünmez.
 */
export function coverFit(title, size = 'sm') {
  const { avail, base, min } = COVER[size];
  const longest = Math.max(0, ...String(title || '').split(/\s+/).map(wordEm));
  if (!longest) return { fs: base, brk: false };
  const fit = Math.floor((avail / longest) * 10) / 10;
  if (fit >= base) return { fs: base, brk: false };
  if (fit >= min) return { fs: fit, brk: false };
  return { fs: min, brk: true };
}

/** Kapakta gösterilecek başlık: sığmayan kelimelere hece tireleri eklenir. */
export function coverTitle(title, size = 'sm') {
  const { avail, min } = COVER[size];
  return String(title || '').split(/(\s+)/).map((w) => (wordEm(w) * min > avail ? softHyphens(w) : w)).join('');
}
