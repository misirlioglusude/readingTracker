import { describe, it, expect } from 'vitest';
import { byDay, streak, bestStreak, streakAtRisk, speed, monthSummary } from '../src/lib/stats.js';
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
