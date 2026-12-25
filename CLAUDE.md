# Sayfa — proje rehberi (Claude Code için)

Türkçe öncelikli, sakin, alışkanlık odaklı okuma uygulaması. Vanilla JS + Vite, Capacitor ile iOS/Android.
Sahibi: Sude. Arayüz dili Türkçe; kod yorumları Türkçe.

## ŞU ANKİ KAPSAM: sade sürüm (karar 24.12.2026, Mirza)
Uygulama şimdilik yalnız **kitap kaydet → kaldığın sayfayı not et → bak**. `src/config.js` `FULL` (`VITE_FULL=1`) kapalıyken GİZLİ, silinmedi:
ücretsiz kitaplık ve okuyucu, sayaç/seri/hedef, hatırlatma, alıntı ve tarama, istatistik, öneri, paylaşım kartı, Sayfa+ ve reklam. Aşağıdaki bu
bölümlerle ilgili kurallar `FULL` açılınca geçerlidir. Gizli bölümü silme; yeni kodu `FULL`'e göre ayır.
- Sade ekranlar: `screens/home.js` (ana sayfa), `screens/bookpage.js` (kitap sayfası + "Kaçıncı sayfadasın?" kutusu `pageForm`), `settings.js` `simpleView`.
  Kitaplık, kitap ekleme, tanıtım, giriş iki sürümde ortak. Kurulum adımları (hedef/hatırlatma) sade sürümde atlanır (`access.js`).
- Nesneler (karar 24.12.2026, "kitap uygulaması gibi, özgün"): ana sayfada açık kitap `spreadHtml` (yaprak yığını `--r` ile kalınlaşır, kaydedince yaprak çevrilir),
  `pageForm`'da kitabın yan kenarında sürüklenen ayraç (`input type=range`; sürüklemek KAYDETMEZ, `preview` yalnız gösterir), okunacaklar yatık yığın,
  Kitaplık raf (`listHtml`: okunan kapağı öne, diğeri sırt; ölçüler `lib/shelf.js`, saf ve testli), kitap sayfasında damgalı okuma kartı.
- **Raftan kitap alma** (`src/pull.js`, 25.12.2026): Kitaplık'ta `.bk`'ye dokununca kitap raftan çekilir, kapağını döner, sayfaları açılır,
  sonra kitap sayfası gelir (~1 sn; yalnız raftan, ana sayfada yok). Beklemeden dokunmak hemen açar, geri tuşu rafa döndürür (`backStep` `pull`), "hareketi azalt"ta doğrudan açılır.
- **Kahve fincanı** (`src/mug.js`, 25.12.2026): raftaki fincana dokununca fincan ekrana yaklaşır, eğilir, içi görünür ve kahve azalır (içen kullanıcının gözünden; çizim açıdan hesaplanır, `lib/cup.js`, saf ve testli); iki yudumda biter, üçüncü dokunuşta cezveyle dolar. Yalnız süs:
  kayıt tutmaz, uyarı/yazı çıkarmaz (karar, Mirza: "fal" gibi bir işlev istenmedi, yalnız animasyon).
- **Bitki** (`src/plant.js`, 25.12.2026): son raftaki bitkiye dokununca yaklaşır, sulanır ve dalları uzar; iki sulamadan sonraki dokunuşta makas budar. Dallar `lib/plant.js` (saf, testli;
  en uzun hâli raf boyunu aşmaz, yoksa kesilir). Boyu yalnız telefonda (`sayfa.plant`). Yaklaşma, dönüş, dokununca kapanma ve geri tuşu fincanla ortak: `src/closeup.js`; yeni eşya eklersen onu kullan.
- Kart kaydı `b.log = [{p, at}]` (`addNote`: gün başına tek satır, en çok 60; eşitlenir). Sayfayı yazan yeni yer hem `pageAt` hem `log` yazsın; okurken `noteLog(b)` kullan.
- Sayfa kaydı oturum açmaz: `b.page` + `b.pageAt`; bildirimde "Geri al" (bitirme dahil). Kitap rengi `b.pal` kalıcıdır (`lib/palette.js paintBooks`), eşitlenir.
- **Ana ekran widget'ı** (25.12.2026): okunan kitap + kaldığın sayfa. Bilgi `lib/widget.js` (saf, testli) → `src/widget.js` → yerel `BookWidget` eklentisi; çizim iOS
  `ios/App/BookWidget/BookWidget.swift` (küçük, geniş, kilit ekranı; App Group `group.com.sayfadefteri.app`), Android `BookWidgetProvider.java` (dar/geniş; seçme ekranındaki
  örnek `widget_preview.xml`). Alan adları üç yerde aynı kalsın; metni uygulama gönderir. Dokununca `com.sayfadefteri.app://kitap?id=…` o kitapta ana sayfayı açar.
  Android'de denendi; iPhone'da ana ekranda GÖRÜLMEDİ (izinli simülatörde widget servisi `chronod` kapalı): TestFlight'ta bak.
