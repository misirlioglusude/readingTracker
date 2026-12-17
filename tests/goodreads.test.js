import { describe, it, expect } from 'vitest';
import { importGoodreads, isGoodreadsCSV, detectImportFile, planGoodreadsImport, normKey } from '../src/lib/goodreads.js';
import { parseCSV, toCSV } from '../src/lib/csv.js';

const CSV = `Book Id,Title,Author,ISBN,ISBN13,My Rating,Number of Pages,Date Read,Date Added,Exclusive Shelf
1,"Dune, Part One",Frank Herbert,"=""0441013597""","=""9780441013593""",5,612,2024/03/02,2023/12/01,read
2,Ulysses,James Joyce,,,0,730,,2025/01/10,to-read
3,"Kürk Mantolu Madonna",Sabahattin Ali,,,0,160,,2026/11/01,currently-reading
`;

describe('Goodreads aktarımı', () => {
  it('başlığı tanır', () => { expect(isGoodreadsCSV(CSV)).toBe(true); expect(isGoodreadsCSV('a,b\n1,2')).toBe(false); });
  it('rafları, ISBN ve tarihleri çevirir', () => {
    const out = importGoodreads(CSV);
    expect(out).toHaveLength(3);
    const dune = out[0];
    expect(dune.title).toBe('Dune, Part One');
    expect(dune.isbn).toBe('9780441013593');
    expect(dune.status).toBe('done');
    expect(dune.page).toBe(612);
    expect(new Date(dune.finished).getFullYear()).toBe(2024);
    expect(out[1].status).toBe('tbr');
    expect(out[2].status).toBe('reading');
  });
  it('var olanları atlar', () => {
    const out = importGoodreads(CSV, (b) => b.title === 'Ulysses');
    expect(out.map((b) => b.title)).not.toContain('Ulysses');
  });
});

describe('CSV', () => {
  it('tırnak, virgül ve yeni satır', () => {
    const txt = toCSV(['a', 'b'], [['x, "y"', 'satır\niki']]);
    expect(parseCSV(txt)).toEqual([['a', 'b'], ['x, "y"', 'satır\niki']]);
  });
});

describe('Goodreads dosya kontrolü ve özet', () => {
  it('dosya türünü tanır', () => {
    expect(detectImportFile(CSV)).toBe('goodreads');
    expect(detectImportFile('\uFEFF' + CSV)).toBe('goodreads');
    expect(detectImportFile('{"v":2,"books":[]}')).toBe('backup');
    expect(detectImportFile('{"foo":1}')).toBe('other');
    expect(detectImportFile('{bozuk')).toBe('other');
    expect(detectImportFile('Title,Author\nX,Y')).toBe('other');
    expect(detectImportFile('')).toBe('other');
  });
  it('eklenen, zaten olan ve raf sayıları', () => {
    const r = planGoodreadsImport(CSV, ['  ulysses ']);
    expect(r.added).toBe(2);
    expect(r.existing).toBe(1);
    expect(r.counts).toEqual({ done: 1, reading: 1, tbr: 0 });
    expect(r.books.map((b) => b.title)).toEqual(['Dune, Part One', 'Kürk Mantolu Madonna']);
  });
  it('Türkçe büyük/küçük harf: İ/i aynı kitap sayılır', () => {
    const r = planGoodreadsImport(CSV, ['KÜRK MANTOLU MADONNA']);
    expect(r.existing).toBe(1);
    expect(r.counts.reading).toBe(0);
  });
  it('dosyada iki kez geçen kitap bir kez eklenir', () => {
    const dup = CSV + '4,Ulysses,James Joyce,,,0,730,,2025/01/10,to-read\n';
    const r = planGoodreadsImport(dup, []);
    expect(r.added).toBe(3);
    expect(r.existing).toBe(1);
    expect(r.counts).toEqual({ done: 1, reading: 1, tbr: 1 });
  });
  it('yalnız başlık satırı: hiç kitap yok', () => {
    const r = planGoodreadsImport(CSV.split('\n')[0] + '\n', []);
    expect(r).toMatchObject({ added: 0, existing: 0 });
  });
});

