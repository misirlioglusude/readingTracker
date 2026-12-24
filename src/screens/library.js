// Kitaplık: durum filtreleri, liste, kitap ekleme (Google Books + ISBN + barkod + elle).
import { S, save, uid, track } from '../store.js';
import { t, fmtDate, locale } from '../i18n.js';
import { app, register } from '../app.js';
import { esc, coverHtml, openSheet, closeSheet, toast, icon, ribbonSvg, loaderHtml, clearDraft } from '../ui.js';
import { etaDays } from '../lib/stats.js';
import { searchBooks, searchIsbn } from '../lib/books.js';
import { BarcodeScanner, Camera, isCancel } from '../native.js';
import { isbnFromPhoto } from '../scan.js';
import { canRecommend } from '../lib/recommend.js';
import { timerBusy } from '../lib/timer.js';
import { limited } from '../access.js';
import { findSame } from '../lib/duplicate.js';
import { newBook, searchLibrary, sortLibrary, SORTS } from '../lib/library.js';

let filt = 'reading';
let query = '';        // arama metni (oturum boyunca; kaydedilmez)
let lastResults = [];

export function listHtml(arr) {
  return `<ul class="blist">${arr.map((b) => {
    const pct = b.pages ? Math.min(100, Math.round((b.page / b.pages) * 100)) : 0;
    let meta = '';
    if (b.status === 'reading' && b.pages) {
      const e = etaDays(b, S.sessions);
      meta = t('left', { n: b.pages - b.page }) + ' · ' + (e ? t('eta', { d: e }) : t('etaNo'));
    } else if (b.status === 'done') {
      meta = (b.rating ? '★'.repeat(b.rating) + ' · ' : '') + (b.finished ? fmtDate(b.finished) : '');
    } else meta = t(b.status) + (b.pages ? ' · ' + b.pages + ' ' + t('p') : '');
    return `<li><button class="bitem" data-act="openBook" data-id="${esc(b.id)}">${coverHtml(b)}
      <div class="grow" style="display:flex;flex-direction:column"><span class="t">${esc(b.title)}</span><span class="a">${esc(b.author)}</span>
      ${b.status === 'reading' ? `<div class="prog" style="margin-top:auto"><i style="width:${pct}%"></i></div>` : ''}
      <span class="meta">${esc(meta)}</span></div></button></li>`;
  }).join('')}</ul>`;
}

const FILTERS = ['reading', 'tbr', 'done', 'dnf', 'all'];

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
  if (!S.books.length) {
    return `<header><h1 class="h1">${esc(t('library'))}</h1></header>
      <section class="card"><p class="serif" style="font-size:22px">${esc(t('noBook'))}</p>
        <button class="btn pri" data-act="add" style="margin-top:12px">${esc(t('addBook'))}</button></section>
      ${freeCard(12)}
      <button class="fab" data-act="add" aria-label="${esc(t('addBook'))}">${icon.plus}</button>`;
  }
  const { arr, count } = shown();
  return `<header class="between" style="align-items:center"><h1 class="h1">${esc(t('library'))}</h1>
      <label class="sr" for="libsort">${esc(t('sortBy'))}</label>
      <select id="libsort" class="sortsel" data-change="libSort">${SORTS.map((k) => `<option value="${k}"${S.libSort === k ? ' selected' : ''}>${esc(t('sort_' + k))}</option>`).join('')}</select></header>
    <div role="search"><input id="libq" type="search" data-input="libSearch" value="${esc(query)}" placeholder="${esc(t('libSearchPh'))}" aria-label="${esc(t('libSearchPh'))}" enterkeyhint="search" autocomplete="off"></div>
    ${canRecommend(S.books) ? `<button class="linkcard light" data-act="openRecs">${ribbonSvg(22, 30)}<div class="grow"><p class="serif" style="font-size:18px">${esc(t('recT'))}</p>
      <p class="sub">${esc(t(limited() ? 'lockTag' : 'recCardSub'))}</p></div>${icon.chev}</button>` : ''}
    ${freeCard()}
    <div class="segscroll" id="libChips" role="group" aria-label="${esc(t('status'))}">${chipsHtml(count)}</div>
    <div id="libList" aria-live="polite">${bodyHtml(arr)}</div>
    <button class="fab" data-act="add" aria-label="${esc(t('addBook'))}">${icon.plus}</button>`;
}

/** Yazarken yalnız liste ve sayılar yenilenir (arama kutusu yerinde kalır). */
function refreshList() {
  const { arr, count } = shown();
  const l = document.getElementById('libList'), c = document.getElementById('libChips');
  if (l) l.innerHTML = bodyHtml(arr);
  if (c) c.innerHTML = chipsHtml(count);
}

function statusSel(v) {
  return `<select id="fs">${['reading', 'tbr', 'done', 'dnf'].map((s) => `<option value="${s}"${s === v ? ' selected' : ''}>${esc(t(s))}</option>`).join('')}</select>`;
}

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
      <input type="hidden" id="fi" value="${esc(pre.isbn)}"><input type="hidden" id="fc" value="${esc(pre.cover)}">
      <div id="same"></div>
      <div class="row" style="margin-top:18px"><button class="btn pri grow" id="addOk">${esc(t('save'))}</button><button type="button" class="btn" data-act="cancelAdd">${esc(t('cancel'))}</button></div>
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
    const nb = newBook({
      id: uid(), title, author, pages, status,
      isbn: document.getElementById('fi').value, cover: document.getElementById('fc').value
    });
    S.books.push(nb);
    if (status === 'reading' && !timerBusy(S.timer)) S.current = nb.id;   // duraklatılmış süre başka kitaba geçmesin
    track('book_added', { via: nb.isbn ? 'search' : 'manual' });
    clearDraft('add:'); save(); closeSheet(); filt = status; app.render();
    if (S.onboarded) toast(t('saved'));   // karşılamada kitap zaten ekranda görünür; bildirim "Devam"ı örtmesin
  }
});
