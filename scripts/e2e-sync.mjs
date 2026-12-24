// İki "telefon" (iki ayrı tarayıcı bağlamı) ↔ gerçek sunucu ↔ ayrı veritabanı (sayfa_test_e2e).
//   npm run db:up && npm run e2e:sync        (gizli bölümlerle: başına VITE_FULL=1)
import pg from '../server/node_modules/pg/lib/index.js';
import { connection } from '../server/env.mjs';
import { migrate } from '../server/migrate.mjs';
import { createAuth } from '../server/auth.mjs';
import { createApp } from '../server/http.mjs';
import { createLimiter } from '../server/limit.mjs';
import { createSync } from '../server/sync.mjs';
import { startServer, launch, openApp, seed } from './lib.mjs';
import { createVerifier } from '../server/identity.mjs';
import { generateKeyPairSync, sign } from 'node:crypto';
import { isDeepStrictEqual } from 'node:util';

// Google/Apple penceresi yerine kendi anahtarımızla imzalanmış kimlik; sunucudaki doğrulama gerçek.
const rsa = generateKeyPairSync('rsa', { modulusLength: 2048 }), b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
const ISS = { google: 'https://accounts.google.com', apple: 'https://appleid.apple.com' };
const signed = (provider, who, nonce) => { const x = `${b64({ alg: 'RS256', kid: 'k' })}.${b64({ iss: ISS[provider], aud: 'test', exp: Date.now() / 1000 + 600, email_verified: true, nonce, ...who })}`; return `${x}.${sign('sha256', Buffer.from(x), rsa.privateKey).toString('base64url')}`; };
const verifyIdentity = createVerifier({ audiences: { google: ['test'], apple: ['test'] }, fetchJson: async () => ({ keys: [{ ...rsa.publicKey.export({ format: 'jwk' }), kid: 'k' }] }) });

const FULL = process.env.VITE_FULL === '1';   // gizli bölümler açık: İstatistik adımları da koşar
const DB = FULL ? 'sayfa_test_e2e_full' : 'sayfa_test_e2e', origins = new Set(), codes = [];
const root = new pg.Client(connection('admin')); await root.connect();
await root.query(`drop database if exists ${DB} with (force)`); await root.query(`create database ${DB}`); await migrate(DB);
const pool = new pg.Pool(connection('app', DB)), limiter = createLimiter();
const api = createApp({ auth: createAuth({ pool, limiter, sendCode: async (e, c) => { codes.push(c); }, verifyIdentity }), sync: createSync({ pool, limiter }), origins });
await new Promise((r) => api.listen(0, '127.0.0.1', r));
process.env.VITE_API_URL = `http://localhost:${api.address().port}`;
const web = await startServer(); origins.add(new URL(web.url).origin);
const browser = await launch();
let bad = 0;
const ok = (name, cond, info = '') => { console.log(`${cond ? '✓' : '✗'} ${name}${cond ? '' : '  → ' + JSON.stringify(info)}`); if (!cond) bad++; };
const run = (p, src, a) => p.page.evaluate(async ([s, x]) => {
  const st = await import('/src/store.js'), sy = await import('/src/sync.js');
  return new Function('st', 'sy', 'a', `return (async () => { ${s} })()`)(st, sy, x);
}, [src, a]);
const sync = (p) => run(p, 'await sy.syncNow(); return sy.syncInfo()');
const state = (p) => run(p, 'const { sync, events, offers, ...s } = st.S; return JSON.parse(JSON.stringify(s))');
const B = (s, id) => s.books.find((b) => b.id === id);

