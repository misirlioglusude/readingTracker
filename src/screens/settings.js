// Ayarlar: Sayfa+ kartı, hesap, dil, hedefler, hatırlatma, tema.
import { S, save } from '../store.js';
import { t } from '../i18n.js';
import { app, register } from '../app.js';
import { esc, toast, icon } from '../ui.js';
import { isPremium, unlocked, grantPass, devPremium, restore, manageUrl } from '../premium.js';
import { adPrivacyNeeded, openAdPrivacy } from '../ads.js';
import { THEMES } from '../themes.js';
import { LocalNotifications } from '../native.js';
import { accountCard } from './account.js';
import { legalLinks } from './legal.js';
import { checkCount } from '../lib/validate.js';
import { reminderTimes, REMIND_DAYS } from '../lib/remind.js';
import { byDay } from '../lib/stats.js';
import { dkey } from '../lib/dates.js';
import { PALETTES, palStyle } from '../lib/palette.js';
import { stackArt } from './art.js';
import { FULL } from '../config.js';

/** Sade sürüm: renkli özet, iki kısayol, dil + görünüm, hesap. */
function simpleView() {
  const n = (s) => S.books.filter((b) => b.status === s).length, p = PALETTES.navy;
  const seg = (label, act, key, items, cur) => `<div class="setrow"><b>${esc(label)}</b><div class="chips seg n${items.length}" role="group" aria-label="${esc(label)}">${items.map(([k, l]) => `<button class="chip" data-act="${act}" data-${key}="${k}"${key === 'l' ? ` lang="${k}"` : ''} aria-pressed="${cur === k}">${esc(l)}</button>`).join('')}</div></div>`;
  const quick = (pal, act, ic, label) => `<button class="quick pal" data-act="${act}" style="${palStyle(pal)}">${ic}<span>${esc(label)}</span></button>`;
  return `<h1 class="h1">${esc(t('settings'))}</h1>
    <section class="sumcard pal" style="${palStyle(p)}"><div><p class="over">${esc(t('library'))}</p><p class="serif big">${esc(t('nBooks', { n: S.books.length }))}</p>
      <p class="by">${esc(t('sumLine', { r: n('reading'), d: n('done') }))}</p></div>${stackArt([PALETTES.saffron.bg, PALETTES.red.bg, PALETTES.cream.bg, PALETTES.teal.bg, PALETTES.pink.bg])}</section>
    <div class="grid2">${quick(PALETTES.pink, 'add', icon.plus, t('addBook'))}${quick(PALETTES.saffron, 'goodreadsGuide', icon.library, t('welcomeGoodreads'))}</div>
    <section class="card setcard">
      ${seg(t('lang'), 'lang', 'l', [['tr', 'Türkçe'], ['en', 'English']], S.lang)}
      ${seg(t('theme'), 'theme', 'th', THEMES.filter((x) => x.free).map((x) => [x.id, t('theme_' + x.id)]), ['paper', 'night'].includes(S.theme) ? S.theme : 'auto')}
    </section>
    ${accountCard()}
    ${legalLinks()}
    <p class="mute small" style="text-align:center">Sayfa ${esc(__APP_VERSION__)}</p>`;
}

