import { describe, it, expect } from 'vitest';
import { byDay, streak, bestStreak, streakAtRisk, speed, monthSummary, etaDays } from '../src/lib/stats.js';
import { dkey, addDays } from '../src/lib/dates.js';

const now = new Date(2026, 11, 6, 21, 0); // 6 Aralık 2026, 21:00
const at = (daysAgo, min = 20, from = 0, to = 10) => {
  const d = addDays(now, -daysAgo); d.setHours(20, 0, 0, 0);
  return { bookId: 'b', start: d.getTime(), min, from, to };
};

describe('seri', () => {
  it('bugün okunmadıysa seri dünden sayılır', () => {
    const m = byDay([at(1), at(2), at(3)]);
    expect(streak(m, [], now)).toBe(3);
    expect(streakAtRisk(m, [], now)).toBe(true);
  });
  it('bugün okununca seri artar ve risk kalkar', () => {
    const m = byDay([at(0), at(1), at(2)]);
    expect(streak(m, [], now)).toBe(3);
    expect(streakAtRisk(m, [], now)).toBe(false);
  });
  it('boşluk seriyi bozar', () => {
    const m = byDay([at(0), at(2), at(3)]);
    expect(streak(m, [], now)).toBe(1);
  });
  it('seri koruyucu günü okunmuş sayılır', () => {
    const m = byDay([at(0), at(2), at(3)]);
    expect(streak(m, [dkey(addDays(now, -1))], now)).toBe(4);
  });
  it('en uzun seri', () => {
    const m = byDay([at(0), at(1), at(5), at(6), at(7), at(8)]);
    expect(bestStreak(m)).toBe(4);
  });
});

describe('hız ve ay özeti', () => {
  it('sayfa/dakika', () => {
    expect(speed([at(0, 20, 0, 20), at(1, 20, 20, 30)])).toBeCloseTo(0.75);
  });
  it('ay özeti', () => {
    const state = { sessions: [at(0, 30, 0, 25), at(1, 15, 25, 35)], books: [{ finished: now.getTime(), status: 'done' }] };
    const s = monthSummary(state, 2026, 11);
    expect(s.minutes).toBe(45);
    expect(s.pages).toBe(35);
    expect(s.days).toBe(2);
    expect(s.books.length).toBe(1);
  });
});

describe('seri ve günlük hedef: kenar durumlar', () => {
  it('ay ve yıl sınırında seri kesilmez', () => {
    const d = (y, m, day) => ({ start: new Date(y, m, day, 22).getTime(), min: 10, from: 0, to: 0 });
    const m = byDay([d(2026, 11, 30), d(2026, 11, 31), d(2027, 0, 1)]);
    expect(streak(m, [], new Date(2027, 0, 1, 23))).toBe(3);
    expect(bestStreak(m)).toBe(3);
  });
  it('yaz saati geçişinde (Mart sonu) gün atlanmaz', () => {
    const d = (day) => ({ start: new Date(2026, 2, day, 21).getTime(), min: 10, from: 0, to: 0 });
    const m = byDay([d(27), d(28), d(29), d(30)]);
    expect(bestStreak(m)).toBe(4);
    expect(streak(m, [], new Date(2026, 2, 30, 22))).toBe(4);
  });
  it('0 dakikalık oturum okunmuş gün sayılmaz', () => {
    const m = byDay([{ start: now.getTime(), min: 0, from: 0, to: 0 }]);
    expect(streak(m, [], now)).toBe(0);
  });
  it('günlük dakikalar aynı günde toplanır (hedef hesabı)', () => {
    const m = byDay([at(0, 12), at(0, 9)]);
    expect(m[dkey(now)].min).toBe(21);
  });
  it('eksik sayfa bilgili eski oturumlar NaN üretmez', () => {
    const m = byDay([{ start: now.getTime(), min: 5 }]);
    expect(m[dkey(now)].pg).toBe(0);
    expect(speed([{ start: 1, min: 5 }])).toBe(0);
  });
});

describe('eski oturumlarla tahmin', () => {
  it('from/to yoksa bitiş tahmini NaN değil, null', () => {
    const b = { id: 'b', pages: 300, page: 10 };
    expect(etaDays(b, [{ bookId: 'b', start: now.getTime(), min: 20 }], now.getTime())).toBeNull();
    expect(monthSummary({ sessions: [{ start: now.getTime(), min: 20 }], books: [] }, 2026, 11).pages).toBe(0);
  });
});
