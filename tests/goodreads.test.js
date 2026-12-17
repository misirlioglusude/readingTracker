import { describe, it, expect } from 'vitest';
import { importGoodreads, isGoodreadsCSV, detectImportFile, planGoodreadsImport } from '../src/lib/goodreads.js';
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
    const out = importGoodreads(CSV, (t) => t === 'Ulysses');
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
