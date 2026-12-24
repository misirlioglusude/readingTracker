// Okuyucu: ücretsiz kitaplıktaki bir kitabı uygulamanın içinde okutur. Tam ekran, açık pencerenin üstünde (#reading).
// - Bir seferde bir bölüm çizilir; kalınan yer kitapta durur (b.read = { ch, y }) ve hesapla eşitlenir.
// - Açılınca sayaç (boştaysa) bu kitap için başlar; kapanınca "Bitir" penceresi okunan sayfayla dolu gelir.
// - Seçilen metin tek dokunuşla alıntı olur. Kurallar lib/reader.js (testli).
import { S, save, uid, track, book } from '../store.js';
import { t } from '../i18n.js';
import { app, actions, register } from '../app.js';
import { esc, toast, icon, loaderHtml, closeSheet, sheetOpen } from '../ui.js';
import { loadBook, loadIndex, metaOf } from '../catalog.js';
import { pagesFor, clampPos, chapterSizes, fractionAt, pageAt, scrollRatio, FONT_SIZES, fontIndex, quoteFromSelection } from '../lib/reader.js';
import { startTimer, timerBusy, elapsedMs } from '../lib/timer.js';
import { haptic } from '../native.js';

const el = () => document.getElementById('reading');
export const readingOpen = () => !!el() && !el().hidden;

let cur = null;      // { b (kitaplık kitabı), data (metin), sizes, pos }
let picked = '';     // son geçerli seçim (dokununca seçim kaybolsa da alıntı yazılsın)
let saveTimer = 0;
let clock = 0;

const paraHtml = (p, showAr) => {
  if (typeof p === 'string') return `<p>${esc(p).replace(/\n/g, '<br>')}</p>`;
  const n = Number.isFinite(+p.n) ? +p.n : '';
  const [main, ...rest] = String(p.t || '').split('\n');   // dipnotlar (QuranEnc) ayetin altında küçük
  const notes = rest.join('\n').trim();
  return `<div class="verse">${p.a && showAr ? `<p class="ar" dir="rtl" lang="ar">${esc(p.a)}</p>` : ''}
    <p><span class="vn" aria-label="${esc(t('readerVerse', { n }))}">${n}</span> ${esc(main)}</p>${notes ? `<p class="fn">${esc(notes).replace(/\n/g, '<br>')}</p>` : ''}</div>`;
};

function pageNow() { return cur ? pageAt(cur.sizes, cur.pos, cur.b.pages || 1) : 0; }

function posText() {
  const n = cur.data.ch.length;
  return t('readerPos', { c: cur.pos.ch + 1, n, p: Math.round(fractionAt(cur.sizes, cur.pos) * 100) });
}

function timerText() {
  if (!S.timer.running || S.timer.bookId !== cur.b.id) return '';
  return `${icon.today} ${Math.floor(elapsedMs(S.timer) / 6e4)} ${t('min')}`;
}

/** Bölümü çizer. restore: kalınan orana kaydır (yoksa başa). */
function draw(restore = false) {
  const { data, pos } = cur;
  const c = data.ch[pos.ch];
  const last = pos.ch === data.ch.length - 1;
  const fs = FONT_SIZES[fontIndex(S.readFont)];
  el().innerHTML = `<header class="rbar">
      <button class="iconbtn" data-act="closeReading" aria-label="${esc(t('close'))}">${icon.close}</button>
      <div class="grow rtitle"><b class="one">${esc(cur.b.title)}</b><span class="mute small one">${esc(c.t || '')}</span></div>
      <span class="rclock mute small" id="rclock" aria-live="off">${timerText()}</span>
      <button class="iconbtn" data-act="readerPanel" data-k="font" aria-label="${esc(t('readerFont'))}" aria-expanded="false"><span aria-hidden="true" class="serif" style="font-size:17px">Aa</span></button>
      <button class="iconbtn" data-act="readerPanel" data-k="toc" aria-label="${esc(t('readerChapters'))}" aria-expanded="false"><span aria-hidden="true" style="font-size:20px">≡</span></button>
    </header>
    <div class="rpanel" id="rpanel" hidden></div>
    <article class="rtext" id="rtext" style="--rfs:${fs}px" lang="${esc(cur.meta ? cur.meta.lang : S.lang)}">
      ${c.t ? `<h2 id="readingT">${esc(c.t)}</h2>` : ''}
      ${c.p.map((p) => paraHtml(p, S.readArabic !== false)).join('')}
      ${last ? `<p class="rend serif">${esc(t('readerEnd'))}</p>${licenseHtml()}` : ''}
    </article>
    <nav class="rnav" aria-label="${esc(t('readerChapters'))}">
      <button class="btn sm" data-act="readerGo" data-d="-1" ${pos.ch ? '' : 'disabled'} aria-label="${esc(t('readerPrev'))}">‹</button>
      <span class="mute small" id="rpos">${esc(posText())}</span>
      <button class="btn sm" data-act="readerGo" data-d="1" ${last ? 'disabled' : ''} aria-label="${esc(t('readerNext'))}">›</button>
    </nav>
    <button class="btn ink rquote" id="rquote" data-act="readerQuote" hidden>${icon.pen} ${esc(t('readerQuote'))}</button>`;
  el().setAttribute('aria-label', cur.b.title);
  const r = el();
  if (restore && pos.y > 0) requestAnimationFrame(() => { r.scrollTop = Math.max(0, pos.y * r.scrollHeight - r.clientHeight); });
  else r.scrollTop = 0;
}

