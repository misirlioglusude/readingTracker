// Kitap detayı: ilerleme, durum, puan, alıntılar (yaz ya da sayfadan tara), 3 soruluk özet, oturumlar.
import { S, save, uid, book, track } from '../store.js';
import { t, fmtDate } from '../i18n.js';
import { app, register } from '../app.js';
import { esc, coverHtml, openSheet, closeSheet, toast, icon, confirmSheet, loaderHtml, clearDraft, sheetOpen } from '../ui.js';
import { etaDays } from '../lib/stats.js';
import { setPage, finishBook, openBookCard, resetTimer } from './today.js';
import { scansLeft, recordScan, grantScans } from '../premium.js';
import { rewardOpen } from '../ads.js';
import { scanAvailable, scanPage, joinLines } from '../scan.js';
import { canShow } from '../offers.js';
import { isCancel } from '../native.js';
import { dkey } from '../lib/dates.js';
import { editQuote } from '../lib/quotes.js';
import { timerMinutesFor, manualSession } from '../lib/sessions.js';
import { checkPage, checkMinutes, checkDate, checkCount } from '../lib/validate.js';
import { removeBook, deleteBookNotes, changeStatus, editBook } from '../lib/library.js';
import { markDeleted } from '../lib/sync.js';
import { forgotHtml } from './today.js';
import { sheetSession } from './session.js';
import { refreshReminder } from './settings.js';
import { bookPageHtml } from './bookpage.js';
import { pullBook } from '../pull.js';
import { FULL } from '../config.js';

let current = null;
let scanned = [];
let editing = null;   // düzenlenen alıntının id'si
let menuFor = null;   // "…" menüsü açık alıntı
let delQ = null;      // silme onayı bekleyen alıntı
let tab = 'quotes';   // kitap sayfasının alt bölümü: quotes · sessions · review
let allSessions = false;
let quick = false;    // alıntı, Bugün'den açılan küçük pencerede mi yazılıyor
const SHOWN = 12;     // oturum listesinde ilk görünen satır

const errP = (id) => `<p id="${id}Err" class="err" role="alert" aria-live="polite"></p>`;

/** Alan hatasını gösterir (ya da temizler). Hata varsa alan aria-invalid olur ve odak ona gider. */
function fieldError(id, r) {
  const el = document.getElementById(id), p = document.getElementById(id + 'Err');
  if (!el || !p) return;
  if (r && r.error) {
    p.textContent = t(r.error, r.vars);
    el.setAttribute('aria-invalid', 'true'); el.setAttribute('aria-describedby', id + 'Err'); el.focus();
  } else { p.textContent = ''; el.removeAttribute('aria-invalid'); }
}

