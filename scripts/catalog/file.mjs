// İzinli kitaplar: yayıncının verdiği PDF / EPUB dosyasını ücretsiz kitaplık biçimine (bölüm + düz paragraf) çevirir.
// Dosyalar books-in/ altında durur (git'e girmez); izin kaydı sources.mjs'de kitabın `permit` alanındadır.
//
// Saf kısım (testli): pdfLinesToBlocks — sayfa satırlarından başlık/paragraf çıkarır, tekrar eden üst/alt bilgiyi ve
// sayfa numaralarını atar, satır sonu tirelerini birleştirir. Dosya okuma: pdfjs-dist (yalnız derlemede) ve unzip.
import { execFileSync } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { posix } from 'node:path';
import { htmlToBlocks, bestChapters, decode } from './html.mjs';

/** İzinli kitabın eksiği varsa ne eksik (yoksa null). İzin kaydı olmayan kitap derlemeye girmez. */
export function permitProblem(b) {
  if (b.license !== 'izin') return null;
  const p = b.permit || {};
  const miss = ['from', 'date', 'ref'].filter((k) => !String(p[k] || '').trim());
  if (miss.length) return 'izin kaydı eksik: ' + miss.join(', ');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(p.date)) return 'izin tarihi YYYY-MM-DD olmalı';
  return null;
}

