// Karşılama: üç kısa adım (hedef → kitap → hatırlatma). Kalınan adım kaydedilir (S.onbStep).
// Adımların içinde Sayfa+ teklifi YOK (alışkanlık önce). Bildirim izni yalnız "Hatırlat ve başla"da istenir.
import { S, save, track, book } from '../store.js';
import { t } from '../i18n.js';
import { app, register } from '../app.js';
import { $, esc, icon, coverHtml } from '../ui.js';
import { afterImport } from '../offers.js';
import { scheduleReminder } from './settings.js';
import { syncAvailable } from '../sync.js';
import './goodreads.js';   // "Goodreads'ten aktar" rehberi (data-act="goodreadsGuide")

const ART = `<svg viewBox="0 0 300 230" width="100%" style="max-width:280px;max-height:26vh" aria-hidden="true">
  <ellipse cx="150" cy="212" rx="128" ry="12" fill="var(--line)"/>
  <path d="M150 52C112 36 62 34 22 44v152c40-10 90-8 128 8z" fill="var(--card)" stroke="var(--line2)" stroke-width="2"/>
  <path d="M150 52c38-16 88-18 128-8v152c-40-10-90-8-128 8z" fill="var(--card)" stroke="var(--line2)" stroke-width="2"/>
  <path d="M150 52v152" stroke="var(--line2)" stroke-width="2"/>
  <g stroke="var(--line)" stroke-width="3" stroke-linecap="round" fill="none">
    <path d="M42 72c30-6 62-6 90 2M42 92c30-6 62-6 90 2M42 112c30-6 62-6 90 2M42 132c30-6 62-6 90 2M42 152c30-6 54-6 74 0"/>
    <path d="M168 74c28-8 60-8 90-2M168 114c28-8 60-8 90-2M168 134c28-8 60-8 90-2M168 154c28-8 60-8 90-2"/></g>
  <path d="M166 86c30-6 62-6 94 0v14c-32-6-64-6-94 0z" fill="var(--hl)"/>
  <path d="M168 93c28-7 60-7 90-1" stroke="var(--mute)" stroke-width="3" stroke-linecap="round" fill="none" opacity=".6"/>
  <path d="M200 40h22v188l-11-10-11 10z" fill="var(--accent)"/></svg>`;

export const QUICK_TIMES = ['08:00', '12:30', '21:30'];
const TIME_NAMES = ['onbMorning', 'onbNoon', 'onbEvening'];

const top = (n) => `<div class="onbtop">${n > 1 ? `<button class="iconbtn" data-act="onbBack" aria-label="${esc(t('onbBack'))}">${icon.back}</button>` : ''}
    <div class="ticks" role="img" aria-label="${esc(t('onbStep', { n }))}">${[1, 2, 3].map((i) => `<i class="${i <= n ? 'on' : ''}"></i>`).join('')}</div></div>`;

function goalStep() {
  return `<div style="text-align:center">${ART}</div>
    <h1 class="h1" tabindex="-1">${esc(t('welcomeTitle'))}</h1>
    <p class="mute">${esc(t('welcomeBody'))}</p>
    <p style="font-weight:600;margin-top:8px">${esc(t('welcomeGoal'))}</p>
    <div class="grid2" role="group" aria-label="${esc(t('welcomeGoal'))}" style="grid-template-columns:repeat(4,minmax(0,1fr))">
      ${[10, 20, 30, 45].map((v) => `<button class="btn tbtn ${v === S.goalMin ? 'sel' : ''}" data-act="pickGoal" data-v="${v}" aria-pressed="${v === S.goalMin}">
        <span style="font-size:18px">${v}</span><span class="small">${esc(t('minutesShort'))}</span></button>`).join('')}
    </div>
    <p class="mute small">${esc(t('welcomeLater'))}</p>
    <div class="onbend"><button class="btn pri block" data-act="onbNext">${esc(t('onbNext'))}</button>
      ${syncAvailable() && !(S.sync && S.sync.token) ? `<button class="btn ghost block" data-act="accOpen" data-mode="login">${esc(t('accHaveWelcome'))}</button>` : ''}</div>`;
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
function move(to, ev) {
  if (justMoved()) return;
  movedAt = Date.now();
  if (ev) track('onboarding_step', { step: S.onbStep, skipped: !!ev.skipped });
  S.onbStep = to;
  save(); app.render(); window.scrollTo(0, 0);
  const h = $('#view h1');
  if (h) h.focus({ preventScroll: true });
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