/** keepFields: yarım kalmış yazılar (alıntı, özet) yeniden çizimde silinmesin. */
export function sheetBook(id, { keepFields = false } = {}) {
  const b = book(id);
  if (!b) return;
  if (current !== id || !sheetOpen()) { editing = null; menuFor = null; delQ = null; tab = 'quotes'; allSessions = false; }
  quick = false;
  current = id;
  if (!FULL) { openSheet(bookPageHtml(b), { full: true, bare: true, key: 'book:' + id, keepFields }); return; }
  const ss = S.sessions.filter((s) => s.bookId === id).sort((a, c) => c.start - a.start);
  const tot = ss.reduce((a, s) => a + s.min, 0);
  const eta = etaDays(b, S.sessions);
  const pct = b.pages ? Math.min(100, Math.round((b.page / b.pages) * 100)) : 0;
  const r = b.reflection || {};
  const tmin = timerMinutesFor(S.timer, id);   // sayaçta bu kitap için süre varsa dakika alanına gelir
  const done = b.status === 'done';
  const today = dkey(new Date());

  // İlerleme: bitmiş kitapta "Bitirdin · tarih", diğerlerinde sayfa güncelleme
  const progress = done
    ? `<div class="card" style="margin-top:12px"><p class="serif" style="font-size:22px">${esc(t('finishedOn', { d: b.finished ? fmtDate(b.finished) : '' }))}</p>
        ${b.pages ? `<div class="prog" style="margin-top:10px"><i style="width:100%"></i></div><p class="mute small" style="margin-top:6px">${esc(t('pageOf', { p: b.page, t: b.pages }))}</p>` : ''}
        <button class="btn block" data-act="bookCard" style="margin-top:12px">${icon.share} ${esc(t('shareCard'))}</button></div>`
    : `<div class="card" style="margin-top:12px">${b.pages ? `<div class="between"><p class="serif" style="font-size:22px">${esc(t('pageOf', { p: b.page, t: b.pages }))}</p>
        <p class="mute small">${eta ? esc(t('eta', { d: eta })) : ''}</p></div>
        <div class="prog" style="margin:10px 0 12px"><i style="width:${pct}%"></i></div>` : ''}
        <label class="f" for="pg"${b.pages ? ' style="margin-top:0"' : ''}>${esc(t('pageNow'))}</label>
        <div class="row" style="flex-wrap:nowrap"><input id="pg" type="number" inputmode="numeric" min="0"${b.pages ? ` max="${b.pages}"` : ''} value="${b.page}" style="width:110px">
        <button class="btn ink grow" data-act="setPage">${esc(t('updatePage'))}</button></div>${errP('pg')}</div>`;

  const quoteHtml = (q) => (q.id === editing ? quoteEditHtml(q, b) : `<div class="card qcard">
      <p class="quote"><span class="hl">${esc(q.text)}</span></p>
      <div class="qfoot"><span class="mute small">${q.page !== '' && q.page != null ? esc(t('p')) + '&nbsp;' + esc(q.page) : ''}</span>
        <button class="iconbtn sm" data-act="quoteMenu" data-q="${esc(q.id)}" aria-label="${esc(t('quoteMenu'))}" aria-haspopup="true" aria-expanded="${menuFor === q.id}">…</button></div>
      ${menuFor === q.id ? `<div class="qmenu" role="group" aria-label="${esc(t('quoteMenu'))}">
        <button class="btn sm" data-act="cardQuote" data-q="${esc(q.id)}">${esc(t('share'))}</button>
        <button class="btn sm" data-act="editQuote" data-q="${esc(q.id)}">${esc(t('editQuote'))}</button>
        <button class="btn sm danger" data-act="delQuote" data-q="${esc(q.id)}">${esc(delQ === q.id ? t('delSure') : t('del'))}</button></div>` : ''}
    </div>`);

  const quotesTab = () => quoteFormHtml(b) + b.quotes.map(quoteHtml).join('');
  const reviewTab = () => (done
    ? ['reflectQ1', 'reflectQ2', 'reflectQ3'].map((k, i) => `<label class="f" for="rq${i}">${esc(t(k))}</label><textarea id="rq${i}" data-draft="r:${esc(id)}:${i}" style="min-height:64px">${esc(r[i] || '')}</textarea>`).join('')
      + `<button class="btn ink block" data-act="saveReflection" style="margin-top:10px">${esc(t('save'))}</button>`
    : `<div class="card row" style="margin-top:12px;border-style:dashed;flex-wrap:nowrap">${icon.pen}<p class="small">${esc(t('reflect'))}</p></div>`);
  const sessionsTab = () => `<div class="grid2" style="margin-top:12px"><div><label class="f" for="sm" style="margin-top:0">${esc(t('minutes'))}</label>
        <input id="sm" type="number" inputmode="numeric" min="1" max="1440" value="${tmin || ''}"></div>
      <div><label class="f" for="sd" style="margin-top:0">${esc(t('date'))}</label>
        <input id="sd" type="date" value="${today}" max="${today}"></div></div>
    ${errP('sm')}${errP('sd')}
    ${tmin ? `<p class="mute small" style="margin-top:6px">${esc(t('timerFill', { n: tmin }))}</p>${forgotHtml('sheet')}` : ''}
    <button class="btn ink block" data-act="addSession" style="margin-top:10px">${esc(t('addSessionBtn'))}</button>
    ${ss.length ? `<p class="mute small" style="margin-top:14px">${esc(t('sessionsHint'))}</p>` : ''}
    <ul class="slist">${ss.slice(0, allSessions ? ss.length : SHOWN).map((s) => `<li><button data-act="openSession" data-s="${esc(s.id)}"><span>${esc(fmtDate(s.start))}</span>
      <span>${s.min} ${esc(t('min'))}${s.to > s.from ? ' · ' + esc(t('pageRange', { a: s.from, b: s.to })) : ''}</span>${icon.chev}</button></li>`).join('')}</ul>
    ${!allSessions && ss.length > SHOWN ? `<button class="btn ghost block" data-act="moreSessions">${esc(t('showAll', { n: ss.length }))}</button>` : ''}`;

  openSheet(`
    <div class="row" style="align-items:flex-end;flex-wrap:nowrap;gap:16px">${coverHtml(b, true)}
      <div class="grow"><h2>${esc(b.title)}</h2><p class="mute">${esc(b.author)}</p>
      <p class="mute small" style="margin-top:6px">${esc(t('sessionsCount', { n: ss.length, m: tot }))}</p></div></div>

    <div class="chips seg" role="group" aria-label="${esc(t('status'))}" style="margin-top:14px">${['reading', 'tbr', 'done', 'dnf'].map((s) => `<button class="chip" data-act="setStatus" data-s="${s}" aria-pressed="${b.status === s}">${esc(t(s === 'dnf' ? 'dnfShort' : s))}</button>`).join('')}</div>

    ${b.catalogId ? `<button class="btn pri block" data-act="readBook" data-id="${esc(b.id)}" style="margin-top:12px">${icon.library} ${esc(b.read ? t('readOn') : t('readNow'))}</button>` : ''}
    ${progress}

    <div class="between" style="align-items:center;margin-top:12px"><p class="sec" style="margin:0">${esc(t('rating'))}</p>
    <div class="stars" role="group" aria-label="${esc(t('rating'))}">${[1, 2, 3, 4, 5].map((n) => `<button data-act="rate" data-n="${n}" class="${n <= b.rating ? 'on' : ''}" aria-pressed="${n <= b.rating}" aria-label="${esc(t('stars', { n }))}">★</button>`).join('')}</div></div>

    <div class="tabs" role="tablist" aria-label="${esc(t('bookTabs'))}">${[['quotes', 'tabQuotes', b.quotes.length], ['sessions', 'tabSessions', ss.length], ['review', 'tabReview', null]].map(([k, label, n]) => `<button role="tab" id="tab-${k}" data-act="bookTab" data-k="${k}" aria-selected="${tab === k}" aria-controls="bookPanel">${esc(t(label))}${n === null ? '' : ` <span class="small">${n}</span>`}</button>`).join('')}</div>
    <div id="bookPanel" role="tabpanel" aria-labelledby="tab-${tab}">${{ quotes: quotesTab, sessions: sessionsTab, review: reviewTab }[tab]()}</div>

    <div class="grid2" style="margin-top:22px"><button class="btn" data-act="editBookInfo">${esc(t('editBookInfo'))}</button>
      <button class="btn danger" data-act="delBook">${esc(t('delBook'))}</button></div>
    <button class="btn block" data-act="closeSheet" style="margin-top:8px">${esc(t('close'))}</button>`,
  { key: 'book:' + id, keepFields, onClose: () => { editing = null; menuFor = null; delQ = null; } });
  if (editing) setTimeout(() => { const e = document.getElementById('eq'); if (e) { e.focus(); e.scrollIntoView({ block: 'center' }); } }, 50);
}

