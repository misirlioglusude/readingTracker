// Uçtan uca deneme ve ekran görüntüsü betiklerinin ortak parçaları (Playwright + Vite).
// Kullanım: CLAUDE.md "Betikler". Tarayıcı: yalnız Chromium (npx playwright install chromium).
import { chromium } from 'playwright';
import { createServer } from 'vite';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));

/** Vite geliştirme sunucusunu (boş bir portta) başlatır. */
export async function startServer() {
  // Yerel hesap sunucusu açıksa sahte oturumu reddedip ekranları değiştirmesin: hesap açık, adres ölü.
  process.env.VITE_API_URL ||= 'http://localhost:9';
  process.env.VITE_ADS_TEST ||= '1';   // reklam yalnız fakeAds() takılan sekmelerde çıkar (eklenti yoksa düğme yok)
  const server = await createServer({ root: ROOT, logLevel: 'silent', server: { port: 0, strictPort: false } });
  await server.listen();
  const url = server.resolvedUrls.local[0];
  return { url, close: () => server.close() };
}

/** Chromium (başsız). */
export const launch = () => chromium.launch();

/**
 * Yeni sekme: istenen genişlik, Sayfa verisi (uygulama yüklenmeden localStorage'a yazılır), internet KAPALI
 * (yalnız localhost), çentik taklidi (üst 47 / alt 34 px; tarayıcı desteklemiyorsa atlanır), JS hata toplama.
 * @returns {{ page, ctx, errors:string[], safeArea:boolean }}
 */
export async function openApp(browser, url, { width = 390, height = 800, state = null, offline = true } = {}) {
  const ctx = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 1, isMobile: true, hasTouch: true, locale: 'tr-TR' });
  if (offline) await ctx.route('**/*', (r) => (new URL(r.request().url()).hostname === 'localhost' ? r.continue() : r.abort('internetdisconnected')));
  if (state) {
    await ctx.addInitScript((s) => {
      if (sessionStorage.getItem('__seeded')) return;   // yalnız ilk yüklemede (yeniden yükleme denemeleri bozulmasın)
      sessionStorage.setItem('__seeded', '1');
      localStorage.clear();
      localStorage.setItem('sayfa.v2', s);
      localStorage.setItem('sayfa.v2.at', String(Date.now() + 1e9));
    }, JSON.stringify(state));
  }
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  let safeArea = false;
  try {
    const cdp = await ctx.newCDPSession(page);
    await cdp.send('Emulation.setSafeAreaInsetsOverride', { insets: { top: 47, bottom: 34, left: 0, right: 0 } });
    safeArea = true;
  } catch (e) { /* bu Chromium sürümünde yok */ }
  await page.goto(url);
  await page.waitForFunction(() => document.querySelector('#view') && document.querySelector('#view').children.length > 0);
  await page.evaluate(() => document.fonts.ready);
  return { page, ctx, errors, safeArea };
}

/**
 * Sahte AdMob eklentisi (sayfa yenilenince gider). window.__ads: { log, fill, cancel } → fill:false reklam yok, cancel:true yarıda kapatır.
 */
export const fakeAds = (page) => page.evaluate(() => {
  const on = {}, fire = (n) => [...(on[n] || [])].forEach((f) => f({}));
  const X = window.__ads = { log: [], fill: true, cancel: false };
  const info = { status: 'NOT_REQUIRED', canRequestAds: true, privacyOptionsRequirementStatus: 'NOT_REQUIRED' };
  const load = async () => { if (!X.fill) throw new Error('no fill'); };
  const AdMob = {
    requestConsentInfo: async () => info, initialize: async () => {}, prepareInterstitial: load, prepareRewardVideoAd: load,
    showInterstitial: async () => { X.log.push('break'); fire('interstitialAdShowed'); setTimeout(() => fire('interstitialAdDismissed'), 600); },
    showRewardVideoAd: async () => {
      X.log.push('reward');
      if (X.cancel) throw Object.assign(new Error('x'), { code: 'REWARDED_AD_CANCELLED' });
      setTimeout(() => fire('onRewardedVideoAdDismissed'), 200); return { type: 'x', amount: 1 };
    },
    addListener: async (n, f) => { (on[n] ||= new Set()).add(f); return { remove: () => on[n].delete(f) }; }
  };
  const c = window.Capacitor = window.Capacitor || {};
  c.Plugins = { ...c.Plugins, AdMob }; c.getPlatform = c.getPlatform || (() => 'ios');
});

/** Uygulama modüllerine sayfa içinden erişim (Vite geliştirme sunucusu kaynak dosyaları verir). */
export const appCall = (page, fn, arg) => page.evaluate(async ([src, a]) => {
  const app = (await import('/src/app.js')).app;
  const st = await import('/src/store.js');
  // eslint-disable-next-line no-new-func
  return new Function('app', 'st', 'a', `return (async () => { ${src} })()`)(app, st, a);
}, [fn, arg]);

