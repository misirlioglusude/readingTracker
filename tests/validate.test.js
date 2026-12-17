import { describe, it, expect } from 'vitest';
import { checkPage, checkMinutes, checkDate } from '../src/lib/validate.js';
import { DICT } from '../src/i18n.js';

const now = new Date(2026, 11, 17, 15).getTime();

describe('sayfa', () => {
  it('geçerli', () => { expect(checkPage('131', 412)).toEqual({ value: 131 }); expect(checkPage(' 0 ', 412)).toEqual({ value: 0 }); });
  it('kitabın son sayfası kabul', () => expect(checkPage('412', 412)).toEqual({ value: 412 }));
  it('boş', () => expect(checkPage('', 412).error).toBe('errPageEmpty'));
  it('negatif', () => expect(checkPage('-3', 412).error).toBe('errNegative'));
  it('küsuratlı / harf', () => { expect(checkPage('12.5', 412).error).toBe('errWhole'); expect(checkPage('on iki', 412).error).toBe('errWhole'); });
  it('sayfa sayısından büyük', () => expect(checkPage('999', 412)).toEqual({ error: 'errPageMax', vars: { max: 412 } }));
  it('sayfa sayısı bilinmiyorsa üst sınır yok (makul ölçüde)', () => expect(checkPage('999', 0)).toEqual({ value: 999 }));
  it('alıntı sayfası boş bırakılabilir', () => expect(checkPage('', 412, { allowEmpty: true })).toEqual({ value: '' }));
});

describe('dakika', () => {
  it('geçerli', () => expect(checkMinutes('25')).toEqual({ value: 25 }));
  it('boş', () => expect(checkMinutes('').error).toBe('errMinEmpty'));
  it('negatif', () => expect(checkMinutes('-5').error).toBe('errNegative'));
  it('sıfır ve küsurat', () => { expect(checkMinutes('0').error).toBe('errMinPositive'); expect(checkMinutes('2,5').error).toBe('errMinPositive'); });
  it('bir günden uzun', () => expect(checkMinutes('1441').error).toBe('errMinMax'));
});

describe('tarih', () => {
  it('bugün ve geçmiş', () => { expect(checkDate('2026-12-17', now)).toEqual({ value: '2026-12-17' }); expect(checkDate('2025-01-01', now).value).toBe('2025-01-01'); });
  it('gelecek', () => expect(checkDate('2026-12-18', now).error).toBe('errFuture'));
  it('boş ve geçersiz', () => { expect(checkDate('', now).error).toBe('errDate'); expect(checkDate('2026-02-31', now).error).toBe('errDate'); });
});

describe('hata metinleri', () => {
  it('her hata anahtarının iki dilde metni var', () => {
    for (const k of ['errPageEmpty', 'errNegative', 'errWhole', 'errPageMax', 'errMinEmpty', 'errMinPositive', 'errMinMax', 'errDate', 'errFuture']) {
      expect(DICT.tr[k], k).toBeTruthy(); expect(DICT.en[k], k).toBeTruthy();
    }
    expect(DICT.tr.errPageMax).toContain('{max}');
  });
});
