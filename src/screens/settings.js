// Ayarlar: Sayfa+ kartı, hesap, dil, hedefler, hatırlatma, tema.
import { S, save } from '../store.js';
import { t } from '../i18n.js';
import { app, register } from '../app.js';
import { esc, toast, icon } from '../ui.js';
import { isPremium, devPremium, restore } from '../premium.js';
import { THEMES } from '../themes.js';
import { LocalNotifications } from '../native.js';
import { accountCard } from './account.js';

export function view() {
  const plus = isPremium();
  const theme = (id) => t('theme_' + id);
  return `<h1 class="h1">${esc(t('settings'))}</h1>
    <button class="linkcard" data-act="${plus ? 'noop' : 'plusFromSettings'}">
      <svg width="26" height="34" viewBox="0 0 30 40" aria-hidden="true"><path d="M2 1h26v38l-13-9-13 9z" fill="var(--accent)"/></svg>
      <div class="grow"><p class="serif" style="font-size:18px">${esc(plus ? t('youArePlus') : t('plus'))}</p><p class="sub">${esc(plus ? t('f_freeze') : t('plusLine'))}</p></div>${plus ? '' : icon.chev}
    </button>

    ${accountCard()}
    <section class="card">
      <div class="between" style="align-items:center"><b>${esc(t('lang'))}</b>
        <div class="chips" role="group" aria-label="${esc(t('lang'))}">${[['tr', 'Türkçe'], ['en', 'English']].map(([k, l]) => `<button class="chip" data-act="lang" data-l="${k}" lang="${k}" aria-pressed="${S.lang === k}">${l}</button>`).join('')}</div></div>
      <label class="f" for="gm">${esc(t('dailyGoal'))}</label><input id="gm" data-change="goal" type="number" inputmode="numeric" min="1" max="600" value="${S.goalMin}">
      <label class="f" for="yg">${esc(t('yearGoal'))}</label><input id="yg" data-change="yearGoal" type="number" inputmode="numeric" min="1" max="1000" value="${S.yearGoal}">
    </section>

    <section class="card">
      <div class="between" style="align-items:center;gap:12px"><label class="grow" for="remSw" style="font-weight:700">${esc(t('reminder'))}</label>
        <button id="remSw" class="switch" role="switch" aria-checked="${S.remind.on}" data-act="remind"><i></i></button></div>
      <div class="between" style="align-items:center;gap:12px;margin-top:10px"><label class="mute small grow" for="rt">${esc(t('remindAt'))}</label>
        <input id="rt" data-change="remindTime" type="time" value="${esc(S.remind.time)}" style="width:auto"></div>
      ${LocalNotifications() ? '' : `<p class="mute small" style="margin-top:8px">${esc(t('remNative'))}</p>`}
    </section>

    <section class="card">
      <b>${esc(t('theme'))}</b>
      <div class="themes" role="group" aria-label="${esc(t('theme'))}" style="margin-top:10px">${THEMES.map((th) => `<button data-act="theme" data-th="${th.id}" aria-pressed="${S.theme === th.id}"
        aria-label="${esc(theme(th.id) + (!th.free && !plus ? ' · ' + t('locked') : ''))}" title="${esc(theme(th.id))}"
        style="background:linear-gradient(135deg, ${th.swatch[0]} 55%, ${th.swatch[1]} 55%)">${!th.free && !plus ? `<span class="lock">${icon.lock}</span>` : ''}</button>`).join('')}</div>
      <p class="mute small" style="margin-top:8px">${esc(theme(THEMES.some((x) => x.id === S.theme) ? S.theme : 'auto'))}</p>
    </section>

    <div class="row" style="justify-content:center"><button class="btn ghost sm" data-act="restore">${esc(t('restore'))}</button></div>
    ${import.meta.env.DEV ? `<div class="row" style="justify-content:center"><button class="btn ghost sm" data-act="devPlus">${esc(t('devPlus'))}</button></div>` : ''}
    <p class="mute small" style="text-align:center">Sayfa ${esc(__APP_VERSION__)}</p>`;
}

/**
 * Hatırlatmayı S.remind ile eşitler (iptal + gerekiyorsa yeniden kur). Metin hedefi ve dili içerdiği için
 * hedef/dil değişince de çağrılır. quiet: arka planda eşitleme, bildirim yok.
 */
export async function scheduleReminder({ quiet = false } = {}) {
  const LN = LocalNotifications();
  if (!LN) {
    // Tarayıcıda bildirim yok: "açık" görünüp hiçbir şey kurmamasın.
    if (S.remind.on) { S.remind.on = false; save(); app.render(); }
    if (!quiet) toast(t('remNative'));
    return;
  }
  try {
    try { await LN.cancel({ notifications: [{ id: 1 }] }); } catch (e) { /* kurulu değil */ }
    if (!S.remind.on) return;
    const p = await LN.requestPermissions();
    if (p.display !== 'granted') { S.remind.on = false; save(); app.render(); if (!quiet) toast(t('remDenied')); return; }
    const [hour, minute] = (S.remind.time || '21:30').split(':').map(Number);
    await LN.schedule({ notifications: [{ id: 1, title: 'Sayfa', body: t('remBody', { g: S.goalMin }), schedule: { on: { hour, minute }, repeats: true, allowWhileIdle: true },
      isExactNotification: false }] });   // Android: kesin alarm izni sorulmaz; birkaç dakika oynayabilir
    if (!quiet) toast(t('remSet'));
  } catch (e) {
    S.remind.on = false; save(); app.render();
    if (!quiet) toast(t('remFail'));
  }
}

register({
  noop() {},
  plusFromSettings() { app.openPaywall('settings'); },
  lang(el) { S.lang = el.dataset.l; save(); app.render(); if (S.remind.on) scheduleReminder({ quiet: true }); },
  goal(el) { S.goalMin = Math.max(1, parseInt(el.value, 10) || 20); save(); if (S.remind.on) scheduleReminder({ quiet: true }); },
  yearGoal(el) { S.yearGoal = Math.max(1, parseInt(el.value, 10) || 12); save(); },
  remindTime(el) { S.remind.time = el.value || '21:30'; save(); if (S.remind.on) scheduleReminder(); },
  remind() { S.remind.on = !S.remind.on; save(); app.render(); scheduleReminder(); },
  theme(el) {
    const th = THEMES.find((x) => x.id === el.dataset.th);
    if (!th.free && !isPremium()) { app.offer('theme'); return; }
    S.theme = th.id; save(); app.render();
  },
  async restore() { toast((await restore()) ? t('restored') : t('notRestored')); app.render(); },
  devPlus() { devPremium(!isPremium()); app.render(); }
});
