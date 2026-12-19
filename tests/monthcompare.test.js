import { describe, it, expect } from 'vitest';
import { monthCompare, monthLine, monthParts, fmtDuration, shelfLayout } from '../src/lib/stats.js';

const L = { min: 'dk', hr: 'sa', pages: 'sayfa', books: 'kitap', more: '{x} daha fazla', less: '{x} daha az', same: 'aynı' };
const now = new Date(2026, 11, 17);   // Aralık → son tamamlanmış ay Kasım, önceki Ekim
const sess = (m, d, min, from, to) => ({ start: new Date(2026, m, d, 21).getTime(), min, from, to });
const done = (m, d) => ({ status: 'done', finished: new Date(2026, m, d, 12).getTime() });

describe('geçen ayla karşılaştırma', () => {
  it('süre, sayfa ve kitap farkı açık yazılır', () => {
    const st = {
      sessions: [sess(10, 3, 400, 0, 300), sess(10, 9, 320, 300, 480), sess(9, 5, 600, 0, 420)],
      books: [done(10, 4), done(10, 12), done(10, 28), done(9, 20), done(9, 21)]
    };
    const c = monthCompare(st, now);
    expect([c.month, c.prevMonth]).toEqual([10, 9]);
    expect(c.cur).toEqual({ minutes: 720, pages: 480, books: 3 });
    expect(c.delta).toEqual({ minutes: 120, pages: 60, books: 1 });
    expect(monthLine(c, L)).toBe('12 sa (2 sa daha fazla) · 480 sayfa (60 sayfa daha fazla) · 3 kitap (1 kitap daha fazla)');
  });
  it('azalma ve değişmeyen: "daha az" ve "aynı"', () => {
    const st = { sessions: [sess(10, 3, 90, 0, 50), sess(9, 3, 135, 0, 50)], books: [] };
    expect(monthLine(monthCompare(st, now), L)).toBe('1 sa 30 dk (45 dk daha az) · 50 sayfa (aynı) · 0 kitap (aynı)');
  });
  it('ilk ay (önceki ayda hiç okuma yok): değişim yok, yalnız o ayın sayıları', () => {
    const st = { sessions: [sess(10, 3, 45, 0, 30)], books: [done(9, 2)] };
    const c = monthCompare(st, now);
    expect(c.delta).toBeNull(); expect(c.prev).toBeNull();
    expect(monthLine(c, L)).toBe('45 dk · 30 sayfa · 0 kitap');
    expect(monthParts(c, L).every((p) => p.delta === null)).toBe(true);
  });
  it('son ayda okuma yok ama kitap bitmiş (ör. Goodreads): değişim yok', () => {
    const st = { sessions: [sess(9, 3, 300, 0, 100)], books: [done(10, 5)] };
    const c = monthCompare(st, now);
    expect(c.delta).toBeNull();
    expect(monthLine(c, L)).toBe('0 dk · 0 sayfa · 1 kitap');
    expect(c.empty).toBe(false);
  });
  it('hiç veri yok: boş (ekranda gösterilmez)', () => expect(monthCompare({ sessions: [], books: [] }, now).empty).toBe(true));
  it('yıl dönümü: Ocak → Aralık ile Kasım', () => {
    const c = monthCompare({ sessions: [], books: [] }, new Date(2027, 0, 5));
    expect([c.year, c.month, c.prevYear, c.prevMonth]).toEqual([2026, 11, 2026, 10]);
  });
  it('süre biçimi', () => {
    expect(fmtDuration(0, L)).toBe('0 dk'); expect(fmtDuration(59, L)).toBe('59 dk');
    expect(fmtDuration(60, L)).toBe('1 sa'); expect(fmtDuration(754, L)).toBe('12 sa 34 dk');
    expect(fmtDuration(754, { ...L, hr: 'h' }, 'en-US')).toBe('12 h 34 dk');
    expect(fmtDuration(168, L)).toBe('2 sa 48 dk'); expect(fmtDuration(432, L)).toBe('7 sa 12 dk');
  });
});

