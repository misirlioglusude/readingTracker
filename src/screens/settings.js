// Ayarlar: Sayfa+ kartı, dil, hedefler, hatırlatma, tema, veriler (elle yedek HER ZAMAN ücretsiz).
import { S, save, replace, reset, track, validateBackup } from '../store.js';
import { t } from '../i18n.js';
import { app, register } from '../app.js';
import { esc, toast, icon } from '../ui.js';
import { isPremium, devPremium, restore } from '../premium.js';
import { THEMES } from '../themes.js';
import { LocalNotifications, Share, Filesystem, isCancel } from '../native.js';
import { toCSV } from '../lib/csv.js';
import { dkey } from '../lib/dates.js';
import { detectImportFile } from '../lib/goodreads.js';
import { runGoodreadsImport } from './goodreads.js';

let resetArm = false;

export function view() {
  const plus = isPremium();
  return `<h1 class="h1">${esc(t('settings'))}</h1>
    <button class="linkcard" data-act="${plus ? 'noop' : 'plusFromSettings'}">
      <svg width="26" height="34" viewBox="0 0 30 40" aria-hidden="true"><path d="M2 1h26v38l-13-9-13 9z" fill="var(--accent)"/></svg>
      <div class="grow"><p class="serif" style="font-size:18px">${esc(plus ? t('youArePlus') : t('plus'))}</p><p class="sub">${esc(plus ? t('f_freeze') : t('plusLine'))}</p></div>${plus ? '' : icon.chev}
    </button>

    <section class="card">
      <div class="between" style="align-items:center"><b>${esc(t('lang'))}</b>
        <div class="chips">${[['tr', 'Türkçe'], ['en', 'English']].map(([k, l]) => `<button class="chip" data-act="lang" data-l="${k}" aria-pressed="${S.lang === k}">${l}</button>`).join('')}</div></div>
      <label class="f" for="gm">${esc(t('dailyGoal'))}</label><input id="gm" data-change="goal" type="number" inputmode="numeric" min="1" max="600" value="${S.goalMin}">
      <label class="f" for="yg">${esc(t('yearGoal'))}</label><input id="yg" data-change="yearGoal" type="number" inputmode="numeric" min="1" max="1000" value="${S.yearGoal}">
    </section>

    <section class="card">
      <div class="between" style="align-items:center;gap:10px"><b class="grow">${esc(t('reminder'))}</b>
        <input id="rt" data-change="remindTime" type="time" value="${esc(S.remind.time)}" style="width:auto">
        <button class="btn sm ${S.remind.on ? 'ink' : ''}" data-act="remind" aria-pressed="${S.remind.on}">${S.remind.on ? icon.check : icon.plus}</button></div>
      ${LocalNotifications() ? '' : `<p class="mute small" style="margin-top:8px">${esc(t('remNative'))}</p>`}
    </section>

    <section class="card">
      <b>${esc(t('theme'))}</b>
      <div class="themes" style="margin-top:10px">${THEMES.map((th) => `<button data-act="theme" data-th="${th.id}" aria-pressed="${S.theme === th.id}" aria-label="${th.id}"
        style="background:linear-gradient(135deg, ${th.swatch[0]} 55%, ${th.swatch[1]} 55%)">${!th.free && !plus ? `<span class="lock">${icon.lock}</span>` : ''}</button>`).join('')}</div>
    </section>

    <section class="card">
      <b>${esc(t('data'))}</b>
      <p class="mute small" style="margin:4px 0 12px">${esc(t('dataNote'))}</p>
      <div class="row"><button class="btn" data-act="exportJson">${esc(t('exportJson'))}</button><button class="btn" data-act="exportCsv">${esc(t('exportCsv'))}</button></div>
      <button class="btn block" data-act="goodreadsGuide" style="margin-top:10px">${esc(t('fromGoodreads'))}</button>
      <label class="f" for="imp">${esc(t('importBackup'))}</label><input id="imp" data-change="importFile" type="file" accept=".json,application/json">
      <div class="between" style="margin-top:14px;align-items:center"><span>${esc(t('autoBackup'))}</span>${plus ? `<span class="mute small">${S.lang === 'tr' ? 'yakında' : 'soon'}</span>` : `<button class="btn ghost sm lock" data-act="plusFromSettings">${icon.lock} ${esc(t('locked'))}</button>`}</div>
      <textarea id="dump" readonly style="display:none;margin-top:12px;font-size:13px"></textarea>
      <button class="btn" data-act="reset" style="margin-top:14px;color:var(--accent)">${esc(resetArm ? t('sure') : t('reset'))}</button>
    </section>
    <div class="row" style="justify-content:center"><button class="btn ghost sm" data-act="restore">${esc(t('restore'))}</button></div>
    ${import.meta.env.DEV ? `<div class="row" style="justify-content:center"><button class="btn ghost sm" data-act="devPlus">${esc(t('devPlus'))}</button></div>` : ''}
    <p class="mute small" style="text-align:center">Sayfa ${esc(__APP_VERSION__)}</p>`;
}

