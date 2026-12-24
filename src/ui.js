// Küçük arayüz yardımcıları: kaçışlama, alttan açılan sayfa, onay penceresi, bildirim, kapak, ikonlar.
import { register } from './app.js';
import { coverFit, coverTitle } from './lib/cover.js';
import { paletteOf } from './lib/palette.js';

export const $ = (s, root = document) => root.querySelector(s);

/* ---------- yarım kalan yazılar ----------
 * data-draft="anahtar" olan alana yazılan, kaydedilene kadar telefonda saklanır: pencere yanlışlıkla kapanırsa ya da
 * uygulama kapatılırsa yazı geri gelir. Kaydeden / vazgeçen eylem clearDraft() çağırır. Hesaba gönderilmez.
 */
const DRAFTS = 'sayfa.drafts';   // store.js reset() de temizler
const drafts = () => { try { return JSON.parse(localStorage.getItem(DRAFTS)) || {}; } catch (e) { return {}; } };
const putDrafts = (d) => { try { localStorage.setItem(DRAFTS, JSON.stringify(d)); } catch (e) { /* yer yok: yalnız bu pencerede durur */ } };
/** Adı bu önekle başlayan taslakları siler. */
export function clearDraft(prefix) { const d = drafts(); for (const k in d) if (k.startsWith(prefix)) delete d[k]; putDrafts(d); }
if (typeof document !== 'undefined') document.addEventListener('input', (e) => {
  const k = e.target.dataset && e.target.dataset.draft;
  if (!k) return;
  draftTouched = true;
  const d = drafts();
  if (e.target.value === e.target.defaultValue) delete d[k]; else d[k] = e.target.value;
  putDrafts(d);
});
/** Çizilen pencerede taslağı olan alanları doldurur. */
function fillDrafts(root) { const d = drafts(); for (const e of root.querySelectorAll('[data-draft]')) if (d[e.dataset.draft] !== undefined) e.value = d[e.dataset.draft]; }
const hasDraft = (root) => { const d = drafts(); return [...root.querySelectorAll('[data-draft]')].some((e) => (d[e.dataset.draft] || '').trim()); };
let draftTouched = false;   // bu pencerede yazıldı mı (eski taslak her kapanışta yeniden duyurulmasın)
let draftNote = null;   // pencere taslakla kapanınca gösterilecek bildirim (main.js verir: ui.js metin bilmez)
export const setDraftNote = (fn) => { draftNote = fn; };

/** Kullanıcıdan/ağdan gelen her metin HTML'e girmeden önce buradan geçer. */
export const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

let sheetClose = null;
let returnFocus = null;
let sheetKey = null;
let pageY = 0;   // iOS klavye açılınca arkadaki sayfayı kaydırır; pencere kapanınca eski yerine döner
/**
 * Alttan açılan sayfa. Klavye ve ekran okuyucu için: odak sayfanın içine (varsa [data-autofocus]'a, yoksa sayfanın
 * kendisine) taşınır, başlık iletişim kutusunun adı olur; kapanınca odak açan öğeye döner. Esc her zaman kapatır.
 * key: aynı key ile yeniden çizim (ör. kitapta durum değişti) "yerinde güncelleme"dir: kaydırma, kapak resmi ve odaktaki
 * düğme korunur, pencere kapanıp açılmış gibi görünmez. keepFields: kaydedilmemiş yazılar da korunur.
 */
