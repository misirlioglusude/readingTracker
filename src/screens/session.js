// Kayıtlı bir okuma oturumunu düzeltme ya da silme. Kitap sayfasındaki ve takvim günündeki satırlardan açılır.
import { S, save, book, track } from '../store.js';
import { t } from '../i18n.js';
import { app, register } from '../app.js';
import { esc, openSheet, closeSheet, toast } from '../ui.js';
import { dkey } from '../lib/dates.js';
import { checkMinutes, checkDate, checkPage, checkRange } from '../lib/validate.js';
import { editSession } from '../lib/sessions.js';
import { markDeleted } from '../lib/sync.js';
import { refreshReminder } from './settings.js';

let cur = null, back = null;   // back: kaydedince / vazgeçince dönülecek pencere

const num = (id, label, v, extra = '') => `<div><label class="f" for="${id}">${esc(t(label))}</label><input id="${id}" type="number" inputmode="numeric" min="0" value="${v}"${extra}></div>`;

export function sheetSession(id, goBack) {
  const s = S.sessions.find((x) => x.id === id);
  if (!s) return;
  cur = id; back = goBack;
  const b = book(s.bookId), today = dkey(new Date());
  openSheet(`<h2>${esc(t('sessionEdit'))}</h2><p class="mute">${esc(b ? b.title : s.bookTitle || t('deletedBook'))}</p>
    <div class="grid2">${num('em', 'minutes', s.min, ' max="1440"')}
      <div><label class="f" for="ed">${esc(t('date'))}</label><input id="ed" type="date" value="${dkey(s.start)}" max="${today}"></div></div>
    <div class="grid2">${num('ef', 'pageFrom', s.from || 0)}${num('et', 'pageTo', s.to || 0)}</div>
    <p id="eErr" class="err" role="alert"></p>
    <button class="btn pri block" data-act="saveEditSession" style="margin-top:16px">${esc(t('save'))}</button>
    <div class="grid2" style="margin-top:8px"><button class="btn" data-act="cancelEditSession">${esc(t('cancel'))}</button>
      <button class="btn danger" data-act="delSession">${esc(t('sessionDel'))}</button></div>`);
}

const leave = () => { const b = back; back = null; if (b) b(); else closeSheet(); };

register({
  saveEditSession() {
    const s = S.sessions.find((x) => x.id === cur);
    if (!s) { leave(); return; }
    const val = (id) => document.getElementById(id).value;
    const pages = (book(s.bookId) || {}).pages || 0;
    const v = { em: checkMinutes(val('em')), ed: checkDate(val('ed')), ef: checkPage(val('ef') || '0', pages), et: checkPage(val('et') || '0', pages) };
    if (!v.ef.error && !v.et.error) v.et = { ...v.et, ...checkRange(v.ef.value, v.et.value) };
    const bad = Object.keys(v).find((k) => v[k].error);
    for (const k in v) document.getElementById(k).toggleAttribute('aria-invalid', false);
    document.getElementById('eErr').textContent = bad ? t(v[bad].error, v[bad].vars) : '';
    if (bad) { const e = document.getElementById(bad); e.setAttribute('aria-invalid', 'true'); e.focus(); return; }
    editSession(s, { min: v.em.value, dateKey: v.ed.value, from: v.ef.value, to: v.et.value });
    track('session_edited');
    save(); app.render(); leave(); refreshReminder(); toast(t('saved'));
  },
  cancelEditSession() { leave(); },
  delSession() {
    const i = S.sessions.findIndex((x) => x.id === cur);
    if (i < 0) { leave(); return; }
    const [s] = S.sessions.splice(i, 1);
    markDeleted(S, 'session', s.id);
    track('session_deleted');
    save(); app.render(); leave(); refreshReminder();
    toast(t('sessionDeleted'), { label: t('undo'), run: () => {
      if (S.sessions.some((x) => x.id === s.id)) return;
      S.sessions.push(s);   // kayıtta eşitleme silmeyi kendiliğinden geri alır (noteChanges)
      save(); app.render(); refreshReminder(); app.refreshSheet();
    } });
  }
});