/** Ekranda yatay taşma, kesilen kapak başlığı ve çakışan dokunma alanları. */
export async function layoutProblems(page) {
  return page.evaluate(() => {
    const W = document.documentElement.clientWidth, out = [];
    for (const el of document.querySelectorAll('#view *, #sheet *')) {
      const r = el.getBoundingClientRect();
      if (!r.width || getComputedStyle(el).position === 'fixed' || el.closest('.chips:not(.wrap):not(.seg)') || el.closest('.segscroll') || el.closest('.shelf') || el.closest('.strip') || el.closest('.heroes') || el.closest('svg') || el.closest('.slide[aria-hidden=true]')) continue;
      if (r.right > W + 1 || r.left < -1) { out.push('taşma: ' + (el.className && el.className.baseVal === undefined ? el.className : el.tagName)); break; }
    }
    for (const e of document.querySelectorAll('.cover .ct')) if (e.scrollWidth > e.clientWidth + 1) out.push('kapak kesik: ' + e.textContent.slice(0, 20));
    // Dokunma alanları: takvim kareleri ve hafta satırları birbirinin üstüne binmemeli
    for (const sel of ['.heat button', '.wrow']) {
      const rs = [...document.querySelectorAll(sel)].map((e) => e.getBoundingClientRect()).filter((r) => r.width);
      for (let i = 0; i < rs.length; i++) for (let j = i + 1; j < rs.length; j++) {
        const a = rs[i], b = rs[j];
        if (a.left < b.right - 0.5 && b.left < a.right - 0.5 && a.top < b.bottom - 0.5 && b.top < a.bottom - 0.5) { out.push('çakışan dokunma alanı: ' + sel); i = rs.length; break; }
      }
    }
    return out;
  });
}

/* ---------- örnek veri (uzun başlıklar, uzun alıntılar, 23 günlük seri, birkaç yıllık Goodreads geçmişi) ---------- */
const DAY = 864e5;
export function seed(o = {}, lang = 'tr') {
  const now = Date.now();
  const at = (daysAgo, h = 21) => { const d = new Date(now - daysAgo * DAY); d.setHours(h, 0, 0, 0); return d.getTime(); };
  const books = [
    { id: 'b1', title: 'Saatleri Ayarlama Enstitüsü: Uzun Başlıklı Bir Baskı ve Önsözüyle', author: 'Ahmet Hamdi Tanpınar ve Çok Uzun Bir Çevirmen Adı', pages: 412, page: 131, status: 'reading', isbn: '', cover: '', rating: 0, added: at(40), finished: null,
      quotes: [
        { id: 'q1', text: 'İnsan bazen bir kitabın tek bir cümlesinde kendi hayatını bulur ve o cümleyi yıllarca taşır; altını çizdiğin her satır kendine yazdığın bir mektuptur.', page: '131', at: at(2) },
        { id: 'q2', text: 'Kısa alıntı.', page: '', at: at(5) },
        { id: 'q3', text: 'UzunkelimelerdenoluşanbölünmesizbirsatırdenemesiçokuzunbirkelimeİĞÜŞÖÇığüşöç', page: '1024', at: at(6) }] },
    { id: 'b2', title: 'Kürk Mantolu Madonna', author: 'Sabahattin Ali', pages: 160, page: 160, status: 'done', isbn: '', cover: '', rating: 4, added: at(80), finished: at(20), quotes: [], reflection: ['Yalnızlık ve sevgi üzerine.', 'Raif Efendi’nin sessizliği.', ''] },
    { id: 'b3', title: 'İnce Memed', author: 'Yaşar Kemal', pages: 436, page: 0, status: 'tbr', isbn: '', cover: '', rating: 0, added: at(3), finished: null, quotes: [] },
    { id: 'b4', title: 'Tutunamayanlar', author: 'Oğuz Atay', pages: 724, page: 80, status: 'dnf', isbn: '', cover: '', rating: 0, added: at(100), finished: null, quotes: [] }
  ];
  for (let y = 2021; y <= 2025; y++) for (let i = 0; i < 3 + (y % 4); i++) books.push({ id: `g${y}${i}`, title: `Goodreads Kitabı ${y}-${i}`, author: 'Yazar', pages: 200, page: 200, status: 'done', isbn: '', cover: '', rating: 3, added: new Date(y, 1, 1).getTime(), finished: new Date(y, 2 + i, 10).getTime(), quotes: [], source: 'goodreads' });
  const sessions = [];
  for (let d = 1; d <= 22; d++) sessions.push({ id: 's' + d, bookId: 'b1', start: at(d), end: at(d) + 25 * 6e4, min: 20 + (d % 15), from: 100 + d, to: 105 + d });
  for (let d = 23; d <= 60; d += 2) sessions.push({ id: 't' + d, bookId: 'b2', start: at(d), end: at(d) + 30 * 6e4, min: 30, from: d, to: d + 8 });
  return Object.assign({
    v: 2, lang, goalMin: 20, yearGoal: 24, remind: { on: false, time: '21:30' }, theme: 'paper', cardDesign: 'defter', cardSignature: true,
    books, sessions, timer: { bookId: null, startedAt: 0, accum: 0, running: false, firstStartedAt: 0 }, current: 'b1', onboarded: true, introSeen: true, guest: true,
    installedAt: at(90), premium: { active: false, plan: null, until: null, dev: false }, freezes: [], freezeUse: {}, scans: {},
    offers: { lastShownAt: now, shown: {}, dismissed: {} }, events: []
  }, o);
}
