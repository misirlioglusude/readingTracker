// Kitaplık: durum filtreleri, liste, kitap ekleme (Google Books + ISBN + barkod + elle).
import { S, save, uid, track } from '../store.js';
import { t, fmtDate, locale } from '../i18n.js';
import { app, register } from '../app.js';
import { esc, coverHtml, openSheet, closeSheet, toast, icon, ribbonSvg, loaderHtml, clearDraft } from '../ui.js';
import { palStyle, paletteOf } from '../lib/palette.js';
import { FULL } from '../config.js';
import { searchBooks, searchIsbn } from '../lib/books.js';
import { BarcodeScanner, Camera, isCancel } from '../native.js';
import { isbnFromPhoto } from '../scan.js';
import { canRecommend } from '../lib/recommend.js';
import { timerBusy } from '../lib/timer.js';
import { limited } from '../access.js';
import { findSame } from '../lib/duplicate.js';
import { checkPage } from '../lib/validate.js';
import { mugHtml } from '../mug.js';
import { plantHtml } from '../plant.js';
import { spineOf, packRows } from '../lib/shelf.js';
import { newBook, searchLibrary, sortLibrary, SORTS } from '../lib/library.js';

let filt = 'all';
let query = '';        // arama metni (oturum boyunca; kaydedilmez)
let lastResults = [];

const metaOf = (b) => (b.status === 'reading' || b.status === 'dnf' ? (b.pages ? t('pageOf', { p: b.page, t: b.pages }) : t('onPage', { p: b.page }))
  : b.status === 'done' ? (b.finished ? t('finishedRow') + ' ' + fmtDate(b.finished) : t('done')) : t(b.status) + (b.pages ? ', ' + b.pages + ' ' + t('p') : ''));
const labelOf = (b) => [b.title, b.author, metaOf(b)].filter(Boolean).join(', ');

/** Okunan kitap: kapağı öne bakar, raf kenarındaki etikette kaldığın sayfa yazar. */
function faceHtml(b) {
  const pct = b.pages ? Math.min(100, Math.round((b.page / b.pages) * 100)) : 0;
  return `<li class="face"><button class="bk" data-act="openBook" data-id="${esc(b.id)}" aria-label="${esc(labelOf(b))}">${coverHtml(b, 'lg')}<i class="fmark"></i>
    <span class="talker"><b>${esc(b.page)}</b>${b.pages ? `<span>/ ${esc(b.pages)}</span><i style="width:${pct}%"></i>` : ''}</span></button></li>`;
}
/** Diğer kitaplar: sırtı dönük; kalınlık sayfa sayısından. Dipteki işaret: bitende puan ya da onay, yarım kalanda sayfa. */
function spineHtml(b) {
  const s = spineOf(b), foot = b.status === 'done' ? (b.rating ? b.rating + '★' : '✓') : b.status === 'dnf' ? String(b.page) : '';
  return `<li><button class="bk spine pal" data-act="openBook" data-id="${esc(b.id)}" aria-label="${esc(labelOf(b))}" style="${palStyle(paletteOf(b))};width:${s.w}px;height:${s.h}px">
    <span class="st" style="font-size:${s.fs}px">${s.lines.map((l) => `<span>${esc(l)}</span>`).join('')}</span><span class="sf">${esc(foot)}</span></button></li>`;
}