const median = (a) => { const s = [...a].sort((x, y) => x - y); return s.length ? s[s.length >> 1] : 0; };
const ENDS = /[.!?…:;"»”’)\]]$/;

/**
 * pages: [{ lines: [{ text, x, xEnd, y, size }] }]  (y yukarıdan aşağı artar; aynı sayfada sıralı)
 * → [{ h?, text }]
 * opts.chapterRe: bu kalıba uyan satır (ör. /^\d+\. SÖZ$/) yazı boyu ne olursa olsun bölüm başlığıdır.
 * opts.dropRe: bu kalıba uyan satırlar atılır (ör. yayınevi damgası).
 */
export function pdfLinesToBlocks(pages, { chapterRe = null, dropRe = null } = {}) {
  const key = (t) => t.toLowerCase().replace(/\d+/g, '#').replace(/\s+/g, ' ').trim();
  // 1) Tekrar eden üst/alt bilgi: sayfanın ilk 2 ve son 2 satırında, sayfaların en az %30'unda görülen satır
  const edge = new Map();
  for (const pg of pages) {
    const ls = pg.lines;
    for (const l of new Set([...ls.slice(0, 2), ...ls.slice(-2)])) { const k = key(l.text); edge.set(k, (edge.get(k) || 0) + 1); }
  }
  const minRep = Math.max(3, Math.ceil(pages.length * 0.3));
  const isNoise = (l, i, ls) => {
    const k = key(l.text);
    if (!k) return true;
    const atEdge = i < 2 || i >= ls.length - 2;
    if (atEdge && /^[#\s\-–—.|/ivxlc]*$/i.test(k)) return true;          // sayfa numarası: "12", "- 12 -", "xiv"
    if (atEdge && pages.length >= 3 && edge.get(k) >= minRep) return true; // kitap adı / bölüm adı tekrarı
    return dropRe ? dropRe.test(l.text.trim()) : false;
  };
  const clean = pages.map((pg) => ({ lines: pg.lines.filter((l, i, ls) => !isNoise(l, i, ls)) }));

  // 2) Gövde yazı boyu (harf ağırlıklı en sık boy) ve satır aralığı
  const sizes = new Map();
  for (const pg of clean) for (const l of pg.lines) { const s = Math.round(l.size * 2) / 2; sizes.set(s, (sizes.get(s) || 0) + l.text.length); }
  const body = [...sizes].sort((a, b) => b[1] - a[1])[0]?.[0] || 10;
  const gaps = [];
  for (const pg of clean) for (let i = 1; i < pg.lines.length; i++) {
    const g = pg.lines[i].y - pg.lines[i - 1].y;
    if (g > 0 && Math.abs(pg.lines[i].size - body) < 0.6 && Math.abs(pg.lines[i - 1].size - body) < 0.6) gaps.push(g);
  }
  const lead = median(gaps) || body * 1.3;

  // 3) Satırlardan başlık ve paragraf
  const out = [];
  let para = null, head = null;
  let last = null;   // önceki gövde satırı ve sayfasının sağ kenarı (sayfa geçişinde de bakılır)
  const flushPara = () => { if (para && para.trim()) out.push({ text: para.replace(/\s+/g, ' ').trim() }); para = null; };
  const flushHead = () => { if (head) out.push({ h: head.h, text: head.text.replace(/\s+/g, ' ').trim() }); head = null; };
  for (const pg of clean) {
    const bodyLines = pg.lines.filter((l) => Math.abs(l.size - body) < 0.6);
    // Sayfanın yazı başlangıcı (tek/çift sayfa farklı olabilir). Ortanca değil alt %10: konuşma yoğun sayfada satırların çoğu girintilidir.
    const xs = bodyLines.map((l) => l.x).sort((a, b) => a - b);
    const left = xs.length ? xs[Math.floor(xs.length * 0.1)] : 0;
    const right = bodyLines.length ? Math.max(...bodyLines.map((l) => l.xEnd)) : 0;
    let prev = null;   // aynı sayfadaki önceki satır
    for (const l of pg.lines) {
      const text = l.text.replace(/\s+/g, ' ').trim();
      const big = l.size >= body * 1.2 && text.length <= 120;
      const chap = chapterRe && chapterRe.test(text);
      if (big || chap) {
        flushPara();
        const h = chap ? 2 : l.size >= body * 1.6 ? 1 : 2;
        // Birden çok satıra bölünmüş başlık tek başlık olur
        if (head && head.h === h && prev && l.y - prev.y < l.size * 2) head.text += ' ' + text;
        else { flushHead(); head = { h, text }; }
        prev = l; continue;
      }
      flushHead();
      const indent = l.x > left + body * 0.8;
      const gap = prev ? l.y - prev.y > lead * 1.6 : false;
      const prevShort = last && last.l.xEnd < last.right - body * 3 && ENDS.test(last.l.text.trim());
      if (!para) para = text;
      else if (indent || gap || prevShort) { flushPara(); para = text; }
      else if (/\p{L}-$/u.test(para) && /^\p{Ll}/u.test(text)) para = para.slice(0, -1) + text;   // satır sonu tiresi: "kita-" + "bı"
      else para += ' ' + text;
      prev = l; last = { l, right };
    }
  }
  flushHead(); flushPara();
  return out;
}

/** pdfjs metin parçalarını satırlara toplar. */
function itemsToLines(items, pageHeight) {
  const parts = items.filter((it) => it.str && it.str.trim()).map((it) => ({
    s: it.str, x: it.transform[4], y: pageHeight - it.transform[5], w: it.width, size: Math.hypot(it.transform[2], it.transform[3]) || it.height
  })).sort((a, b) => a.y - b.y || a.x - b.x);
  const lines = [];
  for (const p of parts) {
    const l = lines[lines.length - 1];
    if (l && Math.abs(p.y - l.y) < Math.max(p.size, l.size) * 0.5) {
      const gap = p.x - l.xEnd;
      l.text += (gap > p.size * 0.15 && !/\s$/.test(l.text) && !/^\s/.test(p.s) ? ' ' : '') + p.s;
      l.xEnd = Math.max(l.xEnd, p.x + p.w); l.size = Math.max(l.size, p.size);
    } else lines.push({ text: p.s, x: p.x, xEnd: p.x + p.w, y: p.y, size: p.size });
  }
  for (const l of lines) l.text = l.text.replace(/\s+/g, ' ').trim();
  return lines.filter((l) => l.text);
}

export async function pdfPages(path) {
  const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
  const task = pdfjs.getDocument({ data: new Uint8Array(await readFile(path)), isEvalSupported: false, useSystemFonts: false, verbosity: 0 });
  const doc = await task.promise;
  const pages = [];
  for (let i = 1; i <= doc.numPages; i++) {
    const page = await doc.getPage(i);
    const vp = page.getViewport({ scale: 1 });
    const tc = await page.getTextContent();
    pages.push({ lines: itemsToLines(tc.items, vp.height) });
  }
  await task.destroy();
  return pages;
}

/* ---------- EPUB ---------- */
const unzip = (file, entry) => execFileSync('unzip', ['-p', file, entry.replace(/([[\]*?])/g, '\\$1')], { maxBuffer: 256 * 1024 * 1024 }).toString('utf8');
const attr = (tag, name) => decode((new RegExp(`\\s${name}\\s*=\\s*"([^"]*)"`, 'i').exec(tag) || new RegExp(`\\s${name}\\s*=\\s*'([^']*)'`, 'i').exec(tag) || [])[1] || '');

/** EPUB → [{ h?, text }]: sırası spine'dan; başlığı olmayan bölüme içindekiler (nav/ncx) adı konur. */
export function epubBlocks(file, { skipClass = /^(pagebreak|page-?num|footnotes?|noteref)$/i } = {}) {
  const container = unzip(file, 'META-INF/container.xml');
  const opfPath = attr(/<rootfile\b[^>]*>/i.exec(container)[0], 'full-path');
  const opf = unzip(file, opfPath);
  const base = posix.dirname(opfPath) === '.' ? '' : posix.dirname(opfPath) + '/';
  const manifest = {};
  for (const m of opf.matchAll(/<item\b[^>]*>/gi)) manifest[attr(m[0], 'id')] = { href: attr(m[0], 'href'), type: attr(m[0], 'media-type'), props: attr(m[0], 'properties') };
  // İçindekiler adları: EPUB3 nav ya da EPUB2 ncx
  const labels = {};
  const nav = Object.values(manifest).find((x) => /\bnav\b/.test(x.props));
  const ncx = Object.values(manifest).find((x) => /ncx/.test(x.type));
  try {
    if (nav) for (const a of unzip(file, base + nav.href).matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a>/gi)) labels[posix.join(posix.dirname(nav.href), attr(' ' + a[1], 'href').split('#')[0])] ??= decode(a[2].replace(/<[^>]+>/g, '')).trim();
    else if (ncx) for (const n of unzip(file, base + ncx.href).matchAll(/<navLabel>\s*<text>([\s\S]*?)<\/text>[\s\S]*?<content\b[^>]*src="([^"]*)"/gi)) labels[posix.join(posix.dirname(ncx.href), n[2].split('#')[0])] ??= decode(n[1]).trim();
  } catch { /* içindekiler okunamazsa başlıklar metinden gelir */ }
  const out = [];
  for (const m of opf.matchAll(/<itemref\b[^>]*>/gi)) {
    if (attr(m[0], 'linear') === 'no') continue;
    const it = manifest[attr(m[0], 'idref')];
    if (!it || !/x?html/.test(it.type) || /\bnav\b/.test(it.props) || /(^|\/)(cover|titlepage|toc|nav)\.x?html$/i.test(it.href)) continue;
    const html = unzip(file, base + decodeURIComponent(it.href));
    const body = (/<body\b[^>]*>([\s\S]*)<\/body>/i.exec(html) || [, html])[1];
    const blocks = htmlToBlocks(body, { skipClass });
    if (!blocks.length) continue;
    const label = labels[posix.normalize(it.href)];
    if (label && !blocks[0].h) out.push({ h: 2, text: label });
    out.push(...blocks);
  }
  return out;
}

/** books-in/<dosya> → bölümler. src: { file, chapterRe?, dropRe? } */
export async function fileChapters(path, src = {}) {
  if (!existsSync(path)) throw new Error('dosya yok: ' + path + ' (books-in/ altına koy)');
  let blocks;
  if (/\.epub$/i.test(path)) blocks = epubBlocks(path);
  else if (/\.pdf$/i.test(path)) {
    const pages = await pdfPages(path);
    const chars = pages.reduce((a, p) => a + p.lines.reduce((x, l) => x + l.text.length, 0), 0);
    if (chars < pages.length * 200) throw new Error(`PDF'te metin yok gibi (${pages.length} sayfa, ${chars} harf): taranmış görüntü olabilir, metin tanıma gerekir`);
    blocks = pdfLinesToBlocks(pages, src);
  } else throw new Error('yalnız .pdf ve .epub: ' + path);
  return bestChapters(blocks, { minChars: 600, dropTitle: /^(içindekiler|i̇çindekiler|contents|table of contents|fihrist)$/i });
}