export function openSheet(html, { full = false, bare = false, onClose = null, key = null, keepFields = false } = {}) {
  const sh = $('#sheet');
  const wasOpen = sh.classList.contains('on');
  const same = wasOpen && key !== null && key === sheetKey;
  const old = same ? snapshot(sh, keepFields) : null;
  sheetKey = key;
  if (!wasOpen) { returnFocus = document.activeElement; pageY = window.scrollY; }
  sh.classList.toggle('full', full); sh.classList.toggle('bare', bare);   // bare: içerik kenardan kenara (kitap sayfası)
  sh.innerHTML = (full ? '' : '<div class="grab" aria-hidden="true"></div>') + html;
  fillDrafts(sh);
  sh.style.transform = '';
  sh.classList.add('on');
  // Açık bildirim (toast) sayfanın üstünde kalıp metni örtmesin
  const tst = $('#toast'); if (tst) { tst.classList.remove('on'); clearTimeout(toastTimer); }
  sh.setAttribute('tabindex', '-1');
  const h = sh.querySelector('h2');
  if (h) { h.id = h.id || 'sheetTitle'; sh.setAttribute('aria-labelledby', h.id); } else sh.removeAttribute('aria-labelledby');
  $('#scrim').classList.add('on');
  if (old) restoreInto(sh, old); else sh.scrollTop = 0;
  sheetClose = onClose;
  if (!wasOpen || !sh.contains(document.activeElement)) {
    const target = sh.querySelector('[data-autofocus]') || sh;
    try { target.focus({ preventScroll: true }); } catch (e) { /* eski tarayıcı */ }
  }
}
function snapshot(sh, keepFields) {
  const a = document.activeElement;
  return {
    top: sh.scrollTop, cover: sh.querySelector('.cover'),
    button: a && a.tagName === 'BUTTON' && sh.contains(a) ? JSON.stringify({ ...a.dataset }) : null,
    fields: keepFields ? [...sh.querySelectorAll('input[id], textarea[id]')].map((e) => [e.id, e.value]) : []
  };
}
function restoreInto(sh, old) {
  // Aynı kapağın resmi yeniden yüklenip yanıp sönmesin: eski öğe yerine konur.
  const c = sh.querySelector('.cover');
  if (c && old.cover && c.outerHTML === old.cover.outerHTML) c.replaceWith(old.cover);
  for (const [id, v] of old.fields) { const e = document.getElementById(id); if (e) e.value = v; }
  sh.scrollTop = old.top;
  const b = old.button && [...sh.querySelectorAll('button')].find((x) => JSON.stringify({ ...x.dataset }) === old.button);
  if (b) b.focus({ preventScroll: true });
}
export function closeSheet() {
  sheetKey = null;
  if (sheetOpen() && window.scrollY !== pageY) window.scrollTo(0, pageY);
  const kept = sheetOpen() && draftTouched && hasDraft($('#sheet'));
  $('#sheet').classList.remove('on', 'full', 'bare');
  $('#scrim').classList.remove('on');
  $('#sheet').style.transform = '';
  const cb = sheetClose; sheetClose = null;
  draftTouched = false;
  if (kept && draftNote) toast(draftNote());
  if (cb) cb();
  const rf = returnFocus; returnFocus = null;
  if (rf && rf.isConnected && rf.focus) try { rf.focus({ preventScroll: true }); } catch (e) { /* */ }
}
export const sheetOpen = () => $('#sheet').classList.contains('on');

let toastTimer;
let toastRun = null;
/** @param action { label, run } bildirimde düğme (ör. "Geri al"); o zaman daha uzun durur */
export function toast(msg, action = null) {
  const e = $('#toast');
  e.textContent = msg;
  toastRun = action ? action.run : null;
  if (action) { const b = document.createElement('button'); b.dataset.act = 'toastAct'; b.textContent = action.label; e.append(b); }
  e.classList.add('on');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => e.classList.remove('on'), action ? 7000 : 2600);
}

/** Kitabın rengi (raf sırtları, paylaşım kartları). */
export const bookColor = (b) => b.color || paletteOf(b).bg;

/**
 * Kitap kapağı. Resim yoksa (ya da yüklenemezse) kitabın paletinden boyanmış düz kapak: kalın kitap adı ve sırt çizgisi.
 * Resim varsa üstüne biner, hata verirse kaldırılır (main.js) ve düz kapak görünür.
 * @param size sm (46×68) · md (84×124) · lg (92×136) · xl (148×219)
 */
