// Ayarlar: Sayfa+ kartı, dil, hedefler, hatırlatma, tema, veriler (elle yedek HER ZAMAN ücretsiz).
import { S, save, replace, reset, track, validateBackup, restoreUndoInfo, undoRestore, backupJson } from '../store.js';
import { t, fmtDate, locale } from '../i18n.js';
import { app, register, actions } from '../app.js';
import { esc, toast, icon, confirmSheet } from '../ui.js';
import { isPremium, devPremium, restore } from '../premium.js';
import { THEMES } from '../themes.js';
import { LocalNotifications, Share, Filesystem, isCancel } from '../native.js';
import { toCSV } from '../lib/csv.js';
import { dkey } from '../lib/dates.js';
import { detectImportFile } from '../lib/goodreads.js';
import { runGoodreadsImport } from './goodreads.js';
import { syncAvailable } from '../sync.js';
import { accountCard } from './account.js';


let dataMsg = null;   // { ok:boolean, text } yedek/geri yükleme sonucu, Verilerin kartında kalır

/** Yedekleme / geri yükleme sonucu: kartta kalıcı satır + kısa bildirim. */
function showDataMsg(ok, text) {
  dataMsg = { ok, text };
  const el = document.getElementById('dataMsg');
  if (el) { el.textContent = text; el.className = ok ? 'okmsg' : 'err'; }
  toast(text);
}

