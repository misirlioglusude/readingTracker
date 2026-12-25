// Sade sürümün uçtan uca denemesi: gerçek tıklama ve yazma, internet KAPALI.
//   npm run e2e            # sonuç tablosu; bir adım bile başarısızsa çıkış kodu 1 (gizli bölümler: npm run e2e:full)
import { startServer, launch, openApp, seed } from './lib.mjs';

const results = [];
const check = (name, ok, info = '') => results.push([ok, name, info]);
const S = (page) => page.evaluate(async () => JSON.parse(JSON.stringify((await import('/src/store.js')).S)));
const GR = 'Book Id,Title,Author,ISBN,ISBN13,My Rating,Number of Pages,Date Read,Date Added,Exclusive Shelf\n'
  + '1,ŞEKER PORTAKALI,José Mauro de Vasconcelos,,,5,200,2025/03/01,2025/01/01,read\n2,İnce Memed,Yaşar Kemal,,,0,436,,2025/01/10,to-read\n';

const server = await startServer(), browser = await launch();
try { await run(); } catch (e) { check('adım başarısız: ' + e.message.split('\n')[0], false); } finally { await browser.close(); await server.close(); }

async function run() {
  const { page, ctx, errors } = await openApp(browser, server.url, { width: 390 });
  const tap = async (sel) => { await page.click(sel); await page.waitForTimeout(420); };   // çift dokunma koruması 350 ms
  const text = (sel) => page.locator(sel).innerText();
  const top = () => page.evaluate(() => document.documentElement.style.getPropertyValue('--top'));

  // Tanıtım → giriş → uygulama (kurulum adımı yok)
  check('tanıtım ilk sayfa kırmızı, saat arkası da', await top() === '#e2402d', await top());
  await tap('#introBtn'); await page.waitForTimeout(700); await tap('#introBtn'); await page.waitForTimeout(700);
  check('üçüncü sayfada "Başla"', /Başla/.test(await text('#introBtn')));
  await tap('#introBtn');
  check('giriş sayfası', await page.isVisible('#authPage'));
  await tap('[data-act=accGuest]');
  check('hesapsız devam: doğrudan ana sayfa', await page.isVisible('.herobox') && (await S(page)).onboarded);
  check('üç sekme', await page.locator('[data-tab]').count() === 3);

  // Kitap ekle: kaldığı sayfayla
  await tap('.herobox [data-act=add]');
  await page.fill('#ft', 'Beyaz Zambaklar Ülkesinde'); await page.fill('#fa', 'Grigoriy Petrov'); await page.fill('#fp', '160'); await page.fill('#fn', '200');
  await tap('#addOk');
  check('sayfa sayısından büyük başlangıç reddedilir', /160/.test(await text('#fnErr')));
  await page.selectOption('#fs', 'tbr');
  check('okunacak kitapta kalınan sayfa sorulmaz', !(await page.isVisible('#fn')));
  await page.selectOption('#fs', 'reading'); await page.fill('#fn', '54'); await tap('#addOk');
  let s = await S(page);
  check('kitap 54. sayfayla eklendi', s.books.length === 1 && s.books[0].page === 54 && !!s.books[0].pal);

  // Sayfa notu
  await page.click('#pg_home'); await page.keyboard.type('33');
  check('dokunup yazınca eski sayının yerine geçer', await page.inputValue('#pg_home') === '33');
  await page.fill('#pg_home', '70'); await page.press('#pg_home', 'Enter'); await page.waitForTimeout(200);
  check('Enter ile kaydedilir', (await S(page)).books[0].page === 70);
  await tap('[data-act=bumpPage][data-n="10"]'); await tap('#pf_home .send');
  check('+10 ve Kaydet', (await S(page)).books[0].page === 80);
  await tap('[data-act=toastAct]');
  check('Geri al', (await S(page)).books[0].page === 70 && await page.inputValue('#pg_home') === '70');
  await page.fill('#pg_home', '999'); await tap('#pf_home .send');
  check('kitaptan büyük sayfa: hata, kayıt yok', (await S(page)).books[0].page === 70 && /160/.test(await text('#pe_home')));
  await page.evaluate(() => window.scrollTo(0, 220)); await page.waitForTimeout(150);
  const bx = await page.locator('.edge input').boundingBox(), at = (r) => bx.x + 22 + (bx.width - 44) * r;
  await page.mouse.move(at(70 / 160), bx.y + 40); await page.mouse.down(); await page.mouse.move(at(0.75), bx.y + 40, { steps: 6 }); await page.mouse.up();
  const slid = +(await page.inputValue('#pg_home'));
  check('ayraç sürüklenince sayı ve açık kitap değişir, kayıt yok', Math.abs(slid - 120) <= 2 && await text('[data-fol]') === String(slid) && (await S(page)).books[0].page === 70, String(slid));
  await tap('#pf_home .send');
  s = await S(page);
  check('ayraçla kayıt; aynı günün notu kartta tek satır', s.books[0].page === slid && s.books[0].log.length === 1);
  await tap('[data-act=toastAct]');
  check('geri alınca kart da döner', (await S(page)).books[0].log[0].p === 70);
  await page.reload(); await page.waitForSelector('#pg_home');
  check('kapat-aç: sayfa duruyor', await page.inputValue('#pg_home') === '70');

  // İkinci kitap ve kaydırma
  await tap('.htop [data-act=add]'); await page.fill('#ft', 'Huzur'); await page.fill('#fp', '300'); await tap('#addOk');
  s = await S(page);
  check('iki kitap iki ayrı renk', s.books[0].pal !== s.books[1].pal);
  await page.evaluate(() => { const h = document.getElementById('heroes'); h.scrollTo({ left: h.clientWidth }); }); await page.waitForTimeout(500);
  check('kaydırınca kutu o kitaba geçer', await page.inputValue('#pg_home') === '70' && (await S(page)).current === s.books[0].id);

  // Kitap sayfası
  await tap(`.hero[data-id="${s.books[0].id}"] [data-act=openBook]`);
  check('kitap sayfası açılır, okuma kartı dolu', await page.isVisible('#pf_book') && await page.locator('.lcard tbody tr').count() === 1);
  await page.fill('#pg_book', '160'); await tap('#pf_book .send');
  check('son sayfa: bitti, paylaşım kartı açılmaz', (await S(page)).books[0].status === 'done' && await page.isVisible('#bookPanel') && !(await page.isVisible('#pf_book')));
  await tap('[data-act=toastAct]');
  check('yanlışlıkla bitirme geri alınır', (await S(page)).books[0].status === 'reading' && await page.inputValue('#pg_book') === '70');
  await tap('[data-act=rate][data-n="4"]');
  await tap('.bbar [data-act=editBookInfo]'); await page.fill('#bp', '180'); await tap('#bi .pri');
  s = await S(page);
  check('puan ve bilgi düzenleme', s.books[0].rating === 4 && s.books[0].pages === 180);

  // iPhone: sol kenardan kaydırarak geri
  const cdp = await ctx.newCDPSession(page);
  const swipe = async (x, dx, dy = 0) => { const y = 420, send = (type, touchPoints) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints });
    await send('touchStart', [{ x, y }]);
    for (let i = 1; i <= 8; i++) { await send('touchMove', [{ x: x + dx * i / 8, y: y + dy * i / 8 }]); await page.waitForTimeout(40); }
    await send('touchEnd', []); await page.waitForTimeout(450); };
  const panel = () => page.evaluate(() => { const s = document.getElementById('sheet'); return s.classList.contains('on') && !!s.querySelector('#bookPanel') && !s.style.transform; });
  await swipe(5, 70); check('kenardan yarım çekiş: kitap sayfası yerine döner', await panel());
  await swipe(120, 220); check('ortadan kaydırma geri saymaz', await panel());
  await swipe(5, 30, 200); check('kenarda aşağı kaydırma geri saymaz', await panel());
  await tap('[data-act=delBook]'); await swipe(5, 250); check('onay penceresinde geri = Vazgeç', await panel() && (await S(page)).books.length === 2);
  await swipe(5, 250); check('kenardan kaydırınca kitap sayfası kapanır', !(await page.evaluate(() => document.getElementById('sheet').classList.contains('on'))));
  await tap('[data-tab=library]'); await swipe(5, 250); check('sekmede kaydırma sekme değiştirmez', await page.locator('.bk').count() === 2);

  // Kitaplık
  await tap('[data-tab=library]');
  check('rafta iki kitap, gizli bölüm yok', await page.locator('.bk').count() === 2 && await page.locator('[data-act=openFree], [data-act=openRecs]').count() === 0);
  const smoke = () => page.evaluate(() => [...document.querySelectorAll('.mug .s1, .mug .s2')].filter((e) => getComputedStyle(e).opacity === '1').length);
  const cups = [await smoke()];
  for (let i = 0; i < 3; i++) { await page.click('.mug'); await page.waitForTimeout(i < 2 ? 3000 : 2300); cups.push(await smoke()); }
  check('kahve: iki yudumda biter, üçüncü dokunuşta dolar', cups.join() === '2,1,0,2', cups.join());
  const view = () => page.evaluate(() => [document.querySelectorAll('.closeup').length, document.querySelector('.mug').style.opacity].join());
  await page.click('.mug'); await page.waitForTimeout(500); const seen = await view();
  await page.evaluate(async () => (await import('/src/back.js')).goBack());
  check('fincan yaklaşır; geri tuşu rafına döndürür, sekme değişmez', seen === '1,0' && await view() === '0,' && await page.isVisible('#libq'), seen + ' → ' + await view());
  check('kahveye dokunmak pencere açmaz', !(await page.evaluate(() => document.getElementById('sheet').classList.contains('on'))));
  await page.fill('#libq', 'huz'); await page.waitForTimeout(100);
  check('arama', await page.locator('.bk').count() === 1);
  const pull = () => page.evaluate(() => [document.querySelectorAll('.pull').length, document.getElementById('sheet').classList.contains('on')].join());
  await page.click('.bk'); await page.waitForTimeout(250);
  check('kitap raftan çekilir, sayfası henüz açılmaz', await pull() === '1,false', await pull());
  await page.evaluate(async () => (await import('/src/back.js')).goBack());
  check('çekilirken geri: kitap rafa döner', await pull() === '0,false' && await page.evaluate(() => !document.querySelector('.bk').style.opacity));
  await page.click('.bk'); await page.waitForTimeout(150); await page.mouse.click(30, 60); await page.waitForTimeout(400);
  check('beklemeden dokununca sayfa hemen açılır', await pull() === '0,true', await pull());
  await tap('.bbar [data-act=closeSheet]');
  await page.emulateMedia({ reducedMotion: 'reduce' }); await page.click('.bk');
  check('hareketi azalt açıkken doğrudan açılır', await pull() === '0,true'); await page.emulateMedia({ reducedMotion: null }); await page.waitForTimeout(400);
  await tap('.bbar [data-act=closeSheet]');
  await page.click('.bk'); await page.waitForTimeout(1700);
  check('kendi hâline bırakınca kitap sayfası gelir, animasyon kalkar', await pull() === '0,true' && await page.isVisible('#bookPanel'), await pull());
  await tap('[data-act=delBook]');
  check('silme onayı seri / alıntıdan söz etmez', !/seri|alıntı|oturum/.test(await text('#sheet')));
  await tap('[data-act=confirmYes]');
  check('kitap silindi', (await S(page)).books.length === 1);

  // Ayarlar
  await tap('[data-tab=settings]');
  check('Sayfa+, hedef ve hatırlatma yok', await page.locator('[data-act=plusFromSettings], #gm, #remSw, [data-act=restore]').count() === 0);
  await tap('[data-act=theme][data-th=night]');
  check('koyu görünüm', await page.evaluate(() => getComputedStyle(document.body).backgroundColor) === 'rgb(23, 17, 13)');
  await tap('[data-act=lang][data-l=en]'); check('İngilizce', (await text('#view h1')) === 'Settings');
  await tap('[data-act=lang][data-l=tr]');
  await tap('.quick[data-act=goodreadsGuide]');
  await page.setInputFiles('#grFile', { name: 'g.csv', mimeType: 'text/csv', buffer: Buffer.from(GR) }); await page.waitForSelector('[data-act=goodreadsDone]'); await tap('[data-act=goodreadsDone]'); await page.waitForTimeout(900);
  check('Goodreads aktarımı, ardından teklif çıkmaz', (await S(page)).books.length === 3 && !(await page.evaluate(() => document.getElementById('sheet').classList.contains('on'))));

  // Raftaki bitki (sırtı dönük kitapların rafında)
  await tap('[data-tab=library]'); await page.fill('#libq', ''); await page.waitForTimeout(150);
  const plant = async (ms) => { if (ms) { await page.click('[data-act=tendPlant]'); await page.waitForTimeout(ms); } return page.evaluate(() => [document.querySelector('[data-act=tendPlant]').dataset.stage, document.querySelectorAll('[data-act=tendPlant] svg > g').length, document.querySelectorAll('.closeup').length].join()); };
  const grown = [await plant(), await plant(700), await page.waitForTimeout(2500).then(() => plant()), await plant(3200)];
  check('bitki: sulanınca uzar', grown.join(' ') === '0,1,0 1,4,1 1,4,0 2,4,0', grown.join(' '));
  await page.reload(); await page.waitForSelector('[data-tab=library]'); await page.click('[data-tab=library]'); await page.waitForTimeout(300);
  check('bitkinin boyu kapat-açta durur', await plant() === '2,4,0', await plant());
  check('üçüncü dokunuş budar', await plant(3200) === '0,1,0', await plant());
  check('JS hatası yok', !errors.length, errors.join(' | '));
  await ctx.close();

  // Eski kullanıcı: önceki kayıtlar durur, çalışan sayaç ve hatırlatma rahatsız etmez
  const old = seed({ timer: { bookId: 'b1', startedAt: Date.now() - 6e5, accum: 0, running: true, firstStartedAt: Date.now() - 6e5 }, theme: 'sage', offers: { lastShownAt: 0, shown: {}, dismissed: {} } });
  const o = await openApp(browser, server.url, { width: 360, state: old }); await o.page.waitForTimeout(1600);
  const s2 = await S(o.page);
  check('eski defter: oturum ve alıntılar duruyor, teklif yok', s2.sessions.length === old.sessions.length && s2.books[0].quotes.length === 3 && s2.timer.running && !(await o.page.evaluate(() => document.getElementById('sheet').classList.contains('on'))));
  check('eski Sayfa+ teması otomatiğe döner', ['paper', 'night'].includes(await o.page.evaluate(() => document.documentElement.dataset.theme)));
  check('eski kayıtta JS hatası yok', !o.errors.length, o.errors.join(' | '));
}
for (const [ok, name, info] of results) console.log(`${ok ? '✓' : '✗'} ${name}${!ok && info ? '  → ' + info : ''}`);
const bad = results.filter(([ok]) => !ok).length;
console.log(bad ? `${bad} adım BAŞARISIZ` : `${results.length} adımın hepsi geçti`);
process.exitCode = bad ? 1 : 0;
