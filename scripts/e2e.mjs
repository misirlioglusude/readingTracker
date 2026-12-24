// Uçtan uca deneme: gerçek tıklama, yazma, klavye ve dosya seçimiyle; internet KAPALI (yalnız localhost).
//   npm run e2e            # sonuç tablosu; bir adım bile başarısızsa çıkış kodu 1
import { startServer, launch, openApp, appCall, fakeAds, seed } from './lib.mjs';

const results = [];
const check = (name, ok, info = '') => results.push([ok, name, info]);
const S = (page) => page.evaluate(async () => JSON.parse(JSON.stringify((await import('/src/store.js')).S)));
const GR = 'Book Id,Title,Author,ISBN,ISBN13,My Rating,Number of Pages,Date Read,Date Added,Exclusive Shelf\n'
  + '1,ŞEKER PORTAKALI,José Mauro de Vasconcelos,,,5,200,2025/03/01,2025/01/01,read\n'
  + '2,İnce Memed,Yaşar Kemal,,,0,436,,2025/01/10,to-read\n'
  + '3,"Kürk Mantolu Madonna (Seri, #1)",Sabahattin Ali,,,0,160,,2026/11/01,currently-reading\n';
const file = (name, text, mimeType = 'text/csv') => ({ name, mimeType, buffer: Buffer.from(text) });

const server = await startServer();
const browser = await launch();
try {
  await run();
} catch (e) {
  check('adım başarısız: ' + e.message.split('\n')[0], false);
} finally {
  await browser.close();
  await server.close();
}