/** Raflar: okunanlar öne bakar ve en üsttedir, kalanlar seçili sırayla dizilir. */
export function listHtml(arr) {
  const w = Math.min(560, (typeof window !== 'undefined' && window.innerWidth) || 390) - 56;
  const face = arr.filter((b) => b.status === 'reading'), rest = arr.filter((b) => b.status !== 'reading');
  const row = (html, cls = '') => `<ul class="plank${cls}">${html}</ul>`;
  const faces = packRows(face, w, () => 96, 14), spines = packRows(rest, w, (b) => spineOf(b).w);
  // Son rafta yer kaldıysa bir eşya durur (süs; ekran okuyucu görmez)
  const decor = (r, all, widthOf, gap, art) => (r === all[all.length - 1] && w - r.reduce((s, b) => s + widthOf(b) + gap, 0) > 92 ? `<li class="decor" aria-hidden="true">${art}</li>` : '');
  return `<div class="shelves">${faces.map((r) => row(r.map(faceHtml).join('') + decor(r, faces, () => 96, 14, mugHtml()), ' faces')).join('')}${spines.map((r) => row(r.map(spineHtml).join('') + decor(r, spines, (b) => spineOf(b).w, 3, plantHtml()))).join('')}</div>`;
}

/** Ana sayfadaki "Tümü": Kitaplık o durumla açılır. */
export function setFilter(f) { filt = f; query = ''; }

const FILTERS = ['all', 'reading', 'tbr', 'done', 'dnf'];

/** Arama + durum filtresi + sıralama uygulanmış liste ve (aramaya göre) raf sayıları. */
function shown() {
  const found = searchLibrary(S.books, query);
  const count = (f) => (f === 'all' ? found.length : found.filter((b) => b.status === f).length);
  const arr = sortLibrary(found.filter((b) => filt === 'all' || b.status === filt), S.libSort, locale());
  return { arr, count };
}

function chipsHtml(count) {
  return FILTERS.map((f) => `<button class="chip" data-act="filter" data-f="${f}" aria-pressed="${filt === f}">${esc(t(f))} <span class="mute">${count(f)}</span></button>`).join('');
}

/** Liste ya da boş durum. Aramada sonuç yoksa tek adım: aramayı temizle. */
function bodyHtml(arr) {
  if (arr.length) return listHtml(arr);
  if (query.trim()) return `<div class="empty"><p>${esc(t('noMatch', { q: query.trim() }))}</p>
    <button class="btn sm" data-act="clearSearch" style="margin-top:12px">${esc(t('clearSearch'))}</button></div>`;
  return `<p class="empty">${esc(t('emptyShelf'))}</p>`;
}

const freeCard = (top = 0) => `<button class="linkcard light" data-act="openFree"${top ? ` style="margin-top:${top}px"` : ''}>${icon.library}<div class="grow"><p class="serif" style="font-size:18px">${esc(t('freeT'))}</p>
      <p class="sub">${esc(t('freeCardSub'))}</p></div>${icon.chev}</button>`;

export function view() {
  const head = (extra = '') => `<header class="between mid"><h1 class="h1">${esc(t('library'))}</h1>${extra}</header>`;
  const fab = `<button class="fab" data-act="add" aria-label="${esc(t('addBook'))}">${icon.plus}</button>`;
  if (!S.books.length) {
    return `${head()}<section class="card blank"><span class="blankic">${icon.library}</span><p class="serif">${esc(t('noBook'))}</p>
        <button class="btn pri" data-act="add">${esc(t('addBook'))}</button></section>
      ${FULL ? freeCard(12) : ''}`;
  }
  const { arr, count } = shown();
  return `${head(`<label class="sr" for="libsort">${esc(t('sortBy'))}</label>
      <select id="libsort" class="sortsel" data-change="libSort">${SORTS.map((k) => `<option value="${k}"${S.libSort === k ? ' selected' : ''}>${esc(t('sort_' + k))}</option>`).join('')}</select>`)}
    <div role="search"><input id="libq" type="search" data-input="libSearch" value="${esc(query)}" placeholder="${esc(t('libSearchPh'))}" aria-label="${esc(t('libSearchPh'))}" enterkeyhint="search" autocomplete="off"></div>
    ${FULL && canRecommend(S.books) ? `<button class="linkcard light" data-act="openRecs">${ribbonSvg(22, 30)}<div class="grow"><p class="serif" style="font-size:18px">${esc(t('recT'))}</p>
      <p class="sub">${esc(t(limited() ? 'lockTag' : 'recCardSub'))}</p></div>${icon.chev}</button>` : ''}
    ${FULL ? freeCard() : ''}
    <div class="segscroll" id="libChips" role="group" aria-label="${esc(t('status'))}">${chipsHtml(count)}</div>
    <div id="libList" aria-live="polite">${bodyHtml(arr)}</div>${fab}`;
}

