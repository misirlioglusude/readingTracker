// Tanıtım (kaydırmalı 5 sayfa) ve kurulum: üç kısa adım (hedef → kitap → hatırlatma). Kalınan adım kaydedilir (S.onbStep).
// Arada giriş/kayıt sayfası var (account.js authView); sıra lib/access.js'te.
// Adımların içinde Sayfa+ teklifi YOK (alışkanlık önce). Bildirim izni yalnız "Hatırlat ve başla"da istenir.
import { S, save, track, book } from '../store.js';
import { t } from '../i18n.js';
import { app, register } from '../app.js';
import { $, esc, icon, coverHtml } from '../ui.js';
import { afterImport } from '../offers.js';
import { scheduleReminder } from './settings.js';
import { syncAvailable } from '../sync.js';
import { setAuthMode } from './account.js';
import { PALETTES, palStyle, fitHeading } from '../lib/palette.js';
import { FULL } from '../config.js';
import { stackArt, markArt, rowArt } from './art.js';
import { viewWidth } from './bookpage.js';
import './goodreads.js';   // "Goodreads'ten aktar" rehberi (data-act="goodreadsGuide")


export const QUICK_TIMES = ['08:00', '12:30', '21:30'];
const TIME_NAMES = ['onbMorning', 'onbNoon', 'onbEvening'];

const top = (n) => `<div class="onbtop">${n > 1 ? `<button class="iconbtn" data-act="onbBack" aria-label="${esc(t('onbBack'))}">${icon.back}</button>` : ''}
    <div class="ticks" role="img" aria-label="${esc(t('onbStep', { n }))}">${[1, 2, 3].map((i) => `<i class="${i <= n ? 'on' : ''}"></i>`).join('')}</div></div>`;

/* ---------- tanıtım: her sayfa tam ekran tek renk; kaydırarak ya da "Devam" ile geçilir ---------- */
const C = Object.fromEntries(Object.entries(PALETTES).map(([k, p]) => [k, p.bg]));
const INTRO = [
  ['red', stackArt([C.saffron, C.navy, C.cream, C.teal, C.pink])],
  ['navy', markArt([C.saffron, C.navy, C.red])],
  ['green', rowArt([C.saffron, C.red, C.cream, C.navy, C.pink])],
  ...(FULL ? [['pink', stackArt([C.navy, C.cream, C.red, C.saffron, C.teal])], ['saffron', rowArt([C.navy, C.red, C.teal, C.cream, C.saffron])]] : [])
];
const PAGES = INTRO.length, LAST = PAGES - 1;
let introAt = 0, heading = null;   // görünen sayfa; düğmeyle gidilirken hedef sayfa
/** Aynı tanıtım açıkken yeniden çizilmez: uygulama öne gelince ilk sayfaya dönmesin. */
export const introKey = () => S.lang;

export function introView() {
  introAt = 0; heading = null;
  const p = PALETTES[INTRO[0][0]];
  return `<div class="intro pal" id="introPage" data-k="${esc(introKey())}" data-top="${p.bg}" style="${palStyle(p)}">
    <div class="introtop"><button class="btn ghost" id="introSkip" data-act="introNext" data-mode="signup">${esc(t('introSkip'))}</button></div>
    <div class="slides">${INTRO.map(([, art], i) => `<section class="slide" aria-hidden="${i > 0}"><div class="sart">${art}</div>
      <div><h1 tabindex="-1" style="${fitHeading(t(`intro${i + 1}T`), viewWidth() - 60, 42)}">${esc(t(`intro${i + 1}T`))}</h1><p class="by">${esc(t(`intro${i + 1}B`))}</p>
      ${FULL && i === LAST && syncAvailable() ? `<p class="small" style="margin-top:8px">${esc(t('lockTag'))}</p>` : ''}</div></section>`).join('')}</div>
    <div class="introend"><div class="dots" role="img" aria-label="${esc(t('introPage', { n: 1, all: PAGES }))}">${INTRO.map((_, i) => `<i class="${i ? '' : 'on'}"></i>`).join('')}</div>
      <button class="btn pill" id="introBtn" data-act="introGo" data-mode="signup"><span>${esc(t('onbNext'))}</span> ${icon.arrow}</button></div>
    ${syncAvailable() ? `<button class="btn ghost block" data-act="introNext" data-mode="login">${esc(t('accHave'))}</button>` : ''}</div>`;
}

