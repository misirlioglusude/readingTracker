import { describe, it, expect, beforeEach } from 'vitest';
import { S, reset, migrate } from '../src/store.js';
import { newAds, canReward, canBreak, missedDay, passOpen } from '../src/lib/ads.js';
import { scansLeft, recordScan, grantScans, grantPass, endPasses, rescueDay, unlocked, devPremium } from '../src/premium.js';
import { evaluatePassive } from '../src/offers.js';
import { byDay, streak } from '../src/lib/stats.js';
import { dkey, addDays } from '../src/lib/dates.js';
import { DICT } from '../src/i18n.js';
import { LEGAL } from '../src/legal-text.js';

const now = new Date(2026, 11, 17, 21, 0), DAY = 864e5;
const ago = (d, h = 20) => { const x = addDays(now, -d); x.setHours(h); return x.getTime(); };
const read = (...days) => byDay(days.map((d) => ({ start: ago(d), min: 20 })));

beforeEach(() => { reset(); devPremium(false); S.ads = newAds(); S.scans = {}; S.freezes = []; S.freezeUse = {}; S.theme = 'paper'; });

describe('ödüllü reklamın sınırları', () => {
  it('tarama ve tasarım günde 1, tema 7 günde 1', () => {
    for (const id of ['scan', 'design', 'theme']) expect(canReward(newAds(), id, now)).toBe(true);
    const a = { ...newAds(), last: { scan: ago(0, 9), design: ago(1), theme: ago(6) } };
    expect(['scan', 'design', 'theme'].map((id) => canReward(a, id, now))).toEqual([false, true, false]);
    a.last.theme = ago(8);
    expect(canReward(a, 'theme', now)).toBe(true);
  });
});

describe('kendiliğinden çıkan reklam', () => {
  const ok = { ads: newAds(), installedAt: now.getTime() - 30 * DAY, offerAt: 0 };
  it('ilk 7 gün yok', () => {
    expect(canBreak(ok, now)).toBe(true);
    expect(canBreak({ ...ok, installedAt: now.getTime() - 7 * DAY + 1 }, now)).toBe(false);
  });
  it('günde 1', () => {
    expect(canBreak({ ...ok, ads: { ...newAds(), last: { break: ago(0, 8) } } }, now)).toBe(false);
    expect(canBreak({ ...ok, ads: { ...newAds(), last: { break: ago(1, 23) } } }, now)).toBe(true);
  });
  it('Sayfa+ teklifi çıkan gün yok; reklam çıkan gün de kendiliğinden teklif yok', () => {
    expect(canBreak({ ...ok, offerAt: ago(0, 8) }, now)).toBe(false);
    S.sessions = [1, 2, 3, 4].map((d) => ({ bookId: 'b', start: ago(d), min: 20 }));
    expect(evaluatePassive(now)).toBe('streak_risk');
    S.ads.last.break = ago(0, 8);
    expect(evaluatePassive(now)).toBeNull();
  });
});

describe('seriyi geri getirme', () => {
  it('yalnız dün kaçtıysa ve öncesi en az 3 günse', () => {
    expect(missedDay(read(2, 3, 4), [], {}, now)).toEqual({ key: dkey(addDays(now, -1)), n: 3 });
    expect(missedDay(read(0, 2, 3, 4), [], {}, now).n).toBe(3);   // bugün okumuş olsa da
    expect(missedDay(read(2, 3), [], {}, now)).toBeNull();
    expect(missedDay(read(1, 2, 3), [], {}, now)).toBeNull();
    expect(missedDay(read(3, 4, 5), [], {}, now)).toBeNull();   // iki gün kaçtı
    expect(missedDay({}, [], {}, now)).toBeNull();
  });
  it('kaçan günün ayında 1; ay başında önceki ayın hakkı', () => {
    expect(missedDay(read(2, 3, 4), [], { '2026-12': 1 }, now)).toBeNull();
    const first = new Date(2026, 11, 1, 10), m = byDay([2, 3, 4].map((d) => ({ start: addDays(first, -d).getTime(), min: 5 })));
    expect(missedDay(m, [], { '2026-12': 1 }, first).key).toBe('2026-11-30');
    expect(missedDay(m, [], { '2026-11': 1 }, first)).toBeNull();
  });
  it('kurtarınca seri sürer, ikinci kez istenmez', () => {
    const m = read(2, 3, 4), miss = missedDay(m, S.freezes, S.freezeUse, now);
    rescueDay(miss.key); rescueDay(miss.key);
    expect(S.freezeUse).toEqual({ '2026-12': 1 });
    expect(streak(m, S.freezes, now)).toBe(4);
    expect(missedDay(m, S.freezes, S.freezeUse, now)).toBeNull();
  });
});

describe('kazanılanlar', () => {
  it('+2 tarama yalnız bu ay', () => {
    for (let i = 0; i < 5; i++) recordScan();
    expect(scansLeft()).toBe(0);
    grantScans();
    expect(scansLeft()).toBe(2);
    recordScan();
    expect(scansLeft()).toBe(1);
  });
  it('tasarım yalnız kendisi, 24 saat', () => {
    grantPass('design', 'gece');
    expect(unlocked('design', { id: 'gece' })).toBe(true);
    expect(unlocked('design', { id: 'fosfor' })).toBe(false);
    expect(passOpen(S.ads, 'design', 'gece', Date.now() + DAY + 1)).toBe(false);
  });
  it('deneme teması bitince eski tema döner', () => {
    grantPass('theme', 'sage'); S.theme = 'sage';
    endPasses(); expect(S.theme).toBe('sage');
    endPasses(Date.now() + DAY + 1);
    expect([S.theme, S.ads.theme]).toEqual(['paper', null]);
  });
  it('kullanıcı bu arada başka tema seçtiyse ya da Sayfa+ aldıysa dokunulmaz', () => {
    grantPass('theme', 'sage'); S.theme = 'night';
    endPasses(Date.now() + DAY + 1); expect(S.theme).toBe('night');
    grantPass('theme', 'sage'); S.theme = 'sage'; devPremium(true);
    endPasses(Date.now() + DAY + 1); expect([S.theme, S.ads.theme]).toEqual(['sage', null]);
  });
  it('eski ya da bozuk kayıt', () => {
    expect(migrate({}).ads).toEqual(newAds());
    expect(migrate({ ads: { last: 5, scans: null, theme: 'x' } }).ads).toEqual(newAds());
  });
});

it('"Reklam yok" sözü hiçbir yerde kalmadı; gizlilik metni AdMob\'u anlatır', () => {
  for (const l of ['tr', 'en']) {
    const all = JSON.stringify([DICT[l], LEGAL[l]]);
    expect(all).not.toMatch(/reklam yok[^"]{0,3}(izleme|defter)|no ads[,;]/i);
    expect(JSON.stringify(LEGAL[l].privacy)).toMatch(/AdMob/);
  }
});
