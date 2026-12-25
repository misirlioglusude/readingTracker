// Ana ekran widget'ı: her kayıttan sonra bilgiyi telefona verir, widget'a dokununca o kitabı açar. Kurallar: lib/widget.js
import { S, save, book, hooks } from './store.js';
import { t } from './i18n.js';
import { app } from './app.js';
import { closeSheet, sheetOpen } from './ui.js';
import { App, plugin } from './native.js';
import { stage } from './access.js';
import { widgetData, widgetBook } from './lib/widget.js';

let last = '', timer = 0;
function push() {
  const w = plugin('BookWidget');
  if (!w) return;
  const json = JSON.stringify(widgetData(S, t));
  if (json === last) return;   // sistem yenileme sayısını sınırlar: yalnız görünen bir şey değişince
  last = json;
  Promise.resolve(w.set({ json })).catch(() => { last = ''; });
}

/** Widget'a dokunuldu: ana sayfa o kitapta açılır ("Kaçıncı sayfadasın?" kutusu orada). Tanıtım ve girişte dokunmaz. */
export function openFromWidget(url) {
  const id = widgetBook(url);
  if (id === null || stage() !== 'app') return;
  const b = book(id);
  if (b && b.status === 'reading' && S.current !== b.id) { S.current = b.id; save(); }
  if (sheetOpen()) closeSheet();
  app.go('today');
}

export function startWidget() {
  if (plugin('BookWidget')) { hooks.widget = () => { clearTimeout(timer); timer = setTimeout(push, 300); }; push(); }
  const a = App();
  if (a) a.addListener('appUrlOpen', (e) => openFromWidget(e && e.url));
}
/** Uygulama arka plana giderken bekleyen bilgi hemen gitsin. */
export const flushWidget = () => { clearTimeout(timer); push(); };
