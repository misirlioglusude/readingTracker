// Hesap (isteğe bağlı): açılıştaki giriş/kayıt sayfası, Ayarlar'daki kart, hesap aç / giriş / şifre / hesabı sil pencereleri. Ağ ve kurallar src/sync.js.
// VITE_API_URL yoksa bu dosyanın hiçbir parçası ekranda görünmez.
import { S, save, reset, track } from '../store.js';
import { t, fmtDate, locale } from '../i18n.js';
import { app, register } from '../app.js';
import { PALETTES, palStyle } from '../lib/palette.js';
import { stackArt } from './art.js';
import { $, esc, icon, toast, openSheet, closeSheet, confirmSheet, whileBusy, loaderHtml } from '../ui.js';
import { syncAvailable, syncInfo, syncNow, signIn, signUp, signOut, forgotPassword, resetPassword, changePassword, deleteAccount, socialSignIn, finishSocial, deleteAccountSocial } from '../sync.js';
import { providers } from '../social.js';
import { scheduleReminder } from './settings.js';
import { stage } from '../access.js';
import { legalLinks } from './legal.js';

/* ---------- Ayarlar kartı ---------- */
const when = (at) => `${fmtDate(at)} ${new Date(at).toLocaleTimeString(locale(), { hour: '2-digit', minute: '2-digit' })}`;

function stateText(i = syncInfo()) {
  if (i.state === 'signin') return t('accOut');
  if (i.state === 'busy') return t('accBusy');
  if (i.state === 'offline') return i.pending ? t('accOfflineN', { n: i.pending }) : t('accOffline');
  if (i.state === 'error') return t('accError');
  if (i.parked) return t('accParked', { n: i.parked });
  return i.lastAt ? t('accSynced', { w: when(i.lastAt) }) : t('accWaiting');
}

/** Eşitleme durumu değişince yalnız satır güncellenir (ekran yeniden çizilmez). Oturum bitince düğmeler de değişir. */
export function paintState() {
  const el = document.getElementById('accState');
  if (!el) return;
  if (el.dataset.signed !== String(!!(S.sync && S.sync.token))) { const c = document.getElementById('accCard'); if (c) c.outerHTML = accountCard(); return; }
  el.textContent = stateText();
}

export function accountCard() {
  if (!syncAvailable()) return '';
  const i = syncInfo(), signed = !!(S.sync && S.sync.token);
  if (!S.sync) return `<section class="card" id="accCard"><b>${esc(t('account'))}</b>
      <p class="mute small" style="margin:4px 0 12px">${esc(t('accWhy'))}</p>
      <div class="stack"><button class="btn ink block" data-act="accOpen" data-mode="signup">${esc(t('accSignup'))}</button>
        <button class="btn block" data-act="accOpen" data-mode="login">${esc(t('accLogin'))}</button></div></section>`;
  return `<section class="card" id="accCard"><b>${esc(t('account'))}</b>
      <p style="margin-top:4px;overflow-wrap:anywhere">${esc(i.email)}</p>
      <p class="mute small" id="accState" role="status" data-signed="${signed}" style="margin:4px 0 12px">${esc(stateText(i))}</p>
      <div class="stack">${signed ? `<button class="btn block" data-act="accSync">${esc(t('accSyncNow'))}</button>
        ${hasPassword() ? `<button class="btn block" data-act="accOpen" data-mode="change">${esc(t('accChange'))}</button>` : ''}
        <button class="btn block" data-act="accLogout">${esc(t('accLogout'))}</button>`
    : `<button class="btn ink block" data-act="accOpen" data-mode="login">${esc(t('accLogin'))}</button>`}</div>
      ${signed ? `<button class="btn ghost sm accdel" data-act="accOpen" data-mode="delete">${esc(t('accDelete'))}</button>` : ''}</section>`;
}

