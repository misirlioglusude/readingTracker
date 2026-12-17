// Kitap detayı: ilerleme, durum, puan, alıntılar (yaz ya da sayfadan tara), 3 soruluk özet, oturumlar.
import { S, save, uid, book, track } from '../store.js';
import { t, fmtDate } from '../i18n.js';
import { app, register } from '../app.js';
import { esc, coverHtml, openSheet, closeSheet, toast, icon } from '../ui.js';
import { etaDays } from '../lib/stats.js';
import { setPage, finishBook, resetTimer } from './today.js';
import { scansLeft, recordScan } from '../premium.js';
import { scanAvailable, scanPage, joinLines } from '../scan.js';
import { canShow } from '../offers.js';
import { isCancel } from '../native.js';
import { dkey } from '../lib/dates.js';
import { editQuote } from '../lib/quotes.js';
import { timerMinutesFor, manualSession } from '../lib/sessions.js';

let current = null;
let delArm = false;
let scanned = [];
let editing = null;   // düzenlenen alıntının id'si

export function sheetBook(id) {
  const b = book(id);
  if (!b) return;
  if (current !== id) editing = null;
  current = id;
  const ss = S.sessions.filter((s) => s.bookId === id).sort((a, c) => c.start - a.start);
  const tot = ss.reduce((a, s) => a + s.min, 0);
  const eta = etaDays(b, S.sessions);
  const left = scansLeft();
  const pct = b.pages ? Math.min(100, Math.round((b.page / b.pages) * 100)) : 0;
  const r = b.reflection || {};
  const tmin = timerMinutesFor(S.timer, id);   // sayaçta bu kitap için süre varsa dakika alanına gelir

  openSheet(`
    <div class="row" style="align-items:flex-end;flex-wrap:nowrap;gap:16px">${coverHtml(b, true)}
      <div class="grow"><h2>${esc(b.title)}</h2><p class="mute">${esc(b.author)}</p>
      <p class="mute small" style="margin-top:6px">${ss.length} · ${tot} ${esc(t('min'))}</p></div></div>

    <div class="chips" style="margin-top:14px">${['reading', 'tbr', 'done', 'dnf'].map((s) => `<button class="chip" data-act="setStatus" data-s="${s}" aria-pressed="${b.status === s}">${esc(t(s))}</button>`).join('')}</div>

    ${b.pages ? `<div class="card" style="margin-top:12px"><div class="between"><p class="serif" style="font-size:22px">${esc(t('pageOf', { p: b.page, t: b.pages }))}</p>
      <p class="mute small">${eta ? esc(t('eta', { d: eta })) : ''}</p></div>
      <div class="prog" style="margin:10px 0 12px"><i style="width:${pct}%"></i></div>
      <div class="row" style="flex-wrap:nowrap"><input id="pg" type="number" inputmode="numeric" min="0" value="${b.page}" aria-label="${esc(t('pageNow'))}" style="width:110px">
      <button class="btn ink grow" data-act="setPage">${esc(t('updatePage'))}</button></div></div>` :
      `<label class="f" for="pg">${esc(t('pageNow'))}</label><div class="row" style="flex-wrap:nowrap"><input id="pg" type="number" inputmode="numeric" min="0" value="${b.page}">
      <button class="btn ink" data-act="setPage">${esc(t('updatePage'))}</button></div>`}

    <label class="f">${esc(t('rating'))}</label>
    <div class="stars">${[1, 2, 3, 4, 5].map((n) => `<button data-act="rate" data-n="${n}" class="${n <= b.rating ? 'on' : ''}" aria-label="${n}">★</button>`).join('')}</div>

    <div class="between" style="margin-top:18px;align-items:center"><p class="sec" style="margin:0">${esc(t('quotes'))} <span class="mute small">${b.quotes.length}</span></p>
      <button class="btn hl sm" data-act="scanQuote">${icon.camera} ${esc(t('scanPage'))}</button></div>
    ${Number.isFinite(left) ? `<p class="mute small" style="text-align:right;margin-top:4px">${esc(t('scansLeft', { n: left }))}</p>` : ''}
    <textarea id="qt" placeholder="${esc(t('quotePh'))}" style="margin-top:8px"></textarea>
    <div class="row" style="margin-top:8px;flex-wrap:nowrap"><input id="qp" type="number" inputmode="numeric" placeholder="${esc(t('atPage'))}" style="width:110px">
      <button class="btn grow" data-act="addQuote">${esc(t('addQuote'))}</button></div>
    ${b.quotes.map((q) => (q.id === editing ? quoteEditHtml(q) : `<div class="card" style="margin-top:10px;padding:12px 14px"><p class="quote"><span class="hl">${esc(q.text)}</span></p>
      <div class="between small mute" style="margin-top:6px"><span>${q.page ? esc(t('p')) + ' ' + esc(q.page) : ''}</span>
      <span class="row" style="gap:4px"><button class="btn ghost sm" data-act="editQuote" data-q="${esc(q.id)}">${esc(t('editQuote'))}</button>
      <button class="btn ghost sm" data-act="cardQuote" data-q="${esc(q.id)}">${esc(t('shareCard'))}</button>
      <button class="btn ghost sm" data-act="delQuote" data-q="${esc(q.id)}">${esc(t('del'))}</button></span></div></div>`)).join('')}

    ${b.status === 'done' ? `<p class="sec" style="margin-top:18px">3 ${S.lang === 'tr' ? 'soruda özetin' : 'questions'}</p>
      ${['reflectQ1', 'reflectQ2', 'reflectQ3'].map((k, i) => `<label class="f" for="rq${i}">${esc(t(k))}</label><textarea id="rq${i}" style="min-height:64px">${esc(r[i] || '')}</textarea>`).join('')}
      <button class="btn" data-act="saveReflection" style="margin-top:10px">${esc(t('save'))}</button>` :
      `<div class="card row" style="margin-top:18px;border-style:dashed;flex-wrap:nowrap">${icon.pen}<p class="small">${esc(t('reflect'))}</p></div>`}

    <p class="sec" style="margin-top:18px">${esc(t('sessions'))}</p>
    <div class="row" style="flex-wrap:nowrap"><input id="sm" type="number" inputmode="numeric" min="1" value="${tmin || ''}" placeholder="${esc(t('minutes'))}" aria-label="${esc(t('minutes'))}" style="width:100px">
      <input id="sd" type="date" value="${dkey(new Date())}" max="${dkey(new Date())}" aria-label="${esc(t('date'))}" style="width:auto">
      <button class="btn" data-act="addSession">${esc(t('addSession'))}</button></div>
    ${tmin ? `<p class="mute small" style="margin-top:6px">${esc(t('timerFill', { n: tmin }))}</p>` : ''}
    ${ss.slice(0, 12).map((s) => `<div class="between small mute" style="padding:8px 0;border-bottom:1px solid var(--line)"><span>${esc(fmtDate(s.start))}</span>
      <span>${s.min} ${esc(t('min'))}${s.to > s.from ? ' · ' + s.from + '→' + s.to : ''}</span></div>`).join('')}

    <div class="row" style="margin-top:20px"><button class="btn grow" data-act="closeSheet">${esc(t('close'))}</button>
      <button class="btn" style="color:var(--accent)" data-act="delBook">${esc(delArm ? t('sure') : t('del'))}</button></div>`,
  { onClose: () => { delArm = false; editing = null; } });
  if (editing) setTimeout(() => { const e = document.getElementById('eq'); if (e) { e.focus(); e.scrollIntoView({ block: 'center' }); } }, 50);
}

