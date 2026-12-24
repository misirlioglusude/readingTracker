// Sade sürümün ana sayfası: okunan kitaplar yana kayan açık kitaplar; altında ayraçlı "Kaçıncı sayfadasın?" kutusu ve okunacaklar yığını.
import { S, save, book } from '../store.js';
import { t, fmtDate } from '../i18n.js';
import { app, register } from '../app.js';
import { $, esc, icon } from '../ui.js';
import { palStyle, paletteOf, fitHeading, PALETTES } from '../lib/palette.js';
import { haptic } from '../native.js';
import { pageForm, spreadHtml, viewWidth } from './bookpage.js';
import { setFilter } from './library.js';
import { slabHeight } from '../lib/shelf.js';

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
function slide(b) {
  return `<article class="hero pal" style="${palStyle(paletteOf(b))}" data-id="${esc(b.id)}"><p class="over">${esc(t('nowReading'))}</p>${spreadHtml(b, 'h1')}</article>`;
}

/** Okunan kitap yokken: boş sayfaları seni bekleyen açık kitap. */
function emptyHero() {
  const p = PALETTES.green;
  return `<div class="herobox pal" style="${palStyle(p)}" data-top="${p.bg}"><article class="hero pal" style="${palStyle(p)}"><p class="over">Sayfa</p>
    <div class="spread" data-act="add" style="--r:.5"><i class="stack"></i><div class="leafl"><h1 style="${fitHeading(t('heroEmptyT'), viewWidth() * 0.5 - 66, 25)}">${esc(t('heroEmptyT'))}</h1><i class="orn"></i></div>
      <div class="leafr blankpg"><p>${esc(t('heroEmptyB'))}</p><button class="pagelink" data-act="add">${esc(t('addBook'))} ${icon.arrow}</button></div><i class="stack"></i><i class="mark"></i></div></article></div>`;
}

/** Okunacaklar: başucunda üst üste duran kitaplar; kalınlık sayfa sayısından, sıradaki en üstte. */
const SHIFT = [[3, 9], [0, 4], [6, 1], [1, 7], [4, 2]];
const pileHtml = (list) => `<ul class="pile">${list.slice(0, 5).map((b, i) => `<li style="padding:0 ${SHIFT[i][1]}% 0 ${SHIFT[i][0]}%"><button class="slab pal" data-act="openBook" data-id="${esc(b.id)}" style="${palStyle(paletteOf(b))};height:${slabHeight(b)}px"><b class="one">${esc(b.title)}</b>${b.pages ? `<span>${esc(b.pages)} ${esc(t('p'))}</span>` : ''}</button></li>`).join('')}</ul>`;

/** Seçili kitabın sayfa notu (kitap kaydırılınca yalnız burası yenilenir). */
const noteHtml = (b) => `<h2 class="ask">${esc(t('pageNow'))}</h2>${pageForm(b, 'home')}<p class="mute small hint">${esc(b.pageAt ? t('lastNote', { d: fmtDate(b.pageAt) }) : t(b.pages ? 'slideHint' : 'pagesUnknown'))}</p>`;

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
    ${next.length ? `<section><div class="between"><h2 class="sec">${esc(t('pileT'))}</h2><button class="btn link" data-act="seeNext">${esc(t('seeAll'))}</button></div>
      ${pileHtml(next)}</section>` : ''}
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
