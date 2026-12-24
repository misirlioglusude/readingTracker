// Reklam kuralları (saf; testleri tests/ads.test.js). Ağ ve eklenti src/ads.js'te.
// Öncelik kullanıcıyı tutmak: kendiliğinden çıkan reklam günde en fazla 1, ötekileri kullanıcı bir karşılık için açar.
import { dkey, mkey, addDays } from './dates.js';
import { streak } from './stats.js';

export const SCAN_BONUS = 2;             // bir reklamın verdiği sayfa tarama hakkı (o ay)
export const PASS_MS = 24 * 36e5;        // reklamla açılan tasarım / tema süresi
export const QUIET_DAYS = 7;             // ilk günlerde kendiliğinden reklam yok
export const RESCUE_MIN = 3;             // en az bu kadar günlük seri geri getirilir

export const newAds = () => ({ last: {}, scans: {}, design: null, theme: null });

const sameDay = (a, b) => dkey(a) === dkey(b);

/** Ödüllü reklamın sınırı doldu mu: tarama ve tasarım günde 1, tema 7 günde 1. Serinin sınırı missedDay'de. */
export function canReward(ads, id, now = new Date()) {
  const last = ads.last[id];
  if (!last || id === 'streak') return true;
  return id === 'theme' ? now.getTime() - last >= 7 * PASS_MS : !sameDay(last, now);
}

/** Kaydettikten sonra kendiliğinden çıkan kısa reklam: günde 1, ilk 7 gün ve Sayfa+ teklifi çıkan gün yok. */
export function canBreak({ ads, installedAt, offerAt }, now = new Date()) {
  if (now.getTime() - installedAt < QUIET_DAYS * PASS_MS) return false;
  if (offerAt && sameDay(offerAt, now)) return false;
  return !breakToday(ads, now);
}
export const breakToday = (ads, now = new Date()) => !!ads.last.break && sameDay(ads.last.break, now);

/**
 * Yalnız dün okunmadıysa ve öncesinde en az RESCUE_MIN günlük seri varsa geri getirilebilecek gün.
 * Kaçan günün ayında hiç koruyucu kullanılmamış olmalı (ayda 1; hesapla öbür telefondan gelen de sayılır).
 * @returns {{ key:string, n:number } | null} n: korunacak seri
 */
export function missedDay(m, freezes, freezeUse, now = new Date()) {
  const y = addDays(now, -1), key = dkey(y);
  if ((m[key] && m[key].min > 0) || freezes.includes(key) || (freezeUse[mkey(y)] || 0) >= 1) return null;
  const before = addDays(now, -2);
  if (!((m[dkey(before)] && m[dkey(before)].min > 0) || freezes.includes(dkey(before)))) return null;
  const n = streak(m, freezes, before);
  return n >= RESCUE_MIN ? { key, n } : null;
}

/** Reklamla açılmış tasarım ya da tema hâlâ geçerli mi. */
export const passOpen = (ads, kind, id, now = Date.now()) => !!ads[kind] && ads[kind].id === id && now < ads[kind].until;
