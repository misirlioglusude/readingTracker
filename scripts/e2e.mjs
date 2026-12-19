// Uçtan uca deneme: gerçek tıklama, yazma, klavye ve dosya seçimiyle; internet KAPALI (yalnız localhost).
//   npm run e2e            # sonuç tablosu; bir adım bile başarısızsa çıkış kodu 1
import { startServer, launch, openApp, appCall } from './lib.mjs';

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
  await appCall(page, 'st.S.timer.startedAt -= 30 * 60000; st.S.timer.firstStartedAt -= 30 * 60000; st.save();');
  await page.reload(); await page.waitForSelector('#dig');
  await page.waitForTimeout(300);
  const dig = await page.textContent('#dig');
  check('yeniden açılınca sayaç kaldığı yerden (≈30:00)', /^3[01]:\d\d$/.test(dig), dig);
  await tap('[data-act=pause]');
  await tap('[data-act=start]');
  await appCall(page, 'st.S.timer.startedAt -= 5 * 60000;');
  await tap('[data-act=stop]');
  check('duraklat/devam toplandı (Bitir ≈35 dk)', (await page.inputValue('#smin')) === '35', await page.inputValue('#smin'));
  await page.locator('[data-act=saveSession]').dblclick();
  await page.waitForTimeout(400);   // çift dokunma koruması (350 ms) bitsin; insan hızı
  check("Kaydet'e çift dokunma: tek oturum", (await S(page)).sessions.length === 1);
  check('seri 1 gün', (await page.textContent('.card.dark .serif')).trim() === '1 gün');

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
  check('oturum tarihi TR biçiminde', /^\d\d\.\d\d\.\d{4}$/.test((await page.locator('#sheet .between.small > span:first-child').first().textContent()).trim()));
  await tap('#sheet [data-act=closeSheet]');

  // Durum değişince pencere kapanıp açılmaz, kaydırma ve yarım yazılar durur; "Bitti" aynı sayfada kalır
  await appCall(page, 'app.go("library"); app.openBook(st.S.books[0].id);');
  await page.waitForTimeout(400);
  await page.evaluate(() => {
    const sh = document.getElementById('sheet'); window.__closed = 0; window.__anim = 0;
    new MutationObserver(() => { if (!sh.classList.contains('on')) window.__closed++; }).observe(sh, { attributes: true });
    sh.addEventListener('animationstart', () => { window.__anim++; });
    document.getElementById('qt').value = 'yarım alıntı'; sh.scrollTop = 40;
  });
  for (const st of ['tbr', 'dnf', 'reading', 'done']) await tap(`[data-act=setStatus][data-s=${st}]`);
  await page.waitForTimeout(600);
  const still = await page.evaluate(() => ({ c: window.__closed, a: window.__anim, top: document.getElementById('sheet').scrollTop, qt: document.getElementById('qt').value }));
  check('durum düğmeleri: pencere kapanmaz, kaydırma ve yarım yazı durur', still.c === 0 && still.a === 0 && still.top === 40 && still.qt === 'yarım alıntı', JSON.stringify(still));
  check('"Bitti": aynı sayfada bitiş tarihi ve kart düğmesi', (await page.locator('#sheet [data-act=bookCard]').count()) === 1 && (await S(page)).books[0].status === 'done');
  await tap('[data-act=setStatus][data-s=reading]');
  await tap('#sheet [data-act=closeSheet]');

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

  // Yedek: dışa aktar → sil → geri yükle (Ayarlar düğmesiyle) → birebir; geri al
  const before = await page.evaluate(async () => JSON.stringify((await import('/src/store.js')).S));
  // Not: sıfırlamadan sonra karşılama ekranı açılır ve orada 'Yedekten geri yükle' yok; kullanıcı adımları geçip Ayarlar'dan yükler.
  await appCall(page, 'st.reset(); app.render();');
  await tap('[data-act=onbNext]'); await tap('[data-act=onbSkip]'); await tap('[data-act=onbNoRemind]');
  await tap('#nav [data-tab=settings]');
  check('silindi', (await S(page)).books.length === 0);
  await page.locator('#imp').setInputFiles(file('sayfa-yedek.json', before, 'application/json'));
  await page.waitForTimeout(400);
  const after = await page.evaluate(async () => JSON.stringify((await import('/src/store.js')).S));
  const noEvents = (j) => { const o = JSON.parse(j); delete o.events; return JSON.stringify(o); };   // geri yükleme bir 'backup_restored' olayı ekler
  check('geri yükleme birebir (olay günlüğü hariç)', noEvents(after) === noEvents(before));
  check('geri yükleme başarı mesajı', (await page.textContent('#dataMsg')).length > 5);

  // Geri yüklemeyi geri al: başka (daha az kitaplı) yedek → onay → geri al → önceki hâl birebir
  const preRestore = await S(page);
  await page.locator('#imp').setInputFiles(file('bos.json', JSON.stringify({ books: [], sessions: [] }), 'application/json'));
  await page.waitForTimeout(300);
  check('daha az kitaplı yedek: önce onay', (await page.locator('#sheet [data-act=confirmYes]').count()) === 1);
  await tap('[data-act=confirmYes]');
  check('ikinci geri yükleme uygulandı', (await S(page)).books.length === 0);
  check('"Son geri yüklemeyi geri al" görünüyor', (await page.locator('[data-act=undoRestore]').count()) === 1);
  await tap('[data-act=undoRestore]');
  check('geri almadan önce onay penceresi; veri henüz değişmedi', (await page.locator('#sheet [data-act=confirmYes]').count()) === 1 && (await S(page)).books.length === 0);
  await tap('[data-act=confirmYes]'); await page.waitForTimeout(300);
  const strip = (o) => { const c = { ...o }; delete c.events; return JSON.stringify(c); };
  check('geri al sonrası veri geri yükleme öncesiyle birebir (olay günlüğü hariç)', strip(await S(page)) === strip(preRestore));
  check('geri al seçeneği tek kullanımlık', (await page.locator('[data-act=undoRestore]').count()) === 0);

  // Bozuk yedek veriye dokunmaz
  await page.locator('#imp').setInputFiles(file('bozuk.json', '{"books":[null]', 'application/json'));
  await page.waitForTimeout(300);
  check('bozuk yedek: mesaj + veri yerinde', (await S(page)).books.length === preRestore.books.length && (await page.textContent('#dataMsg')).length > 5);

  // Goodreads: rehber, yanlış dosya, doğru dosya, tekrar
  await tap('[data-act=goodreadsGuide]');
  check('rehber 3 adım', (await page.locator('.steps li').count()) === 3);
  await page.locator('#grFile').setInputFiles(file('x.csv', 'a,b\n1,2\n'));
  await page.waitForTimeout(300);
  check('yanlış dosya: rehberde hata', (await page.textContent('#grErr')).length > 10);
  await page.locator('#grFile').setInputFiles(file('goodreads_library_export.csv', GR));
  await page.waitForTimeout(400);
  const sum = (await page.innerText('#sheet')).replace(/\s+/g, ' ');
  check('Goodreads özeti: 2 eklendi, 1 zaten vardı', sum.includes('2 kitap eklendi') && sum.includes('1 kitap zaten'), sum.slice(0, 120));
  await tap('[data-act=goodreadsDone]');
  await appCall(page, 'app.go("settings")');
  await tap('[data-act=goodreadsGuide]');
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

  // Bozuk kayıt: açılışta silinmez, kenara alınır
  await page.evaluate(() => { window.addEventListener('pagehide', () => { localStorage.setItem('sayfa.v2', '{"books": [bozuk'); localStorage.setItem('sayfa.v2.at', String(Date.now() + 1e10)); }); });
  await page.reload(); await page.waitForTimeout(500);
  check('bozuk kayıt .corrupt anahtarında saklandı', await page.evaluate(() => localStorage.getItem('sayfa.v2.corrupt') === '{"books": [bozuk'));
  check('bozuk kayıttan sonra uygulama açılıyor', (await page.locator('[data-act=pickGoal][data-v="20"]').count()) === 1);

  check('JS hatası yok', errors.length === 0, errors.join(' | '));
  check('dışarıya istek yok (kitap arama hariç)', ext.filter((u) => !/googleapis\.com\/books|openlibrary\.org/.test(u)).length === 0, [...new Set(ext)].join(' | '));
}
for (const [ok, name, info] of results) console.log(ok ? 'OK  ' : 'HATA', name, info ? '→ ' + String(info).slice(0, 140) : '');
const bad = results.filter((r) => !r[0]).length;
console.log(`${results.length - bad}/${results.length} geçti`);
if (bad) process.exitCode = 1;
