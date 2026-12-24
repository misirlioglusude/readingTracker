// Varsayılan (kâğıt) kapakta kitap adının yazı boyu: en uzun kelime kapağın iç genişliğine sığsın, kesilmesin.
// Saf; testleri tests/cover.test.js. Harf genişlikleri Inter 800 (-%3 aralık) için temkinli (biraz geniş) tahmin.

const NARROW = /[iılıjtfr.,:;'’!|()\-\s]/;
const WIDE = /[mwMWĞÖÜÇŞ@%&]/;

const SAFETY = 1.1;

/** Kelimenin "em" cinsinden yaklaşık genişliği (güvenlik payı dahil). */
export function wordEm(w) {
  return rawEm(w) * SAFETY;
}

function rawEm(w) {
  let em = 0;
  for (const ch of w) em += NARROW.test(ch) ? 0.36 : WIDE.test(ch) ? 0.88 : ch === ch.toLocaleUpperCase('tr') && ch !== ch.toLocaleLowerCase('tr') ? 0.74 : 0.6;
  return em;
}

// avail: kapağın iç genişliği (styles.css .cover .ct kenar boşlukları) eksi yuvarlama payı.
export const COVER = { sm: { avail: 31, base: 7, min: 5 }, md: { avail: 62, base: 13, min: 8 }, lg: { avail: 68, base: 14, min: 9 }, xl: { avail: 112, base: 23, min: 14 } };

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
