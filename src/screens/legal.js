// Gizlilik ve kullanım koşulları: tam ekran okuma sayfası. Açık pencerenin ÜSTÜNDE açılır; kapanınca pencere (ör. yarım
// doldurulmuş kayıt formu, Sayfa+ ekranı) olduğu gibi durur.
import { S } from '../store.js';
import { t, fmtDate } from '../i18n.js';
import { register } from '../app.js';
import { esc, icon } from '../ui.js';
import { fromKey } from '../lib/dates.js';
import { PUBLISHER } from '../config.js';
import { LEGAL, UPDATED } from '../legal-text.js';

const el = () => document.getElementById('reader');
export const readerOpen = () => !!el() && !el().hidden;
let from = null;

export function closeReader() {
  el().hidden = true; el().innerHTML = '';
  if (from && from.isConnected) from.focus();
  from = null;
}

/** @param support Ayarlar'da destek adresi de görünür (adres config'te varsa) */
export const legalLinks = (support = true) => `<div class="row legal" style="justify-content:center">
  <button type="button" class="btn ghost sm" data-act="legal" data-k="privacy">${esc(t('privacy'))}</button>
  <button type="button" class="btn ghost sm" data-act="legal" data-k="terms">${esc(t('terms'))}</button>
  ${support && PUBLISHER.email ? `<a class="btn ghost sm" href="mailto:${esc(PUBLISHER.email)}?subject=Sayfa">${esc(t('support'))}</a>` : ''}</div>`;

register({
  legal(b) {
    const k = b.dataset.k === 'terms' ? 'terms' : 'privacy';
    from = b;
    const who = [PUBLISHER.name, PUBLISHER.email].filter(Boolean).join(' · ');
    el().innerHTML = `<div class="sheetbar"><button class="iconbtn" data-act="closeReader" aria-label="${esc(t('close'))}">${icon.close}</button></div>
      <h1 class="h1" id="readerT">${esc(t(k))}</h1><p class="mute small">${esc(t('legalUpdated', { d: fmtDate(fromKey(UPDATED)) }))}</p>
      ${LEGAL[S.lang][k].map(([h, ps]) => `<h2>${esc(h)}</h2>${ps.map((p) => `<p>${esc(p)}</p>`).join('')}`).join('')}
      ${who ? `<h2>${esc(t('support'))}</h2><p>${esc(who)}</p>` : ''}`;
    el().setAttribute('aria-labelledby', 'readerT');
    el().hidden = false; el().scrollTop = 0; el().focus();
  },
  closeReader() { closeReader(); }
});
