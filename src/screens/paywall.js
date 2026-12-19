// Teklif kartı (bağlama göre kısa mesaj) → Sayfa+ ekranı (planlar). Kapatma her zaman görünür,
// gizli otomatik yenileme yok, okuma sırasında açılmaz (offers.js kuralları).
import { syncAvailable } from '../sync.js';
import { S, track } from '../store.js';
import { t, locale } from '../i18n.js';
import { app, register } from '../app.js';
import { esc, openSheet, closeSheet, toast, icon, ribbonSvg, bookColor, whileBusy } from '../ui.js';
import { isPremium, loadPrices, priceInfo, purchase, restore } from '../premium.js';
import { markShown, markDismissed, offerAllowedNow } from '../offers.js';
import { finishedByYear, byDay, streak } from '../lib/stats.js';

let source = 'settings';
let plan = 'yearly';
let prices = null;

/** Bağlamsal teklif: kısa başlık + gövde + "7 gün ücretsiz dene". */
export function showOffer(id, vars = {}) {
  if (!offerAllowedNow()) {
    // Sayaç çalışırken kilitli bir şeye dokunulursa okuma bölünmez; yalnız kısa bir not.
    if (!isPremium()) toast(t('plusOnly'));
    return false;
  }
  source = id;
  const v = { ...vars };
  if (id === 'streak_risk') { v.n = streak(byDay(S.sessions), S.freezes); v.m = v.n + 1; }
  if (id === 'month_recap') v.m = new Date(new Date().getFullYear(), new Date().getMonth() - 1, 1).toLocaleDateString(locale(), { month: 'long' });
  if (id === 'journey' && !v.n) v.n = Object.keys(finishedByYear(S.books)).length;
  markShown(id);
  openSheet(`<div style="display:flex;justify-content:center;margin:6px 0 10px">${ribbonSvg(36, 48)}</div>
    <h2 style="text-align:center">${esc(t('o_' + id + '_t', v))}</h2>
    <p class="mute" style="text-align:center;margin-top:6px">${esc(t('o_' + id + '_b', v))}</p>
    <button class="btn pri block" data-act="openPlus" style="margin-top:20px;min-height:54px">${esc(t('trial'))}</button>
    <button class="btn ghost block" data-act="dismissOffer" style="margin-top:6px">${esc(t('notNow'))}</button>`,
  { onClose: () => {} });
}

export async function showPaywall(src = source) {
  source = src;
  track('paywall_view', { source });
  render();
  prices = await loadPrices();
  if (document.getElementById('plans')) render();
}

function render() {
  // Bugün çalışan avantajlar ayrı; henüz olmayanlar (SOON) 'Yakında' başlığı altında, onay işaretsiz.
  const feats = ['f_freeze', 'f_themes', 'f_scans', 'f_noMark', 'f_journey'];
  const SOON = syncAvailable() ? [] : ['f_backup'];   // hesap varsa eşitleme zaten herkeste
  const plans = [['yearly', t('perYear'), true], ['monthly', t('perMonth'), false], ['lifetime', t('once'), false]];
  openSheet(`<div class="sheetbar"><button class="iconbtn" data-act="closePlus" aria-label="${esc(t('close'))}" data-autofocus>${icon.close}</button></div>
    <div style="display:flex;justify-content:center;margin-top:-30px">${ribbonSvg(44, 58)}</div>
    <h2 style="text-align:center;font-size:32px;margin-top:10px">${esc(t('plus'))}</h2>
    <p class="mute" style="text-align:center;margin-top:4px">${esc(t('plusLine'))}</p>
    <ul class="feats" style="margin-top:18px">${feats.map((f) => `<li class="feat">${icon.check}<span>${esc(t(f))}</span></li>`).join('')}</ul>
    ${SOON.length ? `<ul class="feats">${SOON.map((f) => `<li class="feat soonf"><span class="dot" aria-hidden="true"></span><span>${esc(t(f))} <span class="soon">${esc(t('soon'))}</span></span></li>`).join('')}</ul>` : ''}
    <div class="plans" id="plans" role="radiogroup" aria-label="${esc(t('plus'))}">${plans.map(([k, unit, best]) => {
      const p = priceInfo(k, prices);
      if (!p) return '';
      const sub = [k === 'yearly' ? t('trial') : '', p.perMonth ? t('perMonthEq', { x: p.perMonth }) : ''].filter(Boolean);
      return `<button class="plan" role="radio" data-act="pickPlan" data-p="${k}" aria-checked="${plan === k}">
      <span><b>${esc(t(k))}</b>${best ? ` <span class="tag">${esc(t('bestValue'))}</span>` : ''}${sub.map((x) => `<br><span class="mute small">${esc(x)}</span>`).join('')}</span>
      <span style="text-align:right;white-space:nowrap"><b>${esc(p.price)}</b> <span class="mute small">${esc(unit)}</span></span></button>`;
    }).join('')}</div>
    <button class="btn pri block" data-act="buy" style="margin-top:16px;min-height:56px;font-size:17px">${esc(plan === 'yearly' ? t('trial') : t(plan))}</button>
    <p class="mute small" style="text-align:center;margin-top:10px">${esc(t('trialNote'))}</p>
    <div class="row" style="justify-content:center;margin-top:6px"><button class="btn ghost sm" data-act="restorePlus">${esc(t('restore'))}</button></div>`,
  { full: true, key: 'plus' });
}

/** Geçmiş yılların yolculuğu (Sayfa+). */
export function showJourney() {
  const years = finishedByYear(S.books);
  const ys = Object.keys(years).map(Number).sort();
  const mx = Math.max(1, ...Object.values(years));
  openSheet(`<h2>${esc(t('journey'))}</h2>
    <p class="mute">${esc(t('journeySub', { a: ys[0], b: ys[ys.length - 1], n: ys.reduce((a, k) => a + years[k], 0) }))}</p>
    <div style="margin-top:14px">${ys.map((y) => {
      const bs = S.books.filter((b) => b.status === 'done' && b.finished && new Date(b.finished).getFullYear() === y);
      return `<div class="card" style="margin-bottom:10px"><div class="between"><p class="serif" style="font-size:22px">${y}</p><p class="mute small">${esc(t('nBooks', { n: years[y] }))}</p></div>
        <div class="shelf" style="height:${40 + (years[y] / mx) * 40}px">${bs.slice(0, 40).map((b, i) => `<i style="height:${50 + ((i * 37) % 40)}%;background:${esc(bookColor(b))}" title="${esc(b.title)}"></i>`).join('')}</div></div>`;
    }).join('')}</div>
    <button class="btn block" data-act="closeSheet">${esc(t('close'))}</button>`);
}

register({
  openPlus() { showPaywall(source); },
  dismissOffer() { markDismissed(source); closeSheet(); },
  closePlus() { track('paywall_close', { source }); closeSheet(); },
  pickPlan(el) { plan = el.dataset.p; render(); },
  async buy(el) {
    const r = await whileBusy(el, () => purchase(plan, prices));
    if (r === 'ok') { closeSheet(); app.render(); toast(t('welcomePlus')); }
    else if (r === 'unavailable') toast(t('buyUnavailable'));
    else if (r === 'error') toast(t('buyError'));
  },
  async restorePlus(el) { const ok = await whileBusy(el, restore); toast(ok ? t('restored') : t('notRestored')); if (ok) { closeSheet(); app.render(); } }
});