async function run() {
  const { page, errors } = await openApp(browser, server.url, { width: 390 });
  // Her dokunuştan sonra insan hızında kısa bekleme: uygulamanın çift dokunma koruması (350 ms) ardışık
  // otomatik tıklamaları yutmasın.
  const tap = async (sel) => { await page.click(sel); await page.waitForTimeout(400); };
  const ext = [];
  page.on('request', (r) => { if (!r.url().startsWith('http://localhost') && !r.url().startsWith('data:')) ext.push(r.url()); });

  check('internet gerçekten kapalı', await page.evaluate(async () => { try { await fetch('https://www.googleapis.com/books/v1/volumes?q=x'); return false; } catch (e) { return true; } }));
  check('yazı tipleri internetsiz yüklü', await page.evaluate(async () => { await document.fonts.load('700 20px "Newsreader Variable"'); return document.fonts.check('700 20px "Newsreader Variable"'); }));

  // Karşılama → kitap ekle (arama internetsiz: mesaj; elle ekleme çalışır)
  await appCall(page, "st.S.lang = 'tr'; st.save(); app.render();");
  check('ilk ekran tanıtım, alt menü yok', (await page.locator('.slide').count()) === 5 && !(await page.isVisible('#nav')));
  const dot = () => page.evaluate(() => [...document.querySelectorAll('.dots i')].findIndex((d) => d.classList.contains('on')) + 1);
  const left = () => page.evaluate(() => { const b = document.querySelector('.slides'); return Math.round(b.scrollLeft / b.clientWidth * 100) / 100 + 1; });
  await page.click('#introBtn'); await page.click('#introBtn'); await page.waitForTimeout(900);
  check('tanıtım: "Devam" bir sayfa ilerler, çift dokunma sayfa atlamaz', (await dot()) === 2 && (await left()) === 2, `${await dot()} ${await left()}`);
  await page.mouse.move(195, 300); await page.mouse.wheel(390, 0); await page.waitForTimeout(900);
  check('tanıtım: kaydırınca nokta ve okunan sayfa değişir', (await dot()) === 3 && (await left()) === 3 && (await page.locator('.slide[aria-hidden=false]').count()) === 1, `${await dot()} ${await left()}`);
  await page.mouse.wheel(-390, 0); await page.waitForTimeout(900);
  check('tanıtım: geri kaydırılır', (await dot()) === 2);
  await appCall(page, 'app.render()');
  check('tanıtım: ekran tazelenince sayfa korunur', (await left()) === 2);
  // Android geri tuşu: gerçek olay telefonda eklentiden gelir; burada aynı işlev çağrılır
  const back = async () => { const r = await page.evaluate(async () => (await import('/src/back.js')).goBack()); await page.waitForTimeout(900); return r; };
  await back(); check('geri tuşu: tanıtımda önceki sayfa', (await dot()) === 1 && (await left()) === 1);
  check('geri tuşu: ilk sayfada uygulama arka plana', (await back()) === 'minimize' && (await dot()) === 1);
  await page.click('#introBtn'); await page.waitForTimeout(900);
  for (let i = 0; i < 3; i++) { await page.click('#introBtn'); await page.waitForTimeout(900); }
  check('tanıtım: son sayfada Başla var, Atla yok', (await dot()) === 5 && (await page.innerText('#introBtn')) === 'Başla' && !(await page.isVisible('#introSkip')));
  await tap('#introBtn');
  check('tanıtımdan sonra giriş/kayıt sayfası', (await page.locator('#authPage #accForm').count()) === 1 && !(await page.isVisible('#nav')));
  await page.fill('#accE', 'yarim@exa'); await appCall(page, 'app.render()');
  check('giriş sayfası: ekran tazelenince yazılan silinmez', (await page.inputValue('#accE')) === 'yarim@exa');
  await tap('[data-act=accOpen][data-mode=login]');
  check('giriş sekmesi: yazılan e-posta taşınır, seçili sekme doğru', (await page.inputValue('#accE')) === 'yarim@exa' && (await page.getAttribute('#authPage [data-mode=login]', 'aria-pressed')) === 'true');
  await page.reload(); await page.waitForSelector('#authPage');
  check('kapatıp açınca tanıtım yinelenmez', true);
  await tap('#authPage [data-mode=login]'); await tap('[data-mode=forgot]'); await back();
  check('geri tuşu: şifremi unuttumdan girişe', (await page.getAttribute('#authPage [data-mode=login]', 'aria-pressed')) === 'true');
  await tap('[data-act=accGuest]'); await back();
  check('geri tuşu: kurulumun ilk adımından Hesap oluştur sayfasına', (await page.getAttribute('#authPage [data-mode=signup]', 'aria-pressed')) === 'true');
  await tap('[data-act=accGuest]');
  await tap('[data-act=pickGoal][data-v="30"]');
  await tap('[data-act=onbNext]');
  await page.reload(); await page.waitForSelector('[data-act=onbSkip]');
  check('karşılama: kapatıp açınca aynı adım, hedef duruyor', (await S(page)).goalMin === 30);
  await tap('[data-act=add]');
  await page.fill('#q', 'Şeker Portakalı'); await page.press('#q', 'Enter');
  await page.waitForFunction(() => document.getElementById('res').textContent && !document.querySelector('#res .loader'));
  check('arama internetsiz: açık mesaj', (await page.textContent('#res')).length > 10);
  await page.fill('#ft', 'Şeker Portakalı'); await page.fill('#fa', 'José Mauro de Vasconcelos'); await page.fill('#fp', '200');
  await tap('#mf button.pri');
  check('elle kitap eklendi (Türkçe başlık)', (await S(page)).books[0]?.title === 'Şeker Portakalı');

  await tap('[data-act=onbNext]');
  check('karşılama: saat 3. adımda, örnek bildirim seçilen hedefle', (await page.innerText('#view')).includes('30 dakikanı'));
  await page.fill('#onbT', '07:45');
  check('karşılama: başka saat seçilince hazır saat seçili kalmaz', (await S(page)).remind.time === '07:45' && (await page.locator('[data-act=onbTime][aria-pressed=true]').count()) === 0);
  await tap('[data-act=onbNoRemind]');
  check('karşılama bitti: Bugün ekranı, hatırlatma kapalı', (await page.locator('#dig').count()) === 1 && (await S(page)).remind.on === false);

  // Sayaç: başlat, 30 dk geçmiş gibi, uygulamayı kapat/aç, duraklat/devam, Bitir, çift kaydet
  await appCall(page, "app.go('today')");
  await tap('[data-act=start]');
  check('Başlat: bildirim', (await page.textContent('#toast')).includes('İyi okumalar') && (await page.isVisible('#toast')));
  await appCall(page, 'st.S.timer.startedAt -= 30 * 60000; st.S.timer.firstStartedAt -= 30 * 60000; st.save();');
  await page.reload(); await page.waitForSelector('#dig');
  await page.waitForTimeout(300);
  const dig = await page.textContent('#dig');
  check('yeniden açılınca sayaç kaldığı yerden (≈30:00)', /^3[01]:\d\d$/.test(dig), dig);
  await tap('[data-act=pause]');
  check('Duraklat: bildirim', (await page.textContent('#toast')).includes('Mola'));
  await tap('[data-act=start]');
  await appCall(page, 'st.S.timer.startedAt -= 5 * 60000;');
  await tap('[data-act=stop]');
  check('duraklat/devam toplandı (Bitir ≈35 dk)', (await page.inputValue('#smin')) === '35', await page.inputValue('#smin'));
  await page.locator('[data-act=saveSession]').dblclick();
  await page.waitForTimeout(400);   // çift dokunma koruması (350 ms) bitsin; insan hızı
  check('Kaydet: havai fişek, hedef kutlaması ve bildirim', (await page.locator('canvas#fireworks').count()) === 1 && (await page.innerText('#party')).includes('hedef tamam') && (await page.textContent('#toast')).includes('35'), await page.innerText('#party'));
  await page.click('#nav [data-tab=library]'); check('kutlama dokunuşu engellemez', (await page.locator('.fab').count()) === 1); await page.click('#nav [data-tab=today]');
  await page.waitForTimeout(4500); check('kutlama kendiliğinden gider', (await page.locator('#fireworks').count()) === 0 && !(await page.isVisible('#party')));
  check("Kaydet'e çift dokunma: tek oturum", (await S(page)).sessions.length === 1);
  check('seri 1 gün', (await page.textContent('.card.dark .serif')).trim() === '1 gün');

  // Hedef sayaç çalışırken dolarsa o anda kutlanır, bir kez
  await appCall(page, 'a.g = st.S.goalMin; window.__g = a.g; st.S.goalMin = 50; st.save(); app.render();', {});
  await tap('[data-act=start]'); await page.waitForTimeout(1200);
  await appCall(page, 'st.S.timer.startedAt -= 16 * 60000;'); await page.waitForTimeout(1300);
  check('hedef sayaçta dolunca kutlama', (await page.innerText('#party')).includes('hedef tamam'));
  await page.waitForTimeout(4500); check('hedef kutlaması yinelenmez', !(await page.isVisible('#party')));
  await tap('[data-act=stop]'); await tap('[data-act=discardSession]');
  check('süreyi sil: bildirimde Geri al', (await page.textContent('#toast')).includes('Süre silindi') && (await page.locator('#toast button').count()) === 1);
  await tap('#toast button');
  check('Geri al: silinen süre sayaca döner', (await S(page)).timer.accum > 15 * 6e4);
  await tap('[data-act=start]'); await tap('[data-act=stop]'); await page.mouse.click(195, 20); await page.waitForTimeout(400);
  check('Bitir yanlışlıkla: pencere kapanınca sayaç sürer', (await S(page)).timer.running && (await page.textContent('#toast')).includes('devam ediyor'));
  await tap('[data-act=stop]'); await tap('[data-act=discardSession]');
  await appCall(page, 'st.S.goalMin = window.__g; st.save(); app.render();');

  // Unutulan sayaç: 5 saat → Bugün'de ve Bitir'de uyarı; süre silinmez
  await tap('[data-act=start]');
  await appCall(page, 'st.S.timer.startedAt -= 5 * 36e5; st.S.timer.firstStartedAt -= 5 * 36e5; st.save(); app.render();');
  await page.waitForTimeout(1200);
  check('unutulan sayaç: Bugün kartında uyarı', (await page.locator('#forgot .warn').count()) === 1);
  await tap('[data-act=stop]');
  const fmin = +(await page.inputValue('#smin'));
  check('unutulan sayaç: Bitir uyarısı, süre olduğu gibi (≥300 dk), onay düğmesi',
    fmin >= 300 && (await page.locator('#sheet .warn').count()) === 1 && (await page.textContent('[data-act=saveSession]')).includes('onayla'), String(fmin));
  await tap('[data-act=discardSession]');

  // Kitap detayı: alıntı ekle → "…" menüsü → düzenle (boş kaydetmez)
  await appCall(page, 'app.openBook(st.S.books[0].id)');
  await page.fill('#qt', 'Ğ ı İ ş ç ö ü — “alıntı”'); await tap('[data-act=addQuote]');
  await tap('[data-act=quoteMenu]'); await tap('[data-act=editQuote]');
  await page.fill('#eq', '   '); await tap('[data-act=saveQuote]');
  check('boş alıntı kaydedilmez', (await S(page)).books[0].quotes[0].text === 'Ğ ı İ ş ç ö ü — “alıntı”' && (await page.textContent('#eqErr')).length > 0);
  await page.fill('#eq', 'İnsan ne garip'); await page.fill('#eqp', '12'); await tap('[data-act=saveQuote]');
  const q = (await S(page)).books[0].quotes[0];
  check('alıntı düzenlendi, id/tarih aynı', q.text === 'İnsan ne garip' && q.page === '12' && !!q.id && !!q.at);
  await tap('#tab-sessions');
  check('oturum tarihi TR biçiminde', /^\d\d\.\d\d\.\d{4}$/.test((await page.locator('.slist button > span:first-child').first().textContent()).trim()));

  // Oturumu düzelt, sil, geri al
  await tap('[data-act=openSession]'); await page.fill('#em', '0'); await tap('[data-act=saveEditSession]');
  check('oturum düzeltme: geçersiz dakika kaydedilmez', (await page.textContent('#eErr')).length > 5 && (await S(page)).sessions[0].min === 35);
  await page.fill('#em', '42'); await tap('[data-act=saveEditSession]');
  check('oturum düzeltildi, kitap sayfasına dönüldü', (await S(page)).sessions[0].min === 42 && (await page.locator('.slist').count()) === 1);
  await tap('[data-act=openSession]'); await tap('[data-act=delSession]');
  check('oturum silindi', (await S(page)).sessions.length === 0);
  await tap('#toast button');
  check('oturum silme geri alındı, liste yenilendi', (await S(page)).sessions.length === 1 && (await page.locator('.slist li').count()) === 1);

  // Kitap bilgisi düzeltme
  await tap('[data-act=editBookInfo]'); await page.fill('#bt', ''); await tap('#bi .pri');
  check('kitap adı boş kaydedilmez', (await page.textContent('#btErr')).length > 5);
  await page.fill('#bt', 'Şeker Portakalı 2'); await page.fill('#bp', '210'); await tap('#bi .pri');
  check('kitap adı ve sayfa sayısı düzeldi', (await S(page)).books[0].title === 'Şeker Portakalı 2' && (await S(page)).books[0].pages === 210);
  await tap('[data-act=editBookInfo]'); await page.fill('#bt', 'Şeker Portakalı'); await page.fill('#bp', '200'); await tap('#bi .pri');

  // "Bitti"ye yanlış dokunuş sayfayı bozmaz
  await page.fill('#pg', '131'); await tap('[data-act=setPage]');
  await tap('[data-act=setStatus][data-s=done]'); await tap('[data-act=setStatus][data-s=reading]');
  check('Bitti geri alınınca 131. sayfada', (await S(page)).books[0].page === 131 && (await page.inputValue('#pg')) === '131', String((await S(page)).books[0].page));

  // Yarım alıntı: pencere boşluğa dokununca kapanır, yazı durur
  await tap('#tab-quotes'); await page.fill('#qt', 'yarım kalan cümle'); await page.mouse.click(195, 10); await page.waitForTimeout(400);
  check('yarım yazı: saklandı bildirimi', (await page.textContent('#toast')).includes('saklandı'));
  await page.reload(); await page.waitForSelector('#dig');
  await page.click('[data-act=quickQuote]'); await page.waitForTimeout(400);
  check('yarım alıntı uygulama kapanıp açılınca da geri gelir', (await page.inputValue('#qt')) === 'yarım kalan cümle');
  await tap('[data-act=addQuote]');
  check("Bugün'den alıntı eklendi, pencere kapandı, taslak silindi", (await S(page)).books[0].quotes[0].text === 'yarım kalan cümle' && !(await page.locator('#sheet.on').count()) && (await page.evaluate(() => localStorage.getItem('sayfa.drafts'))) === '{}');

  // Kapak kitap sayfasını açar; pencere aşağı çekilince kapanır
  await page.click('.coverbtn'); await page.waitForTimeout(400);
  check('kapağa dokununca kitap sayfası', (await page.locator('#sheet.on #bookPanel').count()) === 1);
  const cdp = await page.context().newCDPSession(page);
  const drag = async (dy) => { const y = await page.evaluate(() => document.getElementById('sheet').getBoundingClientRect().top + 14);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 195, y }] });
    for (let i = 1; i <= 6; i++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: 195, y: y + dy * i / 6 }] }); await page.waitForTimeout(40); }
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await page.waitForTimeout(450); };
  await drag(30); check('az çekilince pencere yerine döner', (await page.locator('#sheet.on').count()) === 1);
  await drag(220); check('aşağı çekince pencere kapanır', (await page.locator('#sheet.on').count()) === 0);

  // Aynı kitap ikinci kez: uyarı, ikinci dokunuşta eklenir
  await appCall(page, 'app.go("library")'); await tap('.fab'); await page.fill('#ft', 'şeker portakalı'); await tap('#addOk');
  check('aynı kitap: uyarı, eklenmedi', (await page.locator('#same .warn').count()) === 1 && (await S(page)).books.length === 1);
  await tap('[data-act=cancelAdd]');

  // Hedef alanı: geçersiz sayı kaydedilmez
  await appCall(page, 'app.go("settings")');
  const goal = page.locator('[data-change=goal]'), g0 = (await S(page)).goalMin;
  for (const v of ['', '5000']) { await goal.fill(v); await goal.blur(); }
  check('hedef: boş ve 5000 kaydedilmez, hata yazar', (await S(page)).goalMin === g0 && (await page.textContent('#' + (await goal.getAttribute('id')) + 'Err')).includes('600'));

  // Gizlilik metni: geri tuşu yalnız onu kapatır
  await page.locator('[data-act=legal]').first().click(); await page.waitForTimeout(300);
  check('gizlilik metni açılır', (await page.innerText('#reader')).includes('AdMob'));
  await back(); check('geri tuşu: metin kapanır, Ayarlar kalır', !(await page.isVisible('#reader')) && (await goal.count()) === 1);

  // Durum değişince pencere kapanıp açılmaz, kaydırma ve yarım yazılar durur; "Bitti" aynı sayfada kalır
  await appCall(page, 'app.go("library"); app.openBook(st.S.books[0].id);');
  await page.waitForTimeout(400);
  await page.evaluate(() => {
    const sh = document.getElementById('sheet'); window.__closed = 0; window.__anim = 0;
    new MutationObserver(() => { if (!sh.classList.contains('on')) window.__closed++; }).observe(sh, { attributes: true });
    sh.addEventListener('animationstart', () => { window.__anim++; });
    document.getElementById('qt').value = 'yarım alıntı'; sh.scrollTop = 20;
  });
  for (const st of ['tbr', 'dnf', 'reading', 'done']) await tap(`[data-act=setStatus][data-s=${st}]`);
  await page.waitForTimeout(600);
  const still = await page.evaluate(() => ({ c: window.__closed, a: window.__anim, top: document.getElementById('sheet').scrollTop, qt: document.getElementById('qt').value }));
  check('durum düğmeleri: pencere kapanmaz, kaydırma ve yarım yazı durur', still.c === 0 && still.a === 0 && still.top === 20 && still.qt === 'yarım alıntı', JSON.stringify(still));
  check('"Bitti": aynı sayfada bitiş tarihi ve kart düğmesi', (await page.locator('#sheet [data-act=bookCard]').count()) === 1 && (await S(page)).books[0].status === 'done');
  await tap('[data-act=setStatus][data-s=reading]');
  await tap('#sheet [data-act=closeSheet]');

  // Geri tuşu: önce pencere, sonra Bugün; onay penceresinde Vazgeç gibi davranır
  await appCall(page, 'app.go("library"); app.openBook(st.S.books[0].id);'); await page.waitForTimeout(300);
  await page.click('#sheet [data-act=delBook]'); await page.waitForTimeout(400); const nb = (await S(page)).books.length;
  await back(); check('geri tuşu: silme onayında vazgeçer, kitap sayfasına döner', (await page.locator('#sheet.on #qt').count()) === 1 && (await S(page)).books.length === nb);
  await back(); check('geri tuşu: pencere kapanır, Kitaplık kalır', !(await page.locator('#sheet.on').count()) && (await page.locator('.fab').count()) === 1);
  await back(); check('geri tuşu: Bugün sekmesine döner', (await page.locator('#dig').count()) === 1);

  // Hesapsız: İstatistik ve öneri kapalı, yolu gösterir; hesapla açılır
  await tap('#nav [data-tab=stats]');
  check('hesapsız İstatistik: içerik yok, hesap aç/giriş var', (await page.locator('.heat').count()) === 0 && (await page.locator('#view [data-act=accOpen]').count()) === 2);
  await tap('#nav [data-tab=library]'); await tap('[data-act=openRecs]');
  check('hesapsız öneri: açıklama penceresi, arama yapılmaz', (await page.locator('#sheet [data-act=accOpen]').count()) === 2 && (await page.locator('#sheet .loader').count()) === 0);
  await tap('#sheet [data-mode=signup]');
  check('oradan hesap aç penceresi', (await page.locator('#sheet #accForm').count()) === 1);
  await tap('[data-act=accClose]');
  await tap('#nav [data-tab=settings]');
  check('Ayarlar: "Verilerin" bölümü yok', (await page.locator('#imp, [data-act=exportJson], [data-act=reset]').count()) === 0 && !(await page.innerText('#view')).includes('Verilerin'));
  await appCall(page, "st.S.sync = { userId: 'u', email: 'e2e@example.com', token: 'x', epoch: null, cursor: 0, rows: {}, dirty: {}, del: {}, parked: {}, lastAt: 0 }; st.save(); app.render();");

  // Öneri: internet yokken açık mesaj; sonuç gelince Ekle → Okunacak, pencere açık kalır
  await appCall(page, 'app.go("library")');
  await tap('[data-act=openRecs]'); await page.waitForSelector('#sheet .empty');
  check('öneri internetsiz: mesaj ve "Tekrar dene"', (await page.locator('#sheet [data-act=openRecs]').count()) === 1);
  await page.route('https://openlibrary.org/**', (r) => r.fulfill({ json: { docs: [{ title: 'Öneri Kitabı', author_name: ['José Mauro de Vasconcelos'], cover_i: 1, editions: { docs: [{ title: 'Delifişek', language: ['tur'] }] } }] } }));
  await tap('#sheet [data-act=openRecs]'); await page.waitForSelector('.recs li');
  await tap('[data-act=addRec]');
  check('öneri: Ekle → Okunacak rafında, pencere açık', (await S(page)).books.some((b) => b.title === 'Delifişek' && b.status === 'tbr') && (await page.locator('.recs [disabled]').count()) === 1);
  await page.unroute('https://openlibrary.org/**');
  await tap('#sheet [data-act=closeSheet]');

  // Goodreads: rehber, yanlış dosya, doğru dosya, tekrar
  await appCall(page, 'app.go("library")');
  await tap('.fab'); await tap('[data-act=goodreadsGuide]');
  check('rehber 3 adım', (await page.locator('.steps li').count()) === 3);
  await page.locator('#grFile').setInputFiles(file('x.csv', 'a,b\n1,2\n'));
  await page.waitForTimeout(300);
  check('yanlış dosya: rehberde hata', (await page.textContent('#grErr')).length > 10);
  await page.locator('#grFile').setInputFiles(file('goodreads_library_export.csv', GR));
  await page.waitForTimeout(400);
  const sum = (await page.innerText('#sheet')).replace(/\s+/g, ' ');
  check('Goodreads özeti: 2 eklendi, 1 zaten vardı', sum.includes('2 kitap eklendi') && sum.includes('1 kitap zaten'), sum.slice(0, 120));
  await tap('[data-act=goodreadsDone]');
  await tap('.fab'); await tap('[data-act=goodreadsGuide]');
  await page.locator('#grFile').setInputFiles(file('goodreads_library_export.csv', GR));
  await page.waitForTimeout(400);
  check('aynı dosya tekrar: yeni kitap yok', (await page.innerText('#sheet')).includes('Yeni kitap yok'));
  await tap('[data-act=goodreadsDone]');

  // Takvim: kareye dokun → hafta (7 gün) → gün; klavye ile de
  await appCall(page, 'app.go("stats")');
  await page.locator('.heat button').last().click();
  check('takvim: dokununca haftanın 7 günü', (await page.locator('#sheet .weeklist li').count()) === 7);
  await page.locator('.wrow[data-autofocus]').click();
  check('takvim: günden oturumlar ve "Haftaya dön"', (await page.locator('[data-act=backToWeek]').count()) === 1);
  await tap('[data-act=backToWeek]');
  check('takvim: haftaya dönüş', (await page.locator('#sheet .weeklist li').count()) === 7);
  await page.keyboard.press('Escape');
  await page.locator('.heat button[tabindex="0"]').focus();
  await page.keyboard.press('ArrowLeft');
  const lbl = await page.evaluate(() => document.activeElement.getAttribute('aria-label'));
  check('takvim: ok tuşuyla önceki hafta, etiketli', /\d+ \S+.*(dakika|okuma yok)/.test(lbl || ''), lbl);
  await page.keyboard.press('Enter');
  check('takvim: Enter ile hafta açılır', (await page.locator('#sheet .weeklist li').count()) === 7);
  await page.keyboard.press('Escape');

  await adSteps();
  await readerSteps();

  // Bozuk kayıt: açılışta silinmez, kenara alınır
  await page.evaluate(() => { window.addEventListener('pagehide', () => { localStorage.setItem('sayfa.v2', '{"books": [bozuk'); localStorage.setItem('sayfa.v2.at', String(Date.now() + 1e10)); }); });
  await page.reload(); await page.waitForTimeout(500);
  check('bozuk kayıt .corrupt anahtarında saklandı', await page.evaluate(() => localStorage.getItem('sayfa.v2.corrupt') === '{"books": [bozuk'));
  check('bozuk kayıttan sonra uygulama açılıyor', (await page.locator('.slide').count()) === 5);

  check('JS hatası yok', errors.length === 0, errors.join(' | '));
  check('dışarıya istek yok (kitap arama hariç)', ext.filter((u) => !/googleapis\.com\/books|openlibrary\.org/.test(u)).length === 0, [...new Set(ext)].join(' | '));
}