/* ---------- Google / Apple ---------- */
// Marka renkleri ve logoları servislerin kuralıdır; tema rengine boyanmaz.
const LOGO = {
  google: '<svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/><path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/><path fill="#FBBC05" d="M10.53 28.59A14.5 14.5 0 0 1 9.77 24c0-1.6.27-3.14.76-4.59l-7.98-6.19A23.9 23.9 0 0 0 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/><path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/></svg>',
  apple: '<svg width="17" height="20" viewBox="0 0 384 512" aria-hidden="true"><path fill="currentColor" d="M318.7 268.7c-.2-36.7 16.4-64.4 50-84.8-18.8-26.9-47.2-41.7-84.7-44.6-35.5-2.8-74.3 20.7-88.5 20.7-15 0-49.4-19.7-76.4-19.7C63.3 141.2 4 184.8 4 273.5q0 39.3 14.4 81.2c12.8 36.7 59 126.7 107.2 125.2 25.2-.6 43-17.9 75.8-17.9 31.8 0 48.3 17.9 76.4 17.9 48.6-.7 90.4-82.5 102.6-119.3-65.2-30.7-61.7-90-61.7-91.9zm-56.6-164.2c27.3-32.4 24.8-61.9 24-72.5-24.1 1.4-52 16.4-67.9 34.9-17.5 19.8-27.8 44.3-25.6 71.9 26.1 2 49.9-11.4 69.5-34.3z"/></svg>'
};
const NAME = { google: 'Google', apple: 'Apple' };
const socialBtn = (p, act, label) => `<button type="button" class="btn block social ${p}" data-act="${act}" data-p="${p}">${LOGO[p]}<span>${esc(t(label, { p: NAME[p] }))}</span></button>`;
/** E-posta formunun ALTINDA durur: önce Sayfa hesabı, sonra diğer yollar. */
const socialHtml = () => { const l = providers(); return l.length ? `<p class="orline"><span>${esc(t('or'))}</span></p><div class="stack socials">${l.map((p) => socialBtn(p, 'accSocial', 'socialGo')).join('')}</div><p class="err" id="socErr" role="alert"></p>` : ''; };
/** Koşullar her kayıt yolu için geçerli: e-posta düğmesinin de Google/Apple düğmelerinin de altında. */
const legalHtml = () => `<div class="authlegal"><p class="mute small">${esc(t('accLegal'))}</p>${legalLinks(false)}</div>`;
/** Eski sürümden kalan oturumda bilgi yoktur: o zaman yalnız şifre vardı. */
const methods = () => (S.sync && S.sync.methods) || ['password'];
const hasPassword = () => methods().includes('password');

/* ---------- pencere ---------- */
let mode = 'signup', email = '', note = '', ticket = '';   // ticket: şifre bekleyen Google/Apple girişi
let fromPage = false;   // form giriş sayfasından mı gönderildi (bağlanınca Bugün açılır)

const emailField = () => `<label class="f" for="accE">${esc(t('email'))}</label><input id="accE" name="email" type="email" inputmode="email" autocomplete="username" autocapitalize="none" autocorrect="off" spellcheck="false" maxlength="254" value="${esc(email)}">`;
const passField = (id, label, auto, hint = '') => `<label class="f" for="${id}">${esc(t(label))}</label>
  <div class="passbox"><input id="${id}" name="${id}" type="password" autocomplete="${auto}" autocapitalize="none" autocorrect="off" spellcheck="false" maxlength="200"${hint ? ` aria-describedby="${id}H"` : ''}>
  <button type="button" data-act="accShow" data-for="${id}" aria-pressed="false" aria-label="${esc(t('showPass'))}">${esc(t('show'))}</button></div>${hint ? `<p class="mute small" id="${id}H" style="margin-top:6px">${esc(t(hint))}</p>` : ''}`;
const link = (m, label) => `<button type="button" class="btn ghost block" data-act="accOpen" data-mode="${m}">${esc(t(label))}</button>`;