/** Kitap sayfası açıksa yeni veriyle yerinde çizer (ör. silinen oturum geri alındı). */
export const refreshBook = () => { if (sheetOpen() && document.getElementById('bookPanel')) sheetBook(current, { keepFields: true }); };

/** Alıntı yazma alanı: kitap sayfasında ve Bugün'den açılan küçük pencerede aynı. Yarım kalan yazı saklanır (data-draft). */
function quoteFormHtml(b) {
  const left = scansLeft();
  return `<div class="between" style="align-items:center;margin-top:12px"><p class="mute small">${Number.isFinite(left) ? esc(t('scansLeft', { n: left })) : ''}</p>
      <button class="btn hl sm" data-act="scanQuote">${icon.camera} ${esc(t('scanPage'))}</button></div>
    <textarea id="qt" data-draft="q:${esc(b.id)}:t" placeholder="${esc(t('quotePh'))}" aria-label="${esc(t('addQuote'))}" style="margin-top:8px"></textarea>${errP('qt')}
    <div class="row" style="margin-top:8px;flex-wrap:nowrap"><input id="qp" data-draft="q:${esc(b.id)}:p" type="number" inputmode="numeric" min="0" placeholder="${esc(t('atPage'))}" aria-label="${esc(t('atPage'))}" style="width:110px">
      <button class="btn ink grow" data-act="addQuote">${esc(t('addQuote'))}</button></div>${errP('qp')}`;
}

