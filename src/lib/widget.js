// Ana ekran widget'ına giden bilgi: yalnız okunan kitap ve kaldığın sayfa. Saf: tests/widget.test.js
// Alan adlarını değiştirirsen iki yerel tarafı da değiştir: ios/App/BookWidget/BookWidget.swift, android .../BookWidgetProvider.java
import { paletteOf } from './palette.js';

export const WIDGET_URL = 'com.sayfadefteri.app://kitap';

/** Seçili kitap artık okunmuyorsa: en son sayfası yazılan. Okunan yoksa null. */
export function pickCurrent(books, currentId) {
  const r = books.filter((b) => b.status === 'reading');
  if (r.some((b) => b.id === currentId)) return currentId;
  return r.length ? r.reduce((a, b) => ((b.pageAt || b.added || 0) > (a.pageAt || a.added || 0) ? b : a)).id : null;
}

/** @param tr metin çevirici (i18n t). Widget kendi metnini üretmez: dil uygulamanın dilidir. */
export function widgetData(s, tr) {
  const b = s.books.find((x) => x.id === pickCurrent(s.books, s.current));
  if (!b) return { empty: true, title: tr('heroEmptyT'), note: tr('addBook') };
  const p = paletteOf(b), pages = b.pages || 0;
  return {
    empty: false, title: b.title, author: b.author || '', page: String(b.page), at: tr('leftAt'),
    note: pages ? tr('left', { n: Math.max(0, pages - b.page) }) : '',
    part: pages ? Math.min(1, Math.max(0, b.page / pages)) : -1,   // -1: toplam sayfa bilinmiyor, ayraç çizilmez
    url: `${WIDGET_URL}?id=${encodeURIComponent(b.id)}`, bg: p.bg, ink: p.main, cover: p.accent
  };
}

/** Widget'tan gelen adres → kitap kimliği ('' = kitapsız açılış); başka adreste null. */
export function widgetBook(url) {
  if (!String(url || '').startsWith(WIDGET_URL)) return null;
  const m = /[?&]id=([^&]*)/.exec(url);
  try { return m ? decodeURIComponent(m[1]) : ''; } catch (e) { return ''; }
}
