// Kitap renkleri: her kitabın dört renkli bir paleti vardır (TASARIM-REHBERI.md 2.3). Roller birlikte kullanılır, karıştırılmaz.
// Saf: tests/palette.test.js

export const PALETTES = {
  red: { bg: '#e2402d', main: '#fff1dc', accent: '#3b0604', on: '#fff1dc' },
  navy: { bg: '#12263b', main: '#fff1dc', accent: '#ff5a3c', on: '#0a1428' },
  saffron: { bg: '#e9b434', main: '#4a2600', accent: '#4a2600', on: '#fff6de' },
  green: { bg: '#1e7553', main: '#fff6de', accent: '#ffd23f', on: '#063d28' },
  pink: { bg: '#ee859f', main: '#4d0826', accent: '#6b0f3a', on: '#fff7f0' },
  teal: { bg: '#2f7075', main: '#fff6e4', accent: '#ffb23e', on: '#083b40' },
  mustard: { bg: '#dba71f', main: '#3f2000', accent: '#4a2600', on: '#fff6de' },
  cream: { bg: '#efdcc2', main: '#3b1d10', accent: '#a3461f', on: '#fff6e8' }
};
export const PAL_NAMES = Object.keys(PALETTES);   // sıra: art arda gelen iki renk birbirinden uzak

/**
 * Rengi olmayan kitaplara kalıcı renk verir (b.pal): en az kullanılan renk, eşitlikte sıradaki. Rengi olana dokunmaz;
 * aynı kitap her zaman aynı renktedir, art arda eklenen kitaplar farklı renktedir.
 */
export function paintBooks(books) {
  if (books.every((b) => PALETTES[b.pal])) return;
  const used = Object.fromEntries(PAL_NAMES.map((n) => [n, 0]));
  let last = -1;
  for (const b of books) if (PALETTES[b.pal]) { used[b.pal]++; last = PAL_NAMES.indexOf(b.pal); }
  for (const b of books) {
    if (PALETTES[b.pal]) continue;
    const min = Math.min(...Object.values(used));
    for (let i = 1; i <= PAL_NAMES.length; i++) {
      const k = (last + i) % PAL_NAMES.length;
      if (used[PAL_NAMES[k]] === min) { b.pal = PAL_NAMES[k]; used[b.pal]++; last = k; break; }
    }
  }
}

/** Kitabın paleti. Kitaplıkta olmayan kitapta (arama sonucu, öneri) adından türetilir. */
export function paletteOf(b) {
  if (PALETTES[b.pal]) return PALETTES[b.pal];
  let h = 0;
  for (const ch of String(b.title || '')) h = (h * 31 + ch.codePointAt(0)) | 0;
  return PALETTES[PAL_NAMES[Math.abs(h) % PAL_NAMES.length]];
}

/** Paleti CSS değişkenleri olarak verir (style="..."); .pal sınıfıyla kullanılır. */
export const palStyle = (p) => `--p-bg:${p.bg};--p-main:${p.main};--p-accent:${p.accent};--p-on:${p.on}`;

/** Zemin açık mı: üstündeki saat ve pil simgeleri koyu olmalı. */
export function isLightColor(hex) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  return (r * 299 + g * 587 + b * 114) / 1000 > 165;
}

/** Başlık boyu: en uzun kelime genişliğe sığana kadar küçülür, kelime ortadan bölünmez. style="..." metni döner. */
export function fitHeading(title, width, max) {
  const longest = Math.max(1, ...String(title || '').split(/\s+/).map((w) => w.length + (w.match(/[mwğüöşç]/gi) || []).length / 3 + (w.match(/\p{Lu}/gu) || []).length / 5));
  const fs = Math.max(12, Math.floor(Math.min(max, width / (longest * 0.62))));
  return `font-size:${fs}px;line-height:${Math.round(fs * 1.12)}px`;
}