/** Okurken tek dokunuşla alıntı (Bugün'deki düğme). Sayaç çalışmaya devam eder. */
function sheetQuickQuote(id) {
  const b = book(id);
  if (!b) return;
  current = id; quick = true;
  openSheet(`<h2>${esc(t('addQuote'))}</h2><p class="mute">${esc(b.title)}</p>${quoteFormHtml(b)}
    <button class="btn ghost block" data-act="closeSheet" style="margin-top:8px">${esc(t('close'))}</button>`);
}
/** Alıntı kaydedildi: küçük pencere kapanır, kitap sayfası yerinde yenilenir. */
function quoteSaved(b) {
  save();
  if (quick) { closeSheet(); app.render(); } else sheetBook(b.id);
  toast(t('quoteSaved'));
}
const reopen = (id) => (quick ? sheetQuickQuote(id) : sheetBook(id));

function sheetEditInfo() {
  const b = book(current);
  openSheet(`<h2>${esc(t('editBookInfo'))}</h2>
    <form id="bi" novalidate><label class="f" for="bt">${esc(t('title'))}</label><input id="bt" maxlength="500" value="${esc(b.title)}">${errP('bt')}
      <label class="f" for="ba">${esc(t('author'))}</label><input id="ba" maxlength="500" value="${esc(b.author)}">
      <label class="f" for="bp">${esc(t('pages'))}</label><input id="bp" type="number" inputmode="numeric" min="0" value="${b.pages || ''}">${errP('bp')}
      <div class="row" style="margin-top:18px"><button class="btn pri grow">${esc(t('save'))}</button><button type="button" class="btn" data-act="backToBook">${esc(t('cancel'))}</button></div></form>`);
}

/** Alıntıyı yerinde düzenleme: metin + sayfa, Kaydet / Vazgeç. */
function quoteEditHtml(q, b) {
  return `<div class="card qcard" style="border-color:var(--accent)">
    <textarea id="eq" data-draft="e:${esc(q.id)}" aria-label="${esc(t('editQuote'))}">${esc(q.text)}</textarea>${errP('eq')}
    <div class="row" style="margin-top:8px;flex-wrap:nowrap"><input id="eqp" type="number" inputmode="numeric" min="0"${b.pages ? ` max="${b.pages}"` : ''} value="${esc(q.page)}" placeholder="${esc(t('atPage'))}" aria-label="${esc(t('atPage'))}" style="width:96px">
      <button class="btn ink grow" data-act="saveQuote" data-q="${esc(q.id)}">${esc(t('save'))}</button>
      <button class="btn" data-act="cancelQuote">${esc(t('cancel'))}</button></div>${errP('eqp')}</div>`;
}

function sheetScanResult(lines) {
  scanned = lines.map((text) => ({ text, on: false }));
  openSheet(`<h2>${esc(t('scanPage'))}</h2><p class="mute small">${esc(t('scanSelect'))}</p>
    <div class="scanlines" style="margin-top:10px">${scanned.map((l, i) => `<button data-act="toggleLine" data-i="${i}" aria-pressed="false">${esc(l.text)}</button>`).join('')}</div>
    <div class="row" style="margin-top:16px"><button class="btn pri grow" data-act="useLines">${esc(t('addQuote'))}</button>
    <button class="btn" data-act="backToBook">${esc(t('cancel'))}</button></div>`);
}

