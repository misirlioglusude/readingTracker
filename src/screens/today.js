// Bugün: seri kartı, sayaç (her çubuk 1 dakika), haftalık noktalar, günün alıntısı.
import { S, save, book, track, uid } from '../store.js';
import { t } from '../i18n.js';
import { app, register } from '../app.js';
import { esc, coverHtml, openSheet, closeSheet, sheetOpen, toast, whileBusy, ribbonSvg, icon } from '../ui.js';
import { byDay, streak, bestStreak, streakAtRisk, fmtDuration } from '../lib/stats.js';
import { dkey, addDays } from '../lib/dates.js';
import { haptic } from '../native.js';
import { checkMinutes, checkPage } from '../lib/validate.js';
import { emptyTimer, elapsedMs, timerBusy, startTimer, pauseTimer, sessionStart, todayMinutes, canSaveTimer, forgottenTimer } from '../lib/timer.js';
import { afterFirstBook } from '../offers.js';
import { rescueDay } from '../premium.js';
import { missedDay } from '../lib/ads.js';
import { rewardOpen, watchAd, prepareBreak, breakReady, showBreak } from '../ads.js';
import { cheerFor } from '../lib/cheer.js';
import { party, fireworks } from '../party.js';
import { markFinished } from '../lib/library.js';
import { refreshReminder } from './settings.js';

export const elapsed = () => elapsedMs(S.timer);
let goalSeen = null;    // günlük hedef sayaç çalışırken kutlandıysa o gün (kaydedince aynı söz yinelenmesin)
const dur = (n) => fmtDuration(n, { min: t('min'), hr: t('hr') }, S.lang === 'tr' ? 'tr-TR' : 'en-US');
let pendingId = null;   // açık "Bitir" sayfasının oturum kimliği: çift dokunuşta ikinci kayıt olmasın

function greeting() {
  const h = new Date().getHours();
  return t(h < 6 ? 'hello_n' : h < 12 ? 'hello_m' : h < 18 ? 'hello_d' : h < 22 ? 'hello_e' : 'hello_n');
}

/** Günün alıntısı: tüm alıntılardan güne göre sabit biri (her gün değişir, gün içinde değişmez). */
function quoteOfDay() {
  const all = [];
  for (const b of S.books) for (const q of b.quotes || []) all.push({ q, b });
  if (!all.length) return null;
  const seed = Number(dkey(new Date()).replace(/-/g, ''));
  return all[seed % all.length];
}