function paintIntro(n) {
  if (n === introAt) return;
  introAt = n;
  const page = $('#introPage'), dots = $('.dots', page), btn = $('#introBtn', page);
  [...dots.children].forEach((d, i) => d.classList.toggle('on', i === n));
  dots.setAttribute('aria-label', t('introPage', { n: n + 1, all: PAGES }));
  page.querySelectorAll('.slide').forEach((el, i) => el.setAttribute('aria-hidden', String(i !== n)));
  const p = PALETTES[INTRO[n][0]];
  page.setAttribute('style', palStyle(p)); page.dataset.top = p.bg;
  btn.firstElementChild.textContent = t(n === LAST ? 'introStart' : 'onbNext');
  btn.dataset.act = n === LAST ? 'introNext' : 'introGo';
  $('#introSkip', page).classList.toggle('off', n === LAST);
}
/** main.js: .slides kaydıkça. Düğmeyle giderken aradaki sayfalar noktaları geri oynatmasın. */
export function introScrolled(el) {
  const n = Math.max(0, Math.min(LAST, Math.round(el.scrollLeft / (el.clientWidth || 1))));
  if (heading == null) paintIntro(n);
}

function goalStep() {
  return `<h1 class="h1" tabindex="-1">${esc(t('welcomeGoal'))}</h1>
    <p class="mute">${esc(t('welcomeLater'))}</p>
    <div class="grid2" role="group" aria-label="${esc(t('welcomeGoal'))}" style="grid-template-columns:repeat(4,minmax(0,1fr))">
      ${[10, 20, 30, 45].map((v) => `<button class="btn tbtn ${v === S.goalMin ? 'sel' : ''}" data-act="pickGoal" data-v="${v}" aria-pressed="${v === S.goalMin}">
        <span style="font-size:18px">${v}</span><span class="small">${esc(t('minutesShort'))}</span></button>`).join('')}
    </div>
    <div class="onbend"><button class="btn pri block" data-act="onbNext">${esc(t('onbNext'))}</button></div>`;
}

/** 2. adımda gösterilecek kitap: sayacın kitabı, yoksa okunan, yoksa son eklenen. */
const shownBook = () => book(S.current) || S.books.find((b) => b.status === 'reading') || S.books[S.books.length - 1];

function bookStep() {
  const b = shownBook();
  return `<h1 class="h1" tabindex="-1">${esc(t('onbBookT'))}</h1>
    <p class="mute">${esc(t('onbBookB'))}</p>
    ${b ? `<div class="bitem">${coverHtml(b)}<div class="grow"><div class="t">${esc(b.title)}</div><div class="a">${esc(b.author)}</div></div></div>` : ''}
    <button class="btn ${b ? '' : 'ink'} block" data-act="add">${esc(t(b ? 'onbBookMore' : 'addBook'))}</button>
    <button class="btn block" data-act="goodreadsGuide">${esc(t('welcomeGoodreads'))}</button>
    <div class="onbend">${b ? `<button class="btn pri block" data-act="onbNext">${esc(t('onbNext'))}</button>`
      : `<button class="btn ghost block" data-act="onbSkip">${esc(t('onbSkip'))}</button>`}</div>`;
}

function remindStep() {
  return `<h1 class="h1" tabindex="-1">${esc(t('onbRemT'))}</h1>
    <p class="mute">${esc(t('onbRemB'))}</p>
    <div class="grid3" role="group" aria-label="${esc(t('remindAt'))}">
      ${QUICK_TIMES.map((v, i) => `<button class="btn tbtn ${v === S.remind.time ? 'sel' : ''}" data-act="onbTime" data-v="${v}" aria-pressed="${v === S.remind.time}">
        <span class="small">${esc(t(TIME_NAMES[i]))}</span><span style="font-size:18px">${v}</span></button>`).join('')}
    </div>
    <div class="between" style="align-items:center"><label class="grow" for="onbT" style="font-weight:600">${esc(t('onbOther'))}</label>
      <input id="onbT" type="time" data-change="onbTimeInput" value="${esc(S.remind.time)}" style="width:auto"></div>
    <p class="mute small" style="margin-top:8px">${esc(t('onbPreview'))}</p>
    <div class="card"><b>Sayfa</b><p>${esc(t('remBody', { g: S.goalMin }))}</p></div>
    <div class="onbend"><button class="btn pri block" data-act="onbRemind">${esc(t('onbRemind'))}</button>
      <button class="btn ghost block" data-act="onbNoRemind">${esc(t('onbNoRemind'))}</button></div>`;
}

