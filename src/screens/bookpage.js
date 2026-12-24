// Sade sürümün kitap sayfası ve sayfa notu kutusu (ana sayfadaki kutu da budur). Kitap eylemleri (durum, puan, düzenle, sil) book.js'te.
import { S, save, book, track } from '../store.js';
import { t, fmtDate } from '../i18n.js';
import { app, register } from '../app.js';
import { esc, coverHtml, icon, toast } from '../ui.js';
import { palStyle, paletteOf, fitHeading } from '../lib/palette.js';
import { noteLog, addNote, cardRows } from '../lib/shelf.js';
import { checkPage } from '../lib/validate.js';
import { haptic } from '../native.js';
import { setPage } from './today.js';

export const pctOf = (b) => (b.pages ? Math.min(100, Math.round((b.page / b.pages) * 100)) : 0);
/** Ekranın içerik genişliği (başlık boyu hesabı için). */
export const viewWidth = () => Math.min(560, (typeof window !== 'undefined' && window.innerWidth) || 390);

/** Okunan kısım, 0–1 (CSS --r). */
const part = (p, pages) => (pages ? Math.min(1, Math.max(0, p / pages)).toFixed(4) : 0);

/**
 * "Kaçıncı sayfadasın?" kutusu: kitabın yan kenarı ve üstünde kayan ayraç, altında sayfa numarası.
 * where: aynı anda iki yerde çizilebilir (ana sayfa + kitap sayfası), kimlikler ayrı olsun.
 */
export function pageForm(b, where) {
  const edge = b.pages ? `<div class="edge" style="--r:${part(b.page, b.pages)}"><input type="range" data-input="pageSlide" min="0" max="${b.pages}" step="1" value="${b.page}" aria-label="${esc(t('slideAria'))}"></div>` : '';
  return `<form class="pbox pal-vars" id="pf_${where}" data-id="${esc(b.id)}" style="${palStyle(paletteOf(b))}" novalidate>${edge}
    <div class="pline"><input id="pg_${where}" name="page" type="number" data-input="pageType" inputmode="numeric" min="0"${b.pages ? ` max="${b.pages}"` : ''} value="${b.page}" aria-label="${esc(t('pageNow'))}" aria-describedby="pe_${where}" enterkeyhint="done">
      <div class="pinfo"><span class="mute">${esc(b.pages ? t('ofPages', { n: b.pages }) : t('pageWord'))}</span>
        ${b.pages ? `<span class="small"><b data-pct>${esc(t('pct', { p: pctOf(b) }))}</b> · <span data-left>${esc(t('left', { n: b.pages - b.page }))}</span></span>` : ''}</div></div>
    <p class="err" id="pe_${where}" role="alert"></p>
    <div class="pfoot"><div class="bumps" role="group" aria-label="${esc(t('bumps'))}">${[-1, 1, 10].map((n) => `<button type="button" class="chip" data-act="bumpPage" data-n="${n}">${n < 0 ? '−' : '+'}${Math.abs(n)}</button>`).join('')}</div>
      <button class="btn pri send">${esc(t('save'))} ${icon.up}</button></div></form>`;
}

/** Açık kitap: solda iç kapak, sağda kalınan sayfa. Okundukça soldaki yaprak yığını kalınlaşır, sağdaki incelir. */
export function spreadHtml(b, head) {
  const size = fitHeading(b.title, viewWidth() * 0.5 - 66, b.title.length > 45 ? 16 : b.title.length > 24 ? 19 : 25);
  return `<div class="spread" data-act="openBook" data-id="${esc(b.id)}" style="--r:${part(b.page, b.pages) || 0.5}"><i class="stack"></i>
    <div class="leafl"><${head} style="${size}">${esc(b.title)}</${head}><i class="orn"></i>${b.author ? `<p class="by">${esc(b.author)}</p>` : ''}</div>
    <div class="leafr"><span>${esc(t('leftAt'))}</span><b data-fol style="font-size:${String(b.page).length > 3 ? 40 : 54}px">${esc(b.page)}</b><i class="lines"></i>
      <button class="pagelink" data-act="openBook" data-id="${esc(b.id)}">${esc(t('openBook'))} ${icon.arrow}</button></div><i class="stack"></i><i class="mark"></i></div>`;
}

/** Kütüphane kartı: her günün notu tarih damgasıyla bir satır. */
function cardHtml(b) {
  const rows = cardRows(noteLog(b)), more = rows.length - 8, done = b.status === 'done';
  const foot = [b.added && [t('addedOn'), fmtDate(b.added)], done && b.finished && [t('finishedRow'), fmtDate(b.finished)]].filter(Boolean);
  return `<section class="lcard"><div class="lhead"><h3>${esc(t('cardT'))}</h3><span>${esc(b.author || 'Sayfa')}</span></div>
    ${rows.length ? `<table><thead><tr><th scope="col">${esc(t('cDate'))}</th><th scope="col">${esc(t('cPage'))}</th><th scope="col">${esc(t('cRead'))}</th></tr></thead>
      <tbody>${rows.slice(0, 8).map((x) => `<tr><td><span class="stamp">${esc(fmtDate(x.at))}</span></td><td>${esc(x.p)}</td><td>${x.read ? '+' + esc(x.read) : ''}</td></tr>`).join('')}</tbody></table>` : done ? '' : `<p class="lempty">${esc(t('cardEmpty'))}</p>`}
    ${more > 0 ? `<p class="lempty">${esc(t('cardMore', { n: more }))}</p>` : ''}
    <dl>${foot.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>${done ? `<b class="bigstamp" aria-hidden="true">${esc(t('stampDone'))}</b>` : ''}</section>`;
}

