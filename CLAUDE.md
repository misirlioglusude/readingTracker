# Sayfa — proje rehberi (Claude Code için)

Türkçe öncelikli, sakin, alışkanlık odaklı okuma uygulaması. Vanilla JS + Vite, Capacitor ile iOS/Android.
Sahibi: Sude. Arayüz dili Türkçe; kod yorumları Türkçe.

## Komutlar
- `npm run dev` → tarayıcıda geliştirme (http://localhost:5173). Geliştirmede Ayarlar'ın altında "Sayfa+ aç/kapat" var.
- `npm test` → vitest (lib/, premium, teklif kuralları)
- `npm run build` → `dist/`
- `npm run ios` / `npm run android` → derle + `cap sync` + Xcode/Android Studio

## Konumlandırma (değişmez)
"Sosyal ağ değil, mağaza değil; senin defterin." Rakiplerin şikayetlerinden çıktı:
ücretli temel özellikler, sıfırlanan sayaç, sosyal kalabalık, veri kaybı, Türkçe yok, Türkçe kitap verisi eksik.
Doğrudan rakip: Margins (aynı sıcak tarz, İngilizce). Farkımız Türkçe + Türkçe kitap verisi + ücretsiz alışkanlık.

## Ücretsiz / Premium (Sayfa+) — KARAR VERİLDİ
Kural: **alışkanlık ücretsiz, keyif ve güç premium.**

ASLA kilitlenmez: sayaç, seri, günlük hedef, sınırsız kitap, **Goodreads aktarımı**, alıntı yazma,
**elle JSON/CSV yedeği**, kâğıt ve gece teması, temel istatistik, 1 okuma eşi (yol haritası).

Sayfa+ (`src/premium.js`): seri koruyucu (ayda 2 gün, otomatik), kâğıt/gece dışı temalar, sınırsız sayfa tarama
(ücretsizde ayda 5), tüm kart tasarımları, kart imza şeridini kapatabilme, geçmiş yılların yolculuğu,
otomatik bulut yedeği (yol haritası), 5 kişilik okuma kulübü (yol haritası).

Goodreads aktarımı ücretsiz çünkü geçişin kapısı; aktarılan GEÇMİŞİN yolculuk görünümü premium (en güçlü satış anı).
Elle yedek ücretsiz çünkü "verin senin" güveni; otomatik yedek premium.

Kart imzası (`share.js` `drawSignature`): kartın altında ayraç logosu, "Sayfa", `sigTagline` ve `config.js`
`SHARE_URL`'ye giden QR. Herkeste varsayılan açık (`S.cardSignature`); kapatmak yalnız Sayfa+ (`signatureShown()`),
abonelik biterse yine açılır. Ücretsizde anahtar kilitli → `card_design` teklifi. QR her tasarımda açık plaka + koyu
modül + 4 modül sessiz alan (`qrBg`/`qrFg`); yeni tasarım eklerken bunları ver, `tests/share.test.js` kontrastı denetler.

## Teklif anları (`src/offers.js`)
streak_risk (akşam 19+, bugün okunmamış, seri ≥3) · month_recap (ayın ilk 3 günü) · week_one (7. gün, ≥4 okuma günü) ·
first_book (ilk kitap bitince, kart ekranıyla) · journey (Goodreads aktarımında ≥2 yıl) · scan_limit · card_design · theme.

Kurallar (testli): sayaç çalışırken asla; kullanıcının başlatmadığı teklif 20 saatte en fazla 1; aynı teklif 3 kez
kapatılırsa bir daha yok; premium'a hiç. Kapatma her zaman görünür. Karşılamada zorunlu paywall YOK.

## Fiyat
Aylık, yıllık (öne çıkan, 7 gün deneme), ömür boyu. Türkiye için bölgesel fiyat (dolar fiyatını çevirme).
Ürün kimlikleri: `sayfa_plus_monthly`, `sayfa_plus_yearly`, `sayfa_plus_lifetime`; RevenueCat entitlement adı `plus`.
Anahtarlar `.env`: `VITE_RC_IOS_KEY`, `VITE_RC_ANDROID_KEY` (repoya koyma).

## Mimari
- `src/config.js` sabitler: `SHARE_URL` (QR hedefi, ŞU AN YER TUTUCU), `GOODREADS_EXPORT_URL`.
- Metinler `src/i18n.js` (tr + en, aynı anahtarlar). Tarih gösterimi HER ZAMAN `fmtDate()` (TR 06.12.2026 · EN Dec 6, 2026);
  istisna: Bugün başlığı (gün adı + ay adı) ve ay adları. Dosyaya yazılan tarih `dkey()` (YYYY-MM-DD).
- `src/store.js` tek JSON durum (`S`), Preferences/localStorage. Şema değişince `migrate()` güncelle.
- `src/app.js` ekranlar arası bağlam + `register()` ile `data-act` eylemleri. Olaylar `main.js`'de tek yerde yönlendirilir:
  `data-act` (tıklama), `data-change` (değişiklik), `<form id="x">` → `submit_x`.
- Ekranlar `src/screens/*.js`: `view()` HTML string döner. Kullanıcı/ağ metni HER ZAMAN `esc()` ile.
- Saf hesaplar `src/lib/` (testli). Tarih anahtarları YEREL gün (`dkey`), `toISOString` kullanma.
- Sayaç: `startedAt + accum` saklanır, arka planda/kapalıyken de doğru sayar. Bu bizim farkımız, bozma.
  Kitap detayında elle oturum: sayaçta o kitap için süre varsa dakika alanı dolu gelir (`lib/sessions.js`); eklenince
  sayaç sıfırlanır (aynı süre "Bitir" ile ikinci kez kaydedilmesin).
- Alıntı düzenleme yerinde (`book.js` + `lib/quotes.js` `editQuote`): boş metin kaydedilmez, `id` ve `at` değişmez.
- Goodreads aktarımı `src/screens/goodreads.js` (Karşılama ve Ayarlar aynı akış, `data-act="goodreadsGuide"`):
  3 adımlı rehber → CSV seç → özet (eklenen / zaten olan / okunmuş·okunuyor·okunacak). Dosya türü `detectImportFile`;
  Sayfa yedeği ya da başka CSV seçilirse rehberde açık hata. Eşleşme başlıkla (Türkçe küçük harf, boşluk önemsiz).
  Yolculuk teklifi (`afterImport`) özet kapanınca gelir. Ayarlar'daki dosya kutusu yalnız JSON yedeği içindir.
- Tasarım: "Defter" dili (`src/styles.css` başı). Renkler tema değişkenleriyle; yeni renk sabit yazma.
  Tasarım tuvali claude.ai'de: "Sayfa — arayüz yönleri" (Defter+ satırı).

## Ölçülecekler (`track()`)
7./30. gün geri dönüş, seri uzunluğu, `offer_shown` / `paywall_view` / `purchase_ok` oranı (kaynak bazında).
`card_shared` {kind, design, signature} → imzalı paylaşım oranı (QR'dan gelen kurulumlarla karşılaştır).
`goodreads_guide` → `goodreads_import` {n, existing} dönüşümü. `session_saved` {via: manual | manual_timer}, `quote_edited`.
Şimdilik cihazda tutuluyor; analitik servisi seçilince `track()` içinden gönder.

## Doğrulanacaklar (cihazda)
- Metin tanıma eklentisi: `@pantrist/capacitor-plugin-ml-kit-text-recognition` adı ve `detectText` dönüş biçimi (`src/scan.js`).
- RevenueCat Capacitor API'si (`@revenuecat/purchases-capacitor`): `purchasePackage`, `getOfferings` alan adları.
- Paylaşım: `@capacitor/share` + `@capacitor/filesystem` CACHE yazma (iOS'ta görsel paylaşımı).
- `SHARE_URL` gerçek adresle değişince kartı bir telefonla tarat (QR, 1080 ve 540 px genişlikte jsQR ile okundu;
  link uzarsa QR sıklaşır, kısa tut). Goodreads linki uygulama içinden sistem tarayıcısında açılıyor mu.

## Yol haritası (sırayla)
1. Cihazda deneme (TestFlight), eklenti doğrulamaları
2. App Store/Play ürünleri + RevenueCat
3. Ana ekran widget'ı ve kilit ekranında sayaç (Live Activity) — Swift tarafı
4. Otomatik bulut yedeği (iCloud / Google Drive)
5. Okuma eşi (ortak seri) — küçük bir sunucu gerekir
6. Ortak Türkçe kitap veritabanı (elle eklenen kitaplar, kullanıcı izniyle)
7. Kitapçı satış ortaklığı linkleri (affiliate)
