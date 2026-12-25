// Giriş noktası: yükleme, sekmeler, olay yönlendirme, sayaç, açılış kontrolleri.
// Yazı tipleri uygulamanın içinde: internetsiz açılışta da aynı görünüm, Google'a istek yok.
import '@fontsource-variable/newsreader/opsz.css';
import '@fontsource-variable/inter/wght.css';
import '@fontsource-variable/nunito-sans/wght.css';
import './styles.css';
import { S, load, save } from './store.js';
import { t } from './i18n.js';
import { app, actions } from './app.js';
import { $, icon, closeSheet, sheetOpen, toast, setDraftNote, watchSheetDrag } from './ui.js';
import { applyTheme, paintTop, watchSystemTheme } from './themes.js';
import { isPremium, autoFreeze, refreshEntitlement, watchEntitlement, endPasses } from './premium.js';
import { adShowing, askConsent } from './ads.js';
import { evaluatePassive, canShow } from './offers.js';
import { byDay } from './lib/stats.js';
import { keyboardInset, visibleTop } from './lib/keyboard.js';
import { onResume } from './native.js';
import { startSync, syncNow } from './sync.js';

import { FULL } from './config.js';
import { paintBooks } from './lib/palette.js';

import * as today from './screens/today.js';
import * as home from './screens/home.js';
import * as library from './screens/library.js';
import * as stats from './screens/stats.js';
import * as settings from './screens/settings.js';
import * as welcome from './screens/welcome.js';
import { paintState, authView, authKey } from './screens/account.js';
import { stage } from './access.js';
import { startWidget, flushWidget } from './widget.js';
import { watchBack, watchSwipeBack } from './back.js';
import { readerOpen, closeReader } from './screens/legal.js';
import './screens/recommend.js';
import './screens/free.js';
import { readingOpen, closeReading } from './screens/read.js';
import { sheetBook, refreshBook } from './screens/book.js';
import { showOffer, showPaywall, showJourney } from './screens/paywall.js';
import { openCard } from './screens/cards.js';

const SCREENS = { today: FULL ? today : home, library, stats, settings };
const TABS = FULL ? ['today', 'library', 'stats', 'settings'] : ['today', 'library', 'settings'];

function renderNav(hidden) {
  const nav = $('#nav');
  nav.classList.toggle('hidden', hidden);
  nav.setAttribute('aria-label', t('tabs'));
  // Düğmeler bir kez çizilir, sonra yalnız seçili sekme değişir: turuncu hap yeni sekmeye geçerken genişleyebilsin.
  if (nav.dataset.lang !== S.lang) {
    nav.dataset.lang = S.lang;
    nav.innerHTML = `<div>${TABS.map((k) => `<button data-tab="${k}" aria-label="${t(k)}">${icon[k === 'today' && !FULL ? 'home' : k]}<span>${t(k)}</span></button>`).join('')}</div>`;
  }
  for (const b of nav.querySelectorAll('[data-tab]')) if (b.dataset.tab === app.tab) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
}

app.render = () => {
  document.documentElement.lang = S.lang;
  applyTheme(isPremium());
  paintBooks(S.books);
  const at = stage();   // tanıtım → giriş/kayıt → kurulum → uygulama (lib/access.js)
  renderNav(at !== 'app');
  // Yarım yazılmış form ve tanıtımda gelinen sayfa, uygulama öne gelince kaybolmasın.
  const shown = { auth: ['#authPage', authKey], intro: ['#introPage', welcome.introKey] }[at];
  if (shown && ($(shown[0]) || { dataset: {} }).dataset.k === shown[1]()) { syncTop(); return; }
  $('#view').innerHTML = { intro: welcome.introView, auth: authView, setup: welcome.view, app: SCREENS[app.tab].view }[at]();
  if (at === 'app' && app.tab === 'today') { if (FULL) today.tick(); else home.mounted(); }
  syncTop();
};

/** Ekranın üstünde renkli alan ([data-top]) varsa saatin arkası da o renk; kaydırılıp geçilince sayfa zemini. */
function syncTop() {
  const sh = $('#sheet'), full = sh.classList.contains('on') && sh.classList.contains('full');
  let c = null;
  if (!readerOpen() && !readingOpen()) for (const el of (full ? sh : $('#view')).querySelectorAll('[data-top]')) {
    const r = el.getBoundingClientRect();
    if (r.top <= 8 && r.bottom > 30) c = el.dataset.top;
  }
  paintTop(c);
}
let topQueued = false;
const queueTop = () => { if (!topQueued) { topQueued = true; requestAnimationFrame(() => { topQueued = false; syncTop(); }); } };
const topWatch = new MutationObserver(queueTop);
for (const id of ['#sheet', '#reader', '#reading']) topWatch.observe($(id), { attributes: true, attributeFilter: ['class', 'hidden'] });
app.go = (tab) => { app.tab = tab; closeSheet(); app.render(); window.scrollTo(0, 0); };
app.openBook = (id) => sheetBook(id);
app.refreshSheet = refreshBook;
app.openAdd = () => library.sheetAdd();
app.openPaywall = (src) => showPaywall(src);
app.offer = (id, vars) => showOffer(id, vars);
app.openCard = (kind, data, offer) => openCard(kind, data, offer);
app.openJourney = () => showJourney();

/* ---------- olay yönlendirme: data-act (tıklama), data-change (değişiklik), form id (gönderme) ---------- */
// Çift dokunmanın ikincisi: kullanıcının dokunuşu bir sayfayı kapattıysa, hemen ardından (350 ms) gelen dokunuş
// alttaki sekmeye/düğmeye geçmez (ör. "Kaydet"e çift dokunma Kitaplık sekmesini açmasın). Kodla kapatma etkilemez.
// Yüklenemeyen kapak resmi kalkar, altındaki kâğıt kapak görünür (satır içi onerror CSP'ye takılır; load/error balonlanmaz: capture)
document.addEventListener('error', (e) => { if (e.target.tagName === 'IMG' && e.target.closest('.cover')) e.target.remove(); }, true);

