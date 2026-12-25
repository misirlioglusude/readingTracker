import { describe, it, expect } from 'vitest';
import { widgetData, widgetBook, pickCurrent } from '../src/lib/widget.js';

const tr = (k, v) => (v ? `${k}:${v.n}` : k);
const b = (o) => ({ id: 'a', title: 'Huzur', author: 'Tanpınar', pages: 400, page: 100, status: 'reading', pal: 'navy', quotes: [{ text: 'gizli' }], ...o });

describe('ana ekran widget’ı', () => {
  it('okunan kitap, kaldığın sayfa ve kitabın rengi gider; alıntı ve not gitmez', () => {
    const d = widgetData({ books: [b()], current: 'a' }, tr);
    expect(d).toMatchObject({ empty: false, title: 'Huzur', page: '100', note: 'left:300', part: 0.25, bg: '#12263b' });
    expect(JSON.stringify(d)).not.toContain('gizli');
  });
  it('sayfa sayısı bilinmiyorsa ayraç yok; sayı toplamı aşarsa taşmaz', () => {
    expect(widgetData({ books: [b({ pages: 0 })], current: 'a' }, tr)).toMatchObject({ part: -1, note: '' });
    expect(widgetData({ books: [b({ page: 500 })], current: 'a' }, tr)).toMatchObject({ part: 1, note: 'left:0' });
  });
  it('seçili kitap bittiyse okunan başka kitaba geçer, hiç yoksa boş durum', () => {
    expect(pickCurrent([b({ status: 'done' }), b({ id: 'c' })], 'a')).toBe('c');
    expect(widgetData({ books: [b({ status: 'done' })], current: 'a' }, tr)).toEqual({ empty: true, title: 'heroEmptyT', note: 'addBook' });
  });
  it('dokunma adresi kitabı geri verir, yabancı adresi tanımaz', () => {
    const id = 'x/1 &ş';
    expect(widgetBook(widgetData({ books: [b({ id })], current: id }, tr).url)).toBe(id);
    expect(widgetBook('com.sayfadefteri.app://kitap')).toBe('');
    expect(widgetBook('com.sayfadefteri.app://kitap?id=%')).toBe('');
    for (const u of ['https://example.com/?id=a', '', null]) expect(widgetBook(u)).toBe(null);
  });
});
