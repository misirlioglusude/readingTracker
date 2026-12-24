// Sade sürümün kitap sayfası ve sayfa notu kutusu (ana sayfadaki kutu da budur). Kitap eylemleri (durum, puan, düzenle, sil) book.js'te.
import { S, save, book, track } from '../store.js';
import { t, fmtDate } from '../i18n.js';
import { app, register } from '../app.js';
import { esc, coverHtml, icon, toast } from '../ui.js';
import { palStyle, paletteOf, fitHeading, PALETTES } from '../lib/palette.js';
import { checkPage } from '../lib/validate.js';
import { haptic } from '../native.js';
import { setPage } from './today.js';

export const pctOf = (b) => (b.pages ? Math.min(100, Math.round((b.page / b.pages) * 100)) : 0);
/** Ekranın içerik genişliği (başlık boyu hesabı için). */
export const viewWidth = () => Math.min(560, (typeof window !== 'undefined' && window.innerWidth) || 390);

/** "Kaçıncı sayfadasın?" kutusu. where: aynı anda iki yerde çizilebilir (ana sayfa + kitap sayfası), kimlikler ayrı olsun. */
export function pageForm(b, where) {
  return `<form class="pbox" id="pf_${where}" data-id="${esc(b.id)}" novalidate>
    <div class="pline"><input id="pg_${where}" name="page" type="number" inputmode="numeric" min="0"${b.pages ? ` max="${b.pages}"` : ''} value="${b.page}" aria-label="${esc(t('pageNow'))}" aria-describedby="pe_${where}" enterkeyhint="done">
      <span class="mute">${esc(b.pages ? t('ofPages', { n: b.pages }) : t('pageWord'))}</span></div>
    <p class="err" id="pe_${where}" role="alert"></p>
    <div class="pfoot"><div class="bumps" role="group" aria-label="${esc(t('bumps'))}">${[5, 10, 20].map((n) => `<button type="button" class="chip" data-act="bumpPage" data-n="${n}">+${n}</button>`).join('')}</div>
      <button class="btn pri send">${esc(t('save'))} ${icon.up}</button></div></form>`;
}

/** Kutunun altındaki ilerleme: yüzde, kalan sayfa ve son not. */
export function progressHtml(b) {
  const note = b.pageAt ? `<p class="mute small">${esc(t('lastNote', { d: fmtDate(b.pageAt) }))}</p>` : '';
  if (!b.pages) return note;
  return `<div class="pstat"><div class="between"><b>${esc(t('pct', { p: pctOf(b) }))}</b><span class="mute small">${esc(t('left', { n: b.pages - b.page }))}</span></div>
    <div class="prog"><i style="width:${pctOf(b)}%"></i></div>${note}</div>`;
}

const fact = (p, v, label) => `<div class="fact pal" style="${palStyle(p)}"><b>${esc(v)}</b><span>${esc(label)}</span></div>`;

export function bookPageHtml(b) {
  const p = paletteOf(b), done = b.status === 'done';
  const rows = [[t('addedOn'), b.added && fmtDate(b.added)], [t('finishedRow'), done && b.finished && fmtDate(b.finished)], [t('lastNoteRow'), b.pageAt && fmtDate(b.pageAt)]].filter(([, v]) => v);
  return `<div class="bhead pal" style="${palStyle(p)}" data-top="${p.bg}">
      <div class="bbar"><button class="pbtn" data-act="closeSheet" aria-label="${esc(t('close'))}">${icon.back}</button>
        <button class="pbtn" data-act="editBookInfo" aria-label="${esc(t('editBookInfo'))}">${icon.pen}</button></div>
      <div class="bmain"><div class="grow"><p class="over">${esc(t(b.status))}</p><h2 style="${fitHeading(b.title, viewWidth() * 0.5 - 26, b.title.length > 45 ? 22 : b.title.length > 24 ? 26 : 32)}">${esc(b.title)}</h2>
        ${b.author ? `<p class="by">${esc(b.author)}</p>` : ''}</div>${coverHtml(b, 'xl')}</div></div>
    <div class="bbody" id="bookPanel">
      ${done ? '' : `<section><h3 class="sec">${esc(t('pageNow'))}</h3>${pageForm(b, 'book')}${b.pages ? '' : `<button class="btn ghost block" data-act="editBookInfo">${esc(t('addPages'))}</button>`}</section>`}
      ${b.pages ? `<section class="facts">${fact(PALETTES.red, String(b.page), t('fPage'))}${fact(PALETTES.saffron, String(b.pages - b.page), t('fLeft'))}${fact(PALETTES.teal, t('pct', { p: pctOf(b) }), t('fPct'))}</section>` : ''}
      <section><h3 class="sec">${esc(t('status'))}</h3><div class="chips wrap" role="group" aria-label="${esc(t('status'))}">${['reading', 'tbr', 'done', 'dnf'].map((s) => `<button class="chip" data-act="setStatus" data-s="${s}" aria-pressed="${b.status === s}">${esc(t(s))}</button>`).join('')}</div></section>
      <section class="between ratebox"><h3 class="sec">${esc(t('rating'))}</h3><div class="stars" role="group" aria-label="${esc(t('rating'))}">${[1, 2, 3, 4, 5].map((n) => `<button data-act="rate" data-n="${n}" class="${n <= b.rating ? 'on' : ''}" aria-pressed="${n <= b.rating}" aria-label="${esc(t('stars', { n }))}">★</button>`).join('')}</div></section>
      ${rows.length ? `<dl class="card rows">${rows.map(([k, v]) => `<div><dt class="mute">${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>` : ''}
      <button class="btn ghost danger block" data-act="delBook">${icon.trash} ${esc(t('delBook'))}</button>
    </div>`;
}

/** Sayfayı yazar. Bildirimdeki "Geri al" kitabı bir önceki hâline döndürür (yanlışlıkla bitirme dahil). */
function savePage(form) {
  const b = book(form.dataset.id), input = form.elements.page, err = form.querySelector('.err');
  if (!b) return;
  const v = checkPage(input.value, b.pages);
  err.textContent = v.error ? t(v.error, v.vars) : '';
  if (v.error) { input.setAttribute('aria-invalid', 'true'); input.focus(); return; }
  const old = { status: b.status, page: b.page, finished: b.finished, back: b.back || {}, pageAt: b.pageAt || 0 };
  if (b.status === 'dnf') b.status = 'reading';   // yeniden eline aldı
  setPage(b, v.value, { card: false });
  b.pageAt = Date.now();
  if (b.status === 'reading') S.current = b.id;
  track('page_saved', { from: old.page, to: b.page });
  input.blur();
  haptic(); save(); app.render(); app.refreshSheet();
  toast(b.status === 'done' ? t('congrats') : t('pageSaved', { p: b.page }), { label: t('undo'), run: () => {
    if (!book(b.id)) return;
    Object.assign(book(b.id), old);
    if (old.status === 'reading') S.current = b.id;
    save(); app.render(); app.refreshSheet();
  } });
}

register({
  bumpPage(el) {
    const input = el.form.elements.page, max = +input.max || Infinity;
    input.value = Math.min(max, Math.max(0, parseInt(input.value, 10) || 0) + +el.dataset.n);
    input.removeAttribute('aria-invalid'); el.form.querySelector('.err').textContent = '';
  },
  submit_pf_home: savePage,
  submit_pf_book: savePage
});
