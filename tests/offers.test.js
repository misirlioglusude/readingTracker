import { describe, it, expect, beforeEach } from 'vitest';
import { S, reset } from '../src/store.js';
import { devPremium } from '../src/premium.js';
import { ALL_OFFERS, canShow, offerAllowedNow, evaluatePassive, afterFirstBook, afterImport } from '../src/offers.js';
import { startTimer, pauseTimer, emptyTimer } from '../src/lib/timer.js';
import { DICT } from '../src/i18n.js';

const now = new Date(2026, 11, 17, 21, 0);   // akşam: seri tehlikesi teklifi normalde tetiklenir
const at = (daysAgo) => { const d = new Date(now); d.setDate(d.getDate() - daysAgo); d.setHours(20); return { bookId: 'b', start: d.getTime(), min: 20, from: 0, to: 5 }; };

beforeEach(() => { reset(); devPremium(false); S.offers.lastShownAt = 0; });

describe('sayaç çalışırken hiçbir teklif açılmaz', () => {
  it('önce: koşullar teklif için uygun (kontrol)', () => {
    S.sessions = [at(1), at(2), at(3), at(4)];
    S.installedAt = now.getTime() - 30 * 864e5;
    expect(evaluatePassive(now)).toBe('streak_risk');
  });
  it('çalışırken: pasif teklif yok, hiçbir kimlik gösterilemez, teklif sayfası açılamaz', () => {
    S.sessions = [at(1), at(2), at(3), at(4)];
    S.installedAt = now.getTime() - 30 * 864e5;
    S.timer = startTimer(emptyTimer(), 'b', now.getTime());
    expect(evaluatePassive(now)).toBeNull();
    for (const id of ALL_OFFERS) expect(canShow(id, now.getTime()), id).toBe(false);
    expect(offerAllowedNow()).toBe(false);   // kullanıcı kilitli bir şeye dokunsa da (tema, tasarım, yolculuk)
  });
  it('ilk kitap bitince ve Goodreads sonrası teklifler de çıkmaz', () => {
    S.books = [{ id: 'b', title: 'A', status: 'done', finished: now.getTime() }];
    S.timer = startTimer(emptyTimer(), 'b');
    expect(afterFirstBook()).toBeNull();
    S.books.push({ id: 'c', title: 'B', status: 'done', finished: new Date(2020, 1, 1).getTime() });
    expect(afterImport()).toBeNull();
  });
  it('sayaç durunca kurallar normale döner', () => {
    S.timer = pauseTimer(startTimer(emptyTimer(), 'b', now.getTime()), now.getTime() + 6e4);
    expect(offerAllowedNow()).toBe(true);
    expect(canShow('card_design')).toBe(true);
  });
  it('Sayfa+ üyesine hiç', () => { devPremium(true); expect(offerAllowedNow()).toBe(false); });
});

describe('teklif ve seri metinlerinin tonu', () => {
  it('suçlayıcı / kaygılandırıcı ifadeler yok', () => {
    for (const lang of ['tr', 'en']) {
      const d = DICT[lang];
      const texts = [d.streakRisk, d.o_streak_risk_t, d.o_streak_risk_b].join(' ');
      expect(texts).not.toMatch(/bozulur|bitiyor|kaybed|ends|lose|break/i);
    }
    expect(DICT.tr.streakRisk.replace('{n}', 23).replace('\u00a0', ' ')).toBe('Bugün birkaç sayfa okursan serin 23 gün olur');
  });
});

describe('Sayfa+ ekranı', () => {
  it('hesap ve bulut yedeği ücretsiz: Sayfa+ avantajı gibi gösterilmez', async () => {
    const { readFileSync } = await import('node:fs');
    const { FEATURES } = await import('../src/premium.js');
    expect(Object.keys(FEATURES).join(' ')).not.toMatch(/backup|sync|cloud/i);
    for (const lang of ['tr', 'en']) {
      const plus = Object.entries(DICT[lang]).filter(([k]) => /^(f_|o_|plus)/.test(k)).map(([, v]) => v).join(' ');
      expect(plus).not.toMatch(/bulut|cloud|eşitle|sync/i);
    }
    for (const f of ['account.js', '../sync.js']) {
      expect(readFileSync(new URL(`../src/screens/${f}`, import.meta.url), 'utf8')).not.toMatch(/isPremium|showOffer|showPaywall/);
    }
  });
  it('kodda sabit fiyat yok', async () => {
    const { readFileSync } = await import('node:fs');
    for (const f of ['../src/screens/paywall.js', '../src/premium.js', '../src/i18n.js']) {
      const src = readFileSync(new URL(f, import.meta.url), 'utf8');
      expect(src, f).not.toMatch(/[₺$€]\s?\d|\d+[.,]\d{2}\s?(TL|₺|USD|\$)/);
    }
  });
});
