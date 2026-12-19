import { describe, it, expect } from 'vitest';
import { cheerFor } from '../src/lib/cheer.js';

const c = (o) => cheerFor({ min: 10, before: 0, after: 10, goal: 20, streak: 1, ...o });
describe('oturum kutlaması', () => {
  it('hedef bu oturumla dolduysa hedef başlığı; sayaçta zaten kutlandıysa yinelenmez', () => {
    expect(c({ min: 15, before: 10, after: 25 })).toMatchObject({ goal: true, title: 'cheerGoalT', line: 'cheerTotal', vars: { total: 25 } });
    expect(c({ min: 15, before: 10, after: 25, goalSeen: true }).title).toBe('cheerT');
    expect(c({ before: 30, after: 40 })).toMatchObject({ goal: false, title: 'cheerT' });
  });
  it('günün ilk okumasında seri, sonrakinde hedefe kalan', () => {
    expect(c({ streak: 5 })).toMatchObject({ line: 'cheerStreak', vars: { n: 5 } });
    expect(c({})).toMatchObject({ line: 'goalLeft', vars: { n: 10 } });
    expect(c({ before: 5, after: 15, streak: 5 })).toMatchObject({ line: 'goalLeft', vars: { n: 5 } });
  });
  it('dünkü oturum bugün kaydedilirse ya da tek oturumla hedef dolarsa genel söz', () => {
    expect(c({ before: 0, after: 0, streak: 3 }).line).toBe('cheerRest');
    expect(c({ min: 30, after: 30 })).toMatchObject({ goal: true, line: 'cheerRest' });
  });
});
