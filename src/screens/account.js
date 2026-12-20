// Hesap (isteğe bağlı): açılıştaki giriş/kayıt sayfası, Ayarlar'daki kart, hesap aç / giriş / şifre / hesabı sil pencereleri. Ağ ve kurallar src/sync.js.
// VITE_API_URL yoksa bu dosyanın hiçbir parçası ekranda görünmez.
import { S, save, reset, track } from '../store.js';
import { t, fmtDate, locale } from '../i18n.js';
import { app, register } from '../app.js';
import { $, esc, icon, toast, openSheet, closeSheet, confirmSheet, whileBusy, loaderHtml } from '../ui.js';
import { syncAvailable, syncInfo, syncNow, signIn, signUp, signOut, forgotPassword, resetPassword, changePassword, deleteAccount } from '../sync.js';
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
        <button class="btn block" data-act="accOpen" data-mode="change">${esc(t('accChange'))}</button>
        <button class="btn block" data-act="accLogout">${esc(t('accLogout'))}</button>
        <button class="btn block danger" data-act="accOpen" data-mode="delete">${esc(t('accDelete'))}</button>`
    : `<button class="btn ink block" data-act="accOpen" data-mode="login">${esc(t('accLogin'))}</button>`}</div></section>`;
}

/* ---------- pencere ---------- */
let mode = 'signup', email = '', note = '';
let fromPage = false;   // form giriş sayfasından mı gönderildi (bağlanınca Bugün açılır)

const emailField = () => `<label class="f" for="accE">${esc(t('email'))}</label><input id="accE" name="email" type="email" inputmode="email" autocomplete="username" autocapitalize="none" autocorrect="off" spellcheck="false" maxlength="254" value="${esc(email)}">`;
const passField = (id, label, auto, hint = '') => `<label class="f" for="${id}">${esc(t(label))}</label>
  <div class="passbox"><input id="${id}" name="${id}" type="password" autocomplete="${auto}" autocapitalize="none" autocorrect="off" spellcheck="false" maxlength="200"${hint ? ` aria-describedby="${id}H"` : ''}>
  <button type="button" data-act="accShow" data-for="${id}" aria-pressed="false" aria-label="${esc(t('showPass'))}">${esc(t('show'))}</button></div>${hint ? `<p class="mute small" id="${id}H" style="margin-top:6px">${esc(t(hint))}</p>` : ''}`;
const link = (m, label) => `<button type="button" class="btn ghost block" data-act="accOpen" data-mode="${m}">${esc(t(label))}</button>`;

const FORMS = {
  signup: () => ['accSignup', 'accSignupLead', emailField() + passField('accP', 'password', 'new-password', 'passHint') + `<p class="mute small" style="margin-top:12px">${esc(t('accLegal'))}</p>${legalLinks(false)}`, 'accSignup', link('login', 'accHave')],
  login: () => ['accLogin', 'accLoginLead', emailField() + passField('accP', 'password', 'current-password'), 'accLogin', link('forgot', 'accForgot') + link('signup', 'accNone')],
  forgot: () => ['accForgotT', 'accForgotLead', emailField(), 'accSendCode', link('reset', 'accHaveCode')],
  reset: () => ['accResetT', 'accResetLead', emailField() + `<label class="f" for="accC">${esc(t('code'))}</label><input id="accC" name="code" autocomplete="one-time-code" autocapitalize="characters" autocorrect="off" spellcheck="false" maxlength="40" placeholder="ABCD-EFGH-JKMN">`
    + passField('accP', 'newPass', 'new-password', 'passHint'), 'accResetOk', link('forgot', 'accResend')],
  change: () => ['accChange', 'accChangeLead', passField('accO', 'oldPass', 'current-password') + passField('accP', 'newPass', 'new-password', 'passHint'), 'save', ''],
  delete: () => ['accDeleteT', 'accDeleteLead', passField('accP', 'password', 'current-password'), 'accDeleteOk', '']
};

/* ---------- giriş / kayıt sayfası (tanıtımdan sonra, çıkıştan sonra) ---------- */
export const authMode = () => mode;
export function setAuthMode(m) { mode = m; note = ''; }
/** Aynı sayfa açıkken yeniden çizilmez: yazılmış e-posta ve şifre, uygulama öne gelince silinmesin. */
export const authKey = () => `${S.lang}|${mode}|${note}`;

