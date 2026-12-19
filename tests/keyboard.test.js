import { describe, it, expect } from 'vitest';
import { keyboardInset, visibleTop } from '../src/lib/keyboard.js';

describe('klavyenin örttüğü yükseklik', () => {
  const vv = (o) => ({ height: 874, offsetTop: 0, scale: 1, ...o });
  it('klavye kapalıyken 0', () => { expect(keyboardInset(874, vv())).toBe(0); });
  it('klavye açıkken örtülen kısım', () => { expect(keyboardInset(874, vv({ height: 512.4 }))).toBe(362); });
  it('iOS görünen alanı kendisi kaydırdıysa pencere ikinci kez yükselmez', () => {
    expect(keyboardInset(874, vv({ height: 512, offsetTop: 362 }))).toBe(0);
    expect(keyboardInset(874, vv({ height: 512, offsetTop: 100 }))).toBe(262);
  });
  it('pencerenin yüksekliği hiçbir durumda görünen alanı aşmaz', () => {
    for (const offsetTop of [0, 100, 362, -20]) {
      const v = vv({ height: 512, offsetTop });
      expect(874 - keyboardInset(874, v) - visibleTop(v)).toBeLessThanOrEqual(532);
    }
    expect(visibleTop(undefined)).toBe(0); expect(visibleTop(vv({ scale: 2, offsetTop: 50 }))).toBe(0);
  });
  it('klavye sayfayı küçültüyorsa (Android) 0', () => { expect(keyboardInset(512, vv({ height: 512 }))).toBe(0); });
  it('yakınlaştırma, küçük fark ve desteksiz tarayıcı 0', () => {
    expect(keyboardInset(874, vv({ height: 437, scale: 2 }))).toBe(0);
    expect(keyboardInset(874, vv({ height: 830 }))).toBe(0);
    expect(keyboardInset(874, undefined)).toBe(0);
  });
});