const FORMS = {
  signup: () => ['accSignup', 'accSignupLead', emailField() + passField('accP', 'password', 'new-password', 'passHint'), 'accSignup', link('login', 'accHave')],
  login: () => ['accLogin', 'accLoginLead', emailField() + passField('accP', 'password', 'current-password') + `<button type="button" class="btn ghost sm forgot" data-act="accOpen" data-mode="forgot">${esc(t('accForgot'))}</button>`, 'accLogin', link('signup', 'accNone')],
  forgot: () => ['accForgotT', 'accForgotLead', emailField(), 'accSendCode', link('reset', 'accHaveCode')],
  reset: () => ['accResetT', 'accResetLead', emailField() + `<label class="f" for="accC">${esc(t('code'))}</label><input id="accC" name="code" autocomplete="one-time-code" autocapitalize="characters" autocorrect="off" spellcheck="false" maxlength="40" placeholder="ABCD-EFGH-JKMN">`
    + passField('accP', 'newPass', 'new-password', 'passHint'), 'accResetOk', link('forgot', 'accResend')],
  change: () => ['accChange', 'accChangeLead', passField('accO', 'oldPass', 'current-password') + passField('accP', 'newPass', 'new-password', 'passHint'), 'save', ''],
  link: () => ['linkT', 'linkLead', `<p style="margin-top:10px;overflow-wrap:anywhere"><b>${esc(email)}</b></p>` + passField('accP', 'linkPass', 'current-password'), 'linkOk', link('forgot', 'accForgot')],
  delete: () => {
    const l = providers().filter((p) => methods().includes(p)), buttons = l.map((p) => socialBtn(p, 'accDeleteSocial', 'socialConfirm')).join('');
    if (hasPassword()) return ['accDeleteT', 'accDeleteLead', passField('accP', 'password', 'current-password'), 'accDeleteOk', buttons && `<p class="orline"><span>${esc(t('or'))}</span></p><div class="stack">${buttons}</div>`];
    // Şifresiz hesap, servisi bu telefonda yok (ör. Apple ile açılmış, Android'de): önce şifre edinilir.
    return ['accDeleteT', l.length ? 'accDeleteSocialLead' : 'accDeleteNoWay', buttons && `<div class="stack" style="margin-top:14px">${buttons}</div>`, '', l.length ? '' : link('forgot', 'accSetPass')];
  }
};
const submitBtn = (ok, cls) => (ok ? `<button class="btn ${cls} block" type="submit" style="margin-top:16px">${esc(t(ok))}</button>` : '');

/* ---------- giriş / kayıt sayfası (tanıtımdan sonra, çıkıştan sonra) ---------- */
export const authMode = () => mode;
export function setAuthMode(m) { mode = m; note = ''; }
/** Aynı sayfa açıkken yeniden çizilmez: yazılmış e-posta ve şifre, uygulama öne gelince silinmesin. */
export const authKey = () => `${S.lang}|${mode}|${note}`;

export function authView() {
  if (!['signup', 'login', 'forgot', 'reset', 'link'].includes(mode) || (mode === 'link' && !ticket)) mode = 'login';
  if (!email && S.sync) email = S.sync.email;
  const [title, lead, fields, ok, links] = FORMS[mode]();
  const main = mode === 'signup' || mode === 'login';
  const form = `<form id="accForm" novalidate>${fields}<p class="err" id="accErr" role="alert"></p>
      ${submitBtn(ok, 'pri')}</form>`;
  const leadHtml = `<p class="${main ? 'by' : 'mute'}">${esc(note || t(S.books.length || !main ? lead : mode === 'signup' ? 'authSignupLead' : 'authLoginLead'))}</p>`;
  return `<div class="onb${main ? ' auth' : ''}" id="authPage" data-k="${esc(authKey())}">
    ${main ? `<div class="authhead pal" style="${palStyle(PALETTES.red)}" data-top="${PALETTES.red.bg}">${stackArt([PALETTES.saffron.bg, PALETTES.navy.bg, PALETTES.cream.bg, PALETTES.teal.bg, PALETTES.pink.bg])}<p class="over">Sayfa</p><h1 class="h1" tabindex="-1">${esc(t(mode === 'signup' ? 'authT' : 'authLoginT'))}</h1>${leadHtml}</div>
      <section class="card authcard"><div class="chips seg two" role="group" aria-label="${esc(t('account'))}">${[['signup', 'accSignup'], ['login', 'accLogin']].map(([m, k]) => `<button class="chip" data-act="accOpen" data-mode="${m}" aria-pressed="${mode === m}">${esc(t(k))}</button>`).join('')}</div>
        ${form}</section>
      <div>${socialHtml()}${mode === 'signup' ? legalHtml() : ''}</div>`
    : `<div class="onbtop"><button class="iconbtn" data-act="accOpen" data-mode="login" aria-label="${esc(t('onbBack'))}">${icon.back}</button></div><h1 class="h1" tabindex="-1">${esc(t(title))}</h1>${leadHtml}${form}${links}`}
    <div class="onbend authfree"><button class="btn ghost block" data-act="accGuest">${esc(t('authGuest'))}</button>
      <p class="mute small">${esc(t('authGuestNote'))}</p></div></div>`;
}