export function view() {
  const cand = S.books.filter((b) => b.status === 'reading' || b.status === 'tbr');
  if (S.current && !book(S.current)) S.current = null;
  // Kaydedilmemiş süre varsa ekranda hep sayacın kitabı görünür (süre başka kitaba yazılmasın).
  if (timerBusy(S.timer) && book(S.timer.bookId)) S.current = S.timer.bookId;
  if (!S.current && cand.length) S.current = (cand.find((b) => b.status === 'reading') || cand[0]).id;
  const b = book(S.current);
  const m = byDay(S.sessions);
  const st = streak(m, S.freezes);
  const best = Math.max(bestStreak(m, S.freezes), st);
  const busy = timerBusy(S.timer);
  const datePart = (o) => esc(new Date().toLocaleDateString(S.lang === 'tr' ? 'tr-TR' : 'en-US', o));

  let h = `<header class="dayhead"><h1 class="h1">${esc(greeting())}</h1>
    <p class="small"><b>${datePart({ day: 'numeric', month: 'long' })}</b><span class="mute">${datePart({ weekday: 'long' })}</span></p></header>`;

  // Hiç kitap yok: tek adım (kitap ekle). Seri ve hafta henüz anlamsız; gösterilmez.
  if (!b && !S.sessions.length) {
    return h + `<section class="card"><p class="serif" style="font-size:22px">${esc(t('noBook'))}</p>
      <button class="btn pri" data-act="add" style="margin-top:12px">${esc(t('addBook'))}</button></section>`;
  }

  // Seri kartı (ton: kaygı değil, bir sonraki küçük adım)
  const risk = st > 0 && streakAtRisk(m, S.freezes);
  h += `<section class="card dark row" style="gap:14px;flex-wrap:nowrap">
    <div style="flex:none;width:52px;display:grid;place-items:center">${ribbonSvg(40, 54)}</div>
    <div class="grow"><p class="serif" style="font-size:34px;line-height:1">${st ? esc(t('streakDays', { n: st })) : '0'}</p>
    <p class="small" style="color:var(--on-dark-mute);margin-top:4px;text-wrap:balance">${esc(st ? (risk ? t('streakRisk', { n: st + 1 }) : t('streakSub', { b: best })) : t('streakZero'))}</p></div>
  </section>`;

  // Dün okunmadıysa: kısa reklamla dünü koru (yalnız bugün görünür, ayda 1)
  const miss = rewardOpen('streak') && missedDay(m, S.freezes, S.freezeUse);
  if (miss) {
    h += `<section class="card"><p class="serif" style="font-size:20px">${esc(t('rescueT', { n: miss.n }))}</p>
      <p class="mute small" style="margin-top:4px">${esc(t('rescueB'))}</p>
      <button class="btn block" data-act="rescueStreak" style="margin-top:12px">${icon.play} ${esc(t('ad_streak'))}</button></section>`;
  }

  // Sayaç
  if (!b) {
    h += `<section class="card"><p class="serif" style="font-size:22px">${esc(t('noBook'))}</p>
      <button class="btn pri" data-act="add" style="margin-top:12px">${esc(t('addBook'))}</button></section>`;
  } else {
    const opts = cand.map((c) => `<option value="${esc(c.id)}"${c.id === b.id ? ' selected' : ''}>${esc(c.title)}</option>`).join('');
    h += `<section class="card" style="position:relative;box-shadow:var(--shadow)"><div class="ribbon"></div>
      <div class="row" style="flex-wrap:nowrap;padding-right:36px"><button class="coverbtn" data-act="openBook" data-id="${esc(b.id)}" aria-label="${esc(t('openBookAria', { b: b.title }))}">${coverHtml(b)}</button>
        <div class="grow"><label class="mute small" for="cur">${esc(t('pickBook'))}</label>
        <select id="cur" data-change="pickBook" ${busy ? 'disabled' : ''} style="min-height:40px;margin-top:2px">${opts}</select>
        <p class="mute small one" style="margin-top:4px">${esc(b.author)}</p>
        ${b.pages ? `<p class="mute small">${esc(t('pageOf', { p: b.page, t: b.pages }))}</p>` : ''}</div>
      </div>
      <p class="digits" id="dig">00:00</p>
      <div class="ticks" id="ticks">${Array.from({ length: Math.min(S.goalMin, 60) }, () => '<i></i>').join('')}</div>
      <p class="small" id="goalTxt" aria-live="polite" style="text-align:center;margin:8px 0 14px;text-wrap:balance"></p>
      <div id="forgot">${forgotHtml()}</div>
      <div class="grid2">
        ${S.timer.running ? `<button class="btn ink" data-act="pause">${esc(t('pause'))}</button>` : `<button class="btn pri" data-act="start">${esc(S.timer.accum ? t('resume') : t('start'))}</button>`}
        <button class="btn" data-act="stop" ${busy ? '' : 'disabled'}>${esc(t('finish'))}</button>
      </div>
      ${b.catalogId ? `<button class="btn block" data-act="readBook" data-id="${esc(b.id)}" style="margin-top:8px">${icon.library} ${esc(b.read ? t('readOn') : t('readNow'))}</button>` : ''}
      <button class="btn ghost block" data-act="quickQuote" data-id="${esc(b.id)}" style="margin-top:8px">${icon.pen} ${esc(t('addQuote'))}</button>
      <p class="mute small" style="margin-top:6px">${esc(t('timerNote'))}</p>
    </section>`;
  }

  // Bu hafta
  const wd = S.lang === 'tr' ? ['Pz', 'Pt', 'Sa', 'Ça', 'Pe', 'Cu', 'Ct'] : ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];
  const days = [];
  for (let i = 6; i >= 0; i--) {
    const d = addDays(new Date(), -i), k = dkey(d), v = (m[k] || { min: 0 }).min;
    const cls = v >= S.goalMin ? 'ok' : v > 0 ? 'part' : S.freezes.includes(k) ? 'frz' : i === 0 ? 'now' : '';
    days.push(`<div><b class="${cls}" title="${v} ${esc(t('min'))}">${d.getDate()}</b>${wd[d.getDay()]}</div>`);
  }
  h += `<section><p class="sec" style="margin-bottom:10px">${esc(t('thisWeek'))}</p><div class="weekdots">${days.join('')}</div></section>`;

  // Günün alıntısı
  const qd = quoteOfDay();
  if (!qd && b) {
    // Hiç alıntı yok: ne birikeceğini söyler; ekleme düğmesi hemen yukarıda, sayaç kartında.
    h += `<section class="card"><p class="mute small" style="font-weight:600">${esc(t('quoteOfDay'))}</p>
      <p style="margin-top:6px">${esc(t('noQuotes'))}</p></section>`;
  }
  if (qd) {
    h += `<section class="card"><div class="between"><p class="mute small" style="font-weight:600">${esc(t('quoteOfDay'))}</p>
      <button class="iconbtn" style="width:36px;height:36px" data-act="shareQuote" data-book="${esc(qd.b.id)}" data-q="${esc(qd.q.id)}" aria-label="${esc(t('shareCard'))}">${icon.share}</button></div>
      <p class="quote" style="margin-top:6px"><span class="hl">${esc(qd.q.text)}</span></p>
      <p class="mute small" style="margin-top:6px">${esc(qd.b.title)}${qd.q.page ? ' · ' + esc(t('p')) + ' ' + esc(qd.q.page) : ''}</p></section>`;
  }
  return h;
}