export function coverHtml(b, size = 'sm') {
  if (size === true) size = 'lg';
  const f = coverFit(b.title, size), p = paletteOf(b);   // en uzun kelime sığsın diye yazı boyu
  return `<span class="cover${size === 'sm' ? '' : ' ' + size}" aria-hidden="true" style="--c-bg:${p.accent};--c-ink:${p.on}"><span class="ct${f.brk ? ' brk' : ''}" style="font-size:${f.fs}px">${esc(f.brk ? coverTitle(b.title, size) : b.title)}</span>${b.cover ? `<img alt="" loading="lazy" decoding="async" src="${esc(b.cover)}">` : ''}</span>`;
}

const svg = (d, w = 22) => `<svg width="${w}" height="${w}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
export const icon = {
  play: svg('<path d="M7 4.5v15l12-7.5z"/>', 18),
  today: svg('<circle cx="12" cy="13" r="8"/><path d="M12 9v4l3 2M10 2h4"/>', 24),
  library: svg('<path d="M4 4h4v16H4zM10 4h4v16h-4zM16 5l3.5-1 3 15.5-3.5 1z"/>', 24),
  stats: svg('<path d="M4 20V11M10 20V5M16 20v-6M2 20h20"/>', 24),
  settings: svg('<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1 7 17M17 7l2.1-2.1"/>', 24),
  home: svg('<path d="M12 6.5C10 5 7 4.5 3 5v13.5c4-.5 7 0 9 1.5 2-1.5 5-2 9-1.5V5c-4-.5-7 0-9 1.5zM12 6.5V20"/>', 24),
  up: svg('<path d="M12 19V5M6 11l6-6 6 6"/>', 18),
  arrow: svg('<path d="M5 12h14M13 6l6 6-6 6"/>', 18),
  trash: svg('<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>', 18),
  plus: svg('<path d="M12 5v14M5 12h14"/>'),
  back: svg('<path d="M15 6l-6 6 6 6"/>'),
  share: svg('<path d="M4 12v7a1 1 0 001 1h14a1 1 0 001-1v-7M16 6l-4-4-4 4M12 2v13"/>', 18),
  camera: svg('<path d="M4 8a2 2 0 012-2h2l1.5-2h5L16 6h2a2 2 0 012 2v9a2 2 0 01-2 2H6a2 2 0 01-2-2z"/><circle cx="12" cy="12.5" r="3.5"/>', 18),
  barcode: svg('<path d="M4 7V5a1 1 0 011-1h2M17 4h2a1 1 0 011 1v2M20 17v2a1 1 0 01-1 1h-2M7 20H5a1 1 0 01-1-1v-2M8 8v8M11 8v8M14 8v8M17 8v8"/>'),
  check: svg('<path d="M5 12l5 5 9-10"/>', 18),
  lock: svg('<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 018 0v3"/>', 12),
  pen: svg('<path d="M4 20h4L19 9l-4-4L4 16z"/>'),
  chev: svg('<path d="M9 6l6 6-6 6"/>', 18),
  close: svg('<path d="M6 6l12 12M18 6L6 18"/>')
};

export const ribbonSvg = (w = 30, h = 40) =>
  `<svg width="${w}" height="${h}" viewBox="0 0 30 40" aria-hidden="true"><path d="M2 1h26v38l-13-9-13 9z" fill="var(--accent)"/><path d="M2 1h26v6H2z" fill="#000" opacity=".15"/></svg>`;

export const fmtNum = (n, lang) => new Intl.NumberFormat(lang === 'tr' ? 'tr-TR' : 'en-US', { maximumFractionDigits: 1 }).format(n);

/* ---------- yükleniyor ---------- */
const BOOK_ANIM = (cls = '') => `<span class="lbook${cls}" aria-hidden="true"><i></i><i></i><b></b></span>`;
/** Bekleme göstergesi: sayfaları çevrilen defter + ne beklendiğini söyleyen yazı. */
export const loaderHtml = (text) => `<div class="loader" role="status">${BOOK_ANIM()}<p>${esc(text)}</p></div>`;
/** Düğmeyi iş bitene kadar kilitler ve içinde küçük defteri gösterir; sonucu (ya da hatayı) aynen iletir. */
export async function whileBusy(btn, job) {
  const html = btn.innerHTML;
  btn.disabled = true; btn.setAttribute('aria-busy', 'true'); btn.innerHTML = BOOK_ANIM(' sm') + html;
  try { return await job(); } finally { btn.disabled = false; btn.removeAttribute('aria-busy'); btn.innerHTML = html; }
}

/* ---------- onay penceresi ----------
 * Geri alınamaz işlemler için: ne olacağını yazar; Vazgeç her zaman görünür ve odak oradadır (yanlışlıkla Enter silmesin).
 * @param {{title:string, body:string (HTML, kaçışlanmış), ok:string, danger?:boolean, extra?:{label:string, run:Function}, onOk:Function, cancel:string, onCancel?:Function}} o
 */
let pendingConfirm = null;
export function confirmSheet(o) {
  pendingConfirm = o;
  openSheet(`<h2>${esc(o.title)}</h2>${o.body}
    <div class="row" style="margin-top:18px;flex-wrap:nowrap"><button class="btn grow" data-act="confirmNo" data-autofocus>${esc(o.cancel)}</button>
    <button class="btn ${o.danger ? 'del' : 'ink'} grow" data-act="confirmYes">${esc(o.ok)}</button></div>
    ${o.extra ? `<button class="btn ghost block" data-act="confirmExtra" style="margin-top:6px">${esc(o.extra.label)}</button>` : ''}`,
  { onClose: () => { pendingConfirm = null; } });
}
register({
  confirmNo() { const o = pendingConfirm; pendingConfirm = null; closeSheet(); if (o && o.onCancel) o.onCancel(); },
  confirmYes() { const o = pendingConfirm; pendingConfirm = null; closeSheet(); if (o) o.onOk(); },
  toastAct() { const run = toastRun; toastRun = null; $('#toast').classList.remove('on'); if (run) run(); },
  confirmExtra() { const o = pendingConfirm; if (o && o.extra) o.extra.run(); }
});

/* ---------- pencereyi aşağı çekerek kapatma ----------
 * Yalnız pencere en üstteyken ve dikey harekette; yazı alanında başlayan hareket metin seçimine kalır.
 * @param dismiss perdeye dokunmakla aynı kapatma
 */
export function watchSheetDrag(dismiss) {
  const sh = $('#sheet');
  let y0 = 0, x0 = 0, t0 = 0, dy = 0, state = 'off';   // off · maybe · drag
  sh.addEventListener('touchstart', (e) => {
    state = e.touches.length === 1 && sh.scrollTop <= 0 && !sh.classList.contains('full') && !e.target.closest('textarea, input, select') ? 'maybe' : 'off';
    y0 = e.touches[0].clientY; x0 = e.touches[0].clientX; t0 = Date.now(); dy = 0;
  }, { passive: true });
  sh.addEventListener('touchmove', (e) => {
    if (state === 'off') return;
    dy = e.touches[0].clientY - y0;
    const dx = Math.abs(e.touches[0].clientX - x0);
    if (state === 'maybe') {
      if (Math.abs(dy) < 8 && dx < 8) return;
      state = dy > dx ? 'drag' : 'off';
      if (state === 'off') return;
    }
    if (e.cancelable) e.preventDefault();
    sh.style.transition = 'none'; sh.style.transform = `translateY(${Math.max(0, dy)}px)`;
  }, { passive: false });
  const end = (e) => {
    if (state !== 'drag') { state = 'off'; return; }
    state = 'off';
    sh.style.transition = '';
    if (e.type === 'touchend' && (dy > 120 || (dy > 40 && dy / (Date.now() - t0) > 0.6))) dismiss();
    else sh.style.transform = '';
  };
  sh.addEventListener('touchend', end); sh.addEventListener('touchcancel', end);
}