/** Alıntıyı yerinde düzenleme: metin + sayfa, Kaydet / Vazgeç. */
function quoteEditHtml(q) {
  return `<div class="card" style="margin-top:10px;padding:12px 14px;border-color:var(--accent)">
    <textarea id="eq" aria-label="${esc(t('editQuote'))}">${esc(q.text)}</textarea>
    <p id="eqErr" class="small" role="alert" style="color:var(--accent);margin-top:4px"></p>
    <div class="row" style="margin-top:8px;flex-wrap:nowrap"><input id="eqp" type="number" inputmode="numeric" min="0" value="${esc(q.page)}" placeholder="${esc(t('atPage'))}" aria-label="${esc(t('atPage'))}" style="width:110px">
      <button class="btn ink grow" data-act="saveQuote" data-q="${esc(q.id)}">${esc(t('save'))}</button>
      <button class="btn" data-act="cancelQuote">${esc(t('cancel'))}</button></div></div>`;
}

function sheetScanResult(lines) {
  scanned = lines.map((text) => ({ text, on: false }));
  openSheet(`<h2>${esc(t('scanPage'))}</h2><p class="mute small">${esc(t('scanSelect'))}</p>
    <div class="scanlines" style="margin-top:10px">${scanned.map((l, i) => `<button data-act="toggleLine" data-i="${i}" aria-pressed="false">${esc(l.text)}</button>`).join('')}</div>
    <div class="row" style="margin-top:16px"><button class="btn pri grow" data-act="useLines">${esc(t('addQuote'))}</button>
    <button class="btn" data-act="backToBook">${esc(t('cancel'))}</button></div>`);
}

