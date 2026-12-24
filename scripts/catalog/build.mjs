// Ücretsiz kitaplık kataloğunu derler: kaynaklardan indirir (önbellekli, yavaş), düz metne çevirir,
// public/books/<id>.json ve public/books/index.json yazar. Uygulama bunları paketten okur (internet gerekmez).
//
//   node scripts/catalog/build.mjs            hepsi
//   node scripts/catalog/build.mjs pg84 ...   yalnız bu kimlikler (index yine tümünden yazılır)
//
// İndirilenler .catalog-cache/ altında kalır (git'e girmez); yeniden derleme ağa çıkmaz.
import { mkdir, readFile, writeFile, readdir, stat, unlink } from 'node:fs/promises';
import { gzipSync } from 'node:zlib';
import { existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { BOOKS, SURAS } from './sources.mjs';
import { htmlToBlocks, toChapters, bestChapters, charCount } from './html.mjs';
import { fileChapters, permitProblem } from './file.mjs';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const CACHE = join(ROOT, '.catalog-cache');
const OUT = join(ROOT, 'public', 'books');
const UA = 'SayfaCatalogBuilder/0.1 (offline catalog build; low volume)';
const WAIT = { 'tr.wikisource.org': 2000, 'www.gutenberg.org': 1500, 'quranenc.com': 400, 'ebible.org': 1000 };
const last = {};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function get(url, file, { binary = false } = {}) {
  const path = join(CACHE, file);
  if (existsSync(path)) return binary ? readFile(path) : readFile(path, 'utf8');
  const host = new URL(url).host;
  for (let attempt = 0; attempt < 6; attempt++) {
    const wait = (last[host] || 0) + (WAIT[host] || 1000) - Date.now();
    if (wait > 0) await sleep(wait);
    last[host] = Date.now();
    const r = await fetch(url, { headers: { 'User-Agent': UA } });
    if (r.status === 429 || r.status >= 500) {
      const ra = +r.headers.get('retry-after') || 20 * (attempt + 1);
      console.warn(`  ${r.status} ${host}, ${ra} sn bekleniyor`);
      await sleep(ra * 1000);
      continue;
    }
    if (!r.ok) throw new Error(`${r.status} ${url}`);
    const body = binary ? Buffer.from(await r.arrayBuffer()) : await r.text();
    await mkdir(join(CACHE, file, '..'), { recursive: true });
    await writeFile(path, body);
    return body;
  }
  throw new Error('vazgeçildi: ' + url);
}

const safe = (s) => s.replace(/[^\p{L}\p{N}]+/gu, '_').slice(0, 80);

/* ---------- Vikikaynak ---------- */
const WS_SKIP = /^(ws-noexport|noprint|pagenum|ws-pagenum|mw-editsection|navbox|licenseContainer|licence|license|reference|references|mw-references-wrap|catlinks|headertemplate|ws-header|toc|mw-cite-backlink|metadata|ambox|wst-header|mw-empty-elt|prp-pages-output-warning|ws-summary)$/i;

/** Sayfanın içeriği (HTML). Önce API önbelleği (eski derlemeler), yoksa sayfanın normal görünümü: API anonim
 * isteklere sık 429 veriyor, görünüm önbellekten gelir. */
async function wsParse(title) {
  const old = join(CACHE, 'ws', safe(title) + '.json');
  if (existsSync(old)) { const j = JSON.parse(await readFile(old, 'utf8')); if (j.parse) return j.parse.text; }
  const html = await get('https://tr.wikisource.org/wiki/' + encodeURIComponent(title.replace(/ /g, '_')).replace(/%2F/g, '/'), `wsv/${safe(title)}.html`);
  const a = html.indexOf('id="mw-content-text"');
  if (a < 0) throw new Error('Vikikaynak: sayfa yok: ' + title);
  const start = html.indexOf('>', a) + 1;
  let end = html.indexOf('<div class="printfooter"', start);
  if (end < 0) end = html.indexOf('id="catlinks"', start);
  return html.slice(start, end < 0 ? undefined : end);
}

/** Bir Vikikaynak sayfası: içindeki alt sayfa bağlantıları (Kuyucaklı Yusuf/…) varsa onları da sırayla alır. */
async function wsChapters(title, { asOne = false } = {}) {
  const html = await wsParse(title);
  const blocks = htmlToBlocks(html, { skipClass: WS_SKIP });
  const words = blocks.reduce((a, b) => a + b.text.split(/\s+/).length, 0);
  // Yalnız alt sayfa listesi olan sayfa
  const subs = [...html.matchAll(/<a href="\/wiki\/([^"#?]+)"[^>]*>/g)].map((m) => decodeURIComponent(m[1]).replace(/_/g, ' '))
    .filter((s) => s.startsWith(title + '/'));
  if (words < 150 && subs.length) {
    const out = [];
    for (const s of [...new Set(subs)]) out.push(...await wsChapters(s, { asOne }));
    return out;
  }
  if (asOne) return [{ t: title.split('/').pop(), p: blocks.filter((b) => !b.h || b.h > 2 || b.text !== title).map((b) => b.text) }];
  const ch = toChapters(blocks, { splitAt: 3, title: title.split('/').pop(), minChars: 300 });
  return ch;
}

async function wsAuthorWorks(page, { minWords = 100, skip = /^$/ } = {}) {
  let titles;
  const old = join(CACHE, 'ws', `author_${safe(page)}.json`);
  if (existsSync(old)) { const pg = JSON.parse(await readFile(old, 'utf8')).query.pages; titles = ((Array.isArray(pg) ? pg : Object.values(pg))[0].links || []).map((l) => l.title); }
  else {
    const html = await wsParse(page);
    titles = [...new Set([...html.matchAll(/<a href="\/wiki\/([^"#?]+)"/g)].map((m) => decodeURIComponent(m[1]).replace(/_/g, ' ')).filter((t) => !t.includes(':') && t !== 'Ana Sayfa'))];
  }
  titles = titles.filter((t) => !skip.test(t));
  const out = [];
  for (const t of titles) {
    let ch;
    try { ch = await wsChapters(t, { asOne: true }); } catch (e) { console.warn('  atlandı:', t, e.message); continue; }
    for (const c of ch) {
      c.p = c.p.filter((p) => !/^(Kaynak|Telif|Bu eser|This work)\b/.test(p));
      const w = c.p.join(' ').split(/\s+/).length;
      if (w >= minWords) out.push({ t: t.replace(/ \((hikâye|Ömer Seyfettin|Mehmet Akif Ersoy|Sabahattin Ali|Namık Kemal)\)$/, ''), p: c.p });
    }
  }
  return out.sort((a, b) => a.t.localeCompare(b.t, 'tr'));
}

/* ---------- Project Gutenberg ---------- */
const PG_SKIP = /^(pagenum|pg-boilerplate|pgheader|pgfooter|toc|caption|figcenter|figleft|figright|footnotes?|fnanchor|illus|blockquot_toc|chapterhead_toc|tnote|transnote|mynote|index)$/i;
async function pgChapters(n) {
  const html = await get(`https://www.gutenberg.org/cache/epub/${n}/pg${n}-images.html`, `pg/${n}.html`);
  const tr = /Translator:\s*([^<\n]+)/.exec(html);
  if (tr) console.log(`  çevirmen: ${tr[1].trim()}`);
  const body = html.replace(/^[\s\S]*?\*\*\* ?START OF (THE|THIS) PROJECT GUTENBERG[^*]*\*\*\*/i, '').replace(/\*\*\* ?END OF (THE|THIS) PROJECT GUTENBERG[\s\S]*$/i, '');
  const blocks = htmlToBlocks(body, { skipClass: PG_SKIP, skipId: /^(pg-header|pg-footer|toc)/i });
  const best = bestChapters(blocks, { minChars: 600, dropTitle: /^(contents|table of contents|list of illustrations|illustrations|transcriber|the project gutenberg|full project gutenberg)/i });
  return best.map((c) => ({ ...c, p: c.p.filter((p) => !/project gutenberg/i.test(p)) }));
}

/* ---------- QuranEnc ---------- */
async function quranChapters(key) {
  const out = [];
  for (let s = 1; s <= 114; s++) {
    const j = JSON.parse(await get(`https://quranenc.com/api/v1/translation/sura/${key}/${s}`, `quranenc/${key}/${s}.json`));
    out.push({ t: `${s}. ${SURAS[s - 1]}`, p: j.result.map((a) => ({ n: +a.aya, a: a.arabic_text, t: a.translation + (a.footnotes ? `\n${a.footnotes}` : '') })) });
  }
  const info = JSON.parse(await get('https://quranenc.com/api/v1/translations/list', 'quranenc/list.json')).translations.find((x) => x.key === key);
  return { chapters: out, version: info && info.version, sourceUrl: `https://quranenc.com/en/browse/${key}` };
}

/* ---------- eBible YTC ---------- */
let ytc = null;
async function ytcChapters(codes) {
  if (!ytc) {
    const zip = join(CACHE, 'ebible', 'turytc_vpl.zip');
    await get('https://ebible.org/Scriptures/turytc_vpl.zip', 'ebible/turytc_vpl.zip', { binary: true });
    await get('https://ebible.org/Scriptures/turytc_readaloud.zip', 'ebible/turytc_readaloud.zip', { binary: true });
    const txt = execFileSync('unzip', ['-p', zip, 'turytc_vpl.txt'], { maxBuffer: 64 << 20 }).toString('utf8');
    ytc = { verses: txt.split('\n').filter(Boolean), names: {} };
    const ra = join(CACHE, 'ebible', 'turytc_readaloud.zip');
    const list = execFileSync('unzip', ['-Z1', ra], { maxBuffer: 16 << 20 }).toString().split('\n');
    for (const f of list) {
      const m = /_\d+_([0-9A-Z]{3})_0*1_read\.txt$/.exec(f);
      if (!m) continue;
      const first = execFileSync('unzip', ['-p', ra, f]).toString('utf8').replace(/^\uFEFF/, '').split('\n')[0].trim().replace(/\.$/, '');
      ytc.names[m[1]] = first.toLocaleLowerCase('tr').replace(/(^|[\s.'’])(\p{L})/gu, (x, a, b) => a + b.toLocaleUpperCase('tr'));
    }
  }
  const alias = { MRK: 'MAR', JHN: 'JOH', PHP: 'PHI', JAS: 'JAM', '1JN': '1JO', '2JN': '2JO', '3JN': '3JO', EZK: 'EZE', SNG: 'SOL', JOL: 'JOE', NAM: 'NAH' };
  const out = [];
  for (const code of codes) {
    const vc = alias[code] || code, name = ytc.names[code] || code;
    const byCh = new Map();
    for (const line of ytc.verses) {
      const m = /^(\S+) (\d+):(\d+) (.*)$/.exec(line);
      if (!m || m[1] !== vc) continue;
      if (!byCh.has(+m[2])) byCh.set(+m[2], []);
      byCh.get(+m[2]).push({ n: +m[3], t: m[4].trim() });
    }
    for (const [c, vs] of byCh) out.push({ t: `${name} ${c}`, p: vs });
  }
  return out;
}

/* ---------- düzenleme ---------- */
/** Kapak sayfası satırları (ad, yazar, yayınevi): ilk uzun paragraftan önceki kısa satırlar atılır. */
function dropFrontMatter(chapters) {
  const c = chapters[0];
  if (!c) return chapters;
  const i = c.p.findIndex((p) => typeof p === 'string' && p.length > 200);
  if (i > 0 && i <= 12) c.p = c.p.slice(i);
  return chapters;
}

/** Çok uzun bölümler paragraf sınırında bölünür (okuyucu bir seferde bir bölüm çizer). */
export function splitLong(chapters, max = 40000) {
  const out = [];
  for (const c of chapters) {
    const size = c.p.reduce((a, p) => a + (typeof p === 'string' ? p.length : (p.t || '').length), 0);
    if (size <= max * 1.3) { out.push(c); continue; }
    const n = Math.ceil(size / max), target = size / n;
    let cur = [], len = 0, k = 1;
    for (const p of c.p) {
      cur.push(p); len += typeof p === 'string' ? p.length : (p.t || '').length;
      if (len >= target && k < n) { out.push({ t: `${c.t} (${k}/${n})`, p: cur }); cur = []; len = 0; k++; }
    }
    if (cur.length) out.push({ t: `${c.t} (${k}/${n})`, p: cur });
  }
  return out;
}

/* ---------- derleme ---------- */
async function build(b) {
  let chapters, extra = {};
  const bad = permitProblem(b);
  if (bad) throw new Error(bad);
  if (b.src.file) { chapters = await fileChapters(join(ROOT, 'books-in', b.src.file), b.src); extra.permitFrom = b.permit.from; }
  else if (b.src.pg) { chapters = await pgChapters(b.src.pg); extra.origin = 'pg' + b.src.pg; }   // PG lisansı: metin lisanssız dağıtılınca PG adı anılmaz
  else if (b.src.ws) {
    chapters = [];
    for (const t of b.src.ws) chapters.push(...await wsChapters(t, { asOne: b.src.ws.length > 1 && !t.includes('/') }));
    extra.sourceUrl = 'https://tr.wikisource.org/wiki/' + encodeURIComponent(b.src.ws[0].split('/')[0].replace(/ /g, '_'));
  } else if (b.src.wsAuthor) {
    chapters = await wsAuthorWorks(b.src.wsAuthor, b.src);
    extra.sourceUrl = 'https://tr.wikisource.org/wiki/' + encodeURIComponent(b.src.wsAuthor.replace(/ /g, '_'));
  } else if (b.src.quranenc) { const q = await quranChapters(b.src.quranenc); chapters = q.chapters; extra.version = q.version; extra.sourceUrl = q.sourceUrl; }
  else if (b.src.ytc) { chapters = await ytcChapters(b.src.ytc); extra.sourceUrl = 'https://ebible.org/find/details.php?id=turytc'; }
  if (!chapters || !chapters.length) throw new Error('boş: ' + b.id);
  if (b.src.ws || b.src.pg || b.src.file) dropFrontMatter(chapters);
  if (!b.src.quranenc && !b.src.ytc) chapters = splitLong(chapters);
  const chars = charCount(chapters);
  const meta = { id: b.id, title: b.title, author: b.author, lang: b.lang, cat: b.cat, license: b.license || 'pd',
    ...(b.died ? { died: b.died } : {}), ...(b.year ? { year: b.year } : {}), ...(b.rtlPart ? { arabic: true } : {}), ...extra,
    chapters: chapters.length, chars };
  // Paket küçük kalsın diye gzip'li (düz metin ~3 kat küçülür); uygulama DecompressionStream ile açar (catalog.js).
  // Uzantı bilerek .book: sunucular .gz'yi "Content-Encoding" ile yollayıp ikinci kez açtırmasın.
  const body = gzipSync(JSON.stringify({ ...meta, ch: chapters }), { level: 9 });
  await writeFile(join(OUT, b.id + '.book'), body);
  return { ...meta, kb: Math.round(body.length / 1024) };
}

const only = process.argv.slice(2);
await mkdir(OUT, { recursive: true });
await mkdir(CACHE, { recursive: true });
const prev = existsSync(join(OUT, 'index.json')) ? JSON.parse(await readFile(join(OUT, 'index.json'), 'utf8')).books : [];
const index = [];
for (const b of BOOKS) {
  const old = prev.find((x) => x.id === b.id);
  if (only.length && !only.includes(b.id) && existsSync(join(OUT, b.id + '.book'))) { if (old) index.push(old); continue; }
  process.stdout.write(`${b.id} … `);
  try {
    const m = await build(b);
    console.log(`${m.chapters} bölüm, ${Math.round(m.chars / 1000)}k harf, ${m.kb} KB`);
    index.push(m);
  } catch (e) { console.log('HATA', e.message); if (old) index.push(old); }
}
await writeFile(join(OUT, 'index.json'), JSON.stringify({ v: 1, built: new Date().toISOString().slice(0, 10), books: index }));
// Listede olmayan eski dosyalar (çıkarılan kitap, eski .json biçimi) pakete girmesin
const keep = new Set(['index.json', ...index.map((m) => m.id + '.book')]);
let total = 0;
for (const f of await readdir(OUT)) {
  if (!keep.has(f)) { await unlink(join(OUT, f)); continue; }
  total += (await stat(join(OUT, f))).size;
}
console.log(`\n${index.length} kitap, toplam ${(total / 1048576).toFixed(1)} MB`);
