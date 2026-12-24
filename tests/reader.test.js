// Ücretsiz kitaplık ve okuyucu: saf hesaplar (lib/reader.js) ve katalog ayrıştırıcısı (scripts/catalog/html.mjs).
import { describe, it, expect } from 'vitest';
import { readFileSync, existsSync } from 'node:fs';
import { pagesFor, filterCatalog, catsOf, chapterSizes, clampPos, fractionAt, pageAt, scrollRatio, fontIndex, quoteFromSelection, libraryBookFor } from '../src/lib/reader.js';
import { htmlToBlocks, toChapters, decode } from '../scripts/catalog/html.mjs';
import { backStep } from '../src/lib/back.js';

const CAT = [
  { id: 'a', title: 'Kürk Mantolu Madonna', author: 'Sabahattin Ali', lang: 'tr', cat: 'roman' },
  { id: 'b', title: 'Dracula', author: 'Bram Stoker', lang: 'en', cat: 'roman' },
  { id: 'c', title: 'Kur\'an-ı Kerim Meali', author: 'Ruvvâd', lang: 'tr', cat: 'dini' },
  { id: 'd', title: 'Alice', author: 'Lewis Carroll', lang: 'en', cat: 'cocuk' }
];

describe('katalog', () => {
  it('arayüz dilindeki kitaplar önce; raf ve dil süzülür', () => {
    expect(filterCatalog(CAT, {}, 'tr').map((b) => b.id).slice(0, 2).sort()).toEqual(['a', 'c']);
    expect(filterCatalog(CAT, {}, 'en')[0].lang).toBe('en');
    expect(filterCatalog(CAT, { cat: 'dini' }).map((b) => b.id)).toEqual(['c']);
    expect(filterCatalog(CAT, { lang: 'en' }).map((b) => b.id).sort()).toEqual(['b', 'd']);
  });
  it('arama Türkçe harf ve büyük/küçük harf duyarsız (ad + yazar)', () => {
    expect(filterCatalog(CAT, { q: 'kurk' }).map((b) => b.id)).toEqual(['a']);
    expect(filterCatalog(CAT, { q: 'SABAHATTİN' }).map((b) => b.id)).toEqual(['a']);
    expect(filterCatalog(CAT, { q: 'yok böyle' })).toEqual([]);
    expect(filterCatalog(CAT, { q: 'kuran' }).map((b) => b.id)).toEqual(['c']);
  });
  it('boş raf gösterilmez, raf sırası sabit', () => {
    expect(catsOf(CAT)).toEqual(['dini', 'roman', 'cocuk']);
  });
  it('sayfa sayısı harften; en az 1', () => {
    expect(pagesFor(0)).toBe(1);
    expect(pagesFor(18000)).toBe(10);
  });
  it('katalog kitabının kitaplıktaki karşılığı', () => {
    expect(libraryBookFor([{ id: 'x', catalogId: 'a' }], 'a').id).toBe('x');
    expect(libraryBookFor([{ id: 'x' }], 'a')).toBe(null);
  });
});

describe('okuyucu: kalınan yer ve sayfa', () => {
  const book = { ch: [{ t: '1', p: ['a'.repeat(1000)] }, { t: '2', p: ['b'.repeat(500), { n: 1, a: 'عربى', t: 'c'.repeat(500) }] }] };
  const sizes = chapterSizes(book);
  it('bölüm boyları: ayette Arapça sayılmaz', () => expect(sizes).toEqual([1000, 1000]));
  it('bozuk kayıt başa döner, taşan bölüm sona', () => {
    expect(clampPos(undefined, 2)).toEqual({ ch: 0, y: 0 });
    expect(clampPos({ ch: 'x', y: 'y' }, 2)).toEqual({ ch: 0, y: 0 });
    expect(clampPos({ ch: 9, y: 4 }, 2)).toEqual({ ch: 1, y: 1 });
  });
  it('okunan oran ve sayfa', () => {
    expect(fractionAt(sizes, { ch: 1, y: 0.5 })).toBe(0.75);
    expect(pageAt(sizes, { ch: 1, y: 1 }, 40)).toBe(40);
    expect(pageAt(sizes, { ch: 0, y: 0 }, 40)).toBe(0);
    expect(pageAt(sizes, { ch: 0, y: 0.001 }, 40)).toBe(1);
  });
  it('kaydırma oranı ekranın altından; kısa bölüm hemen okunmuş sayılır', () => {
    expect(scrollRatio(0, 500, 400)).toBe(1);
    expect(scrollRatio(500, 500, 2000)).toBe(0.5);
    expect(scrollRatio(1500, 500, 2000)).toBe(1);
  });
  it('yazı boyutu sınırda kalır', () => {
    expect(fontIndex(-3)).toBe(0);
    expect(fontIndex(99)).toBe(4);
    expect(fontIndex('x')).toBe(1);
  });
  it('seçimden alıntı: boşluk sadeleşir, boş ve çok uzun seçim', () => {
    expect(quoteFromSelection('  Bir   satır\n ve öbürü ')).toBe('Bir satır ve öbürü');
    expect(quoteFromSelection(' ')).toBe(null);
    expect(quoteFromSelection('kelime '.repeat(1000), 50).length).toBeLessThanOrEqual(51);
  });
  it('Android geri: okuyucu açıksa önce o kapanır (pencereden önce)', () => {
    expect(backStep({ reading: true, sheet: true, stage: 'app' })).toBe('reading');
    expect(backStep({ reader: true, reading: true, stage: 'app' })).toBe('reader');
  });
});

