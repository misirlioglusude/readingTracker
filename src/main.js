// Giriş noktası: yükleme, sekmeler, olay yönlendirme, sayaç, açılış kontrolleri.
// Yazı tipleri uygulamanın içinde: internetsiz açılışta da aynı görünüm, Google'a istek yok.
import '@fontsource-variable/newsreader/opsz.css';
import '@fontsource-variable/inter/wght.css';
import './styles.css';
import { S, load, save } from './store.js';
import { t } from './i18n.js';
import { app, actions } from './app.js';
import { $, icon, closeSheet, sheetOpen, toast } from './ui.js';
import { applyTheme, watchSystemTheme } from './themes.js';
import { isPremium, autoFreeze, refreshEntitlement } from './premium.js';
import { evaluatePassive, canShow } from './offers.js';
import { byDay } from './lib/stats.js';
import { onResume } from './native.js';

import * as today from './screens/today.js';
import * as library from './screens/library.js';
import * as stats from './screens/stats.js';
import * as settings from './screens/settings.js';
import * as welcome from './screens/welcome.js';
import { sheetBook } from './screens/book.js';
import { showOffer, showPaywall, showJourney } from './screens/paywall.js';
import { openCard } from './screens/cards.js';

const SCREENS = { today, library, stats, settings };
const TABS = ['today', 'library', 'stats', 'settings'];

function renderNav(hidden) {
  const nav = $('#nav');
  nav.classList.toggle('hidden', hidden);
  nav.setAttribute('aria-label', t('tabs'));
  nav.innerHTML = `<div>${TABS.map((k) => `<button data-tab="${k}"${app.tab === k ? ' aria-current="page"' : ''}>${icon[k]}${t(k)}</button>`).join('')}</div>`;
}

app.render = () => {
  document.documentElement.lang = S.lang;
  applyTheme(isPremium());
  const onboarding = !S.onboarded;
  renderNav(onboarding);
  $('#view').innerHTML = onboarding ? welcome.view() : SCREENS[app.tab].view();
  if (!onboarding && app.tab === 'today') today.tick();
};
app.go = (tab) => { app.tab = tab; closeSheet(); app.render(); window.scrollTo(0, 0); };
app.openBook = (id) => sheetBook(id);
app.openAdd = () => library.sheetAdd();
app.openPaywall = (src) => showPaywall(src);
app.offer = (id, vars) => showOffer(id, vars);
app.openCard = (kind, data, offer) => openCard(kind, data, offer);
app.openJourney = () => showJourney();

/* ---------- olay yönlendirme: data-act (tıklama), data-change (değişiklik), form id (gönderme) ---------- */
// Çift dokunmanın ikincisi: kullanıcının dokunuşu bir sayfayı kapattıysa, hemen ardından (350 ms) gelen dokunuş
// alttaki sekmeye/düğmeye geçmez (ör. "Kaydet"e çift dokunma Kitaplık sekmesini açmasın). Kodla kapatma etkilemez.
let ghostUntil = 0;
document.addEventListener('click', (e) => {
  if (Date.now() < ghostUntil && !e.target.closest('#sheet.on')) { e.preventDefault(); e.stopPropagation(); return; }
  const wasOpen = sheetOpen();
  if (e.target.id === 'scrim') { closeSheet(); app.render(); ghostUntil = Date.now() + 350; return; }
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
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && sheetOpen()) { closeSheet(); app.render(); } });

/* ---------- sayaç: yalnız Bugün ekranında ve çalışırken saniyede bir ---------- */
setInterval(() => { if (S.timer.running && app.tab === 'today' && S.onboarded) today.tick(); }, 1000);

/* ---------- açılış ve öne gelme kontrolleri ---------- */
function checks() {
  if (!S.onboarded) return;
  const saved = autoFreeze(byDay(S.sessions));
  if (saved) toast(t('freezeSaved', { n: saved }));
  if (sheetOpen()) return;
  const id = evaluatePassive();
  if (id && canShow(id)) setTimeout(() => { if (!sheetOpen() && !S.timer.running) app.offer(id); }, 1200);
}

async function boot() {
  await load();
  app.render();
  refreshEntitlement().then(() => app.render());
  checks();
  onResume(() => { app.render(); checks(); });
  watchSystemTheme(() => applyTheme(isPremium()));
  // Sayfa kapanırken son durumu yaz (sayaç başlangıç zamanı zaten kayıtlı).
  window.addEventListener('pagehide', save);
}

boot();
