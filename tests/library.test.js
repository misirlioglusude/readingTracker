import { describe, it, expect, beforeEach } from 'vitest';
import { fold, searchLibrary, sortLibrary, progressOf, SORTS } from '../src/lib/library.js';
import { S, reset, migrate } from '../src/store.js';

const B = [
  { id: 1, title: 'Işık ve Gölge', author: 'Ayşe Kulin', added: 5, pages: 300, page: 150, status: 'reading' },
  { id: 2, title: 'Çalıkuşu', author: 'Reşat Nuri Güntekin', added: 9, pages: 400, page: 400, status: 'done' },
  { id: 3, title: 'Cevdet Bey ve Oğulları', author: 'Orhan Pamuk', added: 1, pages: 0, page: 0, status: 'tbr' },
  { id: 4, title: 'Ölü Ozanlar', author: '', added: 7, pages: 200, page: 20, status: 'reading' },
  { id: 5, title: 'İstanbul Hatıra ve Şehir', author: 'Orhan Pamuk', added: 3, pages: 500, page: 400, status: 'reading' },
  { id: 6, title: 'Ozan', author: 'Zeki Demir', added: 2, pages: 100, page: 0, status: 'tbr' }
];
const ids = (arr) => arr.map((b) => b.id);

describe('arama: Türkçe karaktere duyarsız', () => {
  it('"ışık" → "Işık"', () => expect(ids(searchLibrary(B, 'ışık'))).toEqual([1]));
  it('büyük harf ve şapkasız yazım da bulur', () => {
    expect(ids(searchLibrary(B, 'IŞIK'))).toEqual([1]);
    expect(ids(searchLibrary(B, 'isik'))).toEqual([1]);
    expect(ids(searchLibrary(B, 'calikusu'))).toEqual([2]);
    expect(ids(searchLibrary(B, 'İSTANBUL'))).toEqual([5]);
    expect(ids(searchLibrary(B, 'istanbul'))).toEqual([5]);
  });
  it('yazara göre ve kelime sırası önemsiz', () => {
    expect(ids(searchLibrary(B, 'pamuk'))).toEqual([3, 5]);
    expect(ids(searchLibrary(B, 'pamuk cevdet'))).toEqual([3]);
    expect(ids(searchLibrary(B, 'reşat güntekin'))).toEqual([2]);
  });
  it('boş sorgu hepsini döndürür, eşleşme yoksa boş', () => {
    expect(searchLibrary(B, '   ')).toHaveLength(6);
    expect(searchLibrary(B, 'zzz')).toEqual([]);
  });
  it('noktalama önemsiz', () => expect(fold('Dune: Part-One!')).toBe('dune part one'));
});

describe('sıralama', () => {
  it('son eklenen', () => expect(ids(sortLibrary(B, 'recent'))).toEqual([2, 4, 1, 5, 6, 3]));
  it('kitap adı: Türkçe harf sırası (C, Ç … I, İ … O, Ö)', () => {
    expect(ids(sortLibrary(B, 'title', 'tr'))).toEqual([3, 2, 1, 5, 6, 4]);
  });
  it('yazar: sonra kitap adı; yazarsız en sonda', () => {
    expect(ids(sortLibrary(B, 'author', 'tr'))).toEqual([1, 3, 5, 2, 6, 4]);
  });
  it('okuma ilerlemesi: bitmiş en üstte, sayfa sayısı bilinmeyen en sonda', () => {
    expect(ids(sortLibrary(B, 'progress'))).toEqual([2, 5, 1, 4, 6, 3]);
    expect(progressOf(B[2])).toBe(-1);
  });
  it('bilinmeyen anahtar → son eklenen; asıl diziyi değiştirmez', () => {
    const copy = [...B];
    expect(ids(sortLibrary(B, 'xyz'))).toEqual(ids(sortLibrary(B, 'recent')));
    expect(B).toEqual(copy);
  });
});

describe('sıralama seçimi hatırlanır (geriye uyumlu alan)', () => {
  beforeEach(() => reset());
  it('yeni kurulumda varsayılan', () => expect(S.libSort).toBe('recent'));
  it('eski kayıtta alan yoksa varsayılan; geçersiz değer düzeltilir; geçerli değer korunur', () => {
    expect(migrate({ books: [] }).libSort).toBe('recent');
    expect(migrate({ books: [], libSort: 'bozuk' }).libSort).toBe('recent');
    for (const k of SORTS) expect(migrate({ books: [], libSort: k }).libSort).toBe(k);
  });
  it('kaydet/aç gidiş-dönüşünde kalır', () => {
    S.libSort = 'author';
    expect(migrate(JSON.parse(JSON.stringify(S))).libSort).toBe('author');
  });
});
