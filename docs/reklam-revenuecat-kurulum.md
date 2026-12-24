# Reklam (AdMob) ve Sayfa+ satışı (RevenueCat) kurulumu

Kod hazır. Anahtarlar `.env`'e girilene kadar gerçek reklam da satın alma da kapalıdır; uygulama onlarsız da çalışır.
Hesap açma, sözleşme onayı, banka ve vergi bilgisi hesap sahibinin işidir.

## 1. AdMob

> **Durum (20.12.2026):** iki uygulama ve dört reklam birimi açıldı, "High-engagement ads" ikisinde de kapatıldı, kimlikler `.env`'de.
> AB izin mesajı ("Sayfa AB izni", TR + EN) iki uygulama için yayında; gizlilik adresi `https://sayfadefteri.duckdns.org/privacy`.
> `app-ads.txt` aynı adreste. Mağaza kaydında geliştirici sitesi olarak `https://sayfadefteri.duckdns.org` yazılmalı.
> Kalan: hassas kategoriler, mağazada yayınlanınca AdMob'a bağlama.

1. https://admob.google.com → hesap aç, ödeme bilgilerini doldur.
2. **Apps → Add app**: iOS ve Android ayrı ayrı. Uygulama kimliği (paket adı) ikisinde de `com.sayfadefteri.app`.
   Mağazada henüz yoksa "not listed" seç; yayınlanınca mağaza kaydına bağla (bağlanana kadar reklam sınırlı gösterilir).
3. Her uygulamada iki reklam birimi (**Ad units → Add ad unit**):

   | Birim | Tür | Ayar |
   |---|---|---|
   | Kaydettikten sonra | Interstitial | Sıklık sınırı gerekmez: günde 1 kuralını uygulama uygular |
   | Ödüllü | Rewarded | Ödül: 1, ad: `odul` (ne verileceğine uygulama karar verir) |

4. **"High-engagement ads" KAPALI olsun** (iki birimde, iki uygulamada). Kapalıyken kısa reklam en geç 5 saniyede
   atlanabilir, ödüllü en çok 30 saniye sürer. Açık kalırsa ikisi de uzar.
   Kaynak: https://support.google.com/admob/answer/15525707
   **3 ya da 5 saniyede kendiliğinden biten reklam diye bir ayar yok**; kullanıcı 5. saniyede çarpıya basar.
5. **Privacy & messaging → European regulations (GDPR)** mesajını oluşturup iki uygulama için yayınla. Yapılmazsa izin isteği hata
   verebilir ve **reklam hiç çıkmaz** (deneme kipinde bu görülmez). iOS "IDFA" mesajını AÇMA: izleme izni istemiyoruz.
6. **Blocking controls**: kumar, flört, siyaset gibi hassas kategorileri kapat.
7. Mağaza kaydındaki internet sitesinin köküne `app-ads.txt` koy (satırı AdMob → Apps → app-ads.txt verir).

`.env`:

```
VITE_ADMOB_IOS_APP_ID=ca-app-pub-…~…
VITE_ADMOB_IOS_INTERSTITIAL=ca-app-pub-…/…
VITE_ADMOB_IOS_REWARDED=ca-app-pub-…/…
VITE_ADMOB_ANDROID_APP_ID=ca-app-pub-…~…
VITE_ADMOB_ANDROID_INTERSTITIAL=ca-app-pub-…/…
VITE_ADMOB_ANDROID_REWARDED=ca-app-pub-…/…
```

Uygulama kimliğinde `~`, reklam biriminde `/` vardır. Sonra `npm run cap:sync`: kimlikleri iOS ve Android projesine kendisi yazar.