/** Yazarken yalnız liste ve sayılar yenilenir (arama kutusu yerinde kalır). */
function refreshList() {
  const { arr, count } = shown();
  const l = document.getElementById('libList'), c = document.getElementById('libChips');
  if (l) l.innerHTML = bodyHtml(arr);
  if (c) c.innerHTML = chipsHtml(count);
}

function statusSel(v) {
  return `<select id="fs" data-change="addStatus">${['reading', 'tbr', 'done', 'dnf'].map((s) => `<option value="${s}"${s === v ? ' selected' : ''}>${esc(t(s))}</option>`).join('')}</select>`;
}

const hasPage = (status) => status === 'reading' || status === 'dnf';   // okunacak ve bitmiş kitapta kalınan sayfa sorulmaz
let sameOk = '';   // "Yine de ekle" denmiş kitap (ad|yazar)
export function sheetAdd(pre = {}) {
  sameOk = '';
  if (pre.title) clearDraft('add:');   // aramadan seçilen kitap, yarım kalan elle girişin yerini alır
  openSheet(`<h2>${esc(t('addBook'))}</h2>
    <form id="sf" class="row" style="margin-top:10px;flex-wrap:nowrap"><input id="q" class="grow" placeholder="${esc(t('searchPh'))}" enterkeyhint="search">
      <button class="btn ink">${esc(t('search'))}</button>
      ${BarcodeScanner() && Camera() ? `<button type="button" class="iconbtn" data-act="scanBarcode" aria-label="${esc(t('scan'))}">${icon.barcode}</button>` : ''}</form>
    <div id="res"></div>
    <p class="mute small" style="margin-top:16px">${esc(t('orManual'))}</p>
    <form id="mf"><label class="f" for="ft">${esc(t('title'))}</label><input id="ft" data-draft="add:t" maxlength="500" required value="${esc(pre.title)}">
      <label class="f" for="fa">${esc(t('author'))}</label><input id="fa" data-draft="add:a" maxlength="500" value="${esc(pre.author)}">
      <div class="grid2"><div><label class="f" for="fp">${esc(t('pages'))}</label><input id="fp" data-draft="add:p" type="number" inputmode="numeric" min="0" value="${esc(pre.pages || '')}"></div>
      <div><label class="f" for="fs">${esc(t('status'))}</label>${statusSel(pre.status || 'reading')}</div></div>
      ${FULL ? '' : `<div id="fnBox"><label class="f" for="fn">${esc(t('startPage'))}</label><input id="fn" data-draft="add:n" type="number" inputmode="numeric" min="0" placeholder="0"><p id="fnErr" class="err" role="alert"></p></div>`}
      <input type="hidden" id="fi" value="${esc(pre.isbn)}"><input type="hidden" id="fc" value="${esc(pre.cover)}">
      <div id="same"></div>
      <div class="row" style="margin-top:18px;flex-wrap:nowrap"><button class="btn pri grow" id="addOk">${esc(t('save'))}</button><button type="button" class="btn" data-act="cancelAdd">${esc(t('cancel'))}</button></div>
    </form>
    ${S.onboarded ? `<button class="btn ghost block" data-act="goodreadsGuide" style="margin-top:10px">${esc(t('fromGoodreads'))}</button>` : ''}`);
}

