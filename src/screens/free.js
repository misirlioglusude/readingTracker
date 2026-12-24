// Ücretsiz kitaplık: paketteki telifsiz / izinli kitaplar (Kitaplık'taki karttan açılır). Kitap seçilince ayrıntı,
// "Oku" kitabı kitaplığa ekler (okunuyor) ve okuyucuyu açar. Kurallar lib/reader.js, okuyucu screens/read.js.
import { S, save, uid, track } from '../store.js';
import { t } from '../i18n.js';
import { app, register } from '../app.js';
import { esc, coverHtml, openSheet, closeSheet, toast, loaderHtml, icon } from '../ui.js';
import { loadIndex, metaOf } from '../catalog.js';
import { filterCatalog, catsOf, pagesFor, libraryBookFor } from '../lib/reader.js';
import { newBook } from '../lib/library.js';
import { findSame } from '../lib/duplicate.js';
import { timerBusy } from '../lib/timer.js';
import { openReader } from './read.js';

let cat = 'all';
let lang = 'all';
let q = '';

const host = (u) => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch (e) { return ''; } };

function listHtml(books) {
  const arr = filterCatalog(books, { lang, cat, q }, S.lang);
  if (!arr.length) return `<p class="empty">${esc(t('freeNone'))}</p>`;
  return `<ul class="blist">${arr.map((b) => {
    const lib = libraryBookFor(S.books, b.id);
    const meta = [t('cat_' + b.cat), b.lang !== S.lang ? t('lang_' + b.lang) : '', lib ? t('inLibrary') : ''].filter(Boolean).join(' · ');
    return `<li><button class="bitem" data-act="freeOpen" data-id="${esc(b.id)}">${coverHtml({ title: b.title, author: b.author })}
      <div class="grow" style="display:flex;flex-direction:column"><span class="t">${esc(b.title)}</span><span class="a">${esc(b.author)}</span>
      <span class="meta">${esc(meta)}</span></div></button></li>`;
  }).join('')}</ul>`;
}

function chips(books) {
  const langs = [...new Set(books.map((b) => b.lang))];
  // Tür: tek satır kutulu seçici, sığmayan sağa kayar. Dil: sağda küçük seçici (türlerle karışmasın).
  return `<div class="segrow"><div class="segscroll" role="group" aria-label="${esc(t('freeT'))}">
    ${['all', ...catsOf(books)].map((c) => `<button class="chip" data-act="freeCat" data-c="${esc(c)}" aria-pressed="${cat === c}">${esc(c === 'all' ? t('freeAll') : t('cat_' + c))}</button>`).join('')}</div>
    ${langs.length > 1 ? `<select class="sortsel" data-change="freeLang" aria-label="${esc(t('lang'))}">
      ${['all', ...langs].map((l) => `<option value="${esc(l)}"${lang === l ? ' selected' : ''}>${esc(l === 'all' ? t('freeAllLang') : t('lang_' + l))}</option>`).join('')}</select>` : ''}</div>`;
}

/** Yeniden çizilen kutulu seçici kaldığı yerde dursun, seçili seçenek görünür olsun. */
function keepSelected(row, x) {
  if (!row) return;
  row.scrollLeft = x;
  const on = row.querySelector('[aria-pressed="true"]');
  if (on) on.scrollIntoView({ block: 'nearest', inline: 'nearest' });
}

/** Katalog penceresi. */
export async function sheetFree() {
  openSheet(`<h2>${esc(t('freeT'))}</h2>${loaderHtml(t('freeOpening'))}`, { full: true, key: 'free' });
  let books;
  try { books = await loadIndex(); } catch (e) { openSheet(`<h2>${esc(t('freeT'))}</h2><p class="empty">${esc(t('freeLoadErr'))}</p>`, { full: true, key: 'free' }); return; }
  track('free_open');
  drawFree(books);
}

function drawFree(books) {
  openSheet(`<div class="sheetbar"><button class="iconbtn" data-act="closeSheet" aria-label="${esc(t('close'))}">${icon.close}</button></div>
    <h2>${esc(t('freeT'))}</h2><p class="mute small">${esc(t('freeSub', { n: books.length }))}</p>
    <div role="search" style="margin-top:12px"><input id="freeq" type="search" data-input="freeSearch" value="${esc(q)}" placeholder="${esc(t('freeSearchPh'))}" aria-label="${esc(t('freeSearchPh'))}" enterkeyhint="search" autocomplete="off"></div>
    <div id="freeChips" style="margin-top:10px">${chips(books)}</div>
    <div id="freeList" aria-live="polite" style="margin-top:6px">${listHtml(books)}</div>`, { full: true, key: 'free' });
}