**Kendi gerçek reklamlarına dokunma**: AdMob hesabı kapatır. Denerken `VITE_ADS_TEST=1` kullan (Google'ın deneme reklamları)
ya da telefonunu AdMob → Settings → Test devices'a ekle. **Mağazaya göndermeden önce `.env`'den `VITE_ADS_TEST` satırını sil.**

## 2. Mağaza ürünleri

Kimlikler iki mağazada aynı; tutarlar `src/config.js` `DEFAULT_PRICES` ile AYNI olmalı (değişirse ikisi birlikte).

| Kimlik | Tür | Türkiye | ABD |
|---|---|---|---|
| `sayfa_plus_monthly` | Aylık abonelik | 49,99 ₺ | 2,99 $ |
| `sayfa_plus_yearly` | Yıllık abonelik, 7 gün ücretsiz deneme | 299,99 ₺ | 17,99 $ |
| `sayfa_plus_lifetime` | Tek seferlik (iOS: non-consumable) | 699,99 ₺ | 39,99 $ |

- **App Store Connect:** önce Paid Apps sözleşmesi, banka ve vergi. Aylık ve yıllık aynı abonelik grubunda. Deneme:
  yıllık ürün → Introductory Offer → Free, 1 hafta.
- **Play Console:** önce ödeme profili ve bir deneme kanalına yüklenmiş sürüm. Abonelik ürünlerinde birer temel plan; yıllıkta
  yeni kullanıcıya 7 günlük ücretsiz teklif.

## 3. RevenueCat

> **Durum (20.12.2026):** `Sayfa` projesi, `plus` yetkisi, varsayılan teklif (`default`: Monthly, Annual, Lifetime) ve Test Store ürünleri hazır;
> satın alma iPhone simülatöründe Test Store ile denendi (fiyat, vazgeçme, alma, kapatıp açma). Play uygulaması eklendi, anahtarı `.env`'de.
> App Store uygulaması ChefLab ile ortak Apple satın alma anahtarını kullanır (aynı ekip). App Store Connect'te `Sayfa+` grubu, aylık, yıllık
> (1 hafta ücretsiz) ve ömür boyu ürünler taslak olarak açıldı (49,99 / 299,99 / 699,99 ₺; diğer ülkeler otomatik), RevenueCat'te `plus`'a ve paketlere bağlandı.
> Kalan: her ürüne inceleme ekran görüntüsü, ürünleri ilk sürümle birlikte incelemeye eklemek, İngilizce ürün adları, yurt dışı fiyatları;
> Play servis hesabı JSON'u ve Play ürünleri.
> Test Store'u yeniden denemek: `VITE_RC_IOS_KEY=test_… npm run cap:sync` (anahtarı `.env`'e yazma; yayın derlemesinde kullanılmaz).

1. https://app.revenuecat.com → proje aç: `Sayfa`.
2. **Apps and providers**: App Store ve Play Store uygulamaları, ikisi de `com.sayfadefteri.app`. RevenueCat'in istediği mağaza
   anahtarlarını (App Store In-App Purchase Key; Play servis hesabı JSON'u) kendi ekranından yükle. Repoya koyma.
3. **Product catalog → Products**: yukarıdaki üç ürünü iki mağaza için içe aktar.
4. **Entitlements**: kimliği tam olarak `plus`; bütün ürünleri bağla.
5. **Offerings**: bir teklif, "current" olarak işaretli; paketler Monthly, Annual, Lifetime.
6. **API keys**: uygulamaya özel *public* anahtarlar `.env`'e: `VITE_RC_IOS_KEY` (`appl_…`), `VITE_RC_ANDROID_KEY` (`goog_…`).
   Gizli (`sk_…`) anahtarı `VITE_` ile ASLA yazma, uygulamanın içine girer.

Mağaza hesapları hazır olmadan denemek için RevenueCat'in **Test Store**'u kullanılabilir: oradaki anahtar aynı `.env` satırlarına yazılır,
ürünler sahte ödemeyle alınır. Mağazaya göndermeden önce gerçek anahtarla değiştir.

Reklam geliri AdMob panelinde görünür; RevenueCat'in Capacitor eklentisinde (15.4.0) reklam geliri bildirme yok.

## 4. Mağaza gizlilik beyanları (reklam eklenince değişti)

- **App Store → App Privacy:** Google'ın reklam aracı için veri türlerini ekle. Liste: https://developers.google.com/admob/ios/privacy/data-disclosure
  "Tracking" sorusuna, izleme izni istemediğimiz ve reklamlar kişiselleştirilmediği için bu sayfaya bakarak cevap ver.
- **Play → Data safety:** https://developers.google.com/admob/android/privacy/play-data-disclosure · "Contains ads": **evet** ·
  "Advertising ID": **hayır** (izin manifestten çıkarıldı).

## 5. Yayından önce son bakış

- [ ] `.env`: altı AdMob kimliği ve iki RevenueCat anahtarı dolu, `VITE_ADS_TEST` yok
- [ ] `npm test`, `npm run cap:sync` (deneme reklamı uyarısı çıkmamalı)
- [ ] GDPR mesajı yayında, "High-engagement ads" kapalı
- [ ] Gerçek telefonda (TestFlight / Play iç deneme): satın alma, deneme süresi, geri yükleme; alınca reklamların kesilmesi
- [ ] Gerçek telefonda: oturum kaydet → kısa reklam → kutlama; ödüllü reklamı yarıda kapatınca ödül verilmemesi