async function exportText(text, name, mime) {
  // Telefonda dosya olarak paylaş; tarayıcıda indir. Olmazsa kutuda göster.
  try {
    const Sh = Share(), F = Filesystem();
    if (Sh && F) {
      const f = await F.writeFile({ path: name, data: text, directory: 'CACHE', encoding: 'utf8' });
      await Sh.share({ files: [f.uri] });
      return;
    }
    const blob = new Blob([text], { type: mime });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = name; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  } catch (e) {
    if (isCancel(e)) return;   // paylaşım sayfası kapatıldı: ham veriyi ekrana dökme
    const d = document.getElementById('dump');
    d.style.display = 'block'; d.value = text;
  }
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
  try { j = JSON.parse(txt); } catch (e) { toast(t('badBackup')); return; }
  if (validateBackup(j)) { toast(t('badBackup')); return; }
  // Daha az kitaplı bir yedek (ör. yeni telefonda alınmış boş yedek) kitaplığı küçültür: önce sor.
  if (j.books.length < S.books.length && !window.confirm(t('restoreFewer', { a: j.books.length, b: S.books.length }))) return;
  try { replace(j); } catch (e) { toast(t('badBackup')); return; }
  track('backup_restored', { n: j.books.length });
  app.render(); toast(t('imported', { n: j.books.length }));
  scheduleReminder({ quiet: true });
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
  exportJson() { track('export', { f: 'json' }); exportText(JSON.stringify(S, null, 1), `sayfa-yedek-${dkey(new Date())}.json`, 'application/json'); },
  exportCsv() {
    track('export', { f: 'csv' });
    const csv = toCSV(['Title', 'Author', 'ISBN', 'Pages', 'Status', 'Page', 'Rating', 'Finished'],
      S.books.map((b) => [b.title, b.author, b.isbn, b.pages, b.status, b.page, b.rating, b.finished ? dkey(b.finished) : '']));
    // BOM: Excel UTF-8'i tanısın, ş/ğ/ı bozulmasın.
    exportText('\uFEFF' + csv, `sayfa-kitaplar-${dkey(new Date())}.csv`, 'text/csv');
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
        if (err) toast(err);
      } else if (txt.trim().startsWith('{')) restoreBackup(txt);
      else toast(t('badBackup'));
    };
    r.onerror = () => { el.value = ''; toast(t('bad')); };
    r.readAsText(f);
  },
  reset() {
    if (!resetArm) { resetArm = true; app.render(); return; }
    resetArm = false; reset(); scheduleReminder({ quiet: true }); app.go('today');   // kurulu hatırlatma da kalkar
  },
  async restore() { toast((await restore()) ? t('restored') : t('notRestored')); app.render(); },
  devPlus() { devPremium(!isPremium()); app.render(); }
});
