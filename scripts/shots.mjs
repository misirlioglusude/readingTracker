// Ekran görüntüleri: her ekran × genişlik × tema × dil; çentik taklidi, internet kapalı.
// Her görüntüde: yatay taşma, kesilen kapak başlığı, çakışan dokunma alanı, JS hatası denetlenir (varsa çıkış kodu 1).
//
//   npm run shots -- --out screenshots/tur4                 # hepsi (tr+en, 360+390, açık+gece)
//   npm run shots -- --only home,book --lang tr --width 360
//   VITE_FULL=1 npm run shots                               # gizli bölümler dahil eski ekran listesi
//
// Çıktı: <out>/<dil>/<ekran>-<genişlik>-<tema>.png ve <out>/index.html (hepsini yan yana görmek için).
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { startServer, launch, openApp, appCall, fakeAds, layoutProblems, seed } from './lib.mjs';

const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d; };
const OUT = arg('out', 'screenshots/latest');
const LANGS = arg('lang', 'tr,en').split(',');
const WIDTHS = arg('width', '360,390').split(',').map(Number);
const THEMES = arg('theme', 'paper,night').split(',');
const ONLY = arg('only', '') ? arg('only', '').split(',') : null;

const wait = (page, ms = 150) => page.waitForTimeout(ms);
const go = (tab) => async (page) => { await appCall(page, `app.go('${tab}')`); await wait(page); };
const openBook = (id) => async (page) => { await appCall(page, `app.openBook('${id}')`); await wait(page, 250); };
const now = () => Date.now();
const timer = (o) => ({ bookId: 'b1', startedAt: 0, accum: 0, running: false, firstStartedAt: now() - 2e6, ...o });
const coversState = (lang) => {
  const s = seed({}, lang);
  const T = ['Tutunamayanlar', 'Saatleri Ayarlama Enstitüsü', 'KÜRK MANTOLU MADONNA', 'Muvaffakiyetsizleştiricileştiriveremeyebileceklerimizdenmişsinizcesine', 'Şeker Portakalı', 'W', 'Mmmmmmmmmmmm Wwwwwwwww'];
  s.books = T.map((title, i) => ({ id: 'c' + i, title, author: 'Yazar', pages: 100, page: 10, status: 'reading', added: now() - i, quotes: [], rating: 0, finished: null }));
  s.current = 'c0';
  return s;
};
const heatCells = (page) => page.locator('.heat button');

