// Gutenberg'in en çok indirilenlerinden ücretsiz kitaplığa uygun olanları seçer → scripts/catalog/pg-auto.json
// Girdi (önbellek): .catalog-cache/pgmeta/pg_catalog.csv (Gutenberg katalog dosyası) ve s_*.html (indirme sıralaması).
//   node scripts/catalog/pg-pick.mjs [adet=150]
// Kurallar: yalnız İngilizce metin; listede adı geçen HERKES (yazar, çevirmen, editör) en geç 1955'te ölmüş olmalı
// (ölüm yılı bilinmeyen kişi varsa kitap alınmaz); uygunsuz/işe yaramaz türler elenir; aynı kitabın başka baskısı tekilleşir.
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { BOOKS } from './sources.mjs';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const META = join(ROOT, '.catalog-cache', 'pgmeta');
const LIMIT = +process.argv[2] || 150;
const MAX_DIED = 1955;

/** Basit CSV (tırnaklı alan, alan içinde satır sonu). */
function parseCSV(text) {
  const rows = []; let row = [], f = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"') { if (text[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += c; continue; }
    if (c === '"') q = true; else if (c === ',') { row.push(f); f = ''; } else if (c === '\n') { row.push(f); rows.push(row); row = []; f = ''; } else if (c !== '\r') f += c;
  }
  if (f || row.length) { row.push(f); rows.push(row); }
  const [head, ...rest] = rows;
  return rest.map((r) => Object.fromEntries(head.map((h, i) => [h, r[i] || ''])));
}

/** "Austen, Jane, 1775-1817" · "Homer, 751? BCE-651? BCE" · "Garnett, Constance, 1861-1946 [Translator]" */
export function parsePerson(s) {
  const role = (/\[([^\]]+)\]/.exec(s) || [])[1] || 'Author';
  const clean = s.replace(/\[[^\]]+\]/g, '').trim();
  const m = /,\s*(?:active\s*)?(\d{1,4})\??\s*(BCE)?\s*-\s*(\d{1,4})\??\s*(BCE)?\s*$/.exec(clean);
  const died = m ? (m[4] ? -m[3] : +m[3]) : null;   // "... BCE" → eksi yıl
  const name = clean.replace(/,\s*(?:active\s*)?[\d?]+.*$/, '').trim();
  const parts = name.split(/,\s*/);
  // "Tolstoy, Leo, graf" → Leo Tolstoy · "Augustine, of Hippo, Saint" → Augustine · "Baum, L. Frank (Lyman Frank)" → L. Frank Baum
  const given = (parts[1] || '').replace(/\s*\([^)]*\)/g, '').trim();
  const titled = !given || /^[a-zà-ÿ]|\b(Emperor|King|Queen|Saint|Pope|Lord|Sir)\b/.test(given);
  const display = (titled ? parts[0] : `${given} ${parts[0]}`).replace(/\s*\([^)]*\)/g, '').replace(/\s+/g, ' ').trim();
  return { name: display, role, died };
}

