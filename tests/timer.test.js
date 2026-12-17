import { describe, it, expect } from 'vitest';
import { emptyTimer, elapsedMs, startTimer, pauseTimer, timerBusy, sessionStart, todayMinutes, canSaveTimer } from '../src/lib/timer.js';
import { timerMinutesFor } from '../src/lib/sessions.js';
import { byDay } from '../src/lib/stats.js';
import { dkey } from '../src/lib/dates.js';

const T0 = new Date(2026, 11, 17, 21, 0).getTime();
const M = 6e4;
/** Kalıcılık: kaydet → uygulamayı kapat → aç (JSON üstünden). */
const reload = (t) => JSON.parse(JSON.stringify(t));

describe('sayaç süresi', () => {
  it('ekran kilitli / arka planda geçen süre sayılır (duvar saati)', () => {
    const t = startTimer(emptyTimer(), 'b', T0);
    // 25 dakika boyunca hiç tick olmadı (ekran kilitli, JS durdu)
    expect(elapsedMs(t, T0 + 25 * M)).toBe(25 * M);
  });
  it('uygulama kapatılıp açılınca kaldığı yerden', () => {
    const t = reload(startTimer(emptyTimer(), 'b', T0));
    expect(elapsedMs(t, T0 + 40 * M)).toBe(40 * M);
    const p = reload(pauseTimer(t, T0 + 40 * M));
    expect(elapsedMs(p, T0 + 999 * M)).toBe(40 * M); // duraklatılmışken artmaz
  });
  it('duraklat / devam doğru toplanır', () => {
    let t = startTimer(emptyTimer(), 'b', T0);
    t = pauseTimer(t, T0 + 10 * M);
    t = startTimer(t, 'b', T0 + 30 * M);      // 20 dk ara sayılmaz
    t = pauseTimer(t, T0 + 35 * M);
    t = startTimer(reload(t), 'b', T0 + 60 * M);
    expect(elapsedMs(t, T0 + 62 * M)).toBe(17 * M);
  });
  it('çift dokunma: çalışırken tekrar başlat bir şey değiştirmez, çift duraklat da', () => {
    const t = startTimer(emptyTimer(), 'b', T0);
    expect(startTimer(t, 'b', T0 + 5 * M)).toBe(t);
    const p = pauseTimer(t, T0 + 5 * M);
    expect(pauseTimer(p, T0 + 9 * M)).toBe(p);
  });
  it('devam ederken süre başka kitaba geçmez', () => {
    const p = pauseTimer(startTimer(emptyTimer(), 'a', T0), T0 + 10 * M);
    expect(startTimer(p, 'b', T0 + 20 * M).bookId).toBe('a');
  });
  it('saat geri alınsa süre negatif olmaz', () => {
    expect(elapsedMs(startTimer(emptyTimer(), 'b', T0), T0 - 60 * M)).toBe(0);
  });
  it('elle ekleme için sayaç dakikası', () => {
    expect(timerMinutesFor(startTimer(emptyTimer(), 'b', T0), 'b', T0 + 12 * M)).toBe(12);
  });
});

describe('gece yarısı', () => {
  it('oturum başladığı güne yazılır (sabah kaydedilse de)', () => {
    let t = startTimer(emptyTimer(), 'b', T0 + 170 * M);   // 23:50
    t = pauseTimer(t, T0 + 200 * M);                       // 00:20 (ertesi gün)
    const saveAt = T0 + 11 * 60 * M;                       // ertesi sabah 08:00 "Bitir"
    const start = sessionStart(t, 30, saveAt);
    expect(dkey(start)).toBe('2026-12-17');
    const m = byDay([{ start, min: 30, from: 0, to: 0 }]);
    expect(m['2026-12-17'].min).toBe(30);
    expect(m['2026-12-18']).toBeUndefined();
  });
  it('devam edilen oturum ilk başlangıç gününde kalır', () => {
    let t = startTimer(emptyTimer(), 'b', T0 + 170 * M);
    t = pauseTimer(t, T0 + 175 * M);
    t = startTimer(t, 'b', T0 + 190 * M);                   // 00:10'da devam
    expect(dkey(sessionStart(t, 20, T0 + 200 * M))).toBe('2026-12-17');
  });
  it('dünden kalan sayaç bugünün hedefine eklenmez; bugün başlayan eklenir', () => {
    const night = startTimer(emptyTimer(), 'b', T0 + 170 * M);
    expect(todayMinutes({}, night, T0 + 200 * M)).toBe(0);
    expect(todayMinutes({}, night, T0 + 175 * M)).toBe(5);
  });
  it('eski kayıt (firstStartedAt yok): bitişten geriye sayılır', () => {
    expect(sessionStart({ accum: 5, running: false }, 30, T0)).toBe(T0 - 30 * M);
  });
});

describe('çift kayıt', () => {
  it('aynı kimlikle ikinci kayıt yok; sıfırlanmış sayaç kaydedilmez', () => {
    const t = pauseTimer(startTimer(emptyTimer(), 'b', T0), T0 + 5 * M);
    expect(canSaveTimer(t, [], 'x')).toBe(true);
    expect(canSaveTimer(t, [{ id: 'x' }], 'x')).toBe(false);
    expect(canSaveTimer(emptyTimer(), [], 'y')).toBe(false);
    expect(timerBusy(emptyTimer())).toBe(false);
  });
});

import { forgottenTimer, FORGOTTEN_MIN } from '../src/lib/timer.js';
describe('sayaç açık unutulmuş olabilir (3 saat)', () => {
  const T = new Date(2026, 11, 18, 9).getTime();
  it('3 saat ve altı: uyarı yok', () => {
    expect(forgottenTimer(startTimer(emptyTimer(), 'b', T), T + FORGOTTEN_MIN * 6e4)).toBeNull();
    expect(forgottenTimer(emptyTimer(), T)).toBeNull();
  });
  it('3 saati aşınca uyarı; süre olduğu gibi kalır (otomatik silinmez)', () => {
    const t = startTimer(emptyTimer(), 'b', T);
    const f = forgottenTimer(t, T + 181 * 6e4);
    expect(f).toEqual({ min: 181, hours: 3, overDay: false });
    expect(elapsedMs(t, T + 181 * 6e4)).toBe(181 * 6e4);
  });
  it('günlerce açık kalsa da uyarı çıkar (uygulama kapalıyken geçen süre dahil)', () => {
    const t = JSON.parse(JSON.stringify(startTimer(emptyTimer(), 'b', T)));
    expect(forgottenTimer(t, T + 3 * 24 * 36e5)).toEqual({ min: 4320, hours: 72, overDay: true });
  });
  it('duraklatılmış ama uzun birikmiş süre de uyarır', () => {
    const p = pauseTimer(startTimer(emptyTimer(), 'b', T), T + 4 * 36e5);
    expect(forgottenTimer(p, T + 30 * 864e5).hours).toBe(4);
  });
});