describe('yıllık raf farklı hedeflerde', () => {
  const sum = (a) => a.reduce((x, y) => x + y, 0);
  it('1 kitap: tek raf, tek yer', () => expect(shelfLayout(1, 0)).toEqual({ rows: [1], slots: 1, filled: 0, per: 1 }));
  it('12 ve 24: tek raf', () => {
    expect(shelfLayout(12, 5)).toEqual({ rows: [12], slots: 12, filled: 5, per: 1 });
    expect(shelfLayout(24, 1).rows).toEqual([24]);
  });
  it('52: iki raf (26 + 26)', () => expect(shelfLayout(52, 10)).toEqual({ rows: [26, 26], slots: 52, filled: 10, per: 1 }));
  it('100: dört raf (25 × 4)', () => {
    const r = shelfLayout(100, 37);
    expect(r.rows).toEqual([25, 25, 25, 25]); expect(r.filled).toBe(37);
  });
  it('çok büyük hedef (1000): en çok 4 raf, her sırt birden çok kitap', () => {
    const r = shelfLayout(1000, 250);
    expect(r.rows.length).toBeLessThanOrEqual(4);
    expect(Math.max(...r.rows)).toBeLessThanOrEqual(26);
    expect(r.per).toBe(10); expect(r.filled).toBe(25); expect(sum(r.rows)).toBe(r.slots);
  });
  it('hedef aşılınca raf büyür, tüm bitirilenler görünür', () => {
    const r = shelfLayout(12, 15);
    expect(r.slots).toBe(15); expect(r.filled).toBe(15);
  });
  it('her hedefte sırt sayısı 360 px rafa sığar (sırt ≥ 8 px)', () => {
    for (const g of [1, 12, 24, 30, 31, 52, 100, 104, 105, 365, 1000]) {
      const r = shelfLayout(g, g);
      const w = (328 - (Math.max(...r.rows) - 1) * 3) / Math.max(...r.rows);
      expect(w, String(g)).toBeGreaterThanOrEqual(8);
      expect(sum(r.rows)).toBe(r.slots);
    }
  });
});

import { goalPace } from '../src/lib/stats.js';
import { DICT } from '../src/i18n.js';
describe('yıllık hedef temposu (hesap aynı, ifade sakin)', () => {
  const jan1 = new Date(2026, 0, 1).getTime();
  it('yarı yılda 24 hedef: beklenen ~11; 7 bitirilmişse 4 kitap', () => {
    const now = new Date(2026, 5, 20);
    expect(goalPace(7, 24, jan1, now)).toBe(-4);
    expect(goalPace(13, 24, jan1, now)).toBe(2);
  });
  it('beklenen, uygulamaya başlanan günden sayılır (yeni kullanıcı geride görünmez)', () => {
    expect(goalPace(0, 24, new Date(2026, 11, 1).getTime(), new Date(2026, 11, 10))).toBe(0);
  });
  it('fark yıl sonu hedefine kalan sayı değildir', () => {
    expect(goalPace(1, 24, jan1, new Date(2026, 1, 20))).not.toBe(1 - 24);
  });
  it('metinler: "gerisinde/behind" yok; sayı aynı', () => {
    expect(DICT.tr.behind.replace('{n}', 4)).toBe('Hedef temposuna 4 kitap kaldı');
    for (const l of ['tr', 'en']) expect([DICT[l].behind, DICT[l].ahead, DICT[l].onTrack].join(' ')).not.toMatch(/geri|behind/i);
  });
});

describe('karşılaştırma satırı İngilizcede tekil/çoğul', () => {
  it('"1 book", "1 page"', () => {
    const c = { cur: { minutes: 516, pages: 1, books: 1 }, delta: { minutes: 336, pages: 1, books: 1 } };
    const EN = { min: 'min', hr: 'h', pages: 'pages', books: 'books', page: 'page', book: 'book', more: '{x} more', less: '{x} less', same: 'same' };
    expect(monthLine(c, EN, 'en-US')).toBe('8 h 36 min (5 h 36 min more) · 1 page (1 page more) · 1 book (1 book more)');
    expect(monthLine({ ...c, cur: { minutes: 516, pages: 129, books: 2 } }, EN, 'en-US')).toBe('8 h 36 min (5 h 36 min more) · 129 pages (1 page more) · 2 books (1 book more)');
  });
});