/**
 * "Bugünkü hedefe N dakika kaldı · her çubuk 1 dakika". Ayraç ilk parçanın sonunda ve iki parça bölünmez:
 * dar ekranda ikinci satır "her çubuk…" ile başlar, noktayla değil.
 */
export function goalHintHtml(left) {
  return `<span class="mute"><span style="white-space:nowrap">${esc(t('goalLeft', { n: left }))} ·</span> <span style="white-space:nowrap">${esc(t('minBar'))}</span></span>`;
}

/** Her saniye yalnız rakamlar ve çubuklar güncellenir (tüm ekran değil). */
export function tick() {
  const dg = document.getElementById('dig');
  if (!dg) return;
  const ms = elapsed(), s = Math.floor(ms / 1000), hh = Math.floor(s / 3600);
  dg.textContent = (hh ? hh + ':' : '') + String(Math.floor(s / 60) % 60).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0');
  const todayMin = todayMinutes(byDay(S.sessions), S.timer);
  const on = Math.floor(todayMin);
  document.querySelectorAll('#ticks i').forEach((el, i) => el.classList.toggle('on', i < on));
  const left = Math.ceil(S.goalMin - todayMin);
  const fg = document.getElementById('forgot');
  if (fg) { const h = forgotHtml(); if (fg.innerHTML !== h) fg.innerHTML = h; }
  const gt = document.getElementById('goalTxt');
  const done = left <= 0;
  if (done && S.timer.running && gt.dataset.done === 'false' && goalSeen !== dkey(new Date())) goalParty();
  if (gt.dataset.done !== String(done) || !done) {
    gt.dataset.done = String(done);
    gt.innerHTML = done ? `<b style="color:var(--accent-text)">${esc(t('goalDone'))}</b>`
      : goalHintHtml(left);
  }
}

/** Sayaç çalışırken günlük hedef doldu. Pencere açıksa (ör. alıntı yazıyor) yalnız bildirim. */
function goalParty() {
  goalSeen = dkey(new Date());
  haptic('MEDIUM');
  if (sheetOpen()) toast(t('cheerGoalT')); else party({ title: t('cheerGoalT'), lines: [t('cheerKeep')], big: true });
}

export function resetTimer() { S.timer = emptyTimer(); }

/** Sayfa güncelleme; kitap bittiyse kutlama ve (ilk kitapsa) teklif. */
export function setPage(b, p, opt) {
  p = Math.max(0, Math.round(+p || 0));
  if (b.pages) p = Math.min(p, b.pages);
  if (b.pages && p >= b.pages && b.status !== 'done') { finishBook(b, opt); return; }   // önceki sayfa markFinished'de saklanır
  b.page = p;
  if (b.status === 'tbr' && p > 0) b.status = 'reading';
}

