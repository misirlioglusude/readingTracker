import { describe, it, expect, beforeEach } from 'vitest';
import { S, reset } from '../src/store.js';
import { devPremium, signatureShown } from '../src/premium.js';
import { qrMatrix, DESIGNS } from '../src/share.js';
import { SHARE_URL } from '../src/config.js';

beforeEach(() => { reset(); devPremium(false); });

describe('kart imzası', () => {
  it('herkeste varsayılan açık', () => { expect(S.cardSignature).toBe(true); expect(signatureShown()).toBe(true); });
  it('ücretsizde kapatılamaz', () => { S.cardSignature = false; expect(signatureShown()).toBe(true); });
  it('Sayfa+ kapatabilir', () => { devPremium(true); S.cardSignature = false; expect(signatureShown()).toBe(false); });
  it('abonelik biterse yine açık', () => { devPremium(true); S.cardSignature = false; devPremium(false); expect(signatureShown()).toBe(true); });
});

describe('QR', () => {
  it('SHARE_URL için kare matris, köşelerde bulucu desen', () => {
    const m = qrMatrix(SHARE_URL);
    expect(m.length).toBeGreaterThanOrEqual(21);
    expect(m.every((r) => r.length === m.length)).toBe(true);
    // sol üst bulucu: 7×7 çerçevenin köşeleri koyu, içindeki halka açık
    expect(m[0][0] && m[0][6] && m[6][0] && m[6][6]).toBe(true);
    expect(m[1][1]).toBe(false);
  });
  it('her tasarımda QR koyu modül + açık zemin (okunur kontrast)', () => {
    const lum = (hex) => {
      const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
      return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
    };
    for (const d of DESIGNS) {
      expect(lum(d.qrBg)).toBeGreaterThan(lum(d.qrFg));
      expect((lum(d.qrBg) + 0.05) / (lum(d.qrFg) + 0.05)).toBeGreaterThan(7);
      expect((Math.max(lum(d.bg), lum(d.mute)) + 0.05) / (Math.min(lum(d.bg), lum(d.mute)) + 0.05)).toBeGreaterThan(4.5);
    }
  });
});