/** Reklam (sahte AdMob): yerler, sınırlar, reklam yokken akış. */
// Ücretsiz kitaplık ve okuyucu: kitap paketten (internetsiz) açılır, sayaç başlar, seçim alıntı olur,
// kapatınca "Bitir" okunan sayfayla gelir; kutsal kitaptan sonra kendiliğinden reklam yok.
async function readerSteps() {
  const { page, ctx, errors } = await openApp(browser, server.url, { state: seed({ timer: { bookId: null, startedAt: 0, accum: 0, running: false, firstStartedAt: 0 } }) });
  const tap = async (sel) => { await page.click(sel); await page.waitForTimeout(450); };
  await tap('[data-tab=library]');
  await tap('[data-act=openFree]');
  await page.waitForSelector('#freeList .bitem');
  check('okuyucu: ücretsiz kitaplık internetsiz açılıyor', (await page.locator('#freeList .bitem').count()) > 3);
  await page.fill('#freeq', 'kuran'); await page.waitForTimeout(300);
  check('okuyucu: arama Türkçe harf duyarsız', (await page.locator('#freeList .bitem').count()) >= 1);
  await page.locator('#freeList .bitem').first().click(); await page.waitForTimeout(400);
  await tap('[data-act=freeRead]');
  await page.waitForSelector('#rtext');
  let st = await S(page);
  const b = st.books.find((x) => x.catalogId);
  check('okuyucu: kitap kitaplığa eklendi, sayaç bu kitap için başladı', !!b && st.timer.running && st.timer.bookId === b.id);
  await tap('[data-act=readerPanel][data-k=toc]');
  await tap('[data-act=readerChapter][data-i="35"]');
  check('okuyucu: içindekilerden bölüme gidiliyor', /36\./.test(await page.textContent('#rtext h2')));
  await page.evaluate(() => { const p = document.querySelectorAll('#rtext .verse p')[1]; const r = document.createRange(); r.selectNodeContents(p); getSelection().removeAllRanges(); getSelection().addRange(r); });
  await page.waitForTimeout(200);
  check('okuyucu: seçince alıntı düğmesi çıkıyor', await page.isVisible('#rquote'));
  await tap('#rquote');
  st = await S(page);
  check('okuyucu: seçilen metin alıntı oldu', st.books.find((x) => x.catalogId).quotes.length === 1);
  await page.evaluate(() => { const r = document.getElementById('reading'); r.scrollTop = r.scrollHeight; });
  await page.waitForTimeout(300);
  await page.keyboard.press('Escape'); await page.waitForTimeout(500);
  const pg = +(await page.inputValue('#spg'));
  check('okuyucu: kapatınca Bitir penceresi okunan sayfayla', pg > 100, String(pg));
  await page.fill('#smin', '12');
  await tap('[data-act=saveSession]');
  st = await S(page);
  const nb = st.books.find((x) => x.catalogId);
  check('okuyucu: oturum yazıldı, sayfa ilerledi, kalınan yer saklandı', st.sessions.some((x) => x.bookId === nb.id && x.min === 12) && nb.page === pg && nb.read && nb.read.ch === 35);
  check('okuyucu: JS hatası yok', errors.length === 0, errors.join(' | '));
  await ctx.close();
}