/**
 * Kitabı bitir. card: true → kutlama kartı kendiliğinden açılır (sayaçtan "Bitir → Kaydet"). Kitap sayfasından
 * bitirilince card: false; sayfa açık kalır, kart oradaki düğmeyle açılır (pencere kapanıp başka pencere açılmasın).
 */
export function finishBook(b, { card = true } = {}) {
  markFinished(b, S.sessions);
  if (S.current === b.id) S.current = null;
  track('book_finished');
  haptic('MEDIUM');
  fireworks(8);
  save();
  if (card) setTimeout(() => { toast(t('congrats')); openBookCard(b); }, 350);
}

/** Bitirilen kitabın paylaşım kartı. */
export function openBookCard(b) {
  const ss = S.sessions.filter((s) => s.bookId === b.id);
  const minutes = ss.reduce((a, s) => a + s.min, 0);
  const days = new Set(ss.map((s) => dkey(s.start))).size;
  app.openCard('book', { bookId: b.id, minutes, days }, afterFirstBook());
}

/** Sayaç 3 saatten uzun açıksa: uyarı (süre silinmez; kullanıcı düzeltir ya da onaylar). */
export function forgotHtml(where = 'card') {
  const f = forgottenTimer(S.timer);
  if (!f) return '';
  const msg = where === 'card' ? t('forgotCard', { h: f.hours }) : f.overDay ? t('forgotOverDay', { h: f.hours }) : t('forgotSheet', { h: f.hours });
  return `<p class="warn" role="status">${esc(msg)}</p>`;
}

/** wasRunning: kaydetmeden kapatılırsa sayaç kaldığı yerden sürer ("Bitir"e yanlış dokunuş okumayı durdurmasın). */
function sheetStop(wasRunning) {
  const b = book(S.timer.bookId) || book(S.current);
  const mn = Math.max(1, Math.round(elapsed() / 6e4));
  const long = forgottenTimer(S.timer);
  if (long) track('timer_forgotten', { min: long.min });
  pendingId = uid();
  openSheet(`<h2>${esc(t('sessionSave'))}</h2><p class="mute">${esc(b ? b.title : '')}</p>
    ${forgotHtml('sheet')}
    <label class="f" for="smin">${esc(t('minutes'))}</label><input id="smin" type="number" inputmode="numeric" min="1" max="1440" value="${mn}">
    <p id="sminErr" class="err" role="alert"></p>
    <label class="f" for="spg">${esc(t('pageNow'))}</label><input id="spg" type="number" inputmode="numeric" min="0"${b && b.pages ? ` max="${b.pages}"` : ''} value="${b ? b.page : 0}">
    <p id="spgErr" class="err" role="alert"></p>
    <div class="row" style="margin-top:18px"><button class="btn pri grow" data-act="saveSession">${esc(long && !long.overDay ? t('confirmSave') : t('save'))}</button>
    </div>
    <button class="btn ghost danger block" data-act="discardSession" style="margin-top:6px">${esc(t('discard'))}</button>`,
  { onClose: () => {
    if (!wasRunning || !timerBusy(S.timer)) return;   // kaydedildi ya da silindi
    S.timer = startTimer(S.timer, S.timer.bookId); save(); toast(t('tStillOn'));
  } });
  // Uzun süre: odak dakikada (düzeltmek için); normalde sayfa numarasında.
  setTimeout(() => { const e = document.getElementById(long ? 'smin' : 'spg'); if (e) { e.focus(); e.select(); } }, 250);
}

