import { describe, it, expect } from 'vitest';
import { timerMinutesFor, manualSession } from '../src/lib/sessions.js';
import { dkey } from '../src/lib/dates.js';

const now = new Date(2026, 11, 17, 15, 0).getTime();

describe('sayaçtan dakika', () => {
  it('duraklatılmış sayaç', () => {
    expect(timerMinutesFor({ bookId: 'b', accum: 25 * 6e4, running: false, startedAt: 0 }, 'b', now)).toBe(25);
  });
  it('çalışan sayaç: birikmiş + şu ana kadar', () => {
    const t = { bookId: 'b', accum: 5 * 6e4, running: true, startedAt: now - 10 * 6e4 };
    expect(timerMinutesFor(t, 'b', now)).toBe(15);
  });
  it('1 dakikadan az ama süre varsa 1', () => {
    expect(timerMinutesFor({ bookId: 'b', accum: 10e3, running: false }, 'b', now)).toBe(1);
  });
  it('başka kitabın ya da boş sayaç 0', () => {
    expect(timerMinutesFor({ bookId: 'x', accum: 9e5, running: false }, 'b', now)).toBe(0);
    expect(timerMinutesFor({ bookId: null, accum: 0, running: false }, 'b', now)).toBe(0);
  });
});

describe('elle oturum', () => {
  it('bugün: şu an biter', () => {
    const s = manualSession({ bookId: 'b', min: '30', dateKey: dkey(now), page: 40, id: 'i', now });
    expect(s).toEqual({ id: 'i', bookId: 'b', start: now - 30 * 6e4, end: now, min: 30, from: 40, to: 40 });
  });
  it('geçmiş gün: o gün 20:00', () => {
    const s = manualSession({ bookId: 'b', min: 20, dateKey: '2026-12-10', page: 0, id: 'i', now });
    expect(s.start).toBe(new Date(2026, 11, 10, 20).getTime());
    expect(dkey(s.start)).toBe('2026-12-10');
  });
  it('gelecek tarih bugüne çekilir', () => {
    const s = manualSession({ bookId: 'b', min: 20, dateKey: '2027-01-05', page: 0, id: 'i', now });
    expect(s.end).toBe(now);
  });
  it('geçersiz dakika: null', () => {
    expect(manualSession({ bookId: 'b', min: '', dateKey: dkey(now), page: 0, id: 'i', now })).toBeNull();
    expect(manualSession({ bookId: 'b', min: '0', dateKey: dkey(now), page: 0, id: 'i', now })).toBeNull();
  });
});
