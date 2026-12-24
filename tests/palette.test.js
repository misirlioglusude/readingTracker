import { describe, it, expect } from 'vitest';
import { PALETTES, PAL_NAMES, paintBooks, paletteOf, isLightColor, fitHeading } from '../src/lib/palette.js';

const lum = (hex) => { const [r, g, b] = [1, 3, 5].map((i) => { const v = parseInt(hex.slice(i, i + 2), 16) / 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };

describe('kitap renkleri', () => {
  it('ilk sekiz kitap sekiz ayrı renk; art arda gelenler hep farklı', () => {
    const books = Array.from({ length: 30 }, (_, i) => ({ title: 'Kitap ' + i }));
    paintBooks(books);
    expect(new Set(books.slice(0, 8).map((b) => b.pal)).size).toBe(8);
    books.slice(1).forEach((b, i) => expect(b.pal).not.toBe(books[i].pal));
  });
  it('rengi olan kitabın rengi değişmez; geçersiz renk düzeltilir', () => {
    const books = [{ title: 'a', pal: 'teal' }, { title: 'b', pal: 'yok' }, { title: 'c' }];
    paintBooks(books);
    expect(books[0].pal).toBe('teal');
    for (const b of books) expect(PAL_NAMES).toContain(b.pal);
    const before = books.map((b) => b.pal);
    paintBooks(books);
    expect(books.map((b) => b.pal)).toEqual(before);
  });
  it('kitaplıkta olmayan kitap: adından türeyen, hep aynı renk', () => expect(paletteOf({ title: 'Huzur' })).toBe(paletteOf({ title: 'Huzur' })));
  it('okunabilirlik: yazı/zemin en az 3 (yalnız red), diğerleri ve vurgu üstü yazı en az 4,5', () => {
    for (const n of PAL_NAMES) {
      const p = PALETTES[n];
      expect(ratio(p.main, p.bg), n).toBeGreaterThan(n === 'red' ? 3 : 4.5);
      expect(ratio(p.on, p.accent), n).toBeGreaterThan(4.5);
    }
  });
  it('saat simgeleri: açık zeminler mustard, saffron, pink, cream', () => expect(PAL_NAMES.filter((n) => isLightColor(PALETTES[n].bg)).sort()).toEqual(['cream', 'mustard', 'pink', 'saffron']));
  it('uzun kelimede başlık küçülür', () => {
    const px = (s) => parseInt(s.match(/font-size:(\d+)/)[1], 10);
    expect(px(fitHeading('Huzur', 170, 38))).toBe(38);
    expect(px(fitHeading('Tutunamayanlar', 170, 38))).toBeLessThan(22);
  });
});