async function adSteps() {
  const { page, ctx, errors } = await openApp(browser, server.url, { state: seed({ offers: { lastShownAt: Date.now() - 3 * 864e5, shown: {}, dismissed: {} } }) });
  const tap = async (sel) => { await page.click(sel); await page.waitForTimeout(450); };
  const log = () => page.evaluate(() => window.__ads.log.join());
  const month = new Date().toLocaleDateString('sv').slice(0, 7);
  await page.reload(); await page.waitForSelector('#dig');
  check('reklam: eklenti yokken hiçbir yerde düğme yok', !(await page.locator('[data-act=rescueStreak]').count()));
  await page.waitForTimeout(1500); await page.keyboard.press('Escape');
  await fakeAds(page);

  // Kaydet → reklam → kutlama
  const save = async () => {
    await appCall(page, "st.S.offers.lastShownAt = 0; app.go('today')");
    await tap('[data-act=start]');
    check('reklam: sayaç çalışırken hiç reklam yok', await page.evaluate(async () => { const a = await import('/src/ads.js'); return !a.rewardOpen('scan') && !a.breakReady(); }));
    await appCall(page, 'st.S.timer.startedAt -= 12 * 60000; st.save();');
    await tap('[data-act=stop]'); await page.click('[data-act=saveSession]');
  };
  const n = (await S(page)).sessions.length;
  await save(); await page.waitForTimeout(150);
  check('reklam: önce oturum yazılır, kutlama reklam kapanınca', (await log()) === 'break' && (await S(page)).sessions.length === n + 1 && !(await page.locator('#party.on').count()), `${await log()} ${(await S(page)).sessions.length - n} ${await page.locator('#party.on').count()}`);
  await page.waitForSelector('#party.on');
  await page.waitForTimeout(4500);
  await save(); await page.waitForTimeout(150);
  check('reklam: aynı gün ikincisi çıkmaz, kutlama hemen gelir', (await log()) === 'break' && (await page.locator('#party.on').count()) === 1);
  await page.waitForTimeout(4500);
  await appCall(page, 'st.S.ads.last = {}; window.__ads.fill = false;');
  await save(); await page.waitForTimeout(150);
  check('reklam: yüklenemezse beklemeden kutlama', (await log()) === 'break' && (await page.locator('#party.on').count()) === 1);
  await page.waitForTimeout(4500);

  // Kilitli tema: reklam yok → mesaj; yarıda → açılmaz; sonuna kadar → 24 saat
  await appCall(page, "app.go('settings')");
  await tap('[data-th=sage]'); await tap('[data-act=watchOffer]');
  check('reklam: yoksa söyler, tema açılmaz', (await page.textContent('#toast')).includes('reklam yok') && (await S(page)).theme === 'paper');
  await page.evaluate(() => { window.__ads.fill = true; window.__ads.cancel = true; });
  await tap('[data-act=watchOffer]');
  check('reklam: yarıda kapatınca tema açılmaz, düğme durur', (await S(page)).theme === 'paper' && (await page.isEnabled('[data-act=watchOffer]')));
  await page.evaluate(() => { window.__ads.cancel = false; });
  await tap('[data-act=watchOffer]'); await page.waitForTimeout(300);
  check('reklam: izleyince tema 24 saat açılır', (await page.evaluate(() => document.documentElement.dataset.theme)) === 'sage' && !(await page.locator('#sheet.on').count()));
  await tap('[data-th=rose]');
  check('reklam: tema haftada 1', (await page.locator('#sheet.on').count()) === 1 && !(await page.locator('[data-act=watchOffer]').count()));
  await page.keyboard.press('Escape');

  // Kart tasarımı
  await appCall(page, "app.openCard('quote', { bookId: 'b1', quoteId: 'q1' })");
  await tap('[data-d=fosfor]'); await tap('[data-act=watchOffer]'); await page.waitForTimeout(400);
  check('reklam: tasarım açılır, kart ekranına dönülür', (await page.getAttribute('[data-d=fosfor]', 'aria-pressed')) === 'true');
  await page.keyboard.press('Escape');

  // Tarama hakkı; teklif 3 kez kapatılmış olsa da reklam seçeneği görünür
  await appCall(page, `st.S.scans['${month}'] = 5; st.S.offers.dismissed.scan_limit = 3; st.save(); app.go('today')`);
  await tap('[data-act=quickQuote]'); await page.fill('#qt', 'yarım alıntı');
  await tap('[data-act=scanQuote]'); await tap('[data-act=watchOffer]'); await page.waitForTimeout(300);
  check('reklam: 2 tarama eklenir, yarım alıntı durur', (await page.innerText('#sheet')).includes('2 tarama') && (await page.inputValue('#qt')) === 'yarım alıntı');
  await page.keyboard.press('Escape');

  // Seri: dün okunmamış
  await appCall(page, `const y = new Date(Date.now() - 864e5).toLocaleDateString('sv'); const D = await import('/src/lib/dates.js');
    st.S.sessions = st.S.sessions.filter((s) => D.dkey(s.start) !== y && D.dkey(s.start) !== D.dkey(new Date())); st.save(); app.render();`);
  check('reklam: kaçan gün kartı', (await page.locator('[data-act=rescueStreak]').count()) === 1);
  await tap('[data-act=rescueStreak]'); await page.waitForTimeout(300);
  check('reklam: seri geri gelir, kart kalkar', (await S(page)).freezes.length === 1 && !(await page.locator('[data-act=rescueStreak]').count()) && (await page.textContent('#toast')).includes('23'), await page.textContent('#toast'));

  // Sayfa+
  await appCall(page, "const P = await import('/src/premium.js'); P.devPremium(true); st.S.ads.last = {}; app.render();");
  const before = await log(); await save(); await page.waitForTimeout(300);
  check('reklam: Sayfa+ hiç görmez', (await log()) === before);
  check('reklam: JS hatası yok', errors.length === 0, errors.join(' | '));
  await ctx.close();
}
for (const [ok, name, info] of results) console.log(ok ? 'OK  ' : 'HATA', name, info ? '→ ' + String(info).slice(0, 140) : '');
const bad = results.filter((r) => !r[0]).length;
console.log(`${results.length - bad}/${results.length} geçti`);
if (bad) process.exitCode = 1;
