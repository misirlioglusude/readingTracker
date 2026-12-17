// İstatistik: yıllık raf (hedef), sayılar, 18 haftalık takvim, aylık sayfalar, ay özeti kartı,
// geçmiş yıllar yolculuğu (Sayfa+; Goodreads geçmişi varsa en güçlü satış anı).
import { S } from '../store.js';
import { t, locale, fmtDate } from '../i18n.js';
import { app, register } from '../app.js';
import { esc, bookColor, ribbonSvg, icon, fmtNum } from '../ui.js';
import { byDay, bestStreak, streak, speed, finishedIn, finishedByYear } from '../lib/stats.js';
import { dkey, addDays, dayStart, fromKey } from '../lib/dates.js';
import { isPremium } from '../premium.js';

export function view() {
  const now = new Date(), y = now.getFullYear();
  const m = byDay(S.sessions);
  const doneY = finishedIn(S.books, y);
  const goal = Math.max(1, S.yearGoal);
  // Beklenen ilerleme: yılın başından değil, uygulamaya başladığı günden itibaren (yeni kullanıcıyı geride göstermesin).
  const y0 = new Date(y, 0, 1).getTime(), y1 = new Date(y + 1, 0, 1).getTime();
  const from = Math.max(y0, S.installedAt || y0);
  const expected = Math.floor((goal * (now - from)) / (y1 - y0));
  const diff = doneY.length - expected;
  const minY = S.sessions.filter((s) => new Date(s.start).getFullYear() === y).reduce((a, s) => a + s.min, 0);
  const sp = speed(S.sessions);

  // Raf: bitirilenler renkli sırt, kalanlar kesik çizgi
  const spines = Array.from({ length: Math.min(goal, 40) }, (_, i) => {
    const h = 62 + ((i * 37) % 28);
    const b = doneY[i];
    return b ? `<i style="height:${h}px;background:${esc(bookColor(b))}" title="${esc(b.title)}"></i>` : `<i class="empty" style="height:${h}px"></i>`;
  }).join('');

  // 18 haftalık takvim
  const end = dayStart(now), start = addDays(end, -(17 * 7 + end.getDay()));
  let cells = '';
  for (let d = new Date(start); d <= end; d = addDays(d, 1)) {
    const k = dkey(d), v = (m[k] || { min: 0 }).min;
    const l = v <= 0 ? (S.freezes.includes(k) ? 1 : 0) : v < S.goalMin / 2 ? 1 : v < S.goalMin ? 2 : v < S.goalMin * 2 ? 3 : 4;
    cells += `<i class="l${l}" title="${esc(fmtDate(fromKey(k)))}: ${v} ${esc(t('min'))}"></i>`;
  }

  // Son 6 ay sayfa
  const mons = [];
  for (let i = 5; i >= 0; i--) { const d = new Date(y, now.getMonth() - i, 1); mons.push([d.getFullYear(), d.getMonth(), 0]); }
  for (const s of S.sessions) { const d = new Date(s.start); const r = mons.find((x) => x[0] === d.getFullYear() && x[1] === d.getMonth()); if (r) r[2] += Math.max(0, s.to - s.from); }
  const mx = Math.max(1, ...mons.map((x) => x[2]));

  // Geçmiş yıllar
  const years = finishedByYear(S.books);
  const ys = Object.keys(years).map(Number).sort();
  const journey = ys.length >= 2;
  const lastMonth = new Date(y, now.getMonth() - 1, 1);
  const lastMonthName = lastMonth.toLocaleDateString(locale(), { month: 'long' });

  return `<h1 class="h1">${esc(t('stats'))}</h1>
    <section class="card" style="padding-bottom:0;overflow:hidden">
      <div class="between"><p class="mute small" style="font-weight:600">${esc(t('yourShelf', { y }))}</p>
      <p class="mute small">${esc(diff > 0 ? t('ahead', { n: diff }) : diff < 0 ? t('behind', { n: -diff }) : t('onTrack'))}</p></div>
      <p class="serif" style="font-size:40px;line-height:1;margin-top:4px">${doneY.length} <span class="mute" style="font-size:18px;font-weight:500">${esc(t('ofGoal', { g: goal }))}</span></p>
      <div class="shelf">${spines}</div>
    </section>
    <div class="grid3">
      <div class="stat"><b>${fmtNum(minY / 60, S.lang)} ${esc(t('hr'))}</b><span>${esc(t('hoursYear'))}</span></div>
      <div class="stat"><b>${sp ? fmtNum(sp, S.lang) : '–'}</b><span>${esc(t('speed'))}</span></div>
      <div class="stat"><b>${Math.max(bestStreak(m, S.freezes), streak(m, S.freezes))}</b><span>${esc(t('best'))}</span></div>
    </div>
    <section><div class="between" style="margin-bottom:8px"><p class="sec" style="margin:0">${esc(t('heat'))}</p><p class="mute small">${esc(t('heatHint'))}</p></div>
      <div class="heat">${cells}</div></section>
    <section><p class="sec" style="margin-bottom:6px">${S.lang === 'tr' ? 'Aylık sayfa' : 'Pages per month'}</p>
      ${mons.map((x) => `<div class="hbar"><span>${esc(new Date(x[0], x[1], 1).toLocaleDateString(locale(), { month: 'short' }))}</span><div class="tr"><i style="width:${(x[2] / mx) * 100}%"></i></div><b>${x[2]} ${esc(t('p'))}</b></div>`).join('')}</section>
    <button class="linkcard" data-act="monthCard">${ribbonSvg(26, 34)}<div class="grow"><p class="serif" style="font-size:18px">${esc(t('monthRecap', { m: lastMonthName }))}</p>
      <p class="sub">${esc(t('shareCard'))}</p></div>${icon.chev}</button>
    ${journey ? `<button class="linkcard" data-act="journey" style="background:var(--card);color:var(--ink);border:1px solid var(--line)">
      <div class="grow"><p class="serif" style="font-size:18px">${esc(t('journey'))} ${isPremium() ? '' : `<span class="lock">${icon.lock} ${esc(t('locked'))}</span>`}</p>
      <p class="mute small">${esc(t('journeySub', { a: ys[0], b: ys[ys.length - 1], n: ys.reduce((a, k) => a + years[k], 0) }))}</p></div>${icon.chev}</button>` : ''}`;
}

register({
  monthCard() {
    const now = new Date();
    const d = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    app.openCard('month', { year: d.getFullYear(), month: d.getMonth() });
  },
  journey() {
    if (!isPremium()) { app.offer('journey', { n: Object.keys(finishedByYear(S.books)).length }); return; }
    app.openJourney();
  }
});
