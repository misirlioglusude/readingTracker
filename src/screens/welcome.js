// Karşılama: açık kitap illüstrasyonu, günlük hedef seçimi, Goodreads aktarımı.
// Sonunda zorunlu premium ekranı YOK (alışkanlık önce); ilk teklif 7. günde gelir.
import { S, save, track } from '../store.js';
import { t } from '../i18n.js';
import { app, register } from '../app.js';
import { esc } from '../ui.js';
import './goodreads.js';   // "Goodreads'ten içe aktar" rehberi (data-act="goodreadsGuide")

const ART = `<svg viewBox="0 0 300 230" width="100%" style="max-width:280px;max-height:26vh" aria-hidden="true">
  <ellipse cx="150" cy="212" rx="128" ry="12" fill="var(--line)"/>
  <path d="M150 52C112 36 62 34 22 44v152c40-10 90-8 128 8z" fill="var(--card)" stroke="var(--line2)" stroke-width="2"/>
  <path d="M150 52c38-16 88-18 128-8v152c-40-10-90-8-128 8z" fill="var(--card)" stroke="var(--line2)" stroke-width="2"/>
  <path d="M150 52v152" stroke="var(--line2)" stroke-width="2"/>
  <g stroke="var(--line)" stroke-width="3" stroke-linecap="round" fill="none">
    <path d="M42 72c30-6 62-6 90 2M42 92c30-6 62-6 90 2M42 112c30-6 62-6 90 2M42 132c30-6 62-6 90 2M42 152c30-6 54-6 74 0"/>
    <path d="M168 74c28-8 60-8 90-2M168 114c28-8 60-8 90-2M168 134c28-8 60-8 90-2M168 154c28-8 60-8 90-2"/></g>
  <path d="M166 86c30-6 62-6 94 0v14c-32-6-64-6-94 0z" fill="var(--hl)"/>
  <path d="M168 93c28-7 60-7 90-1" stroke="var(--mute)" stroke-width="3" stroke-linecap="round" fill="none" opacity=".6"/>
  <path d="M200 40h22v188l-11-10-11 10z" fill="var(--accent)"/></svg>`;

let goal = 20;

export function view() {
  return `<div style="display:flex;flex-direction:column;align-items:center;text-align:center;gap:12px;padding-top:12px">
    ${ART}
    <h1 class="h1" style="font-size:clamp(32px, 10vw, 40px);margin-top:8px">${esc(t('welcomeTitle'))}</h1>
    <p class="mute" style="max-width:34ch">${esc(t('welcomeBody'))}</p>
    <p style="font-weight:600;margin-top:18px">${esc(t('welcomeGoal'))}</p>
    <div class="grid2" style="grid-template-columns:repeat(4,minmax(0,1fr));width:100%">
      ${[10, 20, 30, 45].map((v) => `<button class="btn ${v === goal ? 'sel' : ''}" data-act="pickGoal" data-v="${v}" aria-pressed="${v === goal}" style="min-height:58px;display:flex;flex-direction:column;align-items:center;justify-content:center;line-height:1.1">
        <span style="font-size:18px">${v}</span><span class="small" style="font-weight:500;opacity:.8">${esc(t('minutesShort'))}</span></button>`).join('')}
    </div>
    <p class="mute small">${esc(t('welcomeLater'))}</p>
    <button class="btn pri block" data-act="begin" style="margin-top:18px;min-height:56px;font-size:17px">${esc(t('begin'))}</button>
    <button class="btn ghost" data-act="goodreadsGuide">${esc(t('welcomeGoodreads'))}</button>
  </div>`;
}

register({
  // Seçilen hedef hemen duruma yazılır: kullanıcı Başla yerine Goodreads aktarımıyla girerse de kaybolmasın.
  pickGoal(el) { goal = +el.dataset.v; S.goalMin = goal; app.render(); },
  begin() {
    S.goalMin = goal; S.onboarded = true; S.installedAt = S.installedAt || Date.now();
    track('onboarded', { goal });
    save(); app.go('today');
    if (!S.books.length) setTimeout(() => app.openAdd(), 300);
  }
});
