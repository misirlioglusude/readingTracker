import { describe, it, expect } from 'vitest';
import { editQuote } from '../src/lib/quotes.js';

const mk = () => [
  { id: 'a', text: 'İlk', page: '12', at: 1000 },
  { id: 'b', text: 'İkinci', page: '', at: 2000 }
];

describe('alıntı düzenleme', () => {
  it('metni ve sayfayı değiştirir, id ve tarih aynı kalır', () => {
    const qs = mk();
    const q = editQuote(qs, 'a', '  Yeni metin  ', 40);
    expect(q).toEqual({ id: 'a', text: 'Yeni metin', page: '40', at: 1000 });
    expect(qs[1]).toEqual(mk()[1]);
  });
  it('boş metin kaydedilmez', () => {
    const qs = mk();
    expect(editQuote(qs, 'a', '   ', '5')).toBeNull();
    expect(qs).toEqual(mk());
  });
  it('sayfa silinebilir', () => {
    const qs = mk();
    editQuote(qs, 'a', 'İlk', '');
    expect(qs[0].page).toBe('');
  });
  it('olmayan alıntıda bir şey yapmaz', () => {
    const qs = mk();
    expect(editQuote(qs, 'x', 'metin', '1')).toBeNull();
    expect(qs).toEqual(mk());
  });
});
