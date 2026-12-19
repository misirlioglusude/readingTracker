// Paylaşılabilir kartlar (Instagram 4:5, 1080×1350). Altta imza şeridi: ayraç logosu, "Sayfa", kısa tanıtım ve
// SHARE_URL'ye giden QR. Her paylaşım bedava tanıtım. Ücretsizde yalnız "Defter" tasarımı ve imza hep açık;
// Sayfa+ tüm tasarımları açar ve imzayı kapatabilir (premium.js signatureShown).
import QRCode from 'qrcode';
import { Share, Filesystem } from './native.js';
import { SHARE_URL } from './config.js';

export const DESIGNS = [
  { id: 'defter', free: true, bg: '#f4ede1', card: '#fffaf1', ink: '#2a211b', mute: '#75655a', accent: '#c2412f', hl: '#ffe27a', qrBg: '#fffaf1', qrFg: '#2a211b' },
  { id: 'gece', free: false, bg: '#17130f', card: '#221c17', ink: '#efe6d8', mute: '#a8988a', accent: '#e05a45', hl: '#e8c75a', hlInk: '#17130f', qrBg: '#efe6d8', qrFg: '#17130f' },
  { id: 'fosfor', free: false, bg: '#ffe27a', card: '#fff6c9', ink: '#2a211b', mute: '#6d5d2a', accent: '#2a211b', hl: '#ffffff', qrBg: '#fff6c9', qrFg: '#2a211b' },
  { id: 'adacayi', free: false, bg: '#e9eee4', card: '#f7f9f3', ink: '#1f2a20', mute: '#5c6b5d', accent: '#4d6b2f', hl: '#f3dd7a', qrBg: '#f7f9f3', qrFg: '#1f2a20' }
];
// Not: tasarım renkleri kart görseline basılır (tema değişkeni değil); QR için açık zemin + koyu modül şart.

/** QR modül matrisi: matris[satır][sütun] = true koyu. M düzeyi: biraz bozulsa da okunur. */
export function qrMatrix(text = SHARE_URL) {
  const { modules } = QRCode.create(text, { errorCorrectionLevel: 'M' });
  const n = modules.size;
  return Array.from({ length: n }, (_, r) => Array.from({ length: n }, (_, c) => !!modules.data[r * n + c]));
}

/** İmza şeridi yüksekliği; açıkken kart gövdesi bu kadar kısalır. */
export const SIG_H = 200;

const W = 1080, H = 1350;
const SERIF = '"Newsreader Variable", "Newsreader", Georgia, serif';
const SANS = '"Inter Variable", Inter, system-ui, sans-serif';

function wrap(ctx, text, maxW) {
  const words = String(text).split(/\s+/);
  const lines = [];
  let line = '';
  for (const w of words) {
    const test = line ? line + ' ' + w : w;
    if (ctx.measureText(test).width > maxW && line) { lines.push(line); line = w; } else line = test;
  }
  if (line) lines.push(line);
  return lines;
}

/** Tek satıra sığmayan metni "…" ile kısaltır. */
function fitLine(ctx, text, maxW) {
  let s = String(text || '');
  if (ctx.measureText(s).width <= maxW) return s;
  while (s.length > 1 && ctx.measureText(s + '…').width > maxW) s = s.slice(0, -1);
  return s.trimEnd() + '…';
}

/** En fazla n satıra sarar; sığmayan son satır "…" ile biter. */
function wrapMax(ctx, text, maxW, n) {
  const lines = wrap(ctx, text, maxW);
  if (lines.length <= n) return lines;
  const out = lines.slice(0, n);
  out[n - 1] = fitLine(ctx, out[n - 1] + ' ' + lines.slice(n).join(' '), maxW);
  return out;
}

function ribbon(ctx, x, y, w, h, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x, y); ctx.lineTo(x + w, y); ctx.lineTo(x + w, y + h); ctx.lineTo(x + w / 2, y + h * 0.8); ctx.lineTo(x, y + h);
  ctx.closePath(); ctx.fill();
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}

/**
 * @param {'quote'|'month'|'book'} kind
 * @param {object} data quote: {text,title,author,page} · month: {label,minutes,pages,days,books:[{title,color}]} · book: {title,author,days,minutes,color}
 * @param {{design:string, watermark:boolean, labels:object}} opt
 */
