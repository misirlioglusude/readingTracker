import { describe, it, expect } from 'vitest';
import { priceInfo } from '../src/premium.js';

const norm = (s) => s.replace(/\s/g, ' ');
describe('Sayfa+ fiyatları', () => {
  it('mağaza yokken her planda fiyat görünür (dile göre para birimi)', () => {
    for (const k of ['monthly', 'yearly', 'lifetime']) {
      expect(priceInfo(k, null, 'tr').price).toMatch(/₺/);
      expect(priceInfo(k, null, 'en').price).toMatch(/\$/);
    }
    expect(norm(priceInfo('yearly', null, 'tr').perMonth)).toBe('₺25,00');
    expect(priceInfo('monthly', null, 'tr').perMonth).toBeNull();
  });
  it('mağaza fiyatı gelince o gösterilir, varsayılanla karışmaz', () => {
    const store = { yearly: { price: '€24.00', amount: 24, currency: 'EUR' } };
    expect(priceInfo('yearly', store, 'en')).toEqual({ price: '€24.00', perMonth: '€2.00' });
    expect(priceInfo('monthly', store, 'en')).toBeNull();
  });
});
