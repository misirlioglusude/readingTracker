import { describe, it, expect, beforeEach } from 'vitest';
import { S, reset } from '../src/store.js';
import { autoFreeze, freezesLeft, scansLeft, recordScan, devPremium, LIMITS } from '../src/premium.js';
import { canShow, markShown, markDismissed } from '../src/offers.js';
import { byDay } from '../src/lib/stats.js';
import { addDays } from '../src/lib/dates.js';

const now = new Date(2026, 11, 6, 10, 0);
const at = (daysAgo) => { const d = addDays(now, -daysAgo); d.setHours(20); return { bookId: 'b', start: d.getTime(), min: 20, from: 0, to: 5 }; };

beforeEach(() => reset());

describe('seri koruyucu', () => {
  it('ücretsizde çalışmaz', () => {
    S.sessions = [at(2), at(3)];
    expect(autoFreeze(byDay(S.sessions), now)).toBe(0);
  });
  it('premium: kaçan 1 günü kapatır', () => {
    devPremium(true);
    S.sessions = [at(2), at(3)];
    expect(autoFreeze(byDay(S.sessions), now)).toBe(1);
    expect(freezesLeft()).toBe(LIMITS.freezesPerMonth - 1);
  });
  it('premium: koruyucudan fazla boşluk varsa dokunmaz', () => {
    devPremium(true);
    S.sessions = [at(5)];
    expect(autoFreeze(byDay(S.sessions), now)).toBe(0);
  });
  it('hiç okuma yoksa dokunmaz', () => {
    devPremium(true);
    expect(autoFreeze(byDay([]), now)).toBe(0);
  });
});

describe('tarama kotası', () => {
  it('ücretsizde ayda 5', () => {
    for (let i = 0; i < 5; i++) recordScan();
    expect(scansLeft()).toBe(0);
  });
  it('premiumda sınırsız', () => { devPremium(true); expect(scansLeft()).toBe(Infinity); });
});

describe('teklif kuralları', () => {
  it('sayaç çalışırken gösterilmez', () => { S.timer.running = true; expect(canShow('week_one')).toBe(false); });
  it('günde en fazla bir pasif teklif', () => {
    markShown('streak_risk');
    expect(canShow('week_one')).toBe(false);
    expect(canShow('scan_limit')).toBe(true); // kullanıcı başlattı
  });
  it('3 kez kapatılan bir daha gösterilmez', () => {
    for (let i = 0; i < 3; i++) markDismissed('theme');
    expect(canShow('theme')).toBe(false);
  });
  it('premium kullanıcıya hiç gösterilmez', () => { devPremium(true); expect(canShow('scan_limit')).toBe(false); });
});