register({
  start() {
    if (S.timer.running) return;
    const cur = document.getElementById('cur');
    if (cur && !timerBusy(S.timer)) S.current = cur.value;
    const again = S.timer.accum > 0;
    S.timer = startTimer(S.timer, S.current);
    S.current = S.timer.bookId;
    track('timer_start'); haptic(); save(); app.render();
    toast(t(again ? 'tResumed' : 'tStarted'));
  },
  pause() { S.timer = pauseTimer(S.timer); haptic(); save(); app.render(); toast(t('tPaused', { d: dur(Math.floor(elapsed() / 6e4)) })); },
  stop() {
    const was = S.timer.running;
    S.timer = pauseTimer(S.timer); save();
    app.render(); sheetStop(was); prepareBreak();
  },
  discardSession() {
    const old = S.timer;
    resetTimer(); save(); closeSheet(); app.render();
    toast(t('tDiscarded'), { label: t('undo'), run: () => {
      if (timerBusy(S.timer)) return;   // bu arada yeni sayaç başladı
      S.timer = old; save(); app.render();
    } });
  },
  saveSession() {
    // Çift dokunma / kapanırken ikinci dokunuş: sayaç zaten sıfırlandıysa ya da bu oturum yazıldıysa dur.
    if (!canSaveTimer(S.timer, S.sessions, pendingId)) { closeSheet(); app.render(); return; }
    const b = book(S.timer.bookId) || book(S.current);
    const mv = checkMinutes(document.getElementById('smin').value);
    const pv = checkPage(document.getElementById('spg').value, b ? b.pages : 0);
    for (const [id, v] of [['smin', mv], ['spg', pv]]) {
      const el = document.getElementById(id), p = document.getElementById(id + 'Err');
      p.textContent = v.error ? t(v.error, v.vars) : '';
      if (v.error) el.setAttribute('aria-invalid', 'true'); else el.removeAttribute('aria-invalid');
    }
    if (mv.error || pv.error) { document.getElementById(mv.error ? 'smin' : 'spg').focus(); return; }
    const mn = mv.value;
    // Oturum BAŞLADIĞI güne yazılır (gece yarısını geçse ya da ertesi sabah kaydedilse de).
    const start = sessionStart(S.timer, mn);
    const today = dkey(new Date()), dayMin = () => (byDay(S.sessions)[today] || { min: 0 }).min, before = dayMin();
    if (b) {
      const from = b.page;
      S.sessions.push({ id: pendingId || uid(), bookId: b.id, start, end: start + mn * 6e4, min: mn, from, to: from });
      setPage(b, pv.value);
      S.sessions[S.sessions.length - 1].to = b.page;
    }
    track('session_saved', { min: mn });
    resetTimer(); save(); closeSheet(); app.render(); refreshReminder();
    if (!b || b.status === 'done') return;   // kitap bittiyse kutlamayı finishBook yapar
    const c = cheerFor({ min: mn, before, after: dayMin(), goal: S.goalMin, streak: streak(byDay(S.sessions), S.freezes), goalSeen: goalSeen === today });
    const celebrate = () => {
      haptic('MEDIUM');
      toast(t('tSaved', { d: dur(mn) }));
      party({ title: t(c.title), lines: [t('cheerRead', { d: dur(mn) }), t(c.line, c.vars.total ? { d: dur(c.vars.total) } : c.vars)], big: c.goal });
    };
    // Oturum yazıldı. Günün kısa reklamı hazırsa önce o, sonra kutlama; hazır değilse beklenmez.
    // Kutsal kitap okunduktan sonra kendiliğinden reklam yok (QuranEnc koşulu ve saygı).
    if (breakReady() && b.catalogCat !== 'dini') showBreak().then(celebrate); else celebrate();
  },
  async rescueStreak(el) {
    const miss = missedDay(byDay(S.sessions), S.freezes, S.freezeUse);
    if (!miss) { app.render(); return; }
    const r = await whileBusy(el, () => watchAd('streak', { still: () => el.isConnected && !S.timer.running && !sheetOpen(), grant: () => rescueDay(miss.key) }));
    if (r === 'ok') { app.render(); toast(t('rescueOk', { n: streak(byDay(S.sessions), S.freezes) })); }
    else if (r === 'none') toast(t('adNone'));
  },
  shareQuote(el) {
    const b = book(el.dataset.book), q = b && b.quotes.find((x) => x.id === el.dataset.q);
    if (q) app.openCard('quote', { bookId: b.id, quoteId: q.id });
  },
  pickBook(el) { S.current = el.value; save(); app.render(); }
});