/** Senaryolar: state(lang) → veri, act(page) → ekrana getiren adımlar, sheet: alttan açılan sayfa görüntülenir. */
/** Google/Apple düğmeleri yalnız telefonda çıkar; burada gösterilmiş sayılır. */
const social = (p) => p.evaluate(async () => { window.__social = { providers: ['apple', 'google'], ask: async () => null }; document.querySelector('#view').innerHTML = ''; (await import('/src/app.js')).app.render(); });
const SYNCED = () => ({ userId: 'u', email: 'uzun.bir.eposta.adresi.ornegi@example.com', token: 'x'.repeat(43), epoch: null, cursor: 0, rows: {}, dirty: {}, del: {}, parked: {}, lastAt: 0 });
const SC = {
  intro: { state: (l) => seed({ onboarded: false, introSeen: false, guest: false, books: [], sessions: [] }, l) },
  intro2: { state: (l) => seed({ onboarded: false, introSeen: false, guest: false, books: [], sessions: [] }, l), act: async (p) => { for (let i = 1; i < 2; i++) { await p.click('#introBtn'); await wait(p, 900); } } },
  intro3: { state: (l) => seed({ onboarded: false, introSeen: false, guest: false, books: [], sessions: [] }, l), act: async (p) => { for (let i = 1; i < 3; i++) { await p.click('#introBtn'); await wait(p, 900); } } },
  intro4: { state: (l) => seed({ onboarded: false, introSeen: false, guest: false, books: [], sessions: [] }, l), act: async (p) => { for (let i = 1; i < 4; i++) { await p.click('#introBtn'); await wait(p, 900); } } },
  intro5: { state: (l) => seed({ onboarded: false, introSeen: false, guest: false, books: [], sessions: [] }, l), act: async (p) => { for (let i = 1; i < 5; i++) { await p.click('#introBtn'); await wait(p, 900); } } },
  auth_signup: { state: (l) => seed({ onboarded: false, guest: false, books: [], sessions: [] }, l) },
  auth_login_error: { state: (l) => seed({ onboarded: false, guest: false, books: [], sessions: [] }, l), act: async (p) => { await p.click('[data-mode=login]'); await p.fill('#accE', 'yanlis'); await p.click('#accForm [type=submit]'); await wait(p); } },
  auth_reset: { state: (l) => seed({ onboarded: false, guest: false, books: [], sessions: [] }, l), act: async (p) => { await p.click('[data-mode=login]'); await p.click('[data-mode=forgot]'); await p.click('[data-mode=reset]'); await wait(p); } },
  guest_stats: { state: (l) => seed({}, l), act: go('stats') },
  guest_recs: { state: (l) => seed({}, l), act: async (p) => { await go('library')(p); await p.click('[data-act=openRecs]'); await wait(p); }, sheet: true },
  welcome: { state: (l) => seed({ onboarded: false, books: [], sessions: [] }, l) },
  welcome_book: { state: (l) => seed({ onboarded: false, onbStep: 2, books: [], sessions: [], current: null }, l) },
  welcome_book_added: { state: (l) => seed({ onboarded: false, onbStep: 2, sessions: [] }, l) },
  welcome_remind: { state: (l) => seed({ onboarded: false, onbStep: 3, sessions: [] }, l) },
  today: { state: (l) => seed({}, l) },
  party: { state: (l) => seed({}, l), act: async (p) => { await p.click('[data-act=start]'); await appCall(p, 'st.S.timer.startedAt -= 24 * 60000;'); await p.click('[data-act=stop]'); await wait(p, 400); await p.click('[data-act=saveSession]'); await wait(p, 950); } },
  today_nobook: { state: (l) => seed({ books: [], sessions: [], current: null }, l) },
  today_noquotes: { state: (l) => { const s = seed({}, l); s.books.forEach((b) => { b.quotes = []; }); return s; } },
  today_done: { state: (l) => { const s = seed({}, l); const n = new Date(); n.setMinutes(n.getMinutes() - 40); s.sessions.push({ id: 'x', bookId: 'b1', start: n.getTime(), end: n.getTime() + 25 * 6e4, min: 25, from: 1, to: 2 }); return s; } },
  today_running: { state: (l) => seed({ timer: timer({ startedAt: now() - 754e3, running: true, firstStartedAt: now() - 754e3 }) }, l) },
  today_forgot: { state: (l) => seed({ timer: timer({ startedAt: now() - 7 * 36e5, running: true, firstStartedAt: now() - 7 * 36e5 }) }, l) },
  stop: { state: (l) => seed({ timer: timer({ accum: 1525e3 }) }, l), act: async (p) => { await p.click('[data-act=stop]'); await wait(p, 300); }, sheet: true },
  stop_forgot: { state: (l) => seed({ timer: timer({ startedAt: now() - 5 * 36e5, running: true, firstStartedAt: now() - 5 * 36e5 }) }, l), act: async (p) => { await p.click('[data-act=stop]'); await wait(p, 300); }, sheet: true },
  stop_days: { state: (l) => seed({ timer: timer({ startedAt: now() - 3 * 864e5, running: true, firstStartedAt: now() - 3 * 864e5 }) }, l), act: async (p) => { await p.click('[data-act=stop]'); await wait(p, 300); await p.click('[data-act=saveSession]'); await wait(p); }, sheet: true },
  stop_errors: { state: (l) => seed({ timer: timer({ accum: 1525e3 }) }, l),
    act: async (p) => { await p.click('[data-act=stop]'); await wait(p, 300); await p.fill('#smin', '0'); await p.fill('#spg', '500'); await p.click('[data-act=saveSession]'); await wait(p); }, sheet: true },
  library: { state: (l) => seed({}, l), act: go('library') },
  library_all: { state: (l) => seed({}, l), act: async (p) => { await go('library')(p); await p.click('[data-f=all]'); } },
  library_empty: { state: (l) => seed({ books: [], sessions: [] }, l), act: go('library') },
  lib_search: { state: (l) => { const s = seed({}, l); s.books.push({ id: 'x1', title: 'Işık Hep Yanacak: Çok Uzun Bir Alt Başlıkla Gelen Bir Roman', author: 'Şule Öztürk', pages: 300, page: 40, status: 'reading', added: now(), quotes: [], rating: 0, finished: null }); return s; },
    act: async (p) => { await go('library')(p); await p.fill('#libq', 'ışık'); await wait(p); } },
  lib_nomatch: { state: (l) => seed({}, l), act: async (p) => { await go('library')(p); await p.fill('#libq', 'zzzz'); await wait(p); } },
  lib_sort: { state: (l) => seed({ libSort: 'author' }, l), act: async (p) => { await go('library')(p); await p.click('[data-f=all]'); } },
  free: { state: (l) => seed({}, l), act: async (p) => { await go('library')(p); await p.click('[data-act=openFree]'); await p.waitForSelector('#freeList'); await wait(p); }, sheet: true },
  free_book: { state: (l) => seed({}, l), act: async (p) => { await go('library')(p); await p.click('[data-act=openFree]'); await p.waitForSelector('#freeList'); await p.locator('[data-act=freeOpen]').first().click(); await wait(p); }, sheet: true },
  reader: { state: (l) => seed({}, l), act: async (p) => { await go('library')(p); await p.click('[data-act=openFree]'); await p.waitForSelector('#freeList'); await p.locator('[data-act=freeOpen]').nth(1).click(); await wait(p); await p.click('[data-act=freeRead]'); await p.waitForSelector('#rtext'); await wait(p, 2800); } },
  reader_toc: { state: (l) => seed({}, l), act: async (p) => { await go('library')(p); await p.click('[data-act=openFree]'); await p.waitForSelector('#freeList'); await p.locator('[data-act=freeOpen]').first().click(); await wait(p); await p.click('[data-act=freeRead]'); await p.waitForSelector('#rtext'); await wait(p, 2800); await p.click('[data-act=readerPanel][data-k=toc]'); await wait(p); } },
  covers: { state: coversState, act: go('library') },
  covers_lg: { state: coversState, act: openBook('c3'), sheet: true },
  book: { state: (l) => seed({}, l), act: openBook('b1'), sheet: true },
  book_menu: { state: (l) => seed({}, l), act: async (p) => { await openBook('b1')(p); await p.locator('[data-act=quoteMenu]').first().click(); await wait(p); }, sheet: true },
  book_done: { state: (l) => seed({}, l), act: openBook('b2'), sheet: true },
  book_errors: { state: (l) => seed({}, l), act: async (p) => {
    await openBook('b1')(p); await p.fill('#pg', '999'); await p.click('[data-act=setPage]'); await wait(p, 100);
    await p.click('#tab-sessions'); await p.fill('#sm', '-5'); await p.click('[data-act=addSession]'); await wait(p); }, sheet: true },
  book_sessions: { state: (l) => seed({}, l), act: async (p) => { await openBook('b1')(p); await p.click('#tab-sessions'); await wait(p); }, sheet: true },
  book_review: { state: (l) => seed({}, l), act: async (p) => { await openBook('b2')(p); await p.click('#tab-review'); await wait(p); }, sheet: true },
  book_edit: { state: (l) => seed({}, l), act: async (p) => { await openBook('b1')(p); await p.click('[data-act=editBookInfo]'); await p.fill('#bp', '1'); await p.click('#bi .pri'); await wait(p); }, sheet: true },
  session_edit: { state: (l) => seed({}, l), act: async (p) => { await openBook('b1')(p); await p.click('#tab-sessions'); await p.locator('[data-act=openSession]').first().click(); await p.fill('#et', '0'); await p.click('[data-act=saveEditSession]'); await wait(p); }, sheet: true },
  quick_quote: { state: (l) => seed({}, l), act: async (p) => { await p.click('[data-act=quickQuote]'); await wait(p, 400); }, sheet: true },
  discard: { state: (l) => seed({ timer: timer({ accum: 1525e3 }) }, l), act: async (p) => { await p.click('[data-act=stop]'); await wait(p, 400); await p.click('[data-act=discardSession]'); await wait(p, 300); } },
  privacy: { state: (l) => seed({}, l), fixedH: 800, act: async (p) => { await go('settings')(p); await p.locator('[data-act=legal]').first().click(); await wait(p); } },
  settings_goal: { state: (l) => seed({}, l), act: async (p) => { await go('settings')(p); const i = p.locator('[data-change=goal]'); await i.fill('5000'); await i.blur(); await wait(p); } },
  settings_plus: { state: (l) => seed({ premium: { active: true, plan: 'sayfa_plus_yearly', until: null, dev: true } }, l), act: go('settings') },
  add_same: { state: (l) => seed({}, l), act: async (p) => { await appCall(p, 'app.openAdd()'); await p.fill('#ft', await p.evaluate(async () => (await import('/src/store.js')).S.books[0].title)); await p.click('#addOk'); await wait(p); }, sheet: true },
  book_delete: { state: (l) => seed({}, l), act: async (p) => { await openBook('b1')(p); await p.click('[data-act=delBook]'); await wait(p); }, sheet: true },
  book_delete_done: { state: (l) => seed({}, l), act: async (p) => { await openBook('b2')(p); await p.click('[data-act=delBook]'); await wait(p); }, sheet: true },
  stats: { state: (l) => seed({}, l), act: go('stats') },
  stats_g1: { state: (l) => seed({ yearGoal: 1 }, l), act: go('stats') },
  stats_g12: { state: (l) => seed({ yearGoal: 12 }, l), act: go('stats') },
  stats_g52: { state: (l) => seed({ yearGoal: 52 }, l), act: go('stats') },
  stats_g100: { state: (l) => seed({ yearGoal: 100 }, l), act: go('stats') },
  stats_first: { state: (l) => { const s = seed({}, l); const n = new Date(); const cut = new Date(n.getFullYear(), n.getMonth() - 1, 1).getTime(); s.sessions = s.sessions.filter((x) => x.start >= cut); return s; }, act: go('stats') },
  week: { state: (l) => seed({}, l), act: async (p) => { await go('stats')(p); await heatCells(p).nth(-2).click(); await wait(p); }, sheet: true },
  week_old: { state: (l) => seed({}, l), act: async (p) => { await go('stats')(p); await heatCells(p).nth(-30).click(); await wait(p); }, sheet: true },
  day: { state: (l) => seed({}, l), act: async (p) => { await go('stats')(p); await heatCells(p).nth(-2).click(); await wait(p); await p.locator('.wrow[data-autofocus]').click(); await wait(p); }, sheet: true },
  day_empty: { state: (l) => seed({}, l), act: async (p) => { await go('stats')(p); await heatCells(p).first().click(); await wait(p); await p.locator('.wrow[data-autofocus]').click(); await wait(p); }, sheet: true },
  day_deleted: { state: (l) => seed({}, l), act: async (p) => {
    await appCall(p, "const L = await import('/src/lib/library.js'); L.removeBook(st.S, 'b1'); st.save();");
    await go('stats')(p); await heatCells(p).nth(-2).click(); await wait(p); await p.locator('.wrow[data-autofocus]').click(); await wait(p); }, sheet: true },
  settings: { state: (l) => seed({}, l), act: go('settings') },
  account_signup: { state: (l) => seed({}, l), act: async (p) => { await go('settings')(p); await p.click('[data-mode=signup]'); await wait(p); }, sheet: true },
  account_login_error: { state: (l) => seed({}, l), act: async (p) => { await go('settings')(p); await p.click('[data-mode=login]'); await p.fill('#accE', 'yanlis'); await p.click('#accForm [type=submit]'); await wait(p); }, sheet: true },
  account_reset: { state: (l) => seed({}, l), act: async (p) => { await go('settings')(p); await p.click('[data-mode=login]'); await p.click('[data-mode=forgot]'); await p.click('[data-mode=reset]'); await wait(p); }, sheet: true },
  auth_social: { state: (l) => seed({ onboarded: false, guest: false, books: [], sessions: [] }, l), act: async (p) => { await social(p); } },
  auth_social_login: { state: (l) => seed({ onboarded: false, guest: false, books: [], sessions: [] }, l), act: async (p) => { await social(p); await p.click('[data-mode=login]'); await wait(p); } },
  auth_social_error: { state: (l) => seed({ onboarded: false, guest: false, books: [], sessions: [] }, l), act: async (p) => { await social(p); await p.click('.social.apple'); await wait(p, 400); } },
  account_social: { state: (l) => seed({}, l), act: async (p) => { await social(p); await go('settings')(p); await p.click('[data-mode=login]'); await wait(p); }, sheet: true },
  account_delete_social: { state: (l) => seed({ sync: { ...SYNCED(), methods: ['apple'] } }, l), act: async (p) => { await social(p); await go('settings')(p); await p.click('[data-mode=delete]'); await wait(p); }, sheet: true },
  account_signed: { state: (l) => seed({ sync: SYNCED() }, l), act: go('settings') },
  account_delete: { state: (l) => seed({ sync: SYNCED() }, l), act: async (p) => { await go('settings')(p); await p.click('[data-mode=delete]'); await wait(p); }, sheet: true },
  account_logout: { state: (l) => seed({ sync: SYNCED() }, l), act: async (p) => { await go('settings')(p); await p.click('[data-act=accLogout]'); await wait(p); }, sheet: true },
  paywall: { state: (l) => seed({}, l), act: async (p) => { await appCall(p, "app.openPaywall('settings')"); await wait(p, 300); }, sheet: true },
  paywall_scrolled: { state: (l) => seed({}, l), fixedH: 640, act: async (p) => { await appCall(p, "app.openPaywall('settings')"); await wait(p, 300); await p.evaluate(() => { document.getElementById('sheet').scrollTop = 99999; }); } },
  offer_ad: { state: (l) => seed({}, l), act: async (p) => { await fakeAds(p); await go('settings')(p); await p.click('[data-th=sage]'); await wait(p); }, sheet: true },
  today_rescue: { state: (l) => { const s = seed({}, l), y = new Date(Date.now() - 864e5).toDateString(); s.sessions = s.sessions.filter((x) => new Date(x.start).toDateString() !== y); return s; }, act: async (p) => { await fakeAds(p); await appCall(p, 'app.render()'); await wait(p); } },
  offer: { state: (l) => seed({}, l), act: async (p) => { await appCall(p, "app.offer('streak_risk')"); await wait(p); }, sheet: true },
  card: { state: (l) => seed({}, l), act: async (p) => { await appCall(p, "app.openCard('quote', { bookId: 'b1', quoteId: 'q1' })"); await wait(p, 1200); }, sheet: true },
  recs: { state: (l) => seed({}, l), act: async (p) => {
    const code = (await p.evaluate(() => document.documentElement.lang)) === 'tr' ? 'tur' : 'eng';
    const T = ['Huzur', 'Muvaffakiyetsizleştiricileştiriveremeyebileceklerimizdenmişsinizcesine', 'Yer Demir Gök Bakır: Uzun Alt Başlıklı Bir Baskı, Önsöz ve Notlarıyla Birlikte'];
    await p.route('https://openlibrary.org/**', (r) => r.fulfill({ json: { docs: T.map((title, i) => ({ title, author_name: ['Yazar ' + i], number_of_pages_median: 300, cover_i: i + 1, editions: { docs: [{ title, language: [code] }] } })) } }));
    await go('library')(p); await p.click('[data-act=openRecs]'); await p.waitForSelector('.recs, .empty'); await wait(p); }, sheet: true },
  recs_loading: { state: (l) => seed({}, l), act: async (p) => {
    await p.route('https://openlibrary.org/**', (r) => new Promise((ok) => { setTimeout(ok, 1500); }).then(() => r.abort()).catch(() => { /* sekme kapandı */ }));
    await go('library')(p); await p.click('[data-act=openRecs]'); await wait(p, 700); }, sheet: true },
  recs_off: { state: (l) => seed({}, l), act: async (p) => { await go('library')(p); await p.click('[data-act=openRecs]'); await p.waitForSelector('#sheet .empty'); await wait(p); }, sheet: true },
  add: { state: (l) => seed({}, l), act: async (p) => { await appCall(p, 'app.openAdd()'); await wait(p); }, sheet: true },
  goodreads: { state: (l) => seed({}, l), act: async (p) => { await appCall(p, 'app.openAdd()'); await p.click('[data-act=goodreadsGuide]'); await wait(p); }, sheet: true }
};