describe('Goodreads: zor dosyalar', () => {
  const HEAD = 'Book Id,Title,Author,ISBN,ISBN13,My Rating,Number of Pages,Date Read,Date Added,Exclusive Shelf';
  it('boş dosya ve yalnız BOM: Goodreads değil, çökmez', () => {
    expect(detectImportFile('')).toBe('other');
    expect(detectImportFile('\uFEFF')).toBe('other');
    expect(importGoodreads('')).toEqual([]);
  });
  it('kapanmayan tırnak: bozuk sayılır, yarım aktarım yapılmaz', () => {
    const broken = HEAD + '\n1,"Yarım kalan başlık,Yazar,,,0,100,,2025/01/01,read\n2,Sağlam,Yazar,,,0,100,,2025/01/01,read\n';
    expect(detectImportFile(broken)).toBe('broken');
  });
  it('"" kaçışlı tırnaklar bozuk sayılmaz', () => {
    expect(detectImportFile(HEAD + '\n1,"Bir ""alıntı"" kitabı",A,,,0,1,,,read\n')).toBe('goodreads');
  });
  it('eksik sütunlar: Title + Exclusive Shelf yeter, gerisi boş/0 gelir', () => {
    const txt = 'Title,Exclusive Shelf\nSefiller,read\nŞeker Portakalı,to-read\n';
    expect(detectImportFile(txt)).toBe('goodreads');
    const out = importGoodreads(txt);
    expect(out.map((b) => [b.title, b.status, b.author, b.pages, b.rating])).toEqual([['Sefiller', 'done', '', 0, 0], ['Şeker Portakalı', 'tbr', '', 0, 0]]);
  });
  it('"Title" yerine yalnız "Original Title" varsa Goodreads sayılmaz', () => {
    expect(detectImportFile('Original Title,Exclusive Shelf\nX,read\n')).toBe('other');
  });
  it('eksik hücreli satırlar ve boş başlıklar atlanır, çökmez', () => {
    const txt = HEAD + '\n1,Kısa satır\n2,,Yazarsız,,,0,0,,,read\n3,Tam,Yazar,,,9,-5,çöp-tarih,,read\n';
    const out = importGoodreads(txt);
    expect(out.map((b) => b.title)).toEqual(['Kısa satır', 'Tam']);
    expect(out[1].rating).toBe(5);   // 0–5 arası
    expect(out[1].pages).toBe(0);    // negatif sayfa yok
    expect(Number.isFinite(out[1].finished)).toBe(true);
  });
  it('Windows satır sonları (CRLF) ve BOM', () => {
    const txt = '\uFEFF' + HEAD + '\r\n1,İnce Memed,Yaşar Kemal,,,4,436,2020/05/01,2020/01/01,read\r\n';
    expect(detectImportFile(txt)).toBe('goodreads');
    expect(importGoodreads(txt)[0]).toMatchObject({ title: 'İnce Memed', author: 'Yaşar Kemal', status: 'done' });
  });
  it('çok büyük dosya (20.000 kitap) 2 saniyede biter', () => {
    const rows = [HEAD];
    for (let i = 0; i < 20000; i++) rows.push(`${i},"Kitap ${i}, cilt ${i % 7}",Yazar ${i % 300},,"=""978${String(i).padStart(10, '0')}""",${i % 6},${100 + (i % 400)},2024/01/0${1 + (i % 9)},2023/12/01,${['read', 'to-read', 'currently-reading'][i % 3]}`);
    const txt = rows.join('\n');
    const t0 = Date.now();
    expect(detectImportFile(txt)).toBe('goodreads');
    const r = planGoodreadsImport(txt, []);
    expect(r.added).toBe(20000);
    expect(r.counts.done + r.counts.tbr + r.counts.reading).toBe(20000);
    expect(Date.now() - t0).toBeLessThan(2000);
  });
});

describe('Goodreads: aynı kitabın tekrar aktarılması', () => {
  it('aynı dosya ikinci kez: hiçbir şey eklenmez', () => {
    const first = planGoodreadsImport(CSV, []);
    const again = planGoodreadsImport(CSV, first.books);
    expect(again.added).toBe(0);
    expect(again.existing).toBe(3);
  });
  it('aynı ISBN farklı yazımlı başlık: tekrar sayılır', () => {
    const r = planGoodreadsImport(CSV, [{ title: 'Dune', author: 'F. Herbert', isbn: '978-0-441-01359-3' }]);
    expect(r.books.map((b) => b.title)).not.toContain('Dune, Part One');
  });
  it('aynı başlık, farklı yazar: ayrı kitap', () => {
    const r = planGoodreadsImport(CSV, [{ title: 'Ulysses', author: 'Başka Yazar' }]);
    expect(r.books.map((b) => b.title)).toContain('Ulysses');
  });
  it('elle eklenmiş yazarsız kitap: tekrar sayılır', () => {
    expect(planGoodreadsImport(CSV, [{ title: 'ulysses', author: '' }]).existing).toBe(1);
  });
  it('seri eki ve büyük harf İngilizce başlık eşleşir (Türkçe İ/ı tuzağı)', () => {
    expect(normKey('INTO THE WILD')).toBe(normKey('Into the Wild'));
    expect(normKey('Dune (Dune Chronicles, #1)')).toBe(normKey('Dune'));
    expect(normKey('KÜRK MANTOLU MADONNA')).toBe(normKey('Kürk Mantolu Madonna'));
    expect(normKey('İstanbul Hatırası')).toBe(normKey('istanbul hatirasi'));
    expect(normKey('Şeker Portakalı')).toBe(normKey('SEKER PORTAKALI'));
  });
});

describe('Goodreads: kayık satırlar', () => {
  it('tırnaksız virgüllü başlık: satır atlanır ve sayılır, diğerleri doğru', () => {
    const txt = 'Book Id,Title,Author,ISBN,ISBN13,My Rating,Number of Pages,Date Read,Date Added,Exclusive Shelf\n' +
      '1,Kürk Mantolu Madonna (Seri, #1),Sabahattin Ali,,,0,160,,2026/11/01,currently-reading\n' +
      '2,İnce Memed,Yaşar Kemal,,,0,436,,2025/01/10,currently-reading\n';
    const r = planGoodreadsImport(txt, []);
    expect(r.skipped).toBe(1);
    expect(r.books.map((b) => [b.title, b.status])).toEqual([['İnce Memed', 'reading']]);
  });
  it('sondaki boş fazla hücre (virgülle biten satır) kayık sayılmaz', () => {
    const r = planGoodreadsImport('Title,Exclusive Shelf\nSefiller,read,\n', []);
    expect(r).toMatchObject({ added: 1, skipped: 0 });
  });
});