register({
  openBook(el) {
    if (el.closest('#same')) clearDraft('add:');
    const id = el.dataset.id;
    if (el.matches('.bk') && book(id)) pullBook(el, book(id), () => sheetBook(id)); else sheetBook(id);   // raftaki kitap çekilip açılır
  },
  backToBook() { reopen(current); },
  quickQuote(el) {
    sheetQuickQuote(el.dataset.id);
    setTimeout(() => { const q = document.getElementById('qt'); if (q) q.focus(); }, 250);
  },
  bookTab(el) { tab = el.dataset.k; sheetBook(current); },
  moreSessions() { allSessions = true; sheetBook(current); },
  openSession(el) { const id = current; sheetSession(el.dataset.s, () => sheetBook(id)); },
  editBookInfo() { sheetEditInfo(); },
  submit_bi() {
    const b = book(current), val = (id) => document.getElementById(id).value.trim();
    const pages = checkCount(val('bp'), 100000, { allowEmpty: true });
    fieldError('bt', null); fieldError('bp', pages);
    if (pages.error) return;
    const error = editBook(b, { title: val('bt'), author: val('ba'), pages: pages.value });
    if (error) { fieldError(error === 'errTitle' ? 'bt' : 'bp', { error, vars: { p: b.page } }); return; }
    track('book_edited'); save(); sheetBook(b.id); app.render(); toast(t('saved'));
  },
  setStatus(el) {
    const b = book(current);
    const s = el.dataset.s;
    if (s === b.status) return;
    if (s === 'done') finishBook(b, { card: false });
    else { changeStatus(b, s); save(); }
    sheetBook(b.id, { keepFields: true }); app.render();
    if (s === 'done') toast(t('congrats'));
  },
  bookCard() { openBookCard(book(current)); },
  setPage() {
    const b = book(current);
    const v = checkPage(document.getElementById('pg').value, b.pages);
    if (v.error) { fieldError('pg', v); return; }
    const wasDone = b.status === 'done';
    setPage(b, v.value, { card: false });
    save();
    sheetBook(b.id); app.render();
    if (!wasDone && b.status === 'done') toast(t('congrats'));
  },
  rate(el) { const b = book(current); const n = +el.dataset.n; b.rating = n === b.rating ? 0 : n; save(); sheetBook(b.id, { keepFields: true }); },
  addQuote() {
    const b = book(current);
    const text = document.getElementById('qt').value.trim();
    if (!text) { fieldError('qt', { error: 'quoteEmpty' }); return; }
    const pg = checkPage(document.getElementById('qp').value, b.pages, { allowEmpty: true });
    if (pg.error) { fieldError('qp', pg); return; }
    b.quotes.unshift({ id: uid(), text, page: String(pg.value), at: Date.now() });
    track('quote_added', { via: 'typed' });
    clearDraft(`q:${b.id}:`); quoteSaved(b);
  },
  quoteMenu(el) { menuFor = menuFor === el.dataset.q ? null : el.dataset.q; delQ = null; sheetBook(current);
    const btn = document.querySelector(`[data-act=quoteMenu][data-q="${CSS.escape(el.dataset.q)}"]`); if (btn) btn.focus(); },
  editQuote(el) { editing = el.dataset.q; menuFor = null; sheetBook(current); },
  cancelQuote() { clearDraft('e:' + editing); editing = null; sheetBook(current); },
  saveQuote(el) {
    const b = book(current);
    const pg = checkPage(document.getElementById('eqp').value, b.pages, { allowEmpty: true });
    if (pg.error) { fieldError('eqp', pg); return; }
    if (!editQuote(b.quotes, el.dataset.q, document.getElementById('eq').value, pg.value)) { fieldError('eq', { error: 'quoteEmpty' }); return; }
    track('quote_edited'); clearDraft('e:' + el.dataset.q);
    editing = null; save(); sheetBook(b.id); toast(t('saved'));
  },
  delQuote(el) {
    const b = book(current);
    if (delQ !== el.dataset.q) { delQ = el.dataset.q; sheetBook(b.id); return; }   // ikinci dokunuşta siler
    b.quotes = b.quotes.filter((q) => q.id !== el.dataset.q);
    markDeleted(S, 'quote', el.dataset.q);
    delQ = null; menuFor = null; save(); sheetBook(b.id); toast(t('deleted'));
  },
  cardQuote(el) { app.openCard('quote', { bookId: current, quoteId: el.dataset.q }); },
  async scanQuote() {
    // Teklif sınırına takıldıysa da düğme sessiz kalmaz: hakkın bittiğini söyler.
    if (scansLeft() <= 0) {
      const back = current;
      if (rewardOpen('scan') || canShow('scan_limit')) app.offer('scan_limit', { ad: { id: 'scan', grant: grantScans, then: () => { reopen(back); toast(t('adScanOk')); } } });
      else toast(t('scansOver'));
      return;
    }
    if (!scanAvailable()) { toast(t('scanNative')); document.getElementById('qt').focus(); return; }
    const id = current;
    let waiting = false, left = false;   // left: kullanıcı beklerken pencereyi kapattı; sonuç gelince yeniden açma
    try {
      const lines = await scanPage(() => {
        waiting = true;
        openSheet(`<h2>${esc(t('scanPage'))}</h2>${loaderHtml(t('scanReading'))}`, { onClose: () => { left = true; } });
      });
      if (!lines || left) return;
      if (!lines.length) { reopen(id); toast(t('scanNoText')); return; }
      recordScan(); track('quote_scan');
      sheetScanResult(lines);
    } catch (e) {
      if (left) return;
      if (waiting) reopen(id);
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
    quoteSaved(b);
  },
  saveReflection() {
    const b = book(current);
    b.reflection = [0, 1, 2].map((i) => document.getElementById('rq' + i).value.trim());
    clearDraft(`r:${b.id}:`); save(); toast(t('saved'));
  },
  addSession() {
    const b = book(current);
    const mn = checkMinutes(document.getElementById('sm').value);
    fieldError('sm', mn); if (mn.error) return;
    const dt = checkDate(document.getElementById('sd').value);
    fieldError('sd', dt); if (dt.error) return;
    const s = manualSession({ bookId: b.id, min: mn.value, dateKey: dt.value, page: b.page, id: uid() });
    S.sessions.push(s);
    // Sayaçtaki süre bu oturuma geçti: sayaç sıfırlanır, sonra "Bitir" ile aynı süre ikinci kez kaydedilmez.
    const fromTimer = timerMinutesFor(S.timer, b.id) > 0;
    if (fromTimer) resetTimer();
    track('session_saved', { min: s.min, via: fromTimer ? 'manual_timer' : 'manual' });
    save(); sheetBook(b.id); app.render(); refreshReminder(); toast(t('saved'));
  },
  delBook() {
    // Onay penceresi: ne silinir, ne kalır. Okuma geçmişi (oturumlar) korunur; Vazgeç'e dönülürse kitap sayfası yeniden açılır.
    const b = book(current);
    const ns = S.sessions.filter((x) => x.bookId === b.id).length;
    const notes = deleteBookNotes(b, ns);
    const [[k1, v1], [k2, v2]] = notes.keep;
    confirmSheet({
      title: t('delBookT'),
      body: `<p class="mute">${notes.lead.map(([k, v]) => esc(t(k, v))).join(' ')}</p>
        ${FULL ? `<p style="margin-top:10px"><b>${esc(t(k1, v1))}</b> ${esc(t(k2, v2))}</p>` : ''}`,
      ok: t('delBook'), cancel: t('cancel'), danger: true,
      onCancel: () => sheetBook(b.id),
      onOk: () => {
        removeBook(S, b.id); markDeleted(S, 'book', b.id);
        if (S.timer.bookId === b.id) resetTimer();
        if (S.current === b.id) S.current = null;
        clearDraft(`q:${b.id}:`); clearDraft(`r:${b.id}:`);
        track('book_deleted', { sessions: ns });
        save(); app.render(); toast(t('delBookDone'));
      }
    });
  }
});
