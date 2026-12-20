// Elle oturum ekleme. Saf fonksiyonlar: testleri tests/sessions.test.js
import { dkey } from './dates.js';
import { elapsedMs } from './timer.js';

/** Sayaçta BU kitap için biriken süre (dakika, yuvarlanmış, en az 1). Sayaç başka kitapta ya da boşsa 0. */
export function timerMinutesFor(timer, bookId, now = Date.now()) {
  if (!timer || timer.bookId !== bookId) return 0;
  const ms = elapsedMs(timer, now);
  return ms > 0 ? Math.max(1, Math.round(ms / 6e4)) : 0;
}

/**
 * Elle girilen oturum. Bugünse şu an biter (sayaçtan gelen süre gibi); geçmiş bir günse o gün 20:00'de başlar.
 * Gelecek tarih bugüne çekilir. Dakika geçersizse null.
 * @param {{bookId:string, min:any, dateKey:string, page:number, id:string, now?:number}} o
 */
export function manualSession({ bookId, min, dateKey, page, id, now = Date.now() }) {
  const mn = parseInt(min, 10);
  if (!(mn > 0)) return null;
  const [y, m, d] = String(dateKey || '').split('-').map(Number);
  const day = y ? new Date(y, m - 1, d, 20) : new Date(now);
  let start;
  if (!y || dkey(day) >= dkey(now)) start = now - mn * 6e4;
  else start = day.getTime();
  return { id, bookId, start, end: start + mn * 6e4, min: mn, from: page, to: page };
}

/**
 * Kayıtlı oturumu düzeltir (denetlenmiş değerler). Gün değişirse saat aynı kalır; bitiş geleceğe taşmaz.
 * @param {{min:number, dateKey:string, from:number, to:number}} v
 */
export function editSession(s, { min, dateKey, from, to }, now = Date.now()) {
  if (dateKey !== dkey(s.start)) {
    const o = new Date(s.start), [y, m, d] = dateKey.split('-').map(Number);
    s.start = new Date(y, m - 1, d, o.getHours(), o.getMinutes()).getTime();
    if (s.start > now) s.start = Math.max(new Date(y, m - 1, d).getTime(), now - min * 6e4);
  }
  return Object.assign(s, { min, end: s.start + min * 6e4, from, to });
}