/** Hesapla açılan bölümün yerinde (İstatistik) ya da penceresinde (Sana göre) görünen açıklama. */
export const lockedHtml = (body) => `<p class="mute">${esc(t(body))}</p><p style="margin:8px 0 14px;font-weight:600">${esc(t('lockFree'))}</p>
  <div class="stack"><button class="btn pri block" data-act="accOpen" data-mode="signup">${esc(t('accSignup'))}</button>
    <button class="btn block" data-act="accOpen" data-mode="login">${esc(t('accHave'))}</button></div>`;

/** Formu bulunduğu yere çizer: giriş sayfasında sayfaya, uygulama içinde alttan açılan pencereye. */
function show(m, text = '') {
  if (stage() !== 'auth') { sheet(m, text); return; }
  mode = m; note = text;
  closeSheet(); app.render();
}

function sheet(m, note = '') {
  mode = m;
  const [title, lead, fields, ok, links] = FORMS[m]();
  openSheet(`<div class="between" style="align-items:center"><h2>${esc(t(title))}</h2><button type="button" class="iconbtn" data-act="accClose" aria-label="${esc(t('close'))}">${icon.close}</button></div>
    <p class="mute">${esc(note || t(lead))}</p>
    <form id="accForm" novalidate>${fields}<p class="err" id="accErr" role="alert"></p>
      ${submitBtn(ok, m === 'delete' ? 'danger' : 'pri')}</form>${m === 'signup' || m === 'login' ? socialHtml() : ''}${m === 'signup' ? legalHtml() : ''}${links}`, { key: 'account' });
}

const val = (id) => (document.getElementById(id) || { value: '' }).value;
const FIELD = { bad_email: 'accE', email_taken: 'accE', password_weak: 'accP', password_short: 'accP', password_long: 'accP', bad_code: 'accC', bad_login: 'accP', bad_password: null };
/** @param social hata Google/Apple düğmesinden: mesaj formun altında değil düğmelerin altında görünür */
function showError(code, social = false) {
  const known = ['bad_email', 'email_taken', 'password_short', 'password_long', 'password_weak', 'bad_code', 'bad_login', 'bad_password', 'too_many', 'offline', 'not_signed_in', 'social', 'bad_identity', 'provider_down', 'no_email', 'link_other', 'ticket_old', 'wrong_identity', 'mail_off'];
  const p = (social && document.getElementById('socErr')) || document.getElementById('accErr');
  if (!p) { toast(t('acc_' + (known.includes(code) ? code : 'server'))); return; }
  for (const e of document.querySelectorAll('#accForm input')) e.removeAttribute('aria-invalid');
  p.textContent = t('acc_' + (known.includes(code) ? code : 'server'));
  const f = document.getElementById(code === 'bad_password' ? (mode === 'change' ? 'accO' : 'accP') : FIELD[code] || '');
  if (f) { f.setAttribute('aria-invalid', 'true'); f.focus(); }
}

/** Hesaba bağlandı: defter geldi ya da internet gelince gelecek. Hesapta kitap varsa kurulum adımları atlanır. */
function connected(kind) {
  track(kind, { books: S.books.length });
  if (!S.onboarded && S.books.length) { S.onboarded = true; save(); }
  closeSheet();
  if (fromPage) app.go('today'); else app.render();
  mode = 'login'; note = ''; email = ''; ticket = '';
  toast(t(syncInfo().state === 'idle' ? (kind === 'signup' ? 'accCreated' : 'accWelcomeBack') : 'accLater'));
}

/** Telefondaki defter başka bir hesaba ait: ne olacağını kullanıcı seçer. @param again (how) → seçilen yolla bağlanır */
function otherAccount(kind, mail, again) {
  const go = (how) => async () => {
    openSheet(`<h2>${esc(t('account'))}</h2>${loaderHtml(t('accBusy'))}`, { key: 'account' });
    try { connected(await again(how) === true ? 'signup' : kind); } catch (e) { email = mail; show(kind); showError(e.code); }
  };
  const n = syncInfo().pending;
  confirmSheet({
    title: t('accOtherT'), body: `<p class="mute">${esc(t('accOtherB', { e: S.sync.email }))}</p>${n ? `<p style="margin-top:10px"><b>${esc(t('accOtherPending', { n }))}</b></p>` : ''}`,
    ok: t('accOtherClean'), cancel: t('cancel'), danger: true, onOk: go('replace'),
    extra: { label: t('accOtherMerge'), run: go('merge') }
  });
}