async function runSearch(fn, q) {
  const r = document.getElementById('res');
  r.innerHTML = loaderHtml(t('searching'));
  try {
    lastResults = await fn(q);
    r.innerHTML = lastResults.length ? lastResults.map((b, i) => `<button class="res" data-act="pickResult" data-i="${i}">${coverHtml(b)}
      <div class="grow"><b>${esc(b.title)}</b><div class="mute small">${esc(b.author)}${b.pages ? ' · ' + esc(b.pages) + ' ' + esc(t('p')) : ''}</div></div></button>`).join('')
      : `<p class="mute" style="padding:10px 0">${esc(t('noRes'))}</p>`;
  } catch (e) {
    r.innerHTML = `<p class="mute" style="padding:10px 0">${esc(t('netOff'))}</p>`;
  }
}

register({
  filter(el) { filt = el.dataset.f; refreshList(); },
  libSearch(el) { query = el.value; refreshList(); },
  libSort(el) { S.libSort = SORTS.includes(el.value) ? el.value : 'recent'; save(); refreshList(); track('library_sort', { by: S.libSort }); },
  clearSearch() { query = ''; const q = document.getElementById('libq'); if (q) { q.value = ''; q.focus(); } refreshList(); },
  add() { sheetAdd(); },
  addStatus(el) { const box = document.getElementById('fnBox'); if (box) box.hidden = !hasPage(el.value); },
  cancelAdd() { clearDraft('add:'); closeSheet(); app.render(); },
  closeSheet() { closeSheet(); app.render(); },
  pickResult(el) { sheetAdd({ ...lastResults[+el.dataset.i], status: 'reading' }); },
  async scanBarcode() {
    try {
      const isbn = await isbnFromPhoto();
      if (isbn === null) return;   // vazgeçti
      if (!isbn) { toast(t('noBarcode')); return; }
      document.getElementById('q').value = isbn; runSearch(searchIsbn, isbn);
    } catch (e) { if (!isCancel(e)) toast(t('camDenied')); }
  },
  submit_sf() {
    const q = document.getElementById('q').value.trim();
    if (!q) return;
    runSearch(/^[\d\-xX ]{10,17}$/.test(q) ? searchIsbn : searchBooks, q);
  },
  submit_mf() {
    const title = document.getElementById('ft').value.trim();
    if (!title) return;
    const status = document.getElementById('fs').value;
    const pages = Math.min(100000, Math.max(0, parseInt(document.getElementById('fp').value, 10) || 0));
    const author = document.getElementById('fa').value.trim(), key = title + '|' + author;
    const same = findSame(S.books, { title, author, isbn: document.getElementById('fi').value });
    if (same && sameOk !== key) {
      sameOk = key;
      document.getElementById('same').innerHTML = `<div class="warn" role="alert"><p>${esc(t('sameBook', { t: same.title, s: t(same.status) }))}</p>
        <button type="button" class="btn sm" data-act="openBook" data-id="${esc(same.id)}" style="margin-top:8px">${esc(t('goToBook'))}</button></div>`;
      document.getElementById('addOk').textContent = t('addAnyway');
      return;
    }
    const fn = document.getElementById('fn'), at = fn && hasPage(status) ? checkPage(fn.value, pages, { allowEmpty: true }) : { value: 0 };
    if (at.error) {
      document.getElementById('fnErr').textContent = t(at.error, at.vars); fn.setAttribute('aria-invalid', 'true'); fn.focus();
      return;
    }
    const nb = newBook({
      id: uid(), title, author, pages, status,
      isbn: document.getElementById('fi').value, cover: document.getElementById('fc').value
    });
    if (+at.value > 0) { nb.page = +at.value; nb.pageAt = Date.now(); nb.log = [{ p: nb.page, at: nb.pageAt }]; }
    S.books.push(nb);
    if (status === 'reading' && !timerBusy(S.timer)) S.current = nb.id;   // duraklatılmış süre başka kitaba geçmesin
    track('book_added', { via: nb.isbn ? 'search' : 'manual' });
    clearDraft('add:'); save(); closeSheet(); if (filt !== 'all') filt = status; app.render();
    if (S.onboarded) toast(t('saved'));   // karşılamada kitap zaten ekranda görünür; bildirim "Devam"ı örtmesin
  }
});