export function authView() {
  if (!['signup', 'login', 'forgot', 'reset'].includes(mode)) mode = 'login';
  if (!email && S.sync) email = S.sync.email;
  const [title, lead, fields, ok, links] = FORMS[mode]();
  const main = mode === 'signup' || mode === 'login';
  return `<div class="onb" id="authPage" data-k="${esc(authKey())}">
    ${main ? `<h1 class="h1" tabindex="-1">${esc(t(mode === 'signup' ? 'authT' : 'authLoginT'))}</h1>
      <div class="chips seg two" role="group" aria-label="${esc(t('account'))}">${[['signup', 'accSignup'], ['login', 'accLogin']].map(([m, k]) => `<button class="chip" data-act="accOpen" data-mode="${m}" aria-pressed="${mode === m}">${esc(t(k))}</button>`).join('')}</div>`
    : `<div class="onbtop"><button class="iconbtn" data-act="accOpen" data-mode="login" aria-label="${esc(t('onbBack'))}">${icon.back}</button></div><h1 class="h1" tabindex="-1">${esc(t(title))}</h1>`}
    <p class="mute">${esc(note || t(S.books.length || !main ? lead : mode === 'signup' ? 'authSignupLead' : 'authLoginLead'))}</p>
    <form id="accForm" novalidate>${fields}<p class="err" id="accErr" role="alert"></p>
      <button class="btn pri block" type="submit" style="margin-top:16px">${esc(t(ok))}</button></form>
    ${main ? (mode === 'login' ? link('forgot', 'accForgot') : '') : links}
    <div class="onbend authfree"><button class="btn block" data-act="accGuest">${esc(t('authGuest'))}</button>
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
      <button class="btn ${m === 'delete' ? 'danger' : 'pri'} block" type="submit" style="margin-top:16px">${esc(t(ok))}</button></form>${links}`, { key: 'account' });
}

const val = (id) => (document.getElementById(id) || { value: '' }).value;
const FIELD = { bad_email: 'accE', email_taken: 'accE', password_weak: 'accP', password_short: 'accP', password_long: 'accP', bad_code: 'accC', bad_login: 'accP', bad_password: null };
function showError(code) {
  const known = ['bad_email', 'email_taken', 'password_short', 'password_long', 'password_weak', 'bad_code', 'bad_login', 'bad_password', 'too_many', 'offline', 'not_signed_in'];
  const p = document.getElementById('accErr');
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
  mode = 'login'; note = ''; email = '';
  toast(t(syncInfo().state === 'idle' ? (kind === 'signup' ? 'accCreated' : 'accWelcomeBack') : 'accLater'));
}

/** Telefondaki defter başka bir hesaba ait: ne olacağını kullanıcı seçer. */
function otherAccount(kind, mail, pass) {
  const go = (how) => async () => {
    openSheet(`<h2>${esc(t('account'))}</h2>${loaderHtml(t('accBusy'))}`, { key: 'account' });
    try { await (kind === 'signup' ? signUp : signIn)(mail, pass, how); connected(kind); } catch (e) { email = mail; show(kind); showError(e.code); }
  };
  const n = syncInfo().pending;
  confirmSheet({
    title: t('accOtherT'), body: `<p class="mute">${esc(t('accOtherB', { e: S.sync.email }))}</p>${n ? `<p style="margin-top:10px"><b>${esc(t('accOtherPending', { n }))}</b></p>` : ''}`,
    ok: t('accOtherClean'), cancel: t('cancel'), danger: true, onOk: go('replace'),
    extra: { label: t('accOtherMerge'), run: go('merge') }
  });
}

const JOBS = {
  async signup() { await signUp(email, val('accP')); connected('signup'); },
  async login() { await signIn(email, val('accP')); connected('login'); },
  async forgot() { await forgotPassword(email); show('reset', t('accSent')); },
  async reset() { await resetPassword(email, val('accC'), val('accP')); connected('password_reset'); },
  async change() { await changePassword(val('accO'), val('accP')); closeSheet(); app.render(); toast(t('accChanged')); },
  async delete() { await deleteAccount(val('accP')); track('account_deleted'); setAuthMode('signup'); email = ''; app.go('today'); toast(t('accDeleted')); }
};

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
  async submit_accForm(form) {
    const btn = form.querySelector('[type=submit]');
    if (btn.disabled) return;
    fromPage = stage() === 'auth';
    if (document.getElementById('accE')) email = val('accE').trim();
    // Boş ya da kısa alan sunucuya sorulmadan söylenir; asıl denetim sunucuda.
    if (document.getElementById('accE') && !/^\S+@\S+\.\S+$/.test(email)) { showError('bad_email'); return; }
    if (['signup', 'reset', 'change'].includes(mode) && [...val('accP')].length < 10) { showError('password_short'); return; }
    if ((mode === 'login' || mode === 'delete') && !val('accP')) { showError(mode === 'login' ? 'bad_login' : 'bad_password'); return; }
    document.getElementById('accErr').textContent = '';
    const kind = mode === 'reset' ? 'login' : mode, pass = val('accP');
    document.activeElement?.blur?.();
    try { await whileBusy(btn, JOBS[mode]); } catch (e) {
      if (e.code === 'other_account') { if (mode === 'reset' || form.isConnected) otherAccount(kind, email, pass); } else showError(e.code);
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
