import { describe, it, expect, beforeEach } from 'vitest';
import { S, reset } from '../src/store.js';
import { autoFreeze, freezesLeft, scansLeft, recordScan, devPremium, LIMITS } from '../src/premium.js';
import { canShow, markShown, markDismissed } from '../src/offers.js';
import { byDay, streak } from '../src/lib/stats.js';
import { addDays } from '../src/lib/dates.js';

const now = new Date(2026, 11, 6, 10, 0);
const at = (daysAgo) => { const d = addDays(now, -daysAgo); d.setHours(20); return { bookId: 'b', start: d.getTime(), min: 20, from: 0, to: 5 }; };

beforeEach(() => { reset(); devPremium(false); });

describe('seri koruyucu', () => {
  it('ücretsizde çalışmaz', () => {
    S.sessions = [at(2), at(3)];
    expect(autoFreeze(byDay(S.sessions), now)).toBe(0);
  });
  it('premium: kaçan 1 günü kapatır', () => {
    devPremium(true);
    S.sessions = [at(2), at(3)];
    expect(autoFreeze(byDay(S.sessions), now)).toBe(1);
    expect(freezesLeft(now)).toBe(LIMITS.freezesPerMonth - 1);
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

describe('seri koruyucu: ay değişimi ve üst üste kaçırılan günler', () => {
  const read = (y, m, d) => ({ bookId: 'b', start: new Date(y, m, d, 20).getTime(), min: 20, from: 0, to: 5 });
  it('üst üste 2 gün: ikisi de kapanır, seri sürer', () => {
    devPremium(true);
    S.sessions = [at(3), at(4)];
    expect(autoFreeze(byDay(S.sessions), now)).toBe(2);
    expect(streak(byDay(S.sessions), S.freezes, now)).toBe(4);
  });
  it('üst üste 3 gün (kota 2): hiçbiri kapanmaz, kota harcanmaz', () => {
    devPremium(true);
    S.sessions = [at(4)];
    expect(autoFreeze(byDay(S.sessions), now)).toBe(0);
    expect(S.freezeUse).toEqual({});
  });
  it('aynı gün ikinci kez çalışınca tekrar harcamaz', () => {
    devPremium(true);
    S.sessions = [at(2)];
    expect(autoFreeze(byDay(S.sessions), now)).toBe(1);
    expect(autoFreeze(byDay(S.sessions), now)).toBe(0);
    expect(S.freezeUse['2026-12']).toBe(1);
  });
  it('1 Aralık açılışı, 30 Kasım kaçmış: Kasım kotasından düşer', () => {
    devPremium(true);
    S.sessions = [read(2026, 10, 29)];
    const dec1 = new Date(2026, 11, 1, 9);
    expect(autoFreeze(byDay(S.sessions), dec1)).toBe(1);
    expect(S.freezeUse).toEqual({ '2026-11': 1 });
    expect(S.freezes).toEqual(['2026-11-30']);
  });
  it('Kasım kotası bitmişse 30 Kasım kurtarılmaz (Aralık hakkı kullanılmaz)', () => {
    devPremium(true);
    S.freezeUse['2026-11'] = 2;
    S.sessions = [read(2026, 10, 29)];
    expect(autoFreeze(byDay(S.sessions), new Date(2026, 11, 1, 9))).toBe(0);
    expect(S.freezeUse['2026-12']).toBeUndefined();
  });
  it('ay sınırını aşan boşluk: 30 Kasım + 1 Aralık, her ay kendi kotasından', () => {
    devPremium(true);
    S.freezeUse['2026-11'] = 1;
    S.sessions = [read(2026, 10, 29)];
    expect(autoFreeze(byDay(S.sessions), new Date(2026, 11, 2, 9))).toBe(2);
    expect(S.freezeUse).toEqual({ '2026-11': 2, '2026-12': 1 });
    expect(streak(byDay(S.sessions), S.freezes, new Date(2026, 11, 2, 9))).toBe(3);
  });
  it('yeni ayda kota yenilenir', () => {
    devPremium(true);
    S.freezeUse['2026-11'] = 2;
    S.sessions = [at(2)];
    expect(autoFreeze(byDay(S.sessions), now)).toBe(1);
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
