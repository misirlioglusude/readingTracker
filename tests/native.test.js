import { describe, it, expect } from 'vitest';
import { isCancel } from '../src/native.js';
import { joinLines } from '../src/scan.js';

describe('vazgeçme / hata ayrımı', () => {
  it('iptal mesajları sessiz geçer', () => {
    for (const e of [{ name: 'AbortError' }, new Error('Share canceled'), new Error('User cancelled photos app'), { message: 'scan cancelled' }, { errorMessage: 'Dismissed' }]) expect(isCancel(e)).toBe(true);
  });
  it('izin reddi gerçek hatadır (kullanıcıya mesaj)', () => {
    expect(isCancel(new Error('User denied access to camera'))).toBe(false);
    expect(isCancel(new Error('Unable to write file'))).toBe(false);
  });
});

describe('taranan satırları birleştirme', () => {
  it('satır sonu tiresi ve Türkçe', () => {
    expect(joinLines(['Okuma alış-', 'kanlığı ığdır', 'şimdi'])).toBe('Okuma alışkanlığı ığdır şimdi');
  });
});
