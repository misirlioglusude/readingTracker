// Sade sürümün ana sayfası: okunan kitaplar renkli, yana kayan bir alanda; altında "Kaçıncı sayfadasın?" ve sıradakiler.
import { S, save, book } from '../store.js';
import { t } from '../i18n.js';
import { app, register } from '../app.js';
import { $, esc, coverHtml, icon } from '../ui.js';
import { palStyle, paletteOf, fitHeading, PALETTES } from '../lib/palette.js';
import { haptic } from '../native.js';
import { pageForm, progressHtml, viewWidth } from './bookpage.js';
import { tileHtml, setFilter } from './library.js';
import { stackArt } from './art.js';

const MAX = 8;

/** Üst alandaki kitaplar: okunanlar, son eklenen önce (sayfa yazınca yer değiştirmesin). Seçili kitap her zaman içinde. */
export function heroBooks(books, currentId) {
  const all = books.filter((b) => b.status === 'reading').sort((a, b) => (b.added || 0) - (a.added || 0));
  const cur = all.find((b) => b.id === currentId);
  return cur && all.indexOf(cur) >= MAX ? [cur, ...all.slice(0, MAX - 1)] : all.slice(0, MAX);
}
/** Seçili kitap artık okunmuyorsa: en son sayfası yazılan. */
export function pickCurrent(books, currentId) {
  const r = books.filter((b) => b.status === 'reading');
  if (r.some((b) => b.id === currentId)) return currentId;
  return r.length ? r.reduce((a, b) => ((b.pageAt || b.added || 0) > (a.pageAt || a.added || 0) ? b : a)).id : null;
}

const addBtn = () => `<button class="pbtn" data-act="add" aria-label="${esc(t('addBook'))}">${icon.plus}</button>`;
const titleMax = (s) => (s.length > 45 ? 22 : s.length > 24 ? 28 : 38);

function slide(b) {
  return `<article class="hero pal" style="${palStyle(paletteOf(b))}" data-id="${esc(b.id)}">
    <div class="hcopy"><p class="over">${esc(t('nowReading'))}</p>
      <h1 style="${fitHeading(b.title, viewWidth() * 0.5 - 24, titleMax(b.title))}">${esc(b.title)}</h1>
      ${b.author ? `<p class="by">${esc(b.author)}</p>` : ''}
      <button class="btn pill" data-act="openBook" data-id="${esc(b.id)}">${esc(t('openBook'))} ${icon.arrow}</button></div>
    <div class="hart">${coverHtml(b, 'xl')}</div></article>`;
}

function emptyHero() {
  const p = PALETTES.green;
  return `<div class="herobox pal" style="${palStyle(p)}" data-top="${p.bg}"><article class="hero pal" style="${palStyle(p)}">
    <div class="hcopy"><p class="over">Sayfa</p><h1 style="${fitHeading(t('heroEmptyT'), viewWidth() * 0.5 - 24, 38)}">${esc(t('heroEmptyT'))}</h1><p class="by">${esc(t('heroEmptyB'))}</p>
      <button class="btn pill" data-act="add">${esc(t('addBook'))} ${icon.arrow}</button></div>
    <div class="hart">${stackArt([PALETTES.red.bg, PALETTES.saffron.bg, PALETTES.navy.bg, PALETTES.pink.bg, PALETTES.cream.bg])}</div></article></div>`;
}

/** Seçili kitabın sayfa notu (kitap kaydırılınca yalnız burası yenilenir). */
const noteHtml = (b) => `<h2 class="ask">${esc(t('pageNow'))}</h2>${pageForm(b, 'home')}${progressHtml(b)}`;

export function view() {
  S.current = pickCurrent(S.books, S.current);
  const list = heroBooks(S.books, S.current), b = book(S.current);
  const next = S.books.filter((x) => x.status === 'tbr').sort((a, c) => (c.added || 0) - (a.added || 0));
  const top = b && paletteOf(b);
  const hero = b ? `<div class="herobox pal" id="heroBox" style="${palStyle(top)}" data-top="${top.bg}">
      <div class="htop">${addBtn()}</div>
      <div class="heroes" id="heroes">${list.map(slide).join('')}</div>
      ${list.length > 1 ? `<div class="hdots" aria-hidden="true">${list.map((x) => `<i class="${x.id === b.id ? 'on' : ''}"></i>`).join('')}</div>` : ''}</div>` : emptyHero();
  return `${hero}<div class="page">
    ${b ? `<section id="note" class="note">${noteHtml(b)}</section>` : ''}
    ${next.length ? `<section><div class="between"><h2 class="sec">${esc(t('nextUp'))}</h2><button class="btn link" data-act="seeNext">${esc(t('seeAll'))}</button></div>
      <ul class="strip">${next.slice(0, 12).map((x) => `<li>${tileHtml(x, 168)}</li>`).join('')}</ul></section>` : ''}
    ${!b && S.books.length ? `<button class="btn block" data-act="seeAllBooks">${esc(t('seeLibrary'))}</button>` : ''}
    ${!S.books.length ? `<button class="btn block" data-act="goodreadsGuide">${esc(t('fromGoodreads'))}</button>` : ''}
  </div>`;
}

/** Ekrana konduktan sonra: seçili kitabın sayfasına gel. */
export function mounted() {
  const box = $('#heroes');
  if (!box) return;
  const i = [...box.children].findIndex((x) => x.dataset.id === S.current);
  if (i > 0) box.scrollLeft = i * box.clientWidth;
}

/** main.js: üst alan yana kaydıkça. Yeni kitap ortalanınca renk, noktalar ve sayfa kutusu ona geçer. */
export function heroScrolled(box, changed) {
  const el = box.children[Math.max(0, Math.min(box.children.length - 1, Math.round(box.scrollLeft / (box.clientWidth || 1))))];
  const b = el && book(el.dataset.id);
  if (!b || b.id === S.current) return;
  S.current = b.id;
  const p = paletteOf(b), hb = $('#heroBox');
  hb.setAttribute('style', palStyle(p)); hb.dataset.top = p.bg;
  [...hb.querySelectorAll('.hdots i')].forEach((d, i) => d.classList.toggle('on', box.children[i] === el));
  $('#note').innerHTML = noteHtml(b);
  haptic(); save(); changed();
}

register({
  seeNext() { setFilter('tbr'); app.go('library'); },
  seeAllBooks() { setFilter('all'); app.go('library'); }
});
