import { describe, it, expect } from 'vitest';
import { daySessions, byDay } from '../src/lib/stats.js';
import { DICT } from '../src/i18n.js';

const at = (d, h, m = 0) => new Date(2026, 11, d, h, m).getTime();
const state = {
  books: [{ id: 'a', title: 'Kürk Mantolu Madonna' }, { id: 'b', title: 'İnce Memed' }],
  sessions: [
    { id: 's2', bookId: 'b', start: at(16, 21), min: 30, from: 40, to: 52 },
    { id: 's1', bookId: 'a', start: at(16, 8), min: 15, from: 100, to: 100 },
    { id: 's3', bookId: 'gone', start: at(16, 23, 50), min: 25, from: 5, to: 9 },   // gece yarısını geçen, kitabı silinmiş
    { id: 's4', bookId: 'a', start: at(17, 0, 10), min: 10, from: 100, to: 104 }
  ],
  freezes: ['2026-12-14']
};

describe('takvimde güne dokununca', () => {
  it('o günün oturumları başlama sırasıyla: kitap, dakika, sayfa aralığı; toplam', () => {
    const d = daySessions(state, '2026-12-16');
    expect(d.items.map((x) => [x.title, x.min, x.from, x.to])).toEqual([
      ['Kürk Mantolu Madonna', 15, 100, 100], ['İnce Memed', 30, 40, 52], [null, 25, 5, 9]]);
    expect(d.total).toBe(70);
  });
  it('gece yarısını geçen oturum başladığı günde; takvim rengiyle (byDay) aynı toplam', () => {
    expect(daySessions(state, '2026-12-17').total).toBe(10);
    expect(byDay(state.sessions)['2026-12-16'].min).toBe(daySessions(state, '2026-12-16').total);
  });
  it('okuma yok: boş liste; seri koruyucu günü işaretli', () => {
    expect(daySessions(state, '2026-12-15')).toEqual({ items: [], total: 0, frozen: false });
    expect(daySessions(state, '2026-12-14').frozen).toBe(true);
  });
  it('metinler iki dilde', () => {
    expect(DICT.tr.dayEmpty).toBe('Bu gün okuma yok');
    for (const k of ['dayEmpty', 'dayTotal', 'dayFrozen', 'deletedBook', 'pageRange']) { expect(DICT.tr[k], k).toBeTruthy(); expect(DICT.en[k], k).toBeTruthy(); }
  });
});
