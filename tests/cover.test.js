import { describe, it, expect } from 'vitest';
import { coverFit, coverTitle, softHyphens, wordEm, COVER } from '../src/lib/cover.js';
import { coverHtml } from '../src/ui.js';

describe('varsayılan kapakta uzun kelime kesilmez', () => {
  it('kısa başlık: temel boy', () => { expect(coverFit('Ozan')).toEqual({ fs: COVER.sm.base, brk: false }); expect(coverFit('Ozan', 'lg')).toEqual({ fs: COVER.lg.base, brk: false }); });
  it('her başlık ve boyutta: ya en uzun kelime sığar ya da her hecesi sığar (hiçbir şey kesilmez)', () => {
    for (const title of ['Saatleri Ayarlama Enstitüsü', 'Kürk Mantolu Madonna', 'KÜRK MANTOLU MADONNA', 'Şeker Portakalı', 'İstanbul Hatırası', 'Tutunamayanlar']) {
      for (const size of ['sm', 'md', 'lg', 'xl']) {
        const f = coverFit(title, size);
        if (!f.brk) {
          expect(Math.max(...title.split(' ').map(wordEm)) * f.fs, `${title} ${size}`).toBeLessThanOrEqual(COVER[size].avail + 0.01);
        } else {
          for (const part of coverTitle(title, size).split(/[\s\u00AD]+/)) expect(wordEm(part) * f.fs, `${title} ${size} ${part}`).toBeLessThanOrEqual(COVER[size].avail + 0.01);
        }
      }
    }
    expect(coverFit('Kürk Mantolu Madonna', 'lg').brk).toBe(false);
    expect(coverFit('Saatleri Ayarlama Enstitüsü', 'lg').brk).toBe(false);
  });
  it('en küçük boyda bile sığmayan kelime: kesilmez, hecelerinden tireyle bölünür; her hece sığar', () => {
    for (const w of ['Tutunamayanlar', 'Muvaffakiyetsizleştiricileştiriveremeyebileceklerimizdenmişsinizcesine']) {
      expect(coverFit(w)).toEqual({ fs: COVER.sm.min, brk: true });
      const parts = coverTitle(w).split('\u00AD');
      expect(parts.length).toBeGreaterThan(1);
      expect(parts.join('')).toBe(w);
      for (const p of parts) expect(wordEm(p) * COVER.sm.min, p).toBeLessThanOrEqual(COVER.sm.avail);
    }
  });
  it('Türkçe hece sınırları', () => {
    const h = (w) => softHyphens(w).split('\u00AD').join('-');
    expect(h('Tutunamayanlar')).toBe('Tu-tu-na-ma-yan-lar');
    expect(h('Türkçe')).toBe('Türk-çe');
    expect(h('kitap')).toBe('ki-tap');
    expect(h('Enstitüsü')).toBe('Ens-ti-tü-sü');
  });
  it('sığan kelimelere tire eklenmez', () => expect(coverTitle('Ozan ve Kürk')).toBe('Ozan ve Kürk'));
  it('HTML: yazı boyu ve bölünme sınıfı kapakta', () => {
    expect(coverHtml({ title: 'Ozan Kürk' })).toMatch(/class="ct" style="font-size:[\d.]+px"/);
    expect(coverHtml({ title: 'a'.repeat(60) })).toContain('class="ct brk"');
  });
});