export async function drawCard(kind, data, opt) {
  try { await document.fonts.ready; } catch (e) { /* yoksay */ }
  const d = DESIGNS.find((x) => x.id === opt.design) || DESIGNS[0];
  const L = opt.labels || {};
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const ctx = c.getContext('2d');
  const sig = opt.signature !== false;
  ctx.fillStyle = d.bg; ctx.fillRect(0, 0, W, H);
  roundRect(ctx, 70, 90, W - 140, sig ? H - 90 - SIG_H : H - 250, 44);
  ctx.fillStyle = d.card; ctx.fill();
  ribbon(ctx, W - 230, 90, 64, 190, d.accent);
  ctx.textBaseline = 'alphabetic';

  if (kind === 'quote') {
    // Metin kartın gövdesine sığsın (imza açıkken gövde kısa): önce yazı küçülür, yine sığmazsa "…" ile kesilir.
    const cardBottom = sig ? H - SIG_H : H - 160;
    const fits = (sz) => Math.floor((cardBottom - 60 - 170 - 330) / Math.round(sz * 1.58));   // başlık 2 satıra kadar
    let size = data.text.length < 90 ? 68 : data.text.length < 200 ? 58 : 48;
    let lines;
    for (;;) {
      ctx.font = `500 ${size}px ${SERIF}`;
      lines = wrap(ctx, data.text, W - 300);
      if (lines.length <= fits(size) || size <= 38) break;
      size -= 4;
    }
    if (lines.length > fits(size)) { lines = lines.slice(0, fits(size)); lines[lines.length - 1] += ' …'; }
    const lh = Math.round(size * 1.58);
    let y = Math.max(330, (90 + cardBottom) / 2 - ((lines.length * lh) + 170) / 2 + size);
    for (const ln of lines) {
      const w = ctx.measureText(ln).width;
      ctx.fillStyle = d.hl; ctx.fillRect(140, y - size * 0.9, w + 24, size * 1.2);
      ctx.fillStyle = d.hlInk || d.ink; ctx.fillText(ln, 152, y);   // fosforlu zeminde hep koyu yazı
      y += lh;
    }
    // Kitap adı en fazla 2 satır, yazar + sayfa tek satır: kart kenarından taşmaz
    const tw = W - 300;
    ctx.fillStyle = d.ink; ctx.font = `700 40px ${SERIF}`;
    const tl = wrapMax(ctx, data.title || '', tw, 2);
    tl.forEach((ln, i) => ctx.fillText(ln, 152, y + 70 + i * 48));
    ctx.fillStyle = d.mute; ctx.font = `500 32px ${SANS}`;
    const page = data.page ? (L.p || 's.') + ' ' + data.page : '';
    const by = y + 70 + (tl.length - 1) * 48 + 52;
    const pw = page ? ctx.measureText(' · ' + page).width : 0;
    ctx.fillText(fitLine(ctx, data.author || '', tw - pw) + (page ? (data.author ? ' · ' : '') + page : ''), 152, by);
  } else if (kind === 'month') {
    ctx.fillStyle = d.mute; ctx.font = `600 34px ${SANS}`;
    ctx.fillText(data.label, 140, 230);
    ctx.fillStyle = d.ink; 
    for (let sz = 140; ; sz -= 6) { ctx.font = `700 ${sz}px ${SERIF}`; if (sz <= 80 || ctx.measureText(data.minutesLabel).width <= W - 400) break; }   // "127 sa 45 dk" kurdeleye değmesin
    ctx.fillText(String(data.minutesLabel), 140, 420);
    ctx.fillStyle = d.mute; ctx.font = `500 36px ${SANS}`;
    ctx.fillText(data.minutesUnit, 140, 480);
    const stats = [[data.pages, L.pages || 'sayfa'], [data.days, L.days || 'gün'], [data.books.length, L.books || 'kitap']];
    stats.forEach(([v, k], i) => {
      const x = 140 + i * 270;
      ctx.fillStyle = d.ink; ctx.font = `700 84px ${SERIF}`; ctx.fillText(String(v), x, 640);
      ctx.fillStyle = d.mute; ctx.font = `500 30px ${SANS}`; ctx.fillText(k, x, 690);
    });
    // raf: bitirilen kitaplar
    const shelfY = H - 330;
    ctx.fillStyle = d.mute; ctx.fillRect(140, shelfY, W - 280, 14);
    const n = Math.max(1, data.books.length);
    const bw = Math.min(70, (W - 300) / Math.max(n, 6));
    data.books.slice(0, 12).forEach((b, i) => {
      const h = 170 + ((i * 37) % 60);
      ctx.fillStyle = b.color || d.accent;
      ctx.fillRect(150 + i * (bw + 10), shelfY - h, bw, h);
    });
  } else if (kind === 'book') {
    ctx.fillStyle = data.color || d.accent;
    roundRect(ctx, 140, 220, 260, 390, 14); ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,.18)'; ctx.fillRect(140, 220, 22, 390);
    ctx.fillStyle = d.mute; ctx.font = `600 34px ${SANS}`;
    ctx.fillText(L.finished || 'Bitirdim', 140, 700);
    ctx.fillStyle = d.ink; ctx.font = `700 76px ${SERIF}`;
    let y = 790;
    for (const ln of wrapMax(ctx, data.title, W - 300, 3)) { ctx.fillText(ln, 140, y); y += 86; }
    ctx.fillStyle = d.mute; ctx.font = `500 38px ${SANS}`;
    ctx.fillText(fitLine(ctx, data.author || '', W - 300), 140, y + 6);
    ctx.fillStyle = d.ink; ctx.font = `600 36px ${SANS}`;
    ctx.fillText(data.statsLine || '', 140, H - 300);
  }

  if (sig) drawSignature(ctx, d, L);
  return c;
}