/** Sade sürümün ekranları (varsayılan). Ortak olanlar yukarıdaki listeden alınır. */
const few = (l) => { const s = seed({}, l); s.books.push(...[['Beyaz Zambaklar Ülkesinde', 'Grigoriy Petrov', 'reading', 54, 160], ['Puslu Kıtalar Atlası', 'İhsan Oktay Anar', 'tbr', 0, 238], ['Şeker Portakalı', 'José Mauro de Vasconcelos', 'tbr', 0, 200]].map(([title, author, status, page, pages], i) => ({ id: 'f' + i, title, author, status, page, pages, pageAt: page ? now() : 0, log: page ? [[8, 12], [6, 21], [3, 33], [0, 54]].map(([d, p]) => ({ p, at: now() - d * 864e5 })) : [], added: now() - i * 1e6, rating: 0, finished: null, quotes: [], isbn: '', cover: '' }))); return s; };
const one = (l) => { const s = few(l); s.books = s.books.slice(-3); s.current = 'f0'; return s; };
const pick = (...names) => Object.fromEntries(names.map((n) => [n, SC[n]]));
const SIMPLE = {
  ...pick('intro', 'intro2', 'intro3', 'auth_signup', 'auth_login_error', 'auth_reset', 'auth_social'),
  home: { state: few }, home_one: { state: one },
  home_empty: { state: (l) => seed({ books: [], sessions: [], current: null }, l) },
  home_noreading: { state: (l) => { const s = seed({}, l); s.books = s.books.filter((b) => b.status !== 'reading'); return s; } },
  home_error: { state: one, act: async (p) => { await p.fill('#pg_home', '999'); await p.click('#pf_home .send'); await wait(p); } },
  home_saved: { state: one, fixedH: 800, act: async (p) => { await p.click('[data-act=bumpPage]'); await p.click('#pf_home .send'); await wait(p, 400); } },
  library: { state: few, act: go('library') },
  ...pick('library_all', 'library_empty', 'lib_search', 'lib_nomatch', 'covers'),
  covers_home: { state: coversState }, covers_lg: SC.covers_lg,
  book: { state: few, act: openBook('f0'), sheet: true },
  ...pick('book_done', 'book_edit', 'book_delete', 'book_delete_done', 'add', 'add_same', 'goodreads', 'settings', 'account_signup', 'account_signed', 'account_delete', 'account_logout', 'privacy')
};
const LIST = process.env.VITE_FULL === '1' ? SC : SIMPLE;

