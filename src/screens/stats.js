// İstatistik: yıllık raf (hedef), sayılar, 13 haftalık takvim, aylık sayfalar, ay özeti kartı,
// geçmiş yıllar yolculuğu (Sayfa+; Goodreads geçmişi varsa en güçlü satış anı).
import { S } from '../store.js';
import { t, locale, fmtDate } from '../i18n.js';
import { app, register } from '../app.js';
import { esc, bookColor, ribbonSvg, icon, fmtNum, openSheet } from '../ui.js';
import { pagesOf, byDay, bestStreak, streak, speed, finishedIn, finishedByYear, monthCompare, monthParts, monthLine, fmtDuration, shelfLayout, daySessions, weekDays, goalPace } from '../lib/stats.js';
import { dkey, addDays, dayStart, fromKey } from '../lib/dates.js';
import { isPremium } from '../premium.js';
import { limited } from '../access.js';
import { lockedHtml } from './account.js';
import { sheetSession } from './session.js';

export function view() {
  if (limited()) return `<h1 class="h1">${esc(t('stats'))}</h1>
    <section class="card"><p class="serif" style="font-size:22px;margin-bottom:6px">${esc(t('lockStatsT'))}</p>${lockedHtml('lockStats')}</section>`;
  const now = new Date(), y = now.getFullYear();
  const m = byDay(S.sessions);
  const doneY = finishedIn(S.books, y);
  const goal = Math.max(1, S.yearGoal);
  const diff = goalPace(doneY.length, goal, S.installedAt, now);   // hedef temposuna göre fark (lib/stats.js)
  const minY = S.sessions.filter((s) => new Date(s.start).getFullYear() === y).reduce((a, s) => a + s.min, 0);
  const sp = speed(S.sessions);

  // Raf: bitirilenler renkli sırt, kalanlar kesik çizgi. Büyük hedeflerde birden çok raf (lib/stats.js shelfLayout).
  const lay = shelfLayout(goal, doneY.length);
  const multi = lay.rows.length > 1;
  let slot = 0;
  const shelves = lay.rows.map((n) => `<div class="shelf${multi ? ' multi' : ''}">${Array.from({ length: n }, () => {
    const i = slot++;
    const h = (multi ? 40 : 62) + ((i * 37) % (multi ? 18 : 28));
    const b = i < lay.filled ? doneY[i * lay.per] : null;
    return b ? `<i style="height:${h}px;background:${esc(bookColor(b))}" title="${esc(b.title)}"></i>` : `<i class="slot" style="height:${h}px"></i>`;
  }).join('')}</div>`).join('');

  // Geçen ay: son tamamlanmış ay, önceki ayla (iki ayda da okuma varsa) karşılaştırmalı
  const cmp = monthCompare(S);
  const mName = (yy, mm) => new Date(yy, mm, 1).toLocaleDateString(locale(), { month: 'long' });
  const UL = { min: t('min'), hr: t('hr'), pages: t('cPages'), books: t('cBooks'), page: t('cPage'), book: t('cBook'), more: t('cmpMore'), less: t('cmpLess'), same: t('cmpSame') };
  const cmpHtml = cmp.empty ? '' : `<section class="card" aria-label="${esc(mName(cmp.year, cmp.month) + ': ' + monthLine(cmp, UL, locale()))}">
      <div class="between"><p class="serif" style="font-size:20px">${esc(mName(cmp.year, cmp.month))}</p>
        ${cmp.delta ? `<p class="mute small">${esc(t('vsMonth', { m: mName(cmp.prevYear, cmp.prevMonth) }))}</p>` : ''}</div>
      <div class="mrows" aria-hidden="true">${monthParts(cmp, UL, locale()).map((x) => `<p><b>${esc(x.value)}</b>${x.delta ? `<span class="mute small">${esc(x.delta)}</span>` : ''}</p>`).join('')}</div>
    </section>`;

  // 13 haftalık takvim (üç ay): kareler 24 px, parmakla seçilebilsin
  const end = dayStart(now), start = addDays(end, -(12 * 7 + end.getDay()));
  let cells = '';
  for (let d = new Date(start); d <= end; d = addDays(d, 1)) {
    const k = dkey(d), v = (m[k] || { min: 0 }).min;
    const l = v <= 0 ? (S.freezes.includes(k) ? 1 : 0) : v < S.goalMin / 2 ? 1 : v < S.goalMin ? 2 : v < S.goalMin * 2 ? 3 : 4;
    // Kare görünümü aynı; dokununca haftası açılır. Klavye: tek sekme durağı (bugün), ok tuşlarıyla gezinme.
    cells += `<button class="l${l}" data-act="weekDetail" data-k="${k}" tabindex="${k === dkey(end) ? 0 : -1}" aria-haspopup="dialog"
      aria-label="${esc(dayLabel(k, v, S.freezes.includes(k)) + '. ' + t('openWeek'))}"></button>`;
  }

  // Son 6 ay sayfa
  const mons = [];
  for (let i = 5; i >= 0; i--) { const d = new Date(y, now.getMonth() - i, 1); mons.push([d.getFullYear(), d.getMonth(), 0]); }
  for (const s of S.sessions) { const d = new Date(s.start); const r = mons.find((x) => x[0] === d.getFullYear() && x[1] === d.getMonth()); if (r) r[2] += pagesOf(s); }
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
      ${shelves}
      ${lay.per > 1 ? `<p class="mute small" style="margin:8px 0 10px">${esc(t('shelfPer', { n: lay.per }))}</p>` : ''}
    </section>
    <div class="grid3 first">
      <div class="stat"><b class="dur">${esc(fmtDuration(minY, UL, locale()))}</b><span>${esc(t('hoursYear'))}</span></div>
      <div class="stat"><b>${sp ? fmtNum(Math.round(sp * 60), S.lang) : '–'}</b><span>${esc(t('speed'))}</span></div>
      <div class="stat"><b>${Math.max(bestStreak(m, S.freezes), streak(m, S.freezes))}</b><span>${esc(t('best'))}</span></div>
    </div>
    ${cmpHtml}
    <section><div class="between" style="margin-bottom:8px"><p class="sec" style="margin:0">${esc(t('heat'))}</p><p class="mute small">${esc(t('heatHint'))}</p></div>
      <div class="heat" role="group" aria-label="${esc(t('heat'))}" aria-describedby="heatKeys">${cells}</div>
      <p id="heatKeys" class="sr">${esc(t('heatKeys'))}</p></section>
    <section><p class="sec" style="margin-bottom:6px">${esc(t('monthlyPages'))}</p>
      ${mons.map((x) => `<div class="hbar"><span>${esc(new Date(x[0], x[1], 1).toLocaleDateString(locale(), { month: 'short' }))}</span><div class="tr"><i style="width:${(x[2] / mx) * 100}%"></i></div><b>${x[2]} ${esc(t('p'))}</b></div>`).join('')}</section>
    <button class="linkcard" data-act="monthCard">${ribbonSvg(26, 34)}<div class="grow"><p class="serif" style="font-size:18px">${esc(t('monthRecap', { m: lastMonthName }))}</p>
      <p class="sub">${esc(t('shareCard'))}</p></div>${icon.chev}</button>
    ${journey ? `<button class="linkcard" data-act="journey" style="background:var(--card);color:var(--ink);border:1px solid var(--line)">
      <div class="grow"><p class="serif" style="font-size:18px">${esc(t('journey'))} ${isPremium() ? '' : `<span class="lock">${icon.lock} ${esc(t('locked'))}</span>`}</p>
      <p class="mute small">${esc(t('journeySub', { a: ys[0], b: ys[ys.length - 1], n: ys.reduce((a, k) => a + years[k], 0) }))}</p></div>${icon.chev}</button>` : ''}`;
}

/** Takvimde dokunulan gün: o günün oturumları (kitap, dakika, sayfa aralığı) küçük bir alt sayfada. */
/** "17.12.2026 Perşembe" — ekran okuyucu etiketleri ve başlıklar için. */
/**
 * Ekran okuyucu etiketi: "17 Aralık Perşembe, 22 dakika, hedef tamam" · "…, okuma yok" · "…, okuma yok, seri koruyucu".
 * Yıl, bu yıl değilse eklenir.
 */
export function dayLabel(k, min, frozen = false, now = new Date()) {
  const d = fromKey(k);
  const o = { day: 'numeric', month: 'long', weekday: 'long' };
  if (d.getFullYear() !== now.getFullYear()) o.year = 'numeric';
  const parts = [d.toLocaleDateString(locale(), o).replace(/,/g, '')];
  parts.push(min > 0 ? t('nMinutes', { n: min }) : t('noReadingShort'));
  if (min > 0 && min >= S.goalMin) parts.push(t('goalMet'));
  if (!min && frozen) parts.push(t('frozenShort'));
  return parts.join(', ');
}

function dayName(k) {
  const d = fromKey(k);
  return `${fmtDate(d)} ${d.toLocaleDateString(locale(), { weekday: 'long' })}`;
}

const bookNames = (books) => books.map((b) => (b.title ? b.title + (b.deleted ? ' ' + t('deletedTag') : '') : t('deletedBook'))).join(', ');

let weekKey = null;   // açık haftanın herhangi bir günü (günden "Haftaya dön" için)

/** Dokunulan haftanın 7 günü: gün, dakika, kitap. Güne dokununca o günün oturumları açılır. */
function sheetWeek(k, focusKey = k) {
  weekKey = k;
  const w = weekDays(S, k);
  const short = (key) => fromKey(key).toLocaleDateString(locale(), { weekday: 'short' });
  const dm = (key) => fromKey(key).toLocaleDateString(locale(), { day: 'numeric', month: 'short' });
  openSheet(`<h2>${esc(t('weekT', { a: dm(w[0].key), b: dm(w[6].key) }))}</h2>
    <p class="mute">${esc(t('dayTotal', { n: w.reduce((a, d) => a + d.min, 0) }))}</p>
    <ul class="weeklist">${w.map((d) => {
      const books = d.books.length ? bookNames(d.books) : (d.future ? t('futureDay') : t('noReadingShort'));
      const inner = `<span class="wd"><b>${esc(short(d.key))}</b><span class="mute small">${esc(dm(d.key))}</span></span>
        <span class="wb${d.books.length ? '' : ' mute'}">${esc(books)}</span>
        <span class="wm${d.min ? '' : ' mute'}">${d.future ? '' : esc(`${d.min} ${t('min')}`)}</span>`;
      return d.future
        ? `<li><div class="wrow future" aria-label="${esc(dayLabel(d.key, 0).split(', ')[0] + ', ' + t('futureDay'))}">${inner}</div></li>`
        : `<li><button class="wrow" data-act="dayDetail" data-k="${d.key}"${d.key === focusKey ? ' data-autofocus' : ''}
            aria-label="${esc(dayLabel(d.key, d.min, S.freezes.includes(d.key)) + (d.books.length ? ', ' + bookNames(d.books) : '') + '. ' + t('openDay'))}">${inner}${icon.chev}</button></li>`;
    }).join('')}</ul>
    <button class="btn block" data-act="closeSheet" style="margin-top:16px">${esc(t('close'))}</button>`);
}

function sheetDay(k) {
  const d = daySessions(S, k);
  const day = fromKey(k);
  const wd = day.toLocaleDateString(locale(), { weekday: 'long' });
  const range = (x) => (x.to > x.from ? t('pageRange', { a: x.from, b: x.to }) : '');
  openSheet(`<h2>${esc(fmtDate(day))} <span class="mute" style="font-size:17px;font-weight:500">· ${esc(wd)}</span></h2>
    ${d.items.length ? `<p class="mute">${esc(t('dayTotal', { n: d.total }))}</p>
      <ul class="daylist">${d.items.map((x) => `<li><button data-act="daySession" data-s="${esc(x.id)}" data-k="${k}"><span class="t">${!x.deleted ? esc(x.title) : x.title ? `${esc(x.title)} <span class="mute deltag">${esc(t('deletedTag'))}</span>` : esc(t('deletedBook'))}</span>
        <span class="mute small">${esc([`${x.min} ${t('min')}`, range(x)].filter(Boolean).join(' · '))} · ${esc(t('editQuote'))}</span></button></li>`).join('')}</ul>`
      : `<p style="margin-top:6px">${esc(t('dayEmpty'))}</p>`}
    ${d.frozen ? `<p class="mute small" style="margin-top:8px">${esc(t('dayFrozen'))}</p>` : ''}
    <div class="row" style="margin-top:16px;flex-wrap:nowrap">
      ${weekKey ? `<button class="btn grow" data-act="backToWeek" data-k="${k}">${esc(t('backToWeek'))}</button>` : ''}
      <button class="btn grow" data-act="closeSheet" data-autofocus>${esc(t('close'))}</button></div>`,
  { onClose: () => { weekKey = null; } });
}

/** Takvimde ok tuşları: yukarı/aşağı gün, sol/sağ hafta, Home/End ilk/son gün. Sekme durağı odaktaki güne taşınır. */
if (typeof document !== 'undefined') document.addEventListener('keydown', (e) => {
  const cell = e.target.closest && e.target.closest('.heat button');
  if (!cell) return;
  const all = [...cell.parentElement.querySelectorAll('button')];
  const i = all.indexOf(cell);
  const step = { ArrowUp: -1, ArrowDown: 1, ArrowLeft: -7, ArrowRight: 7 }[e.key];
  let j = step !== undefined ? i + step : e.key === 'Home' ? 0 : e.key === 'End' ? all.length - 1 : -1;
  if (j < 0 && step === undefined) return;
  e.preventDefault();
  j = Math.max(0, Math.min(all.length - 1, j));
  cell.tabIndex = -1; all[j].tabIndex = 0; all[j].focus();
});

register({
  weekDetail(el) { sheetWeek(el.dataset.k); },
  dayDetail(el) { sheetDay(el.dataset.k); },
  daySession(el) { const { k } = el.dataset; sheetSession(el.dataset.s, () => sheetDay(k)); },
  backToWeek(el) { sheetWeek(weekKey || el.dataset.k, el.dataset.k); },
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