- Gizli bölümlerden söz eden metinlerin sade karşılığı `i18n.js` sonundaki `if (!FULL)` bloğunda.
- Tasarımın kaynağı **`TASARIM-REHBERI.md`**: sakin zemin, renkli kartlar. **Rehberden tek fark (karar 24.12.2026, Mirza): ana/eylem rengi turuncu değil ikondaki yeşil** (`--accent`, üstüne krem yazı `--on-accent`); turuncu yalnız ayraç ve yıldızda (`--ribbon`). Çizimler `screens/art.js`.
- Ekranın üstündeki renkli alana `data-top="#renk"` ver: saatin arkası ve simge rengi ona uyar (`main.js syncTop`, `themes.js paintTop`).

## Komutlar
- `npm run dev` → tarayıcıda geliştirme (http://localhost:5173). Geliştirmede Ayarlar'ın altında "Sayfa+ aç/kapat" var.
- `npm test` → vitest (lib/, premium, teklif kuralları)
- `npm run build` → `dist/`
- `npm run db:up` / `db:down` / `db:backup`, `npm run server` (hesap sunucusu, 8787), `npm run test:server`, `npm run e2e:sync` (iki telefon) → yerel PostgreSQL (Docker); kurallar `server/README.md`
- `npm run testflight` → derler, arşivler, TestFlight'a yükler (`scripts/testflight.sh`; önce `CURRENT_PROJECT_VERSION`'ı dört yerde artır (uygulama + widget); son yüklenen 8, 24.12.2026)
- `npm run ios` / `npm run android` → derle + `cap sync` + Xcode/Android Studio
- `npm run android:run` → sanal telefonu (`Sayfa_Pixel`, Android 16, Play Store'lu) açar, derler, kurar, başlatır; Android Studio gerekmez
  (Java 21 + `~/Library/Android/sdk`). Denenirken kullanıcının telefonuna dokunma, gerekirse geçici ikinci AVD kullan.

## Betikler (Playwright, yalnız Chromium)
İlk kurulumda bir kez: `npx playwright install chromium` (tarayıcı kullanıcı önbelleğine iner, repoya girmez).
- `npm run e2e` → sade sürümün uçtan uca denemesi (`scripts/e2e-simple.mjs`). `npm run e2e:full` → gizli bölümler dahil (`scripts/e2e.mjs`): internet KAPALI, gerçek tıklama/yazma/klavye/dosya seçimi;
  tanıtım, giriş sayfası, hesapsız sınır, sayaç (kapat-aç, duraklat, çift kaydet, unutulan sayaç), alıntı, Goodreads, takvim,
  bozuk kayıt. Bir adım bile başarısızsa çıkış kodu 1.
- `node scripts/catalog/build.mjs [kimlik…]` → ücretsiz kitaplığı derler (`public/books/<id>.book` gzip'li JSON + `index.json`); kaynaklar `.catalog-cache/`'e iner
  (git'e girmez), yeniden derleme ağa çıkmaz. Listede olmayan eski dosyaları siler.
- **İzinli kitap** (yayıncının verdiği PDF/EPUB): dosya `books-in/` altına (git'e girmez), önizleme `node scripts/catalog/import-file.mjs books-in/x.pdf`
  (bölümler, boylar, şüpheli yerler; `--chapter`/`--drop` kalıpları), sonra `sources.mjs`'e `license: 'izin'` + `permit: { from, date, ref }` + `src: { file }`
  ve `build.mjs <id>`. İzin kaydı eksik kitap derlenmez (testli); uygulamada "X izniyle yayımlanmıştır" yazar. Okuma `scripts/catalog/file.mjs`
  (PDF: pdfjs-dist, yalnız derlemede; taranmış PDF'te metin yoksa hata verir, metin tanıma yok).
- `node scripts/catalog/pg-pick.mjs [adet]` → Gutenberg'in en çok indirilenlerinden uygun İngilizce kitapları `scripts/catalog/pg-auto.json`'a seçer
  (herkes ≤1955 ölmüş, ölüm yılı bilinmeyen yok, cilt/bütün eserler/başvuru kitabı yok; `BLOCK` elle çıkarılanlar). Girdi `.catalog-cache/pgmeta/`.
- `npm run fps` → akıcılık ölçümü (`scripts/fps.mjs`, sahneler `fps-page.js`): yavaşlatılmış işlemcide 27 ve 600 kitapla her animasyon, sekme, arama. `--serve` iPhone Safari'sinde,
  `--cdp` Android uygulamasında aynı sahneleri oynar. Sanal Android'i `-gpu host` ile aç (penceresiz açılınca işlemciyle çizer, 20 fps görünür); `denetim` satırı düşükse suç cihazda.
- `npm run shots -- --out screenshots/tur4` (gizli bölümler için başına `VITE_FULL=1`) → her ekran × 360/390 px × açık/gece × TR/EN (`scripts/shots.mjs`),
  çentik taklidiyle; yatay taşma, kesik kapak başlığı, çakışan dokunma alanı ve JS hatası varsa çıkış kodu 1.
  Seçenekler: `--only today,book --lang tr --width 360 --theme night`. Yeni ekran eklerken `SC` listesine senaryo ekle.
  Görüntüler `screenshots/` altına (git'e girmez); `index.html` hepsini yan yana gösterir.
- Ortak parçalar `scripts/lib.mjs` (Vite'ı kendisi başlatır; örnek veri `seed()`).

## Konumlandırma (değişmez)
"Sosyal ağ değil, mağaza değil; senin defterin." Rakiplerin şikayetlerinden çıktı:
ücretli temel özellikler, sıfırlanan sayaç, sosyal kalabalık, veri kaybı, Türkçe yok, Türkçe kitap verisi eksik.
Doğrudan rakip: Margins (aynı sıcak tarz, İngilizce). Farkımız Türkçe + Türkçe kitap verisi + ücretsiz alışkanlık.

## Ücretsiz / Premium (Sayfa+) — KARAR VERİLDİ
Kural: **alışkanlık ücretsiz, keyif ve güç premium.**

ASLA kilitlenmez: sayaç, seri, günlük hedef, sınırsız kitap, **Goodreads aktarımı**, alıntı yazma,
kâğıt ve gece teması, temel istatistik,
**hesap, bulut yedeği ve telefonlar arası eşitleme**, 1 okuma eşi (yol haritası).

Sayfa+ (`src/premium.js`): seri koruyucu (ayda 2 gün, otomatik), kâğıt/gece dışı temalar, sınırsız sayfa tarama
(ücretsizde ayda 5), tüm kart tasarımları, kart imza şeridini kapatabilme, geçmiş yılların yolculuğu,
5 kişilik okuma kulübü (yol haritası), **reklamsız kullanım**.

Goodreads aktarımı ücretsiz çünkü geçişin kapısı; aktarılan GEÇMİŞİN yolculuk görünümü premium (en güçlü satış anı).
Bulut yedeği ücretsiz çünkü "verin senin" güveni (karar 20.12.2026, testli). Elle JSON/CSV yedeği ve Ayarlar'daki "Verilerin" bölümü
kaldırıldı (karar 20.12.2026): yedek hesapla olur, hesapsız defter yalnız telefondadır.

## Açılış akışı ve hesapsız kullanım — KARAR VERİLDİ (20.12.2026)
Tanıtım → Giriş/Kayıt sayfası → kurulum (hedef, kitap, hatırlatma) → uygulama. Sıra ve sınır `src/lib/access.js` (saf, testli), `src/access.js`.
- Giriş sayfasında ve penceresinde sıra: önce e-posta formu, altında "ya da" ile Apple/Google (karar 20.12.2026).
- Giriş sayfasında "Hesapsız devam et" her zaman görünür. Hesapsız açık: sayaç, seri, hedef, kitaplık, alıntılar, kartlar, Goodreads.
  Ücretsiz hesapla açılan: **İstatistik sekmesi ve "Sana göre"** (`limited()` + `lockedHtml`). Çekirdeği (sayaç, seri, kitaplık) kilitleme:
  App Store hesap gerektirmeyen işlev için girişi zorunlu tutmaya izin vermiyor (5.1.1).
- Hesap olmayan derlemede (`VITE_API_URL` boş) giriş sayfası ve kilit YOK; Sayfa+ alan hiç kilit görmez.
- Çıkış ve hesap silme giriş sayfasına döner. Oturum sunucuda biterse dönmez (okuma bölünmesin; `sync.js expired`), Ayarlar'daki kart girişe çağırır.
- Giriş sayfası açıkken `app.render()` formu silmez (`authKey`).

Kart imzası (`share.js` `drawSignature`): kartın altında ayraç logosu, "Sayfa", `sigTagline` ve `config.js`
`SHARE_URL`'ye giden QR. Herkeste varsayılan açık (`S.cardSignature`); kapatmak yalnız Sayfa+ (`signatureShown()`),
abonelik biterse yine açılır. Ücretsizde anahtar kilitli → `card_design` teklifi. QR her tasarımda açık plaka + koyu
modül + 4 modül sessiz alan (`qrBg`/`qrFg`); yeni tasarım eklerken bunları ver, `tests/share.test.js` kontrastı denetler.

## Reklam (yalnız ücretsizde) — KARAR VERİLDİ (20.12.2026)
Amaç kullanıcıyı tutmak, reklam ikinci planda. Kurallar `src/lib/ads.js` (saf, testli), AdMob köprüsü `src/ads.js`, kurulum `docs/reklam-revenuecat-kurulum.md`.
- **İsteğe bağlı (ödüllü):** tarama hakkı bitince +2 (günde 1) · kilitli kart tasarımı 24 saat (günde 1) · kilitli tema 24 saat (haftada 1) ·
  kaçan günü kurtarıp seriyi geri getirme (ayda 1). Ödül yalnız reklam bitince verilir.
- **Kendiliğinden:** yalnız oturum kaydedince, günde en fazla 1, en geç 5 saniyede atlanabilen. Sıra: kayıt → reklam → kutlama.
  İlk 7 gün, kitap bitince ve Sayfa+ teklifi çıkan gün YOK; reklam çıkan gün de kendiliğinden teklif yok. `ADS.interstitial` ile kapanır.
- ASLA: açılışta, tanıtımda, sayaç çalışırken, alıntı yazarken, kitap eklerken, bildirimde. Banner yok. Sayfa+ hiç reklam görmez.
- Reklam gelmezse/internet yoksa akış beklemez, kayıt reklamdan ÖNCE yapılır. Kişiselleştirilmemiş reklam (`npa`), izleme izni (ATT) ve
  Android reklam kimliği yok; bunları değiştirirsen gizlilik metni de değişir. Uygulamada "Reklam yok" yazma.
- Kimlikler `.env`'de; boşsa reklam tamamen kapalı. `VITE_ADS_TEST=1` Google'ın deneme reklamları: **mağaza derlemesinden önce sil**.
  AdMob uygulama kimliğini `cap sync` sonrası `scripts/admob-ids.mjs` yerel projelere yazar (kimlik hiç yoksa uygulama açılışta çöker).

## Teklif anları (`src/offers.js`)
streak_risk (akşam 19+, bugün okunmamış, seri ≥3) · month_recap (ayın ilk 3 günü) · week_one (7. gün, ≥4 okuma günü) ·
first_book (ilk kitap bitince, kart ekranıyla) · journey (Goodreads aktarımında ≥2 yıl) · scan_limit · card_design · theme.

Kurallar (testli): sayaç çalışırken asla; kullanıcının başlatmadığı teklif 20 saatte en fazla 1; aynı teklif 3 kez
kapatılırsa bir daha yok (perdeye dokunmak ve çekmek de kapatmadır; kilitli düğme yine de sessiz kalmaz, toast verir); premium'a hiç. Kapatma her zaman görünür. Karşılamada zorunlu paywall YOK.

## Fiyat
Aylık, yıllık (öne çıkan, 7 gün deneme), ömür boyu. Türkiye için bölgesel fiyat (dolar fiyatını çevirme).
Ürün kimlikleri: `sayfa_plus_monthly`, `sayfa_plus_yearly`, `sayfa_plus_lifetime`; RevenueCat entitlement adı `plus`.
Anahtarlar `.env`: `VITE_RC_IOS_KEY`, `VITE_RC_ANDROID_KEY` (repoya koyma). RevenueCat tek kez kurulur; abonelik değişince
`watchEntitlement` ekranı yeniler (`premium.js`). Panel adımları `docs/reklam-revenuecat-kurulum.md`.
Ekranda fiyat her zaman görünür: mağaza fiyatı geldiyse o, gelmediyse `config.js` `DEFAULT_PRICES` (`premium.js priceInfo`).
Bu tutarlar GEÇİCİ (49,99 / 299,99 / 699,99 ₺); mağaza ürünleri AYNI tutarla açılmalı, değişirse ikisi birlikte değişir.

## Mimari
- `src/config.js` sabitler: `SHARE_URL` (QR hedefi, ŞU AN YER TUTUCU), `GOODREADS_EXPORT_URL`.
- Metinler `src/i18n.js` (tr + en, aynı anahtarlar). Tarih gösterimi HER ZAMAN `fmtDate()` (TR 06.12.2026 · EN Dec 6, 2026);
  istisna: Bugün başlığı (gün adı + ay adı) ve ay adları. Dosyaya yazılan tarih `dkey()` (YYYY-MM-DD).
- `src/store.js` tek JSON durum (`S`), Preferences/localStorage. Şema değişince `migrate()` güncelle.
  `migrate()` var olan geçerli alana dokunmaz, yalnız eksik/bozuğu doldurur (testli).
  Her kayıtla `sayfa.v2.at` zaman damgası yazılır; açılışta iki depodan daha yeni olan okunur. Okunamayan kayıt
  silinmez, `sayfa.v2.corrupt`'a ayrılır.
- Telefonu temizleyen tek yol "Çıkış yap ve defteri bu telefondan sil" (`reset()`): Sayfa+ ve dil korunur, uygulama tanıtıma döner.
- Geliştirici Sayfa+ anahtarı (`premium.dev`) yalnız `import.meta.env.DEV`'de yetki verir.
- Kitap silinince oturumları SİLİNMEZ (seri, takvim ve istatistik geriye dönük bozulmasın): `removeBook()`
  (lib/library.js) kitabın adını oturumlara `bookTitle` olarak yazar; takvimde "Ad (silinmiş kitap)", adı olmayan eski
  kayıtta "Silinmiş kitap". Silme `confirmSheet` ile, "Okuma geçmişin korunur" yazar; Vazgeç kitap sayfasına döner.
  Alıntılar ve 3 soruluk özet kitapla birlikte silinir. Bitiş bilgisi SAKLANMAZ (karar verildi): silinen bitmiş kitap yıllık raftan,
  ay karşılaştırmasından ve okuma yolculuğundan düşer; onay penceresi bunu yalnız bitmiş kitapta söyler (`deleteBookNotes`).
- `src/app.js` ekranlar arası bağlam + `register()` ile `data-act` eylemleri. Olaylar `main.js`'de tek yerde yönlendirilir:
  `data-act` (tıklama), `data-change` (değişiklik), `<form id="x">` → `submit_x`.
- Ekranlar `src/screens/*.js`: `view()` HTML string döner. Kullanıcı/ağ metni HER ZAMAN `esc()` ile.
- Saf hesaplar `src/lib/` (testli). Tarih anahtarları YEREL gün (`dkey`), `toISOString` kullanma.
- Sayaç: `startedAt + accum` saklanır, arka planda/kapalıyken de doğru sayar. Bu bizim farkımız, bozma.
  Mantık `src/lib/timer.js`'te (saf, testli). Oturum BAŞLADIĞI güne yazılır (`firstStartedAt`; gece yarısını geçse ya da
  ertesi sabah kaydedilse de). Duraklatılmış süre varken sayaç kitabı değişmez. "Bitir → Kaydet" çift dokunuşta tek kayıt.
  Kitap detayında elle oturum: sayaçta o kitap için süre varsa dakika alanı dolu gelir (`lib/sessions.js`); eklenince
  sayaç sıfırlanır (aynı süre "Bitir" ile ikinci kez kaydedilmesin).
- Sayaç geri bildirimi: Başlat/Devam/Duraklat/Kaydet/Bu süreyi sil hepsi `toast` verir. Kaydedince ve hedef sayaç çalışırken dolunca
  `party()` (`src/party.js`: tema renklerinde havai fişek + kısa söz, ~3 sn); kitap bitince yalnız `fireworks()` (kart penceresi açılır).
  Söz `lib/cheer.js`'te (saf). Dokunuşu engellemez, sayaç durmaz, "hareketi azalt" açıksa fişek çıkmaz. Teklifle birleştirme.
- **Geri alma ve düzeltme**: "Bitti" ve "Bitti"den çıkış yalnız `markFinished` / `changeStatus` (`lib/library.js`) ile;
  önceki sayfa ve bitiş tarihi `b.back`'te durur, yanlış dokunuş geri alınır. Kitap bilgisi `editBook`, oturum `editSession` (`screens/session.js`).
  Geri alınabilen silmede `confirmSheet` yerine `toast(metin, { label: t('undo'), run })`.
- **Yarım yazılar:** kaydedilmemiş metin alanına `data-draft="anahtar"` ver (ui.js saklar, pencere yeniden açılınca doldurur); kaydeden ve
  vazgeçen eylem `clearDraft(önek)` çağırsın. Yalnız telefonda (`sayfa.drafts`), hesaba gitmez.
- Kitap sayfası üç bölüm (Alıntılar · Oturumlar · Özetin); kitap düğmeleri en altta. Bugün'deki "Alıntı ekle" aynı formu küçük pencerede açar (`quick`).
- "Bitir" penceresi kaydetmeden kapanırsa sayaç (çalışıyorduysa) sürer. Pencereler aşağı çekilerek de kapanır (`watchSheetDrag`); perdeye dokunmakla aynı.
- Hatırlatma 30 günlük tek tek bildirimdir (`lib/remind.js`; id 1–30): hedef tamamsa bugünkü kurulmaz. Okuma kaydını değiştiren yeni yer
  `refreshReminder()` çağırsın. Uygulama 30 gün hiç açılmazsa hatırlatma durur (bilerek).
- Gizlilik ve koşullar `src/legal-text.js` (kodun gerçekten yaptığı); dışarı yeni veri giderse metni güncelle. İnternetteki kopyası `npm run site` ile üretilir, sunucuya konur (`server/README.md`). Yayıncı adı ve destek adresi
  `config.js` `PUBLISHER` (ChefLab ile aynı yayıncı). Okuma sayfası `#reader`, açık pencerenin üstünde.
- Alıntı düzenleme yerinde (`book.js` + `lib/quotes.js` `editQuote`): boş metin kaydedilmez, `id` ve `at` değişmez.
- Tanıtım ve kurulum `src/screens/welcome.js`: `introView` (kaydırmalı 5 sayfa, çizimler `introArt.js`; düğme, kaydırma ve "Atla" aynı yere çıkar) + 3 adım (hedef → kitap → hatırlatma), kalınan adım `S.onbStep`'te. `onboarded` yalnız son
  adımda `true` olur (Goodreads aktarımı karşılamayı bitirmez). Bildirim izni yalnız "Hatırlat ve başla"da istenir; izin
  verilmese de uygulama açılır. Adımlarda Sayfa+ teklifi yok. Saat seçici `change`'inde `render` çağırma (iOS'ta seçici kapanır).
- Goodreads aktarımı `src/screens/goodreads.js` (kurulum ve Kitaplık'taki "Kitap ekle" aynı akış, `data-act="goodreadsGuide"`):
  3 adımlı rehber → CSV seç → özet (eklenen / zaten olan / okunmuş·okunuyor·okunacak). Dosya türü `detectImportFile`;
  Sayfa yedeği ya da başka CSV seçilirse rehberde açık hata. Eşleşme başlıkla (Türkçe küçük harf, boşluk önemsiz).
  Yolculuk teklifi (`afterImport`) özet kapanınca, karşılamadan gelindiyse son adımdan sonra gelir.
- Seri koruyucu kotası KAÇIRILAN GÜNÜN ayından düşer; boşluk kotaya sığmazsa hiç harcanmaz (`premium.js autoFreeze`).
- **Ücretsiz kitaplık ve okuyucu** (taslak, 21.12.2026; Sude'nin onayını bekliyor): Kitaplık'taki kart → `screens/free.js` (katalog, ayrıntı),
  `screens/read.js` (tam ekran `#reading`), saf kurallar `lib/reader.js`, yükleme `catalog.js`. Kitaplar pakette (`public/books/*.book`, gzip'li düz metin, `DecompressionStream` ile açılır: iOS 16.4+;
  HTML yok, her paragraf `esc()`), internet gerekmez, CSP değişmez. Liste ve lisanslar `scripts/catalog/sources.mjs`: Türkiye ölçüsü yazar VE çevirmen
  en geç 1955'te ölmüş (test denetler); Kur'an meali QuranEnc (değiştirmeden, kaynak + sürüm, uygunsuz reklam yok), Tevrat/Zebur/İncil eBible YTC
  (CC BY-ND, değiştirmeden). Gutenberg metninde PG adı/markası ANILMAZ (lisansı çıkarıldı). "Oku" kitabı kitaplığa ekler (`b.catalogId`, `b.catalogCat`),
  sayfa sayısı harften (`pagesFor`, 1800 harf). Okuyucu açılınca sayaç boştaysa bu kitap için başlar; kapanınca "Bitir" okunan sayfayla dolu gelir;
  sayaç başka kitaptaysa sayfa oturumsuz yazılır. Kalınan yer `b.read = {ch, y}` (eşitlenir). Seçilen metin "Alıntı olarak kaydet". Okurken teklif
  açılmaz; kutsal kitaptan (`catalogCat === 'dini'`) sonra kendiliğinden reklam yok. Android geri ve Esc önce okuyucuyu kapatır.
- Goodreads eşleşmesi: aynı ISBN ya da `normKey` başlık + (aynı yazar veya yazar boş). Kayık satırlar atlanıp sayılır.
- Alttan açılan sayfayı aynı içerikle yeniden çizerken `openSheet(html, { key })` ver: kaydırma, kapak ve odak korunur, pencere
  kapanıp açılmış gibi görünmez (`keepFields`: yarım yazılar da). Bir dokunuşta bir sayfayı kapatıp başkasını AÇMA: kitap
  sayfasında "Bitti" aynı sayfada kalır, kutlama kartı oradaki "Kart olarak paylaş" düğmesiyle açılır (sayaçtan bitince kendiliğinden).
- iPhone açılışı: web motoru açılana kadar `LaunchScreen` görseli üstte durur (`AppViewController`, `BookWidgetPlugin.swift`); görsel küçük ve ortada, zemin `SplashBg`. `Intl` biçimlendiricisini
  döngüde kurma (pahalı; `fmtDate` saklar): 600 kitapta sekme ve arama bundan takılıyordu.
- Bekleme: 300 ms'yi aşabilen her işte `loaderHtml(metin)` (sayfaları çevrilen defter) ya da düğmede `whileBusy(btn, iş)`. "…" yazma.
  Açılışta `index.html` `#boot` görünür, `boot()` kaldırır. iOS açılış görseli `Splash.imageset` (açık/koyu) aynı zeminde.
- Alt menü yüzen, opak hap (`.nav`): açık sekme yeşil ve yazılı, diğerleri yalnız ikon. Yeri `--nav-b` / `--nav-h`; altına sabitlenen öğeler `--above-nav` kullanır. `renderNav` düğmeleri yeniden çizmez (geçiş görünsün).
- Süre her yerde saat + dakika (`fmtDuration`: "7 sa 12 dk"); ondalık saat ("7,2 sa") yazma. Ay farkı sözle: "2 sa 48 dk daha fazla".
- **Tarama** (`src/scan.js`): sayfa ve kitap barkodu ikisi de telefonun "Fotoğraf çek / Galeriden seç" penceresiyle (`source: 'PROMPT'`);
  yalnız kamera açma (simülatörde ve izin yokken tarama hiç çalışmıyordu). Barkod fotoğraftan okunur (`readBarcodesFromImage`, EAN-13).
  **iOS:** metin tanıma SPM ile gelir ve modeli `ios/App/App/LatinOCRResources.bundle` (Copy Bundle Resources) olmadan uygulama ilk taramada
  ÇÖKER ("Invalid model path"). Bundle `google-mlkit-swiftpm` ile aynı sürümden (şu an 9.0.4); eklenti sürümü değişirse bundle da değişir.
- Kitap arama `lib/books.js`: Google Books, hata verir ya da boş dönerse Open Library. Anahtarsız Google kotası ortak ve sık dolar
  (19.12.2026'da doluydu); `.env` `VITE_GOOGLE_BOOKS_KEY` varsa kullanılır.
- Öneri "Sana göre" (`lib/recommend.js`, `screens/recommend.js`, Kitaplık'ta kart): sevilen yazarlar cihazda hesaplanır, Open Library'ye
  yalnız yazar adı/konu gider. Yalnız arayüz dilindeki baskılar; kitaplıktakiler elenir. Ücretsiz.
- Eşitleme: kurallar `src/lib/sync.js` (saf), ağ `src/sync.js`, durum `S.sync`. `save()` değişen satırı
  kendisi bulur; yeni alan eklemek yeter (bilinmeyen alan `extra`'da taşınır). **Kitap, alıntı ya da oturum silen her yeni yer `markDeleted()`
  çağırmalı**; çağırmazsa silinen geri gelir (bilerek: bozuk kayıt hesabı boşaltamasın). Yeni tür silme eklenirse aynı kural.
  Aynı kitapta farklı alanlar birleşir, aynı alanda son değişen geçer. Açık pencere/yazılan alan varken defter değişmez (`calm`).
- Dil: düğmelerde "Hesap oluştur" ("Hesap aç" yazma). Hesap ekranları `src/screens/account.js`: giriş sayfası (`authView`), Ayarlar kartı, pencereler; aynı formlar (`FORMS`). `VITE_API_URL` boşsa hesap hiç görünmez; `.env.development` yalnız `npm run dev` içindir, mağaza derlemesine girmez.
  Telefonda başka hesabın defteri varsa sessizce birleştirme, kullanıcıya sor. Çıkış ve hesap silme telefondaki defteri silmez (çıkışta ayrı seçenek).
- **Google / Apple ile giriş:** kurallar `src/lib/social.js` (hangi telefonda hangi düğme; iPhone'da Google, Apple kapalıyken ASLA görünmez: App Store 4.8),
  pencere `src/social.js`, sunucu `server/identity.mjs`. Kimlikler `.env`'de boşsa düğme yok; kurulum `docs/google-apple-kurulum.md`. Aynı e-postalı şifreli
  hesaba sessizce bağlama, şifre sorulur (`link`). Şifresiz hesap olabilir: `S.sync.methods`. Düğme renkleri marka kuralıdır, temaya boyama.
  Eklentinin Facebook/Twitter parçaları `capacitor.config.json`'da kapalı; açma (gizlilik metni).
- İnternet yalnız hesap eşitleme (açıksa), kitap arama/kapak/öneri (Google Books, Open Library), satın alma ve ücretsizde reklam (AdMob) için. Yazı tipleri pakette (`@fontsource-variable`).
- Tasarım: `TASARIM-REHBERI.md` (`src/styles.css` başı). Renkler tema değişkenleriyle, kitap renkleri `.pal` ile; başka sabit renk yazma. Yeşil metin `--accent-text`,
  hata/silme `--danger`. Köşe: `--r-box` (kart), `--r-ctl` (alan), düğme ve etiket tam hap. Başlık Inter 800, gövde Nunito Sans (600; kalın 900).
  Seçili öğe `--sel/--on-sel` (koyu temada açık renge döner). Kapak resmi yoksa kitabın renginde düz kapak (`coverHtml`).
  Satır kırpan kutularda (`line-clamp`, `.one`) üstte pay bırak: İ/Ö/Ü noktaları kesilmesin. `.empty` boş durum metnidir.
- Metin: ekran dosyalarında `S.lang === 'tr' ? 'x' : 'y'` yazma, her metin `i18n.js`'te (testi var). İngilizcede sayılı
  isim tekil/çoğul: `{n} {n:book|books}` (t() çözer; "1 books" kalıbını yakalayan test var). Seri/teklif dili
  suçlayıcı ya da kaygılandırıcı olmaz ("bozulur", "bitiyor" yok; bir sonraki küçük adımı söyler).
- Kitaplık arama/sıralama `src/lib/library.js` (`fold`: Türkçe/büyük-küçük harf duyarsız; `sortLibrary` dile göre harf
  sırası). Sıralama `S.libSort`'ta (geriye uyumlu, `migrate` doğrular); arama metni kaydedilmez. Yazarken tüm ekran
  çizilmesin diye `data-input` yönlendirmesi var (main.js).
- İstatistik: `monthCompare` (değişim yalnız iki ayda da okuma varsa), `shelfLayout` (30'a kadar tek raf, en çok 4 raf,
  büyük hedefte sırt başına N kitap), `daySessions` (bir günün oturumları; oturum başladığı güne ait),
  `weekDays` (takvim sütunuyla aynı Pazar–Cumartesi hafta). Takvim: kareye dokununca haftanın 7 günü (gün, dakika,
  kitap), oradan gün. Kareler tek sekme durağı + ok tuşları; her kare ve satır tarih/gün/dakika/kitap etiketli.
- Form denetimi `src/lib/validate.js` (sayfa, dakika, tarih); hata alanın altında `.err`, alan `aria-invalid`.
- Sayaç 3 saati aşınca (`forgottenTimer`) Bugün'de ve Bitir'de "açık unutulmuş olabilir" uyarısı; süre otomatik silinmez,
  kullanıcı düzeltir ya da onaylar (24 saati aşan onaylanamaz).
- Kullanıcının dokunuşu bir sayfayı kapattıysa sonraki 350 ms'deki dokunuş yutulur (çift dokunma, main.js). Sayfa
  açılınca açık bildirim (toast) kapanır.
- iOS'ta klavye sayfayı küçültmez: alttan açılan sayfa `--kb` kadar yukarıda durur, iOS görünümü kaydırdıysa `--vt` kadar
  kısalır (yoksa başlık çentiğin altına girer); kapanınca sayfa eski kaydırma yerine döner (`lib/keyboard.js`, main.js `onViewport`, ui.js).
  Ekranın altına sabitlenen ve içinde yazı alanı olan yeni bir öğe eklersen `bottom: var(--kb, 0px)` kullan.
- Geri (Android tuşu + iPhone'da sol kenardan kaydırma, `watchSwipeBack`; sekmeler arasında çalışmaz): kural `src/lib/back.js` (saf), uygulaması `src/back.js`. Sıra: açık pencere → akışta önceki sayfa → Bugün →
  arka plana al (uygulamayı kapatma). Yeni akış/tam ekran sayfa eklersen kuralı da ekle. Proje iOS ve Android'de birlikte çalışmalı.
- Android'e özel: saat/gezinme çubuğunun zemini `BackdropPlugin.java` ile temaya boyanır (`themes.js`); hatırlatma kesin alarm izni
  istemez (birkaç dakika oynar); metin tanıma modeli Google Play'den iner (manifest `ocr`), Play'siz telefonda
  çalışmaz (barkod fotoğraftan okunur, model pakette). Düz http yalnız debug derlemesinde. İkon `res/drawable/ic_launcher_*.xml`, bildirim ikonu `ic_stat_sayfa`. iOS ikonu aynı çizimin 1024 px PNG'si
  (`AppIcon.appiconset`, saydamlık yok); ikisi de `node scripts/icon.mjs` ile tek çizimden (yeşil duvarda raf) üretilir, elle değiştirme.
- **Güvenlik:** derlemede CSP var (`vite.config.js`): satır içi olay (`onclick=`, `onerror=`) yazma, çalışmaz; yeni dış adres `connect-src`'ye eklenir.
  HTML'e giren her değer (kimlikler dahil) `esc()` ile, ağdan gelen sayı sayıya çevrilerek. Testi `tests/guvenlik.test.js`. Geliştirme sunucusunda CSP yoktur; derlemeyi dene.
- Geri alınamaz işlemler `confirmSheet()` (ui.js) ile: ne olacağını yazar, odak Vazgeç'te. `window.confirm` kullanma.
- Teklif sayfası `showOffer` sayaç çalışırken hiçbir yoldan açılmaz (`offerAllowedNow`, testli). Henüz olmayan
  özellikler Sayfa+ ekranında avantaj gibi değil 'Yakında' etiketiyle.
  Tasarım tuvali claude.ai'de: "Sayfa — arayüz yönleri" (Defter+ satırı).

## Ölçülecekler (`track()`)
7./30. gün geri dönüş, seri uzunluğu, `offer_shown` / `paywall_view` / `purchase_ok` oranı (kaynak bazında).
`card_shared` {kind, design, signature} → imzalı paylaşım oranı (QR'dan gelen kurulumlarla karşılaştır).
`intro_done` {to, page: kaçıncı tanıtım sayfasında çıkıldı} → `signup` / `login` / `guest`: hesap açma oranı; hesapsızların kaçı sonra hesap açıyor.
`goodreads_guide` → `goodreads_import` {n, existing} dönüşümü. `session_saved` {via: manual | manual_timer}, `quote_edited`.
`onboarding_step` {step, skipped} → `onboarded` {goal, book, reminder}: hangi adımda bırakılıyor.
Şimdilik cihazda tutuluyor; analitik servisi seçilince `track()` içinden gönder.

## Doğrulanacaklar (cihazda) — tarayıcıda test EDİLEMEZ, kodu incelendi
- RevenueCat Capacitor API'si (`@revenuecat/purchases-capacitor`): `purchasePackage`, `getOfferings` alan adları.
- Paylaşım: `@capacitor/share` + `@capacitor/filesystem` CACHE yazma (iOS'ta görsel paylaşımı).
- `SHARE_URL` gerçek adresle değişince kartı bir telefonla tarat (QR, 1080 ve 540 px genişlikte jsQR ile okundu;
  link uzarsa QR sıklaşır, kısa tut). Goodreads linki uygulama içinden sistem tarayıcısında açılıyor mu.
- Sayaç: ekran kilidi, arka plan, uygulamayı kaydırıp kapatma, telefonu yeniden başlatma; gece yarısını geçen oturum.
- Preferences + localStorage zaman damgası: kapatıp açınca hep son durum mu (özellikle Başlat'tan hemen sonra kapatma).
- Kamera/OCR/barkod: ilk izin, izni reddetme (mesaj çıkmalı), vazgeçme (sessiz). 21.12.2026'da iPhone simülatörü ve Android 16 sanal telefonda
  galeriden sayfa → metin tanıma → alıntı ve galeriden barkod → ISBN araması denendi; Android'de kamerayla çekim de. Gerçek telefon kamerasıyla
  kitap sayfası/barkod ve satın alma denenmedi. Android 16'da (20.12.2026) bildirim, paylaşım penceresi, geri tuşu, öldürülünce sayaç açıldı.
- Reklam: iPhone simülatörü ve Android 16 sanal telefonda (20.12.2026) Google'ın deneme reklamlarıyla kısa ve ödüllü akış denendi. Gerçek
  reklam birimleri, AB izin penceresi ve RevenueCat satın alması denenmedi.
- Bildirim: izin, reddetme, hedef/dil değişince metnin güncellenmesi, çıkışta defter silinince bildirimin gelmemesi.
- Büyük Goodreads kitaplığı (binlerce kitap) sonrası açılış hızı ve Preferences boyutu.

## Yol haritası (sırayla)
1. Cihazda deneme (TestFlight), eklenti doğrulamaları
2. App Store/Play ürünleri + RevenueCat
3. Kilit ekranında sayaç (Live Activity) — Swift tarafı; ana ekran widget'ı yapıldı
4. Hesap + veritabanı + eşitleme: yerel PostgreSQL (Docker) + Node sunucusu, Supabase yok; plan `docs/superpowers/specs/2026-12-19-veritabani-giris-plan.md`.
   Beş adım da bitti (yalnız yerel). Yayın için kalanlar planın "Yayından önce" bölümünde. `VITE_API_URL` boşken hesap tamamen kapalı.
5. Okuma eşi (ortak seri) — küçük bir sunucu gerekir
6. Ortak Türkçe kitap veritabanı (elle eklenen kitaplar, kullanıcı izniyle)
7. Kitapçı satış ortaklığı linkleri (affiliate)