export function view() {
  return `<div class="onb">${top(S.onbStep)}${[goalStep, bookStep, remindStep][S.onbStep - 1]()}</div>`;
}

// Çift dokunma: adım değişince hemen ardından gelen dokunuş yeni adımdaki düğmeye geçmesin (main.js ile aynı süre).
let movedAt = 0;
const justMoved = () => { const d = Date.now() - movedAt; return d >= 0 && d < 350; };   // telefonun saati geri alınırsa kilitlenmesin
/** Yeni sayfa baştan görünür; ekran okuyucu başlığı okur. */
function toTop() {
  window.scrollTo(0, 0);
  const h = $('#view h1');
  if (h) h.focus({ preventScroll: true });
}
function move(to, ev) {
  if (justMoved()) return;
  movedAt = Date.now();
  if (ev) track('onboarding_step', { step: S.onbStep, skipped: !!ev.skipped });
  S.onbStep = to;
  save(); app.render(); toTop();
}

export const introPage = () => introAt;
/** Tanıtımda sayfaya kayarak git ("Devam" ileri, Android geri tuşu geri). */
export function introTo(n) {
  if (justMoved()) return;
  movedAt = Date.now();
  const box = $('.slides'), to = Math.max(0, Math.min(LAST, n));
  heading = to; paintIntro(to);
  const calm = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  box.scrollTo({ left: to * box.clientWidth, behavior: calm ? 'auto' : 'smooth' });
  const h = $('.slide[aria-hidden=false] h1', box);
  if (h) h.focus({ preventScroll: true });
  // Kayma bitince (ya da parmakla kesilince) gerçek konum esas alınır.
  setTimeout(() => { if (heading === to) { heading = null; if (box.isConnected) introScrolled(box); } }, 700);
}

let finishing = false;
async function finish(remind) {
  if (finishing || justMoved()) return;   // izin penceresi açıkken ikinci dokunuş
  finishing = true;
  try {
    S.remind.on = remind;
    await scheduleReminder({ quiet: !remind });   // izin verilmezse S.remind.on'u kendisi kapatır ve mesaj gösterir
  } finally { finishing = false; }
  track('onboarding_step', { step: 3, skipped: !remind });
  track('onboarded', { goal: S.goalMin, book: S.books.length > 0, reminder: S.remind.on });
  S.onboarded = true; S.installedAt = S.installedAt || Date.now();
  save(); app.go('today');
  // Goodreads'ten birden fazla yıl geldiyse yolculuk teklifi: karşılama bittikten sonra.
  const o = afterImport();
  if (o) setTimeout(() => app.offer(o), 700);
}

register({
  introGo() { introTo(introAt + 1); },
  introNext(el) {
    if (justMoved()) return;
    movedAt = Date.now();
    S.introSeen = true; track('intro_done', { to: el.dataset.mode, page: introAt + 1 });
    setAuthMode(el.dataset.mode);
    save(); app.render(); toTop();
  },
  pickGoal(el) { S.goalMin = +el.dataset.v; save(); app.render(); },
  onbNext() { move(Math.min(3, S.onbStep + 1), { skipped: false }); },
  onbSkip() { move(3, { skipped: true }); },
  onbBack() { move(Math.max(1, S.onbStep - 1)); },
  onbTime(el) { S.remind.time = el.dataset.v; save(); app.render(); },
  // iOS saat seçicisi her çevirmede 'change' yollar: ekran yeniden çizilirse seçici kapanır. Yalnız düğmeler güncellenir.
  onbTimeInput(el) {
    if (!el.value) return;
    S.remind.time = el.value; save();
    for (const b of document.querySelectorAll('[data-act=onbTime]')) {
      const on = b.dataset.v === el.value;
      b.classList.toggle('sel', on); b.setAttribute('aria-pressed', String(on));
    }
  },
  onbRemind() { return finish(true); },
  onbNoRemind() { return finish(false); }
});