// Konu/raf: başvuru kitabı, tıp, büyü, cinsellik vb. ücretsiz kitaplığa girmez.
const BAD = /occult|demonolog|magic\b|spiritualism|theosoph|medicine|medical|antiquities|mathematic|calculus|natural history|science -- |erotic|sexual|sex instruction|cook(ery|ing|books)|periodicals|dictionar|encyclop|index(es)?\b|catalogs?\b|phrase books|readers \(|textbooks|grammar|bibliograph|maps|tables|recipes|almanac|directories|law\b.*statutes|census|cipher|cryptograph|calendars/i;

export function catOf(b) {
  const s = (b.Bookshelves + ' ; ' + b.Subjects);
  if (/Category: Poetry|-- Poetry|\bPoetry\b/i.test(s)) return 'siir';
  if (/Category: Plays|Drama|Tragedies|Comedies/i.test(s)) return 'tiyatro';
  if (/Category: Children|Juvenile|Fairy tales|Children's/i.test(s)) return 'cocuk';
  // "Kutsal kitaplar" rafı yalnız kutsal metinlerdir; din üzerine kitaplar felsefe rafına
  if (/Category: Religion|Bible|Christian|Theology|Sermons|Devotional|Spiritual/i.test(s)) return 'felsefe';
  if (/Category: Philosophy|Philosophy|Ethics/i.test(s)) return 'felsefe';
  if (/Short stories/i.test(s)) return 'oyku';
  if (/Fiction|Novel|Category: (Novels|Adventure|Science-Fiction|Crime|Mystery|Horror|Romance|Humour|Fantasy)/i.test(s)) return 'roman';
  if (/Category: (History|Biographies|Travel)|History|Biography|Description and travel|Memoir|Autobiograph/i.test(s)) return 'tarih';
  return 'diger';
}

// Ad: cilt cilt baskılar ve "bütün eserler" yığınları (tek kitap gibi okunmaz, çok yer kaplar).
const BAD_TITLE = /\bvol(ume)?\.?\s*[0-9ivx]|\(of \d+\)|complete works|entire project gutenberg|complete project gutenberg|works of |first folio|— complete|-- complete|\. complete|memoirs of jacques casanova|book of enoch|key of solomon|roll call/i;

// Elle çıkarılanlar: çok büyük ama az okunacak (paket boyutu) ya da başka baskısı zaten var.
const BLOCK = new Set([8419, 10800, 52106, 15000, 44608, 45634, 34122, 27200]);

const norm = (t) => t.toLowerCase().split(/[:;\n]|, or,? /)[0].replace(/^(the|a|an) /, '').replace(/[^a-z0-9]+/g, ' ').trim();

// Doğrudan çalıştırılınca seçer; testten içe aktarılınca yalnız yardımcılar.
if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) main();

function main() {
  const cat = Object.fromEntries(parseCSV(readFileSync(join(META, 'pg_catalog.csv'), 'utf8')).map((r) => [r['Text#'], r]));
  const pages = readdirSync(META).filter((f) => /^s_\d+\.html$/.test(f)).sort((a, b) => +a.match(/\d+/)[0] - +b.match(/\d+/)[0]);
  const ranked = [...new Set(pages.flatMap((f) => [...readFileSync(join(META, f), 'utf8').matchAll(/href="\/ebooks\/(\d+)"/g)].map((m) => m[1])))];

  // Elle yazılan kitaplar (önceki otomatik seçim sayılmaz, o yeniden üretiliyor)
  const AUTO_FILE = join(ROOT, 'scripts', 'catalog', 'pg-auto.json');
  let prev = new Set();
  try { prev = new Set(JSON.parse(readFileSync(AUTO_FILE, 'utf8')).map((b) => 'pg' + b.pg)); } catch { /* ilk çalıştırma */ }
  const manual = BOOKS.filter((b) => !prev.has(b.id));
  const have = new Set(manual.filter((b) => b.src.pg).map((b) => String(b.src.pg)));
  const seen = new Set(manual.map((b) => norm(b.title)));
  const out = [], why = {};
  const skip = (k) => { why[k] = (why[k] || 0) + 1; };
  for (const id of ranked) {
    const b = cat[id];
    if (!b) { skip('katalogda yok'); continue; }
    if (have.has(id)) { skip('zaten var'); continue; }
    if (BLOCK.has(+id)) { skip('elle çıkarıldı'); continue; }
    if (b.Type !== 'Text' || b.Language !== 'en') { skip('dil/tür'); continue; }
    if (BAD.test(b.Subjects + ' ' + b.Bookshelves + ' ' + b.Title)) { skip('uygunsuz tür'); continue; }
    if (BAD_TITLE.test(b.Title)) { skip('cilt/bütün eserler'); continue; }
    const people = b.Authors.split(';').map((x) => x.trim()).filter(Boolean).map(parsePerson);
    if (!people.length || people.some((p) => p.died === null)) { skip('ölüm yılı bilinmeyen kişi'); continue; }
    const died = Math.max(...people.map((p) => p.died));
    if (died > MAX_DIED) { skip('telif sürüyor (Türkiye)'); continue; }
    const shelf = catOf(b);
    if (shelf === 'diger') { skip('rafı belirsiz'); continue; }
    const title = b.Title.split(/\n|\r/)[0].replace(/\s*:\s*$/, '').trim();
    const key = norm(title);
    if (!key || seen.has(key)) { skip('aynı kitabın başka baskısı'); continue; }
    seen.add(key);
    const authors = people.filter((p) => /Author|Creator/i.test(p.role)).map((p) => p.name);
    const trs = people.filter((p) => /Translator/i.test(p.role)).map((p) => p.name);
    const author = (authors.join(', ') || people[0].name) + (trs.length ? ` (tr. ${trs.join(', ')})` : '');
    out.push({ pg: +id, title: title.length > 90 ? title.slice(0, 88).replace(/\s+\S*$/, '') + '…' : title, author, died, cat: shelf });
    if (out.length >= LIMIT) break;
  }
  writeFileSync(AUTO_FILE, JSON.stringify(out, null, 1) + '\n');
  console.log(`${out.length} kitap seçildi (${ranked.length} sıralı kimlikten). Elenenler:`, why);
  const cats = {}; for (const b of out) cats[b.cat] = (cats[b.cat] || 0) + 1;
  console.log('raflar:', cats);
}
