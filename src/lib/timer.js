// Okuma sayacı. Saf fonksiyonlar: duvar saati (Date.now) ile hesaplanır; ekran kilidi, arka plan ve uygulamanın
// kapatılması süreyi bozmaz çünkü yalnız "ne zaman başladı + önceden birikmiş" saklanır. Testleri: tests/timer.test.js
//
// timer = { bookId, startedAt, accum, running, firstStartedAt }
//   startedAt      son "Başlat/Devam" anı (ms)
//   accum          önceki çalışma aralıklarının toplamı (ms)
//   firstStartedAt oturumun İLK başladığı an; oturum bu güne yazılır (gece yarısını geçse de)
import { dkey } from './dates.js';

export const emptyTimer = () => ({ bookId: null, startedAt: 0, accum: 0, running: false, firstStartedAt: 0 });

/** Geçen süre (ms). Saat geri alınsa da negatif olmaz. */
export function elapsedMs(timer, now = Date.now()) {
  const live = timer.running ? Math.max(0, now - timer.startedAt) : 0;
  return Math.max(0, (timer.accum || 0) + live);
}

/** Sayaçta kaydedilmemiş süre var mı (çalışıyor ya da duraklatılmış). */
export const timerBusy = (timer) => !!(timer.running || timer.accum > 0);

/**
 * Başlat / Devam. Duraklatılmış süre varsa sayaç kendi kitabında kalır (başka kitaba yazılmasın).
 * Zaten çalışıyorsa hiçbir şey değişmez (çift dokunma).
 */
export function startTimer(timer, bookId, now = Date.now()) {
  if (timer.running) return timer;
  const resuming = timer.accum > 0 && timer.bookId;
  return {
    ...timer,
    bookId: resuming ? timer.bookId : bookId,
    startedAt: now,
    running: true,
    firstStartedAt: resuming ? (timer.firstStartedAt || timer.startedAt || now) : now
  };
}

export function pauseTimer(timer, now = Date.now()) {
  if (!timer.running) return timer;
  return { ...timer, accum: elapsedMs(timer, now), running: false };
}

/** Oturumun başladığı an: eski kayıtlarda firstStartedAt yoksa bitişten geriye sayılır. */
export function sessionStart(timer, min, now = Date.now()) {
  return timer.firstStartedAt || now - min * 6e4;
}

/**
 * Bugünün okuma dakikası (+ çalışan sayaç). Sayaç dünden kalmışsa (gece yarısını geçtiyse) süresi
 * bugüne değil başladığı güne sayılır; o yüzden bugüne eklenmez.
 */
export function todayMinutes(byDayMap, timer, now = Date.now()) {
  const base = (byDayMap[dkey(now)] || { min: 0 }).min;
  if (!timerBusy(timer)) return base;
  const startDay = dkey(timer.firstStartedAt || timer.startedAt || now);
  return startDay === dkey(now) ? base + elapsedMs(timer, now) / 6e4 : base;
}

/** "Bitir → Kaydet" yazılabilir mi: sayaçta süre olmalı ve bu kimlikle oturum henüz yazılmamış olmalı (çift dokunma). */
export const canSaveTimer = (timer, sessions, id) => timerBusy(timer) && !sessions.some((s) => s.id === id);

/** "Sayaç açık unutulmuş olabilir" eşiği (dakika). */
export const FORGOTTEN_MIN = 180;

/**
 * Sayaç 3 saatten uzun süredir sayıyorsa (çalışıyor ya da duraklatılmış) uyarı bilgisi. Süre otomatik silinmez;
 * kullanıcı düzenler ya da onaylar. Duvar saatiyle hesaplandığı için sayaç günlerce açık kalsa da uyarı çıkar.
 * @returns {{ min:number, hours:number, overDay:boolean } | null}
 */
export function forgottenTimer(timer, now = Date.now()) {
  if (!timerBusy(timer)) return null;
  const min = Math.floor(elapsedMs(timer, now) / 6e4);
  if (min <= FORGOTTEN_MIN) return null;
  return { min, hours: Math.floor(min / 60), overDay: min > 1440 };
}