let ghostUntil = 0;
function dismissSheet() { closeSheet(); app.render(); ghostUntil = Date.now() + 350; }
watchSheetDrag(dismissSheet);
setDraftNote(() => t('draftKept'));
document.addEventListener('click', (e) => {
  if (Date.now() < ghostUntil && !e.target.closest('#sheet.on')) { e.preventDefault(); e.stopPropagation(); return; }
  const wasOpen = sheetOpen();
  if (e.target.id === 'scrim') { dismissSheet(); return; }
  const tab = e.target.closest('[data-tab]');
  if (tab) { app.go(tab.dataset.tab); return; }
  const el = e.target.closest('[data-act]');
  if (el && actions[el.dataset.act]) actions[el.dataset.act](el, e);
  if (wasOpen && !sheetOpen()) ghostUntil = Date.now() + 350;
});
document.addEventListener('change', (e) => {
  const el = e.target.closest('[data-change]');
  if (el && actions[el.dataset.change]) actions[el.dataset.change](el, e);
});
// Yazarken (ör. Kitaplık araması): tüm ekran yeniden çizilmez, odak kaybolmasın diye ayrı yönlendirme.
document.addEventListener('input', (e) => {
  const el = e.target.closest('[data-input]');
  if (el && actions[el.dataset.input]) actions[el.dataset.input](el, e);
});
document.addEventListener('submit', (e) => {
  e.preventDefault();
  const fn = actions['submit_' + e.target.id];
  if (fn) fn(e.target, e);
});
document.addEventListener('scroll', (e) => {
  const c = e.target.classList;
  if (c && c.contains('slides')) welcome.introScrolled(e.target);
  if (c && c.contains('heroes')) home.heroScrolled(e.target, syncTop);
  queueTop();
}, { capture: true, passive: true });
// Sayfa kutusuna ilk dokunuşta eski sayı seçilir: yazınca onun yerine geçer ("0" → "012" olmasın). iOS imleci dokunuştan sonra koyduğu için seçim click'te.
let freshPage = null;
document.addEventListener('focusin', (e) => { freshPage = e.target.matches('.pbox input') ? e.target : null; });
document.addEventListener('click', (e) => { if (freshPage && e.target === freshPage) freshPage.select(); freshPage = null; });
// Klavye açılınca alttan açılan sayfa klavyenin üstünde durur; yazılan alan görünür kalır.
let kb = 0, vt = 0;
function onViewport() {
  const n = keyboardInset(window.innerHeight, window.visualViewport);
  const top = visibleTop(window.visualViewport);
  if (top !== vt) { vt = top; document.documentElement.style.setProperty('--vt', `${top}px`); }
  if (n === kb) return;
  const opened = !kb; kb = n;
  document.documentElement.style.setProperty('--kb', `${n}px`);
  document.documentElement.classList.toggle('kb', !!n);
  const a = document.activeElement;
  if (n && opened && a && $('#sheet').contains(a)) a.scrollIntoView({ block: 'nearest' });
}
if (window.visualViewport) for (const ev of ['resize', 'scroll']) window.visualViewport.addEventListener(ev, onViewport);

document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && readerOpen()) closeReader(); else if (e.key === 'Escape' && readingOpen()) closeReading(); else if (e.key === 'Escape' && sheetOpen()) { closeSheet(); app.render(); } });

/* ---------- sayaç: yalnız Bugün ekranında ve çalışırken saniyede bir ---------- */
if (FULL) setInterval(() => { if (S.timer.running && app.tab === 'today' && stage() === 'app') today.tick(); }, 1000);

/* ---------- açılış ve öne gelme kontrolleri ---------- */
function checks() {
  if (stage() !== 'app') return;
  if (!FULL) { settings.cancelReminders(); return; }   // gizli bölümlerin bildirimi, teklifi ve reklamı çıkmasın
  if (S.remind.on) settings.scheduleReminder({ quiet: true });   // 30 günlük hatırlatmalar ileri taşınır
  const saved = autoFreeze(byDay(S.sessions));
  if (saved) toast(t('freezeSaved', { n: saved }));
  if (sheetOpen() || adShowing() || readingOpen()) return;   // reklamdan dönüş ve okurken teklif açılmaz
  const id = evaluatePassive();
  if (id && canShow(id)) setTimeout(() => { if (!sheetOpen() && !S.timer.running && !readingOpen()) app.offer(id); }, 1200); else askConsent();
}

async function boot() {
  await load();
  endPasses();
  app.render();
  $('#boot').remove();
  if (FULL) {
    watchEntitlement(() => app.render());
    refreshEntitlement().then(() => app.render());
  }
  checks();
  onResume(() => { endPasses(); app.render(); checks(); syncNow(); });
  startSync({
    calm: () => S.onboarded && !sheetOpen() && !/^(INPUT|TEXTAREA|SELECT)$/.test((document.activeElement || {}).tagName),
    changed: () => { app.render(); if (FULL && S.remind.on) settings.scheduleReminder({ quiet: true }); },
    state: paintState
  });
  watchBack(); watchSwipeBack(); startWidget();
  document.addEventListener('visibilitychange', () => { if (document.hidden) flushWidget(); });
  watchSystemTheme(() => { applyTheme(isPremium()); syncTop(); });
  // Sayfa kapanırken son durumu yaz (sayaç başlangıç zamanı zaten kayıtlı).
  window.addEventListener('pagehide', save);
}

boot();
