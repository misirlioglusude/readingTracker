// Android geri tuşu ve kenardan geri hareketi. iOS'ta bu olay hiç gelmez. Kurallar: lib/back.js
import { S, save } from './store.js';
import { app, actions } from './app.js';
import { $, sheetOpen, closeSheet } from './ui.js';
import { App } from './native.js';
import { stage } from './access.js';
import { readerOpen, closeReader } from './screens/legal.js';
import { readingOpen, closeReading } from './screens/read.js';
import { syncAvailable } from './sync.js';
import { backStep } from './lib/back.js';
import { introPage, introTo } from './screens/welcome.js';
import { authMode, setAuthMode } from './screens/account.js';

const redraw = () => { save(); app.render(); window.scrollTo(0, 0); };
const STEPS = {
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

export function goBack() {
  const step = backStep({ reader: readerOpen(), reading: readingOpen(), sheet: sheetOpen(), stage: stage(), introPage: introPage(), authMode: authMode(),
    onboarded: S.onboarded, guest: S.guest, accounts: syncAvailable(), onbStep: S.onbStep, tab: app.tab });
  STEPS[step]();
  return step;
}

/** Dinleyici eklenince sistemin kendi geri davranışı devreden çıkar; her durum yukarıda karşılanır. */
export function watchBack() {
  const a = App();
  if (a) a.addListener('backButton', goBack);
}