describe('katalog derleyici (HTML → paragraf)', () => {
  it('başlık ve paragraf; sayfa numarası ve gezinti atlanır', () => {
    const b = htmlToBlocks('<h2>Bölüm I</h2><p>Bir <span class="pagenum">12</span>gün&nbsp;geldi.</p><div class="toc"><p>İçindekiler</p></div><p>İkinci</p>', { skipClass: /^(pagenum|toc)$/ });
    expect(b).toEqual([{ h: 2, text: 'Bölüm I' }, { text: 'Bir gün geldi.' }, { text: 'İkinci' }]);
  });
  it('Vikikaynak: <br>&emsp; ile ayrılan paragraflar bölünür; şiir satırları korunur', () => {
    const prose = '<p><br>&#8195;&#8195;' + 'Uzun bir cümle '.repeat(12) + '<br>&#8195;&#8195;' + 'İkinci paragraf '.repeat(12) + '</p>';
    expect(htmlToBlocks(prose).length).toBe(2);
    expect(htmlToBlocks('<div class="poem"><p>Kısa satır<br>&#8195;İkinci satır</p></div>')).toEqual([{ text: 'Kısa satır\nİkinci satır' }]);
  });
  it('yumuşak tire ve süslü harf', () => {
    expect(htmlToBlocks('<p>öğ\u00adrenmek bakıyor\u00ad du</p>')[0].text).toBe('öğrenmek bakıyordu');
    expect(htmlToBlocks('<p><img alt="M" src="x.png">R. BENNET</p>')[0].text).toBe('MR. BENNET');
  });
  it('HTML çıktıya girmez: etiket metin olarak kalır, betik atlanır', () => {
    const b = htmlToBlocks('<p>&lt;img src=x onerror=alert(1)&gt;</p><script>alert(1)</script>');
    expect(b).toEqual([{ text: '<img src=x onerror=alert(1)>' }]);
    expect(decode('&#x130;&amp;&bogus;')).toBe('İ&&bogus;');
  });
  it('bölümler: kapak satırları bölüm adına katılmaz, kısa ara başlık sonrakine katılır', () => {
    const blocks = [{ h: 1, text: 'Kitap' }, { h: 2, text: 'by Yazar' }, { h: 2, text: 'BİRİNCİ KISIM' }, { h: 2, text: 'I' }, { text: 'x'.repeat(500) }, { h: 2, text: 'II' }, { text: 'y'.repeat(500) }];
    expect(toChapters(blocks, { splitAt: 2, minChars: 100 }).map((c) => c.t)).toEqual(['I', 'II']);
  });
});

// Pakette kitap varsa: dizin ve dosyalar tutarlı, lisans tanımlı, kimlik güvenli.
const IDX = new URL('../public/books/index.json', import.meta.url);
describe.runIf(existsSync(IDX))('paketteki kitaplar', () => {
  const idx = JSON.parse(readFileSync(IDX, 'utf8'));
  it('her kitabın dosyası var, kimliği güvenli, lisansı bilinen', () => {
    for (const b of idx.books) {
      expect(b.id).toMatch(/^[a-z0-9-]+$/);
      expect(['pd', 'quranenc', 'ytc', 'izin']).toContain(b.license);
      if (b.license === 'izin') expect(typeof b.permitFrom === 'string' && b.permitFrom.length > 1, b.id).toBe(true);
      expect(existsSync(new URL(`../public/books/${b.id}.book`, import.meta.url))).toBe(true);
      expect(b.chars).toBeGreaterThan(1000);
    }
  });
  it('Türkiye ölçüsü: telifsiz kitapta yazar en geç 1955te ölmüş', () => {
    for (const b of idx.books.filter((x) => x.license === 'pd')) expect(b.died, b.id).toBeLessThanOrEqual(1955);
  });
});

