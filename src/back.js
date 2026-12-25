// Geri: Android geri tuşu/hareketi (iOS'ta bu olay gelmez) ve iPhone'da sol kenardan kaydırma. Kurallar: lib/back.js
import { S, save } from './store.js';
import { app, actions } from './app.js';
import { $, sheetOpen, closeSheet } from './ui.js';
import { App, platform } from './native.js';
import { stage } from './access.js';
import { readerOpen, closeReader } from './screens/legal.js';
import { readingOpen, closeReading } from './screens/read.js';
import { syncAvailable } from './sync.js';
import { backStep, EDGE, swipeable, swipeDone } from './lib/back.js';
import { pulling, cancelPull } from './pull.js';
import { closeUpOpen, cancelCloseUp } from './closeup.js';
import { introPage, introTo } from './screens/welcome.js';
import { authMode, setAuthMode } from './screens/account.js';

const redraw = () => { save(); app.render(); window.scrollTo(0, 0); };
const STEPS = {
  pull() { cancelPull(); cancelCloseUp(); },
  reader() { closeReader(); },
  reading() { closeReading(); },
  // Onay penceresinde geri = Vazgeç (kitap silmede kitap sayfasına döner); diğerlerinde perdeye dokunmakla aynı.
  sheet() { if ($('#sheet [data-act=confirmNo]')) actions.confirmNo(); else { closeSheet(); app.render(); } },
  introPrev() { introTo(introPage() - 1); },
  authLogin() { setAuthMode('login'); redraw(); },
  toIntro() { S.introSeen = false; redraw(); },
  toAuth() { S.guest = false; setAuthMode('signup'); redraw(); },
  setupPrev() { actions.onbBack(); },
  today() { app.go('today'); },
  minimize() { const a = App(); if (a && a.minimizeApp) a.minimizeApp().catch(() => {}); }
};

const nextStep = () => backStep({ pull: pulling() || closeUpOpen(), reader: readerOpen(), reading: readingOpen(), sheet: sheetOpen(), stage: stage(), introPage: introPage(), authMode: authMode(),
  onboarded: S.onboarded, guest: S.guest, accounts: syncAvailable(), onbStep: S.onbStep, tab: app.tab });

export function goBack() {
  const step = nextStep();
  STEPS[step]();
  return step;
}

/** Dinleyici eklenince sistemin kendi geri davranışı devreden çıkar; her durum yukarıda karşılanır. */
export function watchBack() {
  const a = App();
  if (a) a.addListener('backButton', goBack);
}

/**
 * iPhone'da sol kenardan kaydırarak geri: ekran parmağı izler, yeterince çekilince Android'deki geri ile aynı işi yapar.
 * Android'de kurulmaz: orada sistemin kendi hareketi var, iki kez geri giderdi.
 */
export function watchSwipeBack() {
  if (platform() === 'android') return;
  const target = (step) => (step === 'reader' ? $('#reader') : step === 'reading' ? $('#reading') : step === 'sheet' ? $('#sheet') : $('#view > .intro') || $('#view'));
  let el = null, x0 = 0, y0 = 0, t0 = 0, dx = 0, state = 'off';   // off · maybe · drag · out (kapanıyor)
  const clear = () => { if (el) { el.style.transition = ''; el.style.transform = ''; } el = null; state = 'off'; };
  document.addEventListener('touchstart', (e) => {
    if (state === 'out') return;
    if (state === 'drag') { clear(); return; }   // ikinci parmak: vazgeç
    const p = e.touches[0], step = e.touches.length === 1 && p.clientX <= EDGE ? nextStep() : 'minimize';
    state = swipeable(step) ? 'maybe' : 'off';
    if (state === 'off') return;
    el = target(step); x0 = p.clientX; y0 = p.clientY; t0 = Date.now(); dx = 0;
  }, { passive: true, capture: true });
  document.addEventListener('touchmove', (e) => {
    if (state !== 'maybe' && state !== 'drag') return;
    dx = e.touches[0].clientX - x0;
    if (state === 'maybe') {
      const dy = Math.abs(e.touches[0].clientY - y0);
      if (Math.abs(dx) < 8 && dy < 8) return;
      if (dx <= dy) { clear(); return; }
      state = 'drag';
    }
    if (e.cancelable) e.preventDefault();
    el.style.transition = 'none'; el.style.transform = `translateX(${Math.max(0, dx)}px)`;
  }, { passive: false, capture: true });
  const end = (e) => {
    if (state !== 'drag') { if (state === 'maybe') clear(); return; }
    const w = window.innerWidth, done = e.type === 'touchend' && swipeDone(dx, Date.now() - t0, w);
    state = 'out';
    el.style.transition = 'transform .18s ease-out'; el.style.transform = `translateX(${done ? w : 0}px)`;
    setTimeout(() => { clear(); if (done) goBack(); }, 180);
  };
  document.addEventListener('touchend', end, true); document.addEventListener('touchcancel', end, true);
}