export function view() {
  if (!FULL) return simpleView();
  const plus = isPremium();
  const manage = manageUrl();
  const theme = (id) => t('theme_' + id);
  return `<h1 class="h1">${esc(t('settings'))}</h1>
    <${plus ? 'div' : 'button'} class="linkcard"${plus ? '' : ' data-act="plusFromSettings"'}>
      <svg width="26" height="34" viewBox="0 0 30 40" aria-hidden="true"><path d="M2 1h26v38l-13-9-13 9z" fill="var(--ribbon)"/></svg>
      <div class="grow"><p class="serif" style="font-size:18px">${esc(plus ? t('youArePlus') : t('plus'))}</p><p class="sub">${esc(plus ? t('f_freeze') : t('plusLine'))}</p></div>${plus ? '' : icon.chev}
    </${plus ? 'div' : 'button'}>
    ${manage ? `<a class="btn block" href="${esc(manage)}" target="_blank" rel="noopener">${esc(t('manage'))}</a>` : ''}

    <section class="card">
      <div class="between" style="align-items:center"><b>${esc(t('lang'))}</b>
        <div class="chips" role="group" aria-label="${esc(t('lang'))}">${[['tr', 'Türkçe'], ['en', 'English']].map(([k, l]) => `<button class="chip" data-act="lang" data-l="${k}" lang="${k}" aria-pressed="${S.lang === k}">${l}</button>`).join('')}</div></div>
      <label class="f" for="gm">${esc(t('dailyGoal'))}</label><input id="gm" data-change="goal" type="number" inputmode="numeric" min="1" max="600" value="${S.goalMin}"><p id="gmErr" class="err" role="alert"></p>
      <label class="f" for="yg">${esc(t('yearGoal'))}</label><input id="yg" data-change="yearGoal" type="number" inputmode="numeric" min="1" max="1000" value="${S.yearGoal}"><p id="ygErr" class="err" role="alert"></p>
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
        aria-label="${esc(theme(th.id) + (unlocked('theme', th) ? '' : ' · ' + t('locked')))}"
        >
        <i style="background:linear-gradient(135deg, ${th.swatch[0]} 55%, ${th.swatch[1]} 55%)"></i><span>${esc(theme(th.id))}</span>${unlocked('theme', th) ? '' : `<span class="lock">${icon.lock} ${esc(t('locked'))}</span>`}</button>`).join('')}</div>
    </section>

    ${accountCard()}
    ${legalLinks()}
    ${adPrivacyNeeded() ? `<div class="row" style="justify-content:center"><button class="btn ghost sm" data-act="adPrivacy">${esc(t('adPrivacy'))}</button></div>` : ''}
    <div class="row" style="justify-content:center"><button class="btn ghost sm" data-act="restore">${esc(t('restore'))}</button></div>
    ${import.meta.env.DEV ? `<div class="row" style="justify-content:center"><button class="btn ghost sm" data-act="devPlus">${esc(t('devPlus'))}</button></div>` : ''}
    <p class="mute small" style="text-align:center">Sayfa ${esc(__APP_VERSION__)}</p>`;
}

/**
 * Hatırlatmayı S.remind ile eşitler (iptal + gerekiyorsa yeniden kur). Metin hedefi ve dili içerdiği için
 * hedef/dil değişince de çağrılır. quiet: arka planda eşitleme, bildirim yok.
 */
let run = 0;
/** Okuma kaydı değişince: hedef tamamsa bugünkü hatırlatma kalkar, geri alındıysa yeniden kurulur. */
export const refreshReminder = () => { if (S.remind.on) scheduleReminder({ quiet: true }); };
const reminderIds = () => ({ notifications: Array.from({ length: REMIND_DAYS }, (_, i) => ({ id: i + 1 })) });
/** Sade sürümde hatırlatma yok: daha önce kurulmuş olanlar gelmesin. Tercih (S.remind) olduğu gibi kalır. */
export function cancelReminders() { const LN = LocalNotifications(); if (LN && S.remind.on) LN.cancel(reminderIds()).catch(() => {}); }
export async function scheduleReminder({ quiet = false } = {}) {
  const LN = LocalNotifications();
  if (!LN) {
    // Tarayıcıda bildirim yok: "açık" görünüp hiçbir şey kurmamasın.
    if (S.remind.on) { S.remind.on = false; save(); app.render(); }
    if (!quiet) toast(t('remNative'));
    return;
  }
  try {
    const me = ++run;
    if (S.remind.on) {
      const p = quiet ? await LN.checkPermissions() : await LN.requestPermissions();   // arka planda izin penceresi açılmaz
      if (p.display !== 'granted') { S.remind.on = false; save(); app.render(); if (!quiet) toast(t('remDenied')); }
    }
    if (me !== run) return;   // daha yeni bir çağrı var (ör. saat iki kez değişti)
    try { await LN.cancel(reminderIds()); } catch (e) { /* kurulu değil */ }
    if (!S.remind.on || me !== run) return;
    const today = (byDay(S.sessions)[dkey(new Date())] || { min: 0 }).min;
    await LN.schedule({ notifications: reminderTimes(S.remind.time, { skipToday: today >= S.goalMin }).map((at, i) => ({
      id: i + 1, title: 'Sayfa', body: t('remBody', { g: S.goalMin }), schedule: { at, allowWhileIdle: true },
      isExactNotification: false })) });   // Android: kesin alarm izni sorulmaz; birkaç dakika oynayabilir
    if (!quiet) toast(t('remSet'));
  } catch (e) {
    S.remind.on = false; save(); app.render();
    if (!quiet) toast(t('remFail'));
  }
}

/** Geçersiz sayı kaydedilmez: hata alanın altında yazar, eski hedef geçerli kalır. */
function setGoal(el, key, max) {
  const v = checkCount(el.value, max), p = document.getElementById(el.id + 'Err');
  p.textContent = v.error ? t('errGoal', { max, now: S[key] }) : '';
  if (v.error) { el.setAttribute('aria-invalid', 'true'); return false; }
  el.removeAttribute('aria-invalid');
  if (v.value !== S[key]) { S[key] = v.value; save(); toast(t('saved')); }
  return true;
}

register({
  plusFromSettings() { app.openPaywall('settings'); },
  lang(el) { S.lang = el.dataset.l; save(); app.render(); if (FULL && S.remind.on) scheduleReminder({ quiet: true }); },
  goal(el) { if (setGoal(el, 'goalMin', 600)) refreshReminder(); },
  yearGoal(el) { setGoal(el, 'yearGoal', 1000); },
  remindTime(el) { S.remind.time = el.value || '21:30'; save(); if (S.remind.on) scheduleReminder(); },
  remind() { S.remind.on = !S.remind.on; save(); app.render(); scheduleReminder(); },
  theme(el) {
    const th = THEMES.find((x) => x.id === el.dataset.th);
    if (!unlocked('theme', th)) {
      app.offer('theme', { ad: { id: 'theme', grant: () => { grantPass('theme', th.id); S.theme = th.id; }, then: () => { app.render(); toast(t('adThemeOk')); } } });
      return;
    }
    S.theme = th.id; save(); app.render();
  },
  async adPrivacy() { try { await openAdPrivacy(); } catch (e) { toast(t('adNone')); } },
  async restore() { toast((await restore()) ? t('restored') : t('notRestored')); app.render(); },
  devPlus() { devPremium(!isPremium()); app.render(); }
});
