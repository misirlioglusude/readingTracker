// Kart oluşturucu: alıntı / ay özeti / bitirilen kitap. Tasarım seç → önizleme → paylaş.
import { S, save, book, track } from '../store.js';
import { t, locale } from '../i18n.js';
import { app, register } from '../app.js';
import { esc, openSheet, toast, bookColor, icon } from '../ui.js';
import { DESIGNS, drawCard, shareCanvas } from '../share.js';
import { isPremium, signatureShown } from '../premium.js';
import { monthSummary } from '../lib/stats.js';
import { canShow } from '../offers.js';
import { isCancel } from '../native.js';

let state = null;   // { kind, data, design, offer }
let canvas = null;

function cardData() {
  const { kind, data } = state;
  const labels = {
    p: t('p'), pages: S.lang === 'tr' ? 'sayfa' : 'pages', days: S.lang === 'tr' ? 'gün' : 'days', books: S.lang === 'tr' ? 'kitap' : 'books',
    finished: S.lang === 'tr' ? 'Bitirdim' : 'Finished', tagline: t('sigTagline')
  };
  if (kind === 'quote') {
    const b = book(data.bookId), q = b && b.quotes.find((x) => x.id === data.quoteId);
    return { labels, payload: { text: q ? q.text : '', title: b ? b.title : '', author: b ? b.author : '', page: q ? q.page : '' } };
  }
  if (kind === 'month') {
    const s = monthSummary(S, data.year, data.month);
    const h = s.minutes / 60;
    return { labels, payload: {
      label: new Date(data.year, data.month, 1).toLocaleDateString(locale(), { month: 'long', year: 'numeric' }),
      minutesLabel: h >= 1 ? (Math.round(h * 10) / 10).toLocaleString(locale()) : s.minutes,
      minutesUnit: h >= 1 ? (S.lang === 'tr' ? 'saat okuma' : 'hours read') : (S.lang === 'tr' ? 'dakika okuma' : 'minutes read'),
      pages: s.pages, days: s.days, books: s.books.map((b) => ({ title: b.title, color: bookColor(b) }))
    } };
  }
  const b = book(data.bookId);
  return { labels, payload: {
    title: b ? b.title : '', author: b ? b.author : '', color: b ? bookColor(b) : null,
    statsLine: S.lang === 'tr' ? `${data.days} günde · ${data.minutes} dakika` : `${data.days} days · ${data.minutes} minutes`
  } };
}

async function redraw() {
  const { labels, payload } = cardData();
  canvas = await drawCard(state.kind, payload, { design: state.design, signature: signatureShown(), labels });
  const img = document.getElementById('cardImg');
  if (img) img.src = canvas.toDataURL('image/png');
}

function render() {
  const plus = isPremium();
  openSheet(`<h2>${esc(t('shareCard'))}</h2>
    <img id="cardImg" class="cardprev" alt="" style="aspect-ratio:4/5;background:var(--card);margin-top:8px">
    <div class="chips" style="margin-top:14px">${DESIGNS.map((d) => `<button class="chip" data-act="pickDesign" data-d="${d.id}" aria-pressed="${state.design === d.id}"
      style="display:inline-flex;align-items:center;gap:6px"><span style="width:16px;height:16px;border-radius:50%;background:${d.bg};border:2px solid ${d.accent}"></span>${esc(d.id)}${!d.free && !plus ? ' ' + icon.lock : ''}</button>`).join('')}</div>
    <div class="between" style="margin-top:14px;align-items:center;gap:12px">
      <div class="grow"><b>${esc(t('signature'))}</b>${plus ? '' : ` <span class="lock">${icon.lock} ${esc(t('locked'))}</span>`}
        <p class="mute small">${esc(t('signatureSub'))}</p></div>
      <button class="switch${plus ? '' : ' locked'}" role="switch" aria-checked="${signatureShown()}" aria-label="${esc(t('signature'))}" data-act="toggleSignature"><i></i></button>
    </div>
    <div class="row" style="margin-top:16px"><button class="btn pri grow" data-act="shareNow">${icon.share} ${esc(t('shareCard'))}</button>
    <button class="btn" data-act="closeSheet">${esc(t('close'))}</button></div>`);
  redraw();
}

/** @param offer kart açılınca ayrıca gösterilecek teklif (ör. ilk kitap) */
export function openCard(kind, data, offer = null) {
  state = { kind, data, design: S.cardDesign || 'defter', offer };
  if (!isPremium() && !(DESIGNS.find((d) => d.id === state.design) || {}).free) state.design = 'defter';
  render();
}

register({
  pickDesign(el) {
    const d = DESIGNS.find((x) => x.id === el.dataset.d);
    if (!d.free && !isPremium()) { app.offer(state.offer || 'card_design'); return; }
    state.design = d.id; S.cardDesign = d.id; render();
  },
  toggleSignature() {
    // Ücretsizde imza hep açık; anahtar kilitli ve dokununca kart tasarımı teklifi açılır.
    if (!isPremium()) { if (canShow('card_design')) app.offer('card_design'); else toast(t('sigLocked')); return; }
    S.cardSignature = !signatureShown(); save(); render();
  },
  async shareNow() {
    try {
      await shareCanvas(canvas, `sayfa-${state.kind}.png`);
      track('card_shared', { kind: state.kind, design: state.design, signature: signatureShown() });
      if (state.offer && canShow(state.offer)) { const o = state.offer; state.offer = null; setTimeout(() => app.offer(o), 600); }
    } catch (e) { if (!isCancel(e)) toast(t('shareFail')); }
  }
});