/** Google/Apple girişinin sonucu: bağlandı, şifre gerekiyor, başka defter var ya da hata. */
async function social(job) {
  try { connected(await job() ? 'signup' : 'login'); } catch (e) {
    if (e.code === 'cancelled') return;
    if (e.code === 'link_password') { ticket = e.data.ticket; email = e.data.email; show('link'); return; }
    if (e.code === 'other_account') { otherAccount('login', email, e.data.again); return; }
    if (e.code === 'ticket_old') { ticket = ''; show('login'); }
    showError(mode === 'link' && e.code === 'bad_login' ? 'bad_password' : e.code, mode !== 'link');   // e-postayı kendisi yazmadı
  }
}

const JOBS = {
  link: () => social(() => finishSocial(ticket, val('accP'))),
  async signup() { await signUp(email, val('accP')); connected('signup'); },
  async login() { await signIn(email, val('accP')); connected('login'); },
  async forgot() { await forgotPassword(email); show('reset', t('accSent')); },
  async reset() { await resetPassword(email, val('accC'), val('accP')); connected('password_reset'); },
  async change() { await changePassword(val('accO'), val('accP')); closeSheet(); app.render(); toast(t('accChanged')); },
  async delete() { await deleteAccount(val('accP')); accountGone(); }
};
function accountGone() { track('account_deleted'); setAuthMode('signup'); email = ''; app.go('today'); toast(t('accDeleted')); }

register({
  accOpen(el) {
    if (document.getElementById('accE')) email = val('accE').trim();
    else if (!$('#sheet').classList.contains('on')) email = S.sync ? S.sync.email : '';
    show(el.dataset.mode);
  },
  accClose() { closeSheet(); app.render(); },
  accGuest() {
    S.guest = true; track('guest');
    save(); setAuthMode('login'); app.go('today');
  },
  accShow(el) {
    const i = document.getElementById(el.dataset.for), on = i.type === 'password';
    i.type = on ? 'text' : 'password';
    el.setAttribute('aria-pressed', String(on)); el.textContent = t(on ? 'hide' : 'show');
  },
  async accSocial(el) {
    fromPage = stage() === 'auth';
    for (const id of ['accErr', 'socErr']) document.getElementById(id).textContent = '';
    await whileBusy(el, () => social(() => socialSignIn(el.dataset.p)));
  },
  async accDeleteSocial(el) {
    try { await whileBusy(el, () => deleteAccountSocial(el.dataset.p)); accountGone(); } catch (e) { if (e.code !== 'cancelled') showError(e.code); }
  },
  async submit_accForm(form) {
    const btn = form.querySelector('[type=submit]');
    if (btn.disabled) return;
    fromPage = stage() === 'auth';
    if (document.getElementById('accE')) email = val('accE').trim();
    // Boş ya da kısa alan sunucuya sorulmadan söylenir; asıl denetim sunucuda.
    if (document.getElementById('accE') && !/^\S+@\S+\.\S+$/.test(email)) { showError('bad_email'); return; }
    if (['signup', 'reset', 'change'].includes(mode) && [...val('accP')].length < 10) { showError('password_short'); return; }
    if (['login', 'link', 'delete'].includes(mode) && !val('accP')) { showError(mode === 'login' ? 'bad_login' : 'bad_password'); return; }
    document.getElementById('accErr').textContent = '';
    const kind = mode === 'reset' ? 'login' : mode, pass = val('accP');
    document.activeElement?.blur?.();
    try { await whileBusy(btn, JOBS[mode]); } catch (e) {
      if (e.code === 'other_account') { if (mode === 'reset' || form.isConnected) { const mail = email; otherAccount(kind, mail, (how) => (kind === 'signup' ? signUp : signIn)(mail, pass, how)); } } else showError(e.code);
    }
  },
  async accSync(el) {
    await whileBusy(el, () => syncNow());
    paintState(); toast(stateText());
  },
  accLogout() {
    const out = async (wipe) => {
      closeSheet();
      await signOut({ keepIfPending: wipe }).then(() => {
        if (wipe) { reset(); scheduleReminder({ quiet: true }); app.go('today'); } else app.go('today');
        toast(t(wipe ? 'accOutWiped' : 'accOutDone'));
      }, () => { app.render(); toast(t('accOutPending')); });
    };
    confirmSheet({ title: t('accLogoutT'), body: `<p class="mute">${esc(t('accLogoutB'))}</p>`, ok: t('accLogout'), cancel: t('cancel'), onOk: () => out(false),
      extra: { label: t('accLogoutWipe'), run: () => out(true) } });
  }
});