function licenseHtml() {
  const m = cur.meta;
  if (!m) return '';
  return `<p class="mute small" style="margin-top:28px">${esc(t('readerLicense'))}: ${esc(t('lic_' + m.license, { from: m.permitFrom || '' }))}</p>`;
}

function panel(k) {
  const p = document.getElementById('rpanel');
  const open = !p.hidden && p.dataset.k === k;
  for (const b of el().querySelectorAll('[data-act=readerPanel]')) b.setAttribute('aria-expanded', String(!open && b.dataset.k === k));
  if (open) { p.hidden = true; p.dataset.k = ''; return; }
  p.dataset.k = k;
  if (k === 'font') {
    const i = fontIndex(S.readFont);
    p.innerHTML = `<div class="row" style="justify-content:center">
      <button class="btn sm" data-act="readerFont" data-d="-1" ${i ? '' : 'disabled'}>A− <span class="sr">${esc(t('readerSmaller'))}</span></button>
      <button class="btn sm" data-act="readerFont" data-d="1" ${i < FONT_SIZES.length - 1 ? '' : 'disabled'}>A+ <span class="sr">${esc(t('readerBigger'))}</span></button>
      ${cur.meta && cur.meta.arabic ? `<button class="btn sm" data-act="readerArabic">${esc(S.readArabic !== false ? t('readerNoAr') : t('readerAr'))}</button>` : ''}</div>`;
  } else {
    p.innerHTML = `<ol class="rtoc">${cur.data.ch.map((c, i) => `<li><button class="${i === cur.pos.ch ? 'on' : ''}" data-act="readerChapter" data-i="${i}"${i === cur.pos.ch ? ' aria-current="true"' : ''}>${esc(c.t || String(i + 1))}</button></li>`).join('')}</ol>`;
    const on = p.querySelector('.on');
    if (on) requestAnimationFrame(() => on.scrollIntoView({ block: 'center' }));
  }
  p.hidden = false;
}

/** Kalınan yeri kitaba yazar (sık değil). */
function remember(now = false) {
  if (!cur) return;
  cur.b.read = { ch: cur.pos.ch, y: Math.round(cur.pos.y * 1000) / 1000, at: Date.now() };
  clearTimeout(saveTimer);
  if (now) save(); else saveTimer = setTimeout(save, 1500);
}

function onScroll() {
  if (!cur) return;
  const r = el();
  cur.pos.y = scrollRatio(r.scrollTop, r.clientHeight, r.scrollHeight);
  const p = document.getElementById('rpos');
  if (p) p.textContent = posText();
  remember();
}

function onSelection() {
  if (!readingOpen()) return;
  const s = window.getSelection();
  const text = s && !s.isCollapsed && document.getElementById('rtext') && document.getElementById('rtext').contains(s.anchorNode) ? quoteFromSelection(s.toString()) : null;
  const btn = document.getElementById('rquote');
  clearTimeout(hideT);
  if (text) { picked = text; if (btn) btn.hidden = false; return; }
  // Telefonda düğmeye dokununca seçim önce kalkar: düğme hemen kaybolmasın, dokunuş yerine ulaşsın.
  hideT = setTimeout(() => { picked = ''; if (btn && btn.isConnected) btn.hidden = true; }, 600);
}
let hideT = 0;