/** Son geri yüklemeden sonra görünür; yeni geri yükleme ya da 'Tüm verileri sil' olana kadar durur. */
function undoHtml() {
  const u = restoreUndoInfo();
  if (!u) return '';
  const when = u.at ? `${fmtDate(u.at)} ${new Date(u.at).toLocaleTimeString(locale(), { hour: '2-digit', minute: '2-digit' })}` : '';
  return `<div class="undo"><button class="btn block" data-act="undoRestore">${esc(t('undoRestore'))}</button>
    <p class="mute small">${esc(when ? t('undoWhen', { w: when }) : t('undoNoDate'))}</p></div>`;
}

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

    <section class="card">
      <b>${esc(t('data'))}</b>
      <p class="mute small" style="margin:4px 0 12px">${esc(t(S.sync ? 'dataNoteSync' : syncAvailable() ? 'dataNoteOpt' : 'dataNote'))}</p>
      <div class="stack">
        <button class="btn block" data-act="exportJson">${esc(t('exportJson'))}</button>
        <button class="btn block" data-act="pickBackup">${esc(t('restoreBackup'))}</button>
        ${undoHtml()}
        <button class="btn block" data-act="exportCsv">${esc(t('exportCsv'))}</button>
        <button class="btn block" data-act="goodreadsGuide">${esc(t('fromGoodreads'))}</button>
      </div>
      <input id="imp" data-change="importFile" type="file" accept=".json,application/json" hidden>
      <p id="dataMsg" role="status" class="${dataMsg ? (dataMsg.ok ? 'okmsg' : 'err') : 'err'}">${dataMsg ? esc(dataMsg.text) : ''}</p>
      ${syncAvailable() ? '' : `<div class="between" style="margin-top:14px;align-items:center"><span>${esc(t('autoBackup'))}</span><span class="soon">${esc(t('soon'))}</span></div>`}
      <textarea id="dump" readonly aria-label="${esc(t('exportJson'))}" style="display:none;margin-top:12px;font-size:13px"></textarea>
      <button class="btn block danger" data-act="reset" style="margin-top:14px">${esc(t('reset'))}</button>
    </section>
    <div class="row" style="justify-content:center"><button class="btn ghost sm" data-act="restore">${esc(t('restore'))}</button></div>
    ${import.meta.env.DEV ? `<div class="row" style="justify-content:center"><button class="btn ghost sm" data-act="devPlus">${esc(t('devPlus'))}</button></div>` : ''}
    <p class="mute small" style="text-align:center">Sayfa ${esc(__APP_VERSION__)}</p>`;
}

/**
 * Telefonda dosya olarak paylaş; tarayıcıda indir. Olmazsa metni kutuda göster (elle kopyalanabilsin).
 * @returns 'shared' | 'downloaded' | 'cancel' | 'shown'
 */
async function exportText(text, name, mime) {
  try {
    const Sh = Share(), F = Filesystem();
    if (Sh && F) {
      const f = await F.writeFile({ path: name, data: text, directory: 'CACHE', encoding: 'utf8' });
      await Sh.share({ files: [f.uri] });
      return 'shared';
    }
    const blob = new Blob([text], { type: mime });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = name; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    return 'downloaded';
  } catch (e) {
    if (isCancel(e)) return 'cancel';   // paylaşım sayfası kapatıldı: ham veriyi ekrana dökme
    const d = document.getElementById('dump');
    if (d) { d.style.display = 'block'; d.value = text; }
    return 'shown';
  }
}

/** Dışa aktarma sonucunu açıkça söyler. */
function exportResult(r, name) {
  if (r === 'downloaded') showDataMsg(true, t('exportDone', { f: name }));
  else if (r === 'shared') showDataMsg(true, t('exportShared'));
  else if (r === 'shown') showDataMsg(false, t('exportFallback'));
}

/**
 * Hatırlatmayı S.remind ile eşitler (iptal + gerekiyorsa yeniden kur). Metin hedefi ve dili içerdiği için
 * hedef/dil/yedek değişince de çağrılır. quiet: arka planda eşitleme, bildirim yok.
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
    await LN.schedule({ notifications: [{ id: 1, title: 'Sayfa', body: t('remBody', { g: S.goalMin }), schedule: { on: { hour, minute }, repeats: true, allowWhileIdle: true } }] });
    if (!quiet) toast(t('remSet'));
  } catch (e) {
    S.remind.on = false; save(); app.render();
    if (!quiet) toast(t('remFail'));
  }
}

/** Yedek dosyasını doğrulayıp geri yükler. Hiçbir hata mevcut veriyi silmez. */
function restoreBackup(txt) {
  let j;
  try { j = JSON.parse(txt); } catch (e) { showDataMsg(false, t('badBackup')); return; }
  if (validateBackup(j)) { showDataMsg(false, t('badBackup')); return; }
  const go = () => {
    try { replace(j); } catch (e) { showDataMsg(false, t('badBackup')); return; }
    track('backup_restored', { n: j.books.length });
    dataMsg = { ok: true, text: t('restoreDone', { n: j.books.length, s: (j.sessions || []).length }) };
    app.render(); toast(dataMsg.text);
    scheduleReminder({ quiet: true });
  };
  // Hesap bağlıyken yedek hesaptakinin yerine geçmez, ona eklenir; değişenler öteki telefonlara da gider.
  if (S.sync) {
    confirmSheet({ title: t('restoreSyncT'), body: `<p class="mute">${esc(t('restoreSync', { a: j.books.length }))}</p>`, ok: t('restoreYes'), cancel: t('cancel'), onOk: go });
    return;
  }
  // Daha az kitaplı bir yedek (ör. yeni telefonda alınmış boş yedek) kitaplığı küçültür: önce sor.
  if (j.books.length < S.books.length) {
    confirmSheet({ title: t('restoreFewerT'), body: `<p class="mute">${esc(t('restoreFewer', { a: j.books.length, b: S.books.length }))}</p>`,
      ok: t('restoreYes'), cancel: t('cancel'), onOk: go });
    return;
  }
  go();
}

const actions_exportJson = () => actions.exportJson();

register({
  noop() {},
  plusFromSettings() { app.openPaywall('settings'); },
  lang(el) { S.lang = el.dataset.l; save(); app.render(); if (S.remind.on) scheduleReminder({ quiet: true }); },
  goal(el) { S.goalMin = Math.max(1, parseInt(el.value, 10) || 20); save(); if (S.remind.on) scheduleReminder({ quiet: true }); },
  yearGoal(el) { S.yearGoal = Math.max(1, parseInt(el.value, 10) || 12); save(); },
  remindTime(el) { S.remind.time = el.value || '21:30'; save(); if (S.remind.on) scheduleReminder(); },
  remind() { S.remind.on = !S.remind.on; save(); app.render(); scheduleReminder(); },
  pickBackup() { document.getElementById('imp').click(); },
  undoRestore() {
    // Önce ne değişeceğini yazan onay; veriye yalnız 'Geri al' onayından sonra dokunulur.
    const u = restoreUndoInfo();
    if (!u) { app.render(); return; }
    const li = (x) => `<li>${esc(x)}</li>`;
    confirmSheet({
      title: t('undoT'),
      body: `<p class="mute">${esc(t('undoLead'))}</p><ul class="dlist">
        ${li(t('undoBack', { b: u.books, s: u.sessions }))}${li(t('undoNow', { b: u.curBooks, s: u.curSessions }))}${S.sync ? '' : li(t('undoLost'))}</ul>
        ${S.sync ? `<p>${esc(t('undoSync'))}</p>` : ''}
        <p class="mute small">${esc(t('undoKeep'))}</p>`,
      ok: t('undoYes'), cancel: t('cancel'),
      onOk: () => {
        if (!undoRestore()) { showDataMsg(false, t('undoFail')); return; }
        track('restore_undone');
        dataMsg = { ok: true, text: t('undoDone', { b: S.books.length, s: S.sessions.length }) };
        app.render(); toast(dataMsg.text);
        scheduleReminder({ quiet: true });
      }
    });
  },
  theme(el) {
    const th = THEMES.find((x) => x.id === el.dataset.th);
    if (!th.free && !isPremium()) { app.offer('theme'); return; }
    S.theme = th.id; save(); app.render();
  },
  async exportJson() {
    track('export', { f: 'json' });
    const name = `sayfa-yedek-${dkey(new Date())}.json`;
    exportResult(await exportText(backupJson(), name, 'application/json'), name);
  },
  exportCsv() {
    track('export', { f: 'csv' });
    const csv = toCSV(['Title', 'Author', 'ISBN', 'Pages', 'Status', 'Page', 'Rating', 'Finished'],
      S.books.map((b) => [b.title, b.author, b.isbn, b.pages, b.status, b.page, b.rating, b.finished ? dkey(b.finished) : '']));
    // BOM: Excel UTF-8'i tanısın, ş/ğ/ı bozulmasın.
    const name = `sayfa-kitaplar-${dkey(new Date())}.csv`;
    exportText('\uFEFF' + csv, name, 'text/csv').then((r) => exportResult(r, name));
  },
  importFile(el) {
    const f = el.files[0];
    if (!f) return;
    const r = new FileReader();
    r.onload = () => {
      el.value = '';
      const txt = String(r.result).replace(/^\uFEFF/, '');
      const kind = detectImportFile(txt);
      if (kind === 'goodreads' || kind === 'broken') {   // yanlış kutuya konsa da Goodreads dosyasını aktar
        const err = runGoodreadsImport(txt);
        if (err) showDataMsg(false, err);
      } else if (txt.trim().startsWith('{')) restoreBackup(txt);
      else showDataMsg(false, t('badBackup'));
    };
    r.onerror = () => { el.value = ''; showDataMsg(false, t('bad')); };
    r.readAsText(f);
  },
  reset() {
    // Ne silineceğini sayılarıyla yazan onay; odak Vazgeç'te. İsteyen önce yedeği indirebilir.
    const nq = S.books.reduce((a, b) => a + (b.quotes || []).length, 0);
    const li = (x) => `<li>${esc(x)}</li>`;
    confirmSheet({
      title: t('resetT'),
      body: `<p class="mute">${esc(t('resetLead'))}</p><ul class="dlist">${li(t('resetBooks', { n: S.books.length }))}${li(t('resetQuotes', { n: nq }))}
        ${li(t('resetSessions', { n: S.sessions.length }))}${li(t('resetStats'))}${li(t('resetPrefs'))}</ul>
        <p class="mute small">${esc(t(S.sync ? 'resetKeepSync' : 'resetKeep'))}</p>`,
      ok: t('resetYes'), cancel: t('cancel'), danger: true,
      extra: { label: t('resetBackupFirst'), run: () => actions_exportJson() },
      onOk: () => { reset(); dataMsg = null; scheduleReminder({ quiet: true }); app.go('today'); toast(t('resetDone')); }   // kurulu hatırlatma da kalkar
    });
  },
  async restore() { toast((await restore()) ? t('restored') : t('notRestored')); app.render(); },
  devPlus() { devPremium(!isPremium()); app.render(); }
});
