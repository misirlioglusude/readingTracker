// Günlük hatırlatmanın zamanları. Saf: tests/remind.test.js
// Tekrarlayan tek bildirim yerine günler tek tek kurulur: hedef o gün tamamlandıysa bugünkü atlanabilsin.
// Uygulama her açıldığında ve her oturum kaydında yenilenir. iOS en çok 64 bekleyen bildirim tutar.
export const REMIND_DAYS = 30;

/** @returns {Date[]} gelecekteki zamanlar; skipToday: bugünün hedefi tamam */
export function reminderTimes(time, { now = new Date(), skipToday = false, days = REMIND_DAYS } = {}) {
  const [h, m] = (/^\d{1,2}:\d{2}$/.test(time) ? time : '21:30').split(':').map(Number);
  const out = [];
  for (let i = skipToday ? 1 : 0; out.length < days; i++) {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i, h, m);
    if (d > now) out.push(d);
  }
  return out;
}