try {
  const A = await openApp(browser, web.url, { state: seed() });
  const empty = seed({ books: [], sessions: [], current: null, goalMin: 10 });
  const C = await openApp(browser, web.url, { state: empty });

  const r0 = await run(A, "await sy.signUp('iki@example.com', 'uzun-bir-sifre'); return sy.syncInfo()");
  ok('hesap açınca defter gider', r0.state === 'idle' && r0.pending === 0 && r0.parked === 0, r0);
  await run(C, "await sy.signIn('iki@example.com', 'uzun-bir-sifre')");
  let a = await state(A), c = await state(C);
  ok('yeni telefona bütün kitap ve oturumlar gelir', c.books.length === a.books.length && c.sessions.length === a.sessions.length && c.goalMin === 20, [c.books.length, c.sessions.length]);
  ok('alıntılar ve özet birebir', JSON.stringify(B(c, 'b1').quotes.map((q) => q.text).sort()) === JSON.stringify(B(a, 'b1').quotes.map((q) => q.text).sort()) && JSON.stringify(B(c, 'b2').reflection) === JSON.stringify(B(a, 'b2').reflection));
  ok('ekran kendiliğinden yenilenir', (await C.page.locator('#view').innerText()).includes('Saatleri Ayarlama'));

  await C.ctx.setOffline(true);
  await run(C, "st.book('b1').rating = 5; st.save()"); await run(A, "st.book('b1').page = 222; st.save()"); await sync(A);
  ok('internet yokken uygulama çalışır, durum "offline"', (await sync(C)).state === 'offline');
  await C.page.waitForTimeout(100); await C.ctx.setOffline(false);
  await C.page.waitForFunction(async () => { const st = await import('/src/store.js'); return st.book('b1').page === 222; }, null, { timeout: 8000 }).catch(() => {});
  await sync(C); await sync(A); a = await state(A); c = await state(C);
  ok('internet gelince kendiliğinden birleşir, iki değişiklik de kalır', B(a, 'b1').page === 222 && B(a, 'b1').rating === 5 && B(c, 'b1').page === 222 && B(c, 'b1').rating === 5, [B(a, 'b1'), B(c, 'b1')]);

  await run(A, "Object.assign(st.book('b1'), { pal: 'teal', pageAt: 1766500000000, log: [{ p: 200, at: 1766400000000 }, { p: 222, at: 1766500000000 }] }); st.save()");
  await sync(A); await sync(C); a = await state(A); c = await state(C);
  ok('sade sürüm: okuma kartı, son not ve kitap rengi öteki telefona gider', ['pal', 'pageAt', 'log'].every((k) => B(a, 'b1')[k] && isDeepStrictEqual(B(c, 'b1')[k], B(a, 'b1')[k])), [B(a, 'b1'), B(c, 'b1')]);

  await run(A, "st.book('b3').page = 7; st.save()");
  await C.page.waitForTimeout(0); await A.page.waitForTimeout(3500); await sync(C);
  ok('kayıttan birkaç saniye sonra kendiliğinden gider', B(await state(C), 'b3').page === 7);

  await C.page.evaluate(async () => (await import('/src/app.js')).app.openBook('b3'));
  await run(A, "st.book('b3').page = 9; st.save()"); await sync(A); await sync(C);
  const during = B(await state(C), 'b3').page; await C.page.keyboard.press('Escape'); await sync(C);
  ok('açık pencerenin altından veri değişmez; kapanınca gelir', during === 7 && B(await state(C), 'b3').page === 9, during);

  await A.page.evaluate(async () => (await import('/src/app.js')).app.openBook('b1'));
  await A.page.locator('#sheet [data-act="delBook"]').click(); await A.page.locator('[data-act="confirmYes"]').click();
  await sync(A); await sync(C); c = await state(C);
  ok('ekrandan silinen kitap öteki telefondan da gider, okuma geçmişi kalır', !B(c, 'b1') && c.sessions.filter((s) => s.bookId === 'b1' && s.bookTitle).length === 22, c.sessions.length);

  await C.page.reload(); await C.page.waitForFunction(() => document.querySelector('#view').children.length > 0);
  const r1 = await sync(C); ok('kapat-aç sonrası oturum sürer', r1.state === 'idle' && r1.email === 'iki@example.com', r1);

  await run(C, 'await sy.signOut()'); const other = await run(C, "try { await sy.signUp('baska@example.com', 'uzun-bir-sifre'); return 'girdi' } catch (e) { return e.code }");
  ok('başka hesaba sessizce karışmaz', other === 'other_account', other);
  await run(C, "st.book('b3').page = 11; st.save(); await sy.signIn('iki@example.com', 'uzun-bir-sifre')"); await sync(A);
  ok('çıkışlıyken yapılan değişiklik, girince gider', B(await state(A), 'b3').page === 11);

  const n = (await state(A)).books.length;
  await run(C, 'st.reset()'); await sync(C); await sync(A);
  ok('"Tüm verileri sil" yalnız o telefonu boşaltır', (await state(C)).books.length === 0 && (await state(A)).books.length === n);
  await run(A, "await sy.deleteAccount('uzun-bir-sifre')");
  const { rows: [x] } = await pool.query('select count(*)::int as n from users where email = $1', ['iki@example.com']);
  ok('hesap silinince sunucu boşalır, telefondaki defter kalır', x.n === 0 && (await state(A)).books.length === n && (await run(A, 'return sy.syncInfo().state')) === 'off');

  /* ---------- hesap ekranları: gerçek tıklama ve yazma ---------- */
  // Pencere kapanınca 350 ms dokunuş yutulur (main.js ghostUntil): insan hızında dokun.
  const tap = async (p, sel) => { await p.page.waitForTimeout(360); await p.page.locator(sel).first().click(); };
  const open = async (p, mode) => { await p.page.evaluate(async () => (await import('/src/app.js')).app.go('settings')); await tap(p, `#accCard [data-mode="${mode}"]`); };
  const fill = async (p, o) => { for (const [id, v] of Object.entries(o)) await p.page.fill('#' + id, v); await tap(p, '#accForm [type=submit]'); };
  const err = (p) => p.page.locator('#accErr:not(:empty)').first().innerText({ timeout: 5000 });
  const toastIs = (p, s) => p.page.waitForFunction((x) => document.querySelector('#toast').textContent.includes(x), s, { timeout: 8000 }).then(() => true, async () => p.page.locator('#toast').innerText());
  const is = (name, r) => ok(name, r === true, r);
  const P1 = 'birinci sifre', P2 = 'ikinci uzun sifre';

  await A.page.evaluate(async () => (await import('/src/app.js')).app.render()); ok('hesap silinince giriş sayfası açılır', await A.page.locator('#authPage').count() === 1); await tap(A, '[data-act=accGuest]');
  await open(A, 'signup'); await fill(A, { accE: 'yanlis', accP: P1 }); ok('geçersiz e-posta söylenir', (await err(A)).includes('E-posta'));
  await fill(A, { accE: 'ekran@example.com', accP: 'kisa' }); ok('kısa şifre söylenir, e-posta yazılı kalır', (await err(A)).includes('10') && await A.page.inputValue('#accE') === 'ekran@example.com');
  await tap(A, '[data-act=accShow]'); ok('şifre gösterilebilir', await A.page.getAttribute('#accP', 'type') === 'text');
  await fill(A, { accP: P1 }); is('hesap açılır', await toastIs(A, 'Hesabın hazır'));
  ok('kartta e-posta ve "Eşitlendi"', /ekran@example\.com[\s\S]*Eşitlendi/.test(await A.page.locator('#accCard').innerText()));

  const D = await openApp(browser, web.url, { state: seed({ books: [], sessions: [], current: null, onboarded: false, introSeen: false, guest: false, onbStep: 1 }) });
  await tap(D, '[data-act=introNext][data-mode=login]'); await fill(D, { accE: 'ekran@example.com', accP: 'yanlis sifre 1' }); ok('yanlış şifre söylenir', (await err(D)).includes('yanlış'));
  await fill(D, { accP: P1 }); is('yeni telefonda tanıtımdan giriş', await toastIs(D, 'Tekrar hoş geldin'));
  ok('kurulum atlanır, defter gelir, Bugün açılır', (await D.page.locator('#nav [data-tab=today][aria-current=page]').count()) === 1 && (await state(D)).onboarded && (await state(D)).books.length === n);

  await open(D, 'change'); await fill(D, { accO: 'yanlis sifre 1', accP: P2 }); ok('yanlış eski şifre söylenir', (await err(D)) === 'Şifre yanlış.');
  await fill(D, { accO: P1 }); is('şifre değişir', await toastIs(D, 'Şifren değişti'));
  await A.page.evaluate(async () => (await import('/src/app.js')).app.go('settings')); await tap(A, '[data-act=accSync]');
  await A.page.waitForSelector('#accCard [data-mode=login]', { timeout: 5000 }).catch(() => {});
  ok('diğer telefonda oturum kapanır, kart girişe döner, defter durur', /Oturum kapalı/.test(await A.page.locator('#accCard').innerText()) && (await state(A)).books.length === n);

  await tap(A, '#accCard [data-mode=login]'); ok('e-posta hazır gelir', await A.page.inputValue('#accE') === 'ekran@example.com');
  await tap(A, '[data-mode=forgot]'); await tap(A, '#accForm [type=submit]'); await A.page.waitForSelector('#accC');
  for (let i = 0; i < 50 && !codes.length; i++) await A.page.waitForTimeout(50);
  await fill(A, { accC: 'AAAA-BBBB-CCCC', accP: P1 }); ok('yanlış kod söylenir', (await err(A)).includes('Kod yanlış'));
  await fill(A, { accC: codes.at(-1).toLowerCase() }); is('kodla yeni şifre ve giriş', await toastIs(A, 'Tekrar hoş geldin'));

  await run(A, "st.book('b3').page = 21; st.save()"); await A.ctx.setOffline(true);
  await tap(A, '[data-act=accLogout]'); await tap(A, '[data-act=confirmExtra]'); is('internet yokken "defteri de sil" hiçbir şey silmez', await toastIs(A, 'hiçbir şey silinmedi'));
  ok('defter yerinde', (await state(A)).books.length === n); await A.ctx.setOffline(false); await sync(A);

  await tap(A, '[data-act=accLogout]'); await tap(A, '[data-act=confirmYes]'); is('çıkış: defter telefonda kalır', await toastIs(A, 'bu telefonda duruyor'));
  ok('çıkınca giriş sayfası, e-posta hazır', await A.page.locator('#authPage').count() === 1 && await A.page.inputValue('#accE') === 'ekran@example.com');
  await tap(A, '#authPage [data-mode=signup]'); await fill(A, { accE: 'diger@example.com', accP: P1 });
  await A.page.waitForSelector('[data-act=confirmExtra]'); ok('başka hesap: önce sorar', (await A.page.locator('#sheet').innerText()).includes('ekran@example.com'));
  await tap(A, '[data-act=confirmYes]'); is('temizle ve gir', await toastIs(A, 'Hesabın hazır'));
  const a2 = await state(A); ok('yeni hesaba eski defter karışmaz, karşılama açılmaz', a2.books.length === 0 && a2.onboarded);

  await sync(D); await open(D, 'login'); await fill(D, { accP: P1 }); is('şifre sıfırlanınca düşen telefon yeniden girer', await toastIs(D, 'Tekrar hoş geldin'));
  ok('öteki telefondaki değişiklik gelir', B(await state(D), 'b3').page === 21);
  await open(D, 'delete'); await fill(D, { accP: P1 }); is('hesap silinir', await toastIs(D, 'Hesabın silindi'));
  ok('giriş sayfasına döner, defter durur', await D.page.locator('#authPage').count() === 1 && (await state(D)).books.length === n);
  await tap(D, '[data-act=accGuest]');
  if (FULL) { await tap(D, '#nav [data-tab=stats]'); ok('hesapsız devam: uygulama açılır, İstatistik kapalı', await D.page.locator('.heat').count() === 0);
  await tap(D, '#view [data-mode=signup]'); await fill(D, { accE: 'yeni@example.com', accP: P1 }); is('İstatistik ekranından hesap açılır', await toastIs(D, 'Hesabın hazır'));
  ok('İstatistik yerinde açılır', await D.page.locator('.heat').count() === 1); } else {
    ok('hesapsız devam: uygulama açılır', await D.page.locator('#nav [data-tab=today]').count() === 1);
    await open(D, 'signup'); await fill(D, { accE: 'yeni@example.com', accP: P1 }); is("Ayarlar'dan hesap açılır", await toastIs(D, 'Hesabın hazır')); }
  await tap(D, '#nav [data-tab=settings]'); await tap(D, '[data-act=accLogout]'); await tap(D, '[data-act=confirmExtra]'); is('defteri de sil', await toastIs(D, 'hesabında duruyor'));
  ok('telefon tanıtıma döner', await D.page.locator('#introPage').count() === 1 && (await state(D)).books.length === 0);

  /* ---------- Google / Apple ---------- */
  const person = { google: { sub: 'g1', email: 'gul@example.com' }, apple: { sub: 'a1', email: 'elma@example.com' } };
  const fresh = (o = {}) => seed({ books: [], sessions: [], current: null, guest: false, ...o });
  const G = await openApp(browser, web.url, { state: fresh() });
  await G.page.exposeFunction('__sign', (p, n) => (person[p] ? signed(p, person[p], n) : null));
  const fake = async (list) => { await G.page.evaluate(async (l) => {
    window.__social = { providers: l, ask: async (p, n) => { const token = await window.__sign(p, n); return token && { token }; } };
    (await import('/src/store.js')).S.lang = 'tr'; document.querySelector('#view').innerHTML = ''; (await import('/src/app.js')).app.render();
  }, list); };
  ok('kimlik ayarı yokken düğme yok', await G.page.locator('.social').count() === 0);
  await fake(['apple', 'google']); ok('giriş sayfasında iki düğme', await G.page.locator('#authPage .social').count() === 2);
  const keep = person.google; person.google = null; await tap(G, '.social.google'); await G.page.waitForTimeout(400);
  ok('pencereden vazgeçince sayfa olduğu gibi, hata yok', await G.page.locator('#authPage').count() === 1 && await G.page.locator('#accErr').innerText() === '' && !(await G.page.locator('.social.google').isDisabled()));
  person.google = keep; await tap(G, '.social.google'); is('Google ile hesap açılır', await toastIs(G, 'Hesabın hazır'));
  await tap(G, '#nav [data-tab=settings]'); ok('şifresiz hesapta "Şifreyi değiştir" yok', await G.page.locator('#accCard [data-mode=change]').count() === 0 && /gul@example/.test(await G.page.locator('#accCard').innerText()));
  await tap(G, '[data-act=accLogout]'); await tap(G, '[data-act=confirmYes]'); await toastIs(G, 'bu telefonda duruyor');
  await tap(G, '.social.google'); is('aynı kişi yeniden girer', await toastIs(G, 'Tekrar hoş geldin'));

  await tap(G, '#nav [data-tab=settings]'); await tap(G, '[data-act=accLogout]'); await tap(G, '[data-act=confirmYes]'); await G.page.waitForSelector('#authPage');
  const count = async (e) => (await pool.query('select count(*)::int as n from users where email = $1', [e])).rows[0].n;
  await tap(G, '.social.apple'); await G.page.waitForSelector('[data-act=confirmExtra]');
  ok('başka hesabın defteri varken sorulur, seçmeden hesap açılmaz', (await G.page.locator('#sheet').innerText()).includes('gul@example.com') && await count('elma@example.com') === 0);
  await tap(G, '[data-act=confirmYes]'); is('seçince Apple ile hesap açılır', await toastIs(G, 'Hesabın hazır')); ok('yeni hesap sunucuda', await count('elma@example.com') === 1);
  await G.page.evaluate(async () => (await import('/src/app.js')).app.go('settings')); await tap(G, '#accCard [data-mode=delete]');
  ok('şifresiz silmede şifre alanı yok, yalnız Apple', await G.page.locator('#sheet #accP').count() === 0 && await G.page.locator('#sheet .social').count() === 1);
  person.apple = { sub: 'baska', email: 'baska2@example.com' }; await tap(G, '#sheet .social.apple'); ok('başka kişi silemez', (await err(G)).includes('bağlı değil') && await count('elma@example.com') === 1);
  person.apple = { sub: 'a1' }; await tap(G, '#sheet .social.apple'); is('Apple ile onaylayıp siler', await toastIs(G, 'Hesabın silindi')); ok('sunucudan gitti', await count('elma@example.com') === 0);

  await run(G, "await sy.signUp('sifreli@example.com', 'uzun-bir-sifre'); await sy.signOut()"); person.google = { sub: 'g2', email: 'sifreli@example.com' };
  await fake(['google']); await tap(G, '.social.google'); await G.page.waitForFunction(() => /Bu sen misin/.test(document.querySelector('#authPage')?.innerText || ''), null, { timeout: 8000 }).catch(() => {});
  ok('şifreli hesap: sessizce girmez, şifre sorar', /Bu sen misin/.test(await G.page.locator('#authPage').innerText()) && !(await state(G)).books.length && (await run(G, 'return sy.syncInfo().state')) === 'signin');
  await fill(G, { accP: 'yanlis sifre 1' }); await G.page.waitForTimeout(800); { const all = await G.page.locator('.err').allInnerTexts(); ok('yanlış şifre söylenir', (await G.page.locator('#authPage .err').innerText()) === 'Şifre yanlış.', all); }
  await fill(G, { accP: 'uzun-bir-sifre' }); is('doğru şifreyle bağlanır', await toastIs(G, 'Tekrar hoş geldin'));
  await G.page.evaluate(async () => (await import('/src/app.js')).app.go('settings')); await tap(G, '#accCard [data-mode=delete]');
  ok('iki yollu hesap: şifreyle ya da Google ile silinebilir', await G.page.locator('#sheet #accP').count() === 1 && await G.page.locator('#sheet .social.google').count() === 1);
  A.errors.push(...G.errors);

  A.errors.push(...D.errors);
  ok('JS hatası yok', !A.errors.length && !C.errors.length, [...A.errors, ...C.errors]);
} catch (e) { console.error(e); bad++; } finally {
  await browser.close(); await web.close(); api.closeAllConnections(); api.close(); await pool.end();
  await root.query(`drop database if exists ${DB} with (force)`); await root.end();
}
console.log(bad ? `${bad} adım BAŞARISIZ` : 'Hepsi geçti'); process.exit(bad ? 1 : 0);