describe('Gutenberg seçici', async () => {
  const { parsePerson } = await import('../scripts/catalog/pg-pick.mjs');
  it('ölüm yılını ve adı okur', () => {
    expect(parsePerson('Austen, Jane, 1775-1817')).toEqual({ name: 'Jane Austen', role: 'Author', died: 1817 });
    expect(parsePerson('Tolstoy, Leo, graf, 1828-1910')).toMatchObject({ name: 'Leo Tolstoy', died: 1910 });
    expect(parsePerson('Garnett, Constance, 1861-1946 [Translator]')).toMatchObject({ role: 'Translator', died: 1946 });
    expect(parsePerson('Baum, L. Frank (Lyman Frank), 1856-1919').name).toBe('L. Frank Baum');
    expect(parsePerson('Aristotle, 384 BCE-322 BCE').died).toBe(-322);
  });
  it('ölüm yılı yoksa null (kitap alınmaz)', () => {
    expect(parsePerson('Anonymous').died).toBeNull();
    expect(parsePerson('Smith, John, 1950-').died).toBeNull();
  });
});

describe('izinli kitap hattı (PDF/EPUB)', async () => {
  const { pdfLinesToBlocks, permitProblem } = await import('../scripts/catalog/file.mjs');
  // 3 sayfalık sahte PDF: üstte tekrar eden kitap adı, altta sayfa numarası, büyük başlık, girintili paragraf, satır sonu tiresi
  const L = (text, y, { x = 50, size = 10, w = 300 } = {}) => ({ text, x, xEnd: x + w, y, size });
  const page = (n, body) => ({ lines: [L('KÜÇÜK KİTAP', 20, { x: 150, w: 80, size: 8 }), ...body, L(String(n), 780, { x: 190, w: 10, size: 8 })] });
  const pages = [
    page(1, [L('BİRİNCİ BÖLÜM', 100, { size: 16, w: 140 }), L('Sabah erkenden kalktı ve pencereden dışarı bak-', 130),
      L('tı. Hava çok güzeldi.', 143, { w: 120 }), L('Yeni bir paragraf girintiyle başlar ve', 156, { x: 62, w: 288 }), L('sürer gider.', 169, { w: 70 })]),
    page(2, [L('Sayfa geçişinde paragraf sürmez çünkü önceki satır', 100, { x: 62, w: 288 }), L('kısaydı ve noktayla bitti.', 113, { w: 140 })]),
    page(3, [L('İKİNCİ BÖLÜM', 100, { size: 16, w: 140 }), L('Son söz burada yazılıdır ve bitmektedir.', 130, { w: 300 })])
  ];
  it('üst bilgi ve sayfa numarası atılır, başlıklar ve paragraflar çıkar', () => {
    const b = pdfLinesToBlocks(pages);
    expect(b.map((x) => x.text).join('|')).not.toMatch(/KÜÇÜK KİTAP|\|\d\|/);
    expect(b.filter((x) => x.h).map((x) => x.text)).toEqual(['BİRİNCİ BÖLÜM', 'İKİNCİ BÖLÜM']);
    const p = b.filter((x) => !x.h).map((x) => x.text);
    expect(p[0]).toBe('Sabah erkenden kalktı ve pencereden dışarı baktı. Hava çok güzeldi.');
    expect(p[1]).toBe('Yeni bir paragraf girintiyle başlar ve sürer gider.');
    expect(p[2]).toBe('Sayfa geçişinde paragraf sürmez çünkü önceki satır kısaydı ve noktayla bitti.');
    expect(p).toHaveLength(4);
  });
  it('bölüm kalıbı küçük yazılı başlığı da bölüm yapar; dropRe satır atar', () => {
    const pg = [{ lines: [L('1. Söz', 100), L('Metin burada başlar ve uzun uzun sürer gider bir süre.', 120), L('Yayınevi damgası', 140, { w: 80 })] }];
    const b = pdfLinesToBlocks(pg, { chapterRe: /^\d+\. Söz$/, dropRe: /damgası$/ });
    expect(b).toEqual([{ h: 2, text: '1. Söz' }, { text: 'Metin burada başlar ve uzun uzun sürer gider bir süre.' }]);
  });
  it('izin kaydı eksikse kitap derlenmez', () => {
    const ok = { license: 'izin', permit: { from: 'X Yayınları', date: '2026-12-21', ref: 'e-posta' } };
    expect(permitProblem(ok)).toBeNull();
    expect(permitProblem({ license: 'pd' })).toBeNull();
    expect(permitProblem({ license: 'izin' })).toMatch(/from, date, ref/);
    expect(permitProblem({ ...ok, permit: { ...ok.permit, date: '21.12.2026' } })).toMatch(/YYYY-MM-DD/);
  });
  it('sources.mjs: her izinli kitabın izin kaydı tam', async () => {
    const { BOOKS } = await import('../scripts/catalog/sources.mjs');
    for (const b of BOOKS) expect(permitProblem(b), b.id).toBeNull();
  });
});