const server = await startServer();
const browser = await launch();
const problems = [];
let shots = 0, safeAreaOk = true;
const index = [];
try {
  for (const lang of LANGS) {
    mkdirSync(join(OUT, lang), { recursive: true });
    for (const [name, sc] of Object.entries(LIST)) {
      if (ONLY && !ONLY.includes(name)) continue;
      const row = [];
      for (const w of WIDTHS) for (const theme of THEMES) {
        const state = sc.state(lang); state.theme = theme;
        if (/^(stats|week|day|recs)/.test(name)) state.sync = SYNCED();   // bu bölümler hesapla açılır
        const { page, ctx, errors, safeArea } = await openApp(browser, server.url, { width: w, height: sc.fixedH || 800, state });
        safeAreaOk = safeAreaOk && safeArea;
        try {
          if (sc.act) await sc.act(page);
          await wait(page, 250);
          if (!sc.fixedH) {
            const h = await page.evaluate(() => { const s = document.getElementById('sheet'); return Math.max(800, s.classList.contains('on') ? Math.ceil(s.scrollHeight / 0.92) + 20 : document.documentElement.scrollHeight); });
            await page.setViewportSize({ width: w, height: Math.min(h, 4000) });
            await wait(page, 200);
          }
          for (const pr of await layoutProblems(page)) problems.push(`${lang}/${name} ${w} ${theme}: ${pr}`);
          for (const e of errors) problems.push(`${lang}/${name} ${w} ${theme}: JS hatası: ${e}`);
          const file = `${name}-${w}-${theme}.png`;
          await page.screenshot({ path: join(OUT, lang, file) });
          row.push(`${lang}/${file}`); shots++;
        } catch (e) {
          problems.push(`${lang}/${name} ${w} ${theme}: adım başarısız: ${e.message.split('\n')[0]}`);
        } finally { await ctx.close(); }
      }
      index.push(`<h3>${lang} · ${name}</h3><div>${row.map((f) => `<a href="${f}"><img src="${f}" loading="lazy"></a>`).join('')}</div>`);
    }
  }
} finally {
  await browser.close();
  await server.close();
}
writeFileSync(join(OUT, 'index.html'), `<!doctype html><meta charset="utf-8"><title>Sayfa ekranları</title>
<style>body{font:14px system-ui;background:#888;margin:16px}div{display:flex;gap:10px;align-items:flex-start;overflow-x:auto}img{width:240px;display:block}h3{color:#fff}</style>${index.join('')}`);
console.log(`${shots} ekran görüntüsü → ${OUT}  (çentik taklidi: ${safeAreaOk ? 'var' : 'bu Chromium sürümünde yok'})`);
if (problems.length) { console.log('SORUNLAR:\n' + problems.join('\n')); process.exitCode = 1; } else console.log('Taşma, kesik kapak, çakışan dokunma alanı ve JS hatası yok.');