export function bookPageHtml(b) {
  const p = paletteOf(b), done = b.status === 'done';
  return `<div class="bhead pal" style="${palStyle(p)}" data-top="${p.bg}">
      <div class="bbar"><button class="pbtn" data-act="closeSheet" aria-label="${esc(t('close'))}">${icon.back}</button>
        <button class="pbtn" data-act="editBookInfo" aria-label="${esc(t('editBookInfo'))}">${icon.pen}</button></div>
      <div class="bmain"><div class="grow"><p class="over">${esc(t(b.status))}</p><h2 style="${fitHeading(b.title, viewWidth() * 0.5 - 26, b.title.length > 45 ? 22 : b.title.length > 24 ? 26 : 32)}">${esc(b.title)}</h2>
        ${b.author ? `<p class="by">${esc(b.author)}</p>` : ''}</div>${coverHtml(b, 'xl')}</div></div>
    <div class="bbody" id="bookPanel">
      ${done ? '' : `<section><h3 class="sec">${esc(t('pageNow'))}</h3>${pageForm(b, 'book')}${b.pages ? '' : `<button class="btn ghost block" data-act="editBookInfo">${esc(t('addPages'))}</button>`}</section>`}
      ${cardHtml(b)}
      <section><h3 class="sec">${esc(t('status'))}</h3><div class="chips wrap" role="group" aria-label="${esc(t('status'))}">${['reading', 'tbr', 'done', 'dnf'].map((s) => `<button class="chip" data-act="setStatus" data-s="${s}" aria-pressed="${b.status === s}">${esc(t(s))}</button>`).join('')}</div></section>
      <section class="between ratebox"><h3 class="sec">${esc(t('rating'))}</h3><div class="stars" role="group" aria-label="${esc(t('rating'))}">${[1, 2, 3, 4, 5].map((n) => `<button data-act="rate" data-n="${n}" class="${n <= b.rating ? 'on' : ''}" aria-pressed="${n <= b.rating}" aria-label="${esc(t('stars', { n }))}">★</button>`).join('')}</div></section>
      <button class="btn ghost danger block" data-act="delBook">${icon.trash} ${esc(t('delBook'))}</button>
    </div>`;
}

/** Ayraç, sayı kutusu ve ana sayfadaki açık kitap aynı sayfayı gösterir (henüz kaydedilmedi). */
function preview(form, v, from) {
  const b = book(form.dataset.id), n = Math.min(b && b.pages ? b.pages : Infinity, Math.max(0, parseInt(v, 10) || 0));
  if (!b) return;
  const num = form.elements.page, range = form.querySelector('[type=range]');
  if (from !== num) num.value = n;
  num.removeAttribute('aria-invalid'); form.querySelector('.err').textContent = '';
  if (range) {
    if (from !== range) range.value = n;
    range.parentNode.style.setProperty('--r', part(n, b.pages));
    form.querySelector('[data-pct]').textContent = t('pct', { p: pctOf({ page: n, pages: b.pages }) });
    form.querySelector('[data-left]').textContent = t('left', { n: b.pages - n });
  }
  const sp = spreadOf(b.id);
  if (!sp || form.id !== 'pf_home') return;
  const f = sp.querySelector('[data-fol]');
  f.textContent = n; f.style.fontSize = String(n).length > 3 ? '40px' : '54px';
  if (b.pages) sp.style.setProperty('--r', part(n, b.pages));
}
const spreadOf = (id) => [...(document.querySelectorAll ? document.querySelectorAll('#heroes .spread') : [])].find((x) => x.dataset.id === id);

/** Kaydedince ana sayfadaki açık kitapta bir yaprak çevrilir. */
function turnLeaf(id) {
  const sp = spreadOf(id);
  if (!sp) return;
  const leaf = document.createElement('i');
  leaf.className = 'turn'; sp.append(leaf);
  setTimeout(() => leaf.remove(), 750);
}

/** Sayfayı yazar. Bildirimdeki "Geri al" kitabı bir önceki hâline döndürür (yanlışlıkla bitirme dahil). */
function savePage(form) {
  const b = book(form.dataset.id), input = form.elements.page, err = form.querySelector('.err');
  if (!b) return;
  const v = checkPage(input.value, b.pages);
  err.textContent = v.error ? t(v.error, v.vars) : '';
  if (v.error) { input.setAttribute('aria-invalid', 'true'); input.focus(); return; }
  const old = { status: b.status, page: b.page, finished: b.finished, back: b.back || {}, pageAt: b.pageAt || 0, log: noteLog(b) };
  if (b.status === 'dnf') b.status = 'reading';   // yeniden eline aldı
  setPage(b, v.value, { card: false });
  b.pageAt = Date.now();
  b.log = addNote(old.log, b.page, b.pageAt);
  if (b.status === 'reading') S.current = b.id;
  track('page_saved', { from: old.page, to: b.page });
  input.blur();
  haptic(); save(); app.render(); app.refreshSheet();
  if (b.page > old.page) turnLeaf(b.id);
  toast(b.status === 'done' ? t('congrats') : t('pageSaved', { p: b.page }), { label: t('undo'), run: () => {
    if (!book(b.id)) return;
    Object.assign(book(b.id), old);
    if (old.status === 'reading') S.current = b.id;
    save(); app.render(); app.refreshSheet();
  } });
}

register({
  bumpPage(el) { preview(el.form, (parseInt(el.form.elements.page.value, 10) || 0) + +el.dataset.n); },
  pageSlide(el) { preview(el.form, el.value, el); },
  pageType(el) { preview(el.form, el.value, el); },
  submit_pf_home: savePage,
  submit_pf_book: savePage
});
