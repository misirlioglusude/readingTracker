import { describe, it, expect } from 'vitest';
import { tasteAuthors, canRecommend, topSubject, pickRecs, recommend, titleKey } from '../src/lib/recommend.js';
import { normalizeDoc } from '../src/lib/books.js';

const b = (title, author, o = {}) => ({ title, author, status: 'done', rating: 0, cover: 'x', ...o });

describe('zevk: yazarlar', () => {
  it('yüksek puanlı yazar önde; yarım bırakılan ve düşük puanlı yazar yok; yazarı boş kitap sayılmaz', () => {
    const l = [b('A', 'Tek Puan', { rating: 1 }), b('B', 'Yarım', { status: 'dnf' }), b('C', 'Sabahattin Ali', { rating: 5 }), b('D', 'Yaşar Kemal'), b('E', '')];
    expect(tasteAuthors(l).map((a) => a.name)).toEqual(['Sabahattin Ali', 'Yaşar Kemal']);
  });
  it('yalnız okunacak listesi de öneri için yeter; boş kitaplık yetmez', () => {
    expect(canRecommend([b('A', 'X', { status: 'tbr' })])).toBe(true);
    expect(canRecommend([])).toBe(false);
    expect(canRecommend([b('A', '')])).toBe(false);
  });
});

describe('tür', () => {
  it('genel etiketler ve tek kitapta geçenler sayılmaz', () => {
    expect(topSubject([[{ subjects: ['Fiction', 'Turkish fiction', 'nyt:x=1'] }, { subjects: ['Fiction', 'Turkish fiction', 'Exiles'] }]])).toBe('Turkish fiction');
    expect(topSubject([[{ subjects: ['Fiction', 'Exiles'] }, {}]])).toBe('');
  });
});

describe('öneri listesi', () => {
  const lib = [b('İnce Memed', 'Yaşar Kemal')];
  it('kitaplıktaki kitap (alt başlıklı, büyük harfli) ve tekrarlar önerilmez', () => {
    const r = pickRecs([{ why: 'author', author: 'yasar kemal', books: [b('INCE MEMED: Roman', 'Yaşar Kemal'), b('Ortadirek', 'Yaşar Kemal'), b('Ortadirek (Cep)', 'Yaşar Kemal')] }], lib);
    expect(r.map((x) => x.title)).toEqual(['Ortadirek']);
  });
  it('kapaksız ve başka yazarın (inceleme) kitabı elenir; yazar başına en çok 3', () => {
    const r = pickRecs([{ why: 'author', author: 'yasar kemal', books: [b('Tahlil', 'Necip Tosun'), b('Kapaksız', 'Yaşar Kemal', { cover: '' }), ...['1', '2', '3', '4'].map((n) => b('K' + n, 'Yaşar Kemal'))] }], lib);
    expect(r.map((x) => x.title)).toEqual(['K1', 'K2', 'K3']);
  });
  it('gruplardan sırayla alınır', () => {
    const r = pickRecs([{ why: 'author', author: 'a', books: [b('A1', 'A'), b('A2', 'A')] }, { why: 'genre', books: [b('G1', 'G'), b('G2', 'H')] }], []);
    expect(r.map((x) => x.title + x.why)).toEqual(['A1author', 'G1genre', 'A2author', 'G2genre']);
  });
  it('titleKey yalnız simgeden oluşan adda boş kalmaz', () => expect(titleKey('(Kar)')).toBe('kar'));
  it('birinci cilt kitabın kendisidir, ikinci cilt değildir', () => { expect(titleKey('İnce Memed I.')).toBe('ince memed'); expect(titleKey('İnce Memed 2')).toBe('ince memed 2'); });
});

describe('arama ile', () => {
  const lib = [b('Kar', 'Orhan Pamuk'), b('X', 'Bozuk Yazar')];
  it('bir yazar sorgusu düşse de kalanla sürer', async () => {
    const search = async (q) => { if (q.includes('Bozuk')) throw new Error('500'); return q.startsWith('author') ? [b('Beyaz Kale', 'Orhan Pamuk')] : [b('Tutunamayanlar', 'Oğuz Atay')]; };
    expect((await recommend(lib, { search })).map((x) => [x.title, x.why])).toEqual([['Beyaz Kale', 'author'], ['Tutunamayanlar', 'popular']]);
  });
  it('başka dildeki ya da iki dilli baskı önerilmez', async () => {
    const search = async (q) => (q.startsWith('author') ? [b('Snow', 'Orhan Pamuk', { langs: ['eng'] }), b('İki dilli', 'Orhan Pamuk', { langs: ['tur', 'eng'] }), b('Beyaz Kale', 'Orhan Pamuk', { langs: ['tur'] })] : []);
    expect((await recommend(lib, { search })).map((x) => x.title)).toEqual(['Beyaz Kale']);
  });
  it('internet yoksa hata atar', async () => {
    await expect(recommend(lib, { search: async () => { throw new Error('x'); } })).rejects.toThrow('offline');
  });
  it('Open Library: istenen dildeki baskının adı ve kapağı; sondaki nokta gider', () => {
    const d = normalizeDoc({ title: 'Snow', author_name: ['Orhan Pamuk'], cover_i: 1, number_of_pages_median: 496, editions: { docs: [{ title: 'Kar.', cover_i: 2, isbn: ['9754708312', '9789754708318'] }] } });
    expect(d).toMatchObject({ title: 'Kar', author: 'Orhan Pamuk', pages: 496, isbn: '9789754708318', cover: 'https://covers.openlibrary.org/b/id/2-M.jpg' });
    expect(normalizeDoc({ title: 'A' }).cover).toBe('');
  });
});
