// Goodreads'ten taşıma (ÜCRETSİZ, geçişin kapısı): 3 adımlı rehber → dosya seç → özet.
// Karşılama ve Kitaplık'taki "Kitap ekle" aynı akışı kullanır (data-act="goodreadsGuide").
import { S, save, uid, track } from '../store.js';
import { t } from '../i18n.js';
import { app, register } from '../app.js';
import { esc, openSheet, closeSheet, ribbonSvg } from '../ui.js';
import { detectImportFile, planGoodreadsImport } from '../lib/goodreads.js';
import { afterImport } from '../offers.js';
import { GOODREADS_EXPORT_URL, FULL } from '../config.js';

export function openGoodreadsGuide() {
  track('goodreads_guide');
  const steps = [
    `<a href="${esc(GOODREADS_EXPORT_URL)}" target="_blank" rel="noopener">${esc(t('grStep1'))} ↗</a>`,
    esc(t('grStep2')),
    `${esc(t('grStep3'))}<div style="margin-top:10px"><label class="btn pri" for="grFile" style="display:inline-flex;align-items:center">${esc(t('grPick'))}</label>
      <input id="grFile" data-change="goodreadsFile" type="file" accept=".csv,text/csv" style="display:none"></div>`
  ];
  openSheet(`<h2>${esc(t('grTitle'))}</h2>
    <p class="mute" style="margin-top:6px">${esc(t('grIntro'))}</p>
    <ol class="steps">${steps.map((s) => `<li>${s}</li>`).join('')}</ol>
    <p id="grErr" class="err" role="alert"></p>
    <button class="btn block" data-act="closeSheet" style="margin-top:14px">${esc(t('close'))}</button>`);
}

/**
 * Dosya metnini Goodreads aktarımı olarak işler.
 * @returns hata metni (yanlış dosya) ya da null (aktarıldı, özet açıldı)
 */
export function runGoodreadsImport(txt) {
  const kind = detectImportFile(txt);
  if (kind === 'backup') return t('grBadJson');
  if (kind === 'broken') return t('grBroken');
  if (kind !== 'goodreads') return t('grBadFile');
  const r = planGoodreadsImport(txt, S.books, uid);
  S.books.push(...r.books);
  track('goodreads_import', { n: r.added, existing: r.existing, skipped: r.skipped });
  save();
  app.render();
  showSummary(r);
  return null;
}

function showSummary(r) {
  const stat = (n, label) => `<div class="stat"><b>${n}</b><span>${esc(label)}</span></div>`;
  openSheet(`<div style="display:flex;justify-content:center;margin:6px 0 10px">${ribbonSvg(36, 48)}</div>
    <h2 style="text-align:center">${esc(t('grDone'))}</h2>
    <p style="text-align:center;margin-top:8px;font-weight:600">${esc(r.added ? t('grAdded', { n: r.added }) : t('grNone'))}</p>
    ${r.existing ? `<p class="mute" style="text-align:center;margin-top:2px">${esc(t('grExisting', { n: r.existing }))}</p>` : ''}
    ${r.skipped ? `<p class="err" style="text-align:center">${esc(t('grSkipped', { n: r.skipped }))}</p>` : ''}
    ${r.added ? `<div class="grid3" style="margin-top:16px">${stat(r.counts.done, t('grRead'))}${stat(r.counts.reading, t('reading'))}${stat(r.counts.tbr, t('tbr'))}</div>` : ''}
    <button class="btn pri block" data-act="goodreadsDone" style="margin-top:18px">${esc(t('ok'))}</button>`,
  { onClose: () => {
    // Karşılamadan geldiyse (özet nasıl kapanırsa kapansın) sıradaki adım: hatırlatma.
    if (!S.onboarded && S.books.length) { S.onbStep = 3; save(); }
    app.render();
  } });
}

register({
  goodreadsGuide() { openGoodreadsGuide(); },
  goodreadsFile(el) {
    const f = el.files[0];
    if (!f) return;
    const rd = new FileReader();
    const fail = (msg) => {
      const e = document.getElementById('grErr');
      if (e) e.textContent = msg;
      el.value = '';   // aynı dosya yeniden seçilebilsin
    };
    rd.onload = () => { const err = runGoodreadsImport(String(rd.result)); if (err) fail(err); };
    rd.onerror = () => fail(t('bad'));
    rd.readAsText(f);
  },
  goodreadsDone() {
    closeSheet();
    if (!S.onboarded) return;   // karşılama sürüyor: yolculuk teklifi son adımdan sonra (welcome.js finish)
    app.go('library');
    // Birden fazla yıllık geçmiş: yolculuk teklifi (en güçlü satış anı), özet kapandıktan sonra.
    const o = FULL && afterImport();
    if (o) setTimeout(() => app.offer(o), 700);
  }
});