/** Kitaplıktaki (ücretsiz kitaplıktan eklenmiş) kitabı açar. */
export async function openReader(bookId, { autoTimer = true } = {}) {
  const b = book(bookId);
  if (!b || !b.catalogId) return;
  const r = el();
  r.hidden = false;
  r.innerHTML = `<div style="padding-top:30vh">${loaderHtml(t('bookOpening'))}</div>`;
  r.focus();
  let data;
  try { await loadIndex(); data = await loadBook(b.catalogId); } catch (e) {
    r.hidden = true; r.innerHTML = ''; toast(t('freeLoadErr')); return;
  }
  if (r.hidden) return;   // yüklenirken kapatıldı
  const meta = metaOf(b.catalogId);
  cur = { b, data, meta, sizes: chapterSizes(data), pos: clampPos(b.read, data.ch.length) };
  // Sayfa sayısı hesaptan gelir; kitap bilgisi elle değiştirildiyse ona dokunma.
  if (!b.pages) b.pages = pagesFor(meta ? meta.chars : 0);
  draw(true);
  // Sayaç boştaysa ya da bu kitapta duraklatılmışsa okumayla başlar; başka kitabın süresine dokunulmaz.
  if (autoTimer && (!timerBusy(S.timer) || (S.timer.bookId === b.id && !S.timer.running))) {
    S.current = b.id;
    S.timer = startTimer(S.timer, b.id);
    track('timer_start', { via: 'reader' });
    toast(t('tStarted'));
  }
  track('reader_open', { cat: b.catalogCat || '' });
  save();
  clearInterval(clock);
  clock = setInterval(() => { const c = document.getElementById('rclock'); if (c && cur) c.innerHTML = timerText(); }, 15000);
}

/** Okuyucuyu kapatır. Sayaç bu kitap için çalışıyorsa "Bitir" penceresi okunan sayfayla açılır. */
export function closeReading() {
  if (!cur) { el().hidden = true; return; }
  remember(true);
  const b = cur.b, page = pageNow();
  cur = null; picked = '';
  clearInterval(clock);
  el().hidden = true; el().innerHTML = '';
  if (S.timer.running && S.timer.bookId === b.id) {
    app.render();
    actions.stop();
    const sp = document.getElementById('spg');
    if (sp && page > (+sp.value || 0)) sp.value = String(Math.min(page, b.pages || page));
    return;
  }
  // Sayaç başka kitaptaysa okunan sayfa yine kitaba yazılır (oturum olmadan); kitabı bitirmek kullanıcının kararı.
  if (page > b.page && page < (b.pages || Infinity)) { b.page = page; if (b.status === 'tbr') b.status = 'reading'; save(); }
  app.render();
}

if (typeof document !== 'undefined') {
  document.addEventListener('selectionchange', onSelection);
  document.addEventListener('scroll', (e) => { if (e.target && e.target.id === 'reading') onScroll(); }, true);
}

register({
  closeReading() { closeReading(); },
  readerPanel(b) { panel(b.dataset.k); },
  readerGo(b) {
    const n = cur.pos.ch + +b.dataset.d;
    if (n < 0 || n >= cur.data.ch.length) return;
    cur.pos = { ch: n, y: 0 }; draw(); remember(); el().focus();
  },
  readerChapter(b) { cur.pos = { ch: +b.dataset.i, y: 0 }; draw(); remember(); },
  readerFont(b) {
    S.readFont = fontIndex(fontIndex(S.readFont) + +b.dataset.d); save();
    const y = cur.pos.y; draw(); cur.pos.y = y;
    const r = el(); r.scrollTop = Math.max(0, y * r.scrollHeight - r.clientHeight);
    panel('font');
  },
  readerArabic() { S.readArabic = S.readArabic === false; save(); draw(true); panel('font'); },
  readerQuote() {
    const text = picked || quoteFromSelection(String(window.getSelection() || ''));
    if (!cur || !text) return;
    cur.b.quotes.unshift({ id: uid(), text, page: String(pageNow() || ''), at: Date.now() });
    track('quote_added', { via: 'reader' });
    save(); haptic();
    picked = ''; clearTimeout(hideT);
    try { window.getSelection().removeAllRanges(); } catch (e) { /* */ }
    document.getElementById('rquote').hidden = true;
    toast(t('readerQuoted'));
  },
  readBook(b) { if (sheetOpen()) closeSheet(); openReader(b.dataset.id); }
});