register({
  openBook(el) { delArm = false; sheetBook(el.dataset.id); },
  backToBook() { sheetBook(current); },
  setStatus(el) {
    const b = book(current);
    const s = el.dataset.s;
    if (s === 'done' && b.status !== 'done') { closeSheet(); finishBook(b); app.render(); return; }
    b.status = s;
    if (s !== 'done') b.finished = null;
    save(); sheetBook(b.id); app.render();
  },
  setPage() {
    const b = book(current);
    const wasDone = b.status === 'done';
    setPage(b, document.getElementById('pg').value);
    save();
    if (!wasDone && b.status === 'done') { closeSheet(); app.render(); return; }
    sheetBook(b.id); app.render();
  },
  rate(el) { const b = book(current); const n = +el.dataset.n; b.rating = n === b.rating ? 0 : n; save(); sheetBook(b.id); },
  addQuote() {
    const b = book(current);
    const text = document.getElementById('qt').value.trim();
    if (!text) return;
    b.quotes.unshift({ id: uid(), text, page: document.getElementById('qp').value, at: Date.now() });
    track('quote_added', { via: 'typed' });
    save(); sheetBook(b.id);
  },
  editQuote(el) { editing = el.dataset.q; sheetBook(current); },
  cancelQuote() { editing = null; sheetBook(current); },
  saveQuote(el) {
    const b = book(current);
    if (!editQuote(b.quotes, el.dataset.q, document.getElementById('eq').value, document.getElementById('eqp').value)) {
      document.getElementById('eqErr').textContent = t('quoteEmpty');
      document.getElementById('eq').focus();
      return;
    }
    track('quote_edited');
    editing = null; save(); sheetBook(b.id); toast(t('saved'));
  },
  delQuote(el) { const b = book(current); b.quotes = b.quotes.filter((q) => q.id !== el.dataset.q); save(); sheetBook(b.id); },
  cardQuote(el) { app.openCard('quote', { bookId: current, quoteId: el.dataset.q }); },
  async scanQuote() {
    if (scansLeft() <= 0) { if (canShow('scan_limit')) app.offer('scan_limit'); return; }
    if (!scanAvailable()) { toast(t('scanNative')); document.getElementById('qt').focus(); return; }
    try {
      const lines = await scanPage();
      if (!lines) return;
      if (!lines.length) { toast(t('scanNoText')); return; }
      recordScan(); track('quote_scan');
      sheetScanResult(lines);
    } catch (e) {
      if (e && e.message === 'ocr') toast(t('scanNoText'));
      else if (!isCancel(e)) toast(t('camDenied'));   // izin reddi vb.; vazgeçince sessiz
    }
  },
  toggleLine(el) { const l = scanned[+el.dataset.i]; l.on = !l.on; el.setAttribute('aria-pressed', String(l.on)); },
  useLines() {
    const text = joinLines(scanned.filter((l) => l.on).map((l) => l.text));
    if (!text) return;
    const b = book(current);
    b.quotes.unshift({ id: uid(), text, page: '', at: Date.now() });
    track('quote_added', { via: 'scan' });
    save(); sheetBook(b.id);
  },
  saveReflection() {
    const b = book(current);
    b.reflection = [0, 1, 2].map((i) => document.getElementById('rq' + i).value.trim());
    save(); toast(t('saved'));
  },
  addSession() {
    const b = book(current);
    const s = manualSession({ bookId: b.id, min: document.getElementById('sm').value, dateKey: document.getElementById('sd').value, page: b.page, id: uid() });
    if (!s) { document.getElementById('sm').focus(); return; }
    S.sessions.push(s);
    // Sayaçtaki süre bu oturuma geçti: sayaç sıfırlanır, sonra "Bitir" ile aynı süre ikinci kez kaydedilmez.
    const fromTimer = timerMinutesFor(S.timer, b.id) > 0;
    if (fromTimer) resetTimer();
    track('session_saved', { min: s.min, via: fromTimer ? 'manual_timer' : 'manual' });
    save(); sheetBook(b.id); app.render(); toast(t('saved'));
  },
  delBook() {
    const b = book(current);
    if (!delArm) { delArm = true; sheetBook(b.id); return; }
    S.books = S.books.filter((x) => x.id !== b.id);
    // Oturumlar SİLİNMEZ: okunan günler, seri ve istatistikler geriye dönük bozulmasın.
    if (S.timer.bookId === b.id) resetTimer();
    delArm = false; save(); closeSheet(); app.render();
  }
});