/** Kartın altındaki imza: solda ayraç + "Sayfa" + tanıtım satırı, sağda QR (açık plaka üstünde). */
function drawSignature(ctx, d, L) {
  const top = H - SIG_H;                 // 1150
  const qs = 180, qx = W - 70 - qs, qy = top + (SIG_H - qs) / 2;
  // QR plakası: her tasarımda açık zemin + koyu modül; çevresinde 4 modül sessiz alan (koyu zeminde de okunsun)
  const m = qrMatrix();
  ctx.fillStyle = d.qrBg;
  roundRect(ctx, qx, qy, qs, qs, 14); ctx.fill();
  const cell = Math.floor(qs / (m.length + 8)), off = Math.round((qs - cell * m.length) / 2);
  ctx.fillStyle = d.qrFg;
  m.forEach((row, r) => row.forEach((on, cc) => {
    if (on) ctx.fillRect(qx + off + cc * cell, qy + off + r * cell, cell, cell);
  }));
  // Ayraç logosu
  const lx = 70, ly = top + 52;
  ribbon(ctx, lx, ly, 46, 96, d.accent);
  // "Sayfa" + tanıtım
  const tx = lx + 46 + 26, maxW = qx - 30 - tx;
  ctx.textAlign = 'left';
  ctx.fillStyle = d.ink; ctx.font = `700 54px ${SERIF}`;
  ctx.fillText('Sayfa', tx, top + 98);
  let fs = 28;
  const tag = L.tagline || 'Türkçe okuma defteri · App Store ve Google Play';
  do { ctx.font = `500 ${fs}px ${SANS}`; } while (ctx.measureText(tag).width > maxW && --fs > 18);
  ctx.fillStyle = d.mute;
  ctx.fillText(tag, tx, top + 142);
}

function canvasToBlob(c) { return new Promise((r) => c.toBlob(r, 'image/png')); }

/** Telefonda paylaşım sayfasını açar; tarayıcıda Web Share ya da indirme. */
export async function shareCanvas(canvas, name = 'sayfa-kart.png') {
  const S = Share(), F = Filesystem();
  if (S && F) {
    const data = canvas.toDataURL('image/png').split(',')[1];
    const file = await F.writeFile({ path: name, data, directory: 'CACHE' });
    await S.share({ files: [file.uri] });
    return true;
  }
  const blob = await canvasToBlob(canvas);
  const file = new File([blob], name, { type: 'image/png' });
  if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file] }); return true; }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  return true;
}