function refresh() {
  loadIndex().then((books) => {
    const l = document.getElementById('freeList'), c = document.getElementById('freeChips');
    if (l) l.innerHTML = listHtml(books);
    if (c) {
      const old = c.querySelector('.segscroll'), x = old ? old.scrollLeft : 0;
      c.innerHTML = chips(books);
      keepSelected(c.querySelector('.segscroll'), x);
    }
  });
}

/** Kitap ayrıntısı (aynı pencerede). */
function sheetDetail(id) {
  const b = metaOf(id);
  if (!b) return;
  const lib = libraryBookFor(S.books, id);
  const pages = pagesFor(b.chars);
  const facts = [b.died ? t('freeDied', { y: b.died }) : '', b.year ? t('freeYear', { y: b.year }) : ''].filter(Boolean);
  openSheet(`<div class="sheetbar" style="justify-content:flex-start"><button class="iconbtn" data-act="freeBack" aria-label="${esc(t('onbBack'))}">${icon.back || '‹'}</button></div>
    <div class="row" style="align-items:flex-start;flex-wrap:nowrap;gap:14px">${coverHtml({ title: b.title, author: b.author })}
      <div class="grow"><h2>${esc(b.title)}</h2><p class="mute">${esc(b.author)}</p>
      <p class="small" style="margin-top:6px">${esc(t('freeMeta', { n: b.chapters, p: pages }))}</p></div></div>
    ${facts.map((f) => `<p class="mute small" style="margin-top:8px">${esc(f)}</p>`).join('')}
    <button class="btn pri block" data-act="freeRead" data-id="${esc(b.id)}" style="margin-top:18px">${esc(lib && lib.read ? t('readOn') : t('readNow'))}</button>
    ${lib ? `<p class="mute small" style="text-align:center;margin-top:8px">${esc(t('inLibrary'))}</p>`
      : `<button class="btn block" data-act="freeAdd" data-id="${esc(b.id)}" style="margin-top:8px">${esc(t('addToLib'))}</button>`}
    <div class="card" style="margin-top:18px"><p class="small"><b>${esc(t('readerLicense'))}</b> · ${esc(t('lic_' + b.license, { from: b.permitFrom || '' }))}</p>
      ${b.sourceUrl ? `<p class="mute small" style="margin-top:6px">${esc(t('readerSource'))}: ${esc(host(b.sourceUrl))}${b.version ? ' · v' + esc(b.version) : ''}</p>` : ''}</div>`,
  { full: true, key: 'free' });
}

/** Katalog kitabını kitaplığa ekler (yoksa). status: okunuyor ya da okunacak. */
export function ensureLibraryBook(id, status = 'reading') {
  const m = metaOf(id);
  let b = libraryBookFor(S.books, id);
  if (b || !m) return b;
  // Aynı kitap kitaplıkta zaten varsa (elle ya da Goodreads'ten) yenisi eklenmez, o kitap okuyucuya bağlanır.
  const same = findSame(S.books.filter((x) => !x.catalogId), { title: m.title, author: m.author });
  if (same) { same.catalogId = m.id; same.catalogCat = m.cat; save(); return same; }
  b = newBook({ id: uid(), title: m.title, author: m.author, pages: pagesFor(m.chars), status });
  b.catalogId = m.id;
  b.catalogCat = m.cat;
  S.books.push(b);
  if (status === 'reading' && !timerBusy(S.timer) && !S.current) S.current = b.id;
  track('book_added', { via: 'free', cat: m.cat });
  save();
  return b;
}

register({
  openFree() { sheetFree(); },
  freeCat(el) { cat = el.dataset.c; refresh(); },
  freeLang(el) { lang = el.value || 'all'; refresh(); },
  freeSearch(el) { q = el.value; const l = document.getElementById('freeList'); loadIndex().then((books) => { if (l) l.innerHTML = listHtml(books); }); },
  freeOpen(el) { sheetDetail(el.dataset.id); },
  freeBack() { loadIndex().then(drawFree); },
  freeAdd(el) {
    const n = S.books.length;
    const b = ensureLibraryBook(el.dataset.id, 'tbr');
    if (b) { toast(t(S.books.length > n ? 'addedToLib' : 'inLibrary')); sheetDetail(el.dataset.id); app.render(); }
  },
  freeRead(el) {
    const id = el.dataset.id;
    const n = S.books.length;
    const b = ensureLibraryBook(id, 'reading');
    const fresh = S.books.length > n;
    if (!b) return;
    if (b.status === 'tbr') { b.status = 'reading'; save(); }
    closeSheet(); app.render();
    if (fresh) toast(t('addedToLib'));
    openReader(b.id);
  }
});
