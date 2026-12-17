# Sayfa

Türkçe okuma alışkanlığı uygulaması. Vite + vanilla JS, Capacitor ile iOS ve Android.
Ürün kararları ve mimari: **CLAUDE.md**.

## Başlarken

```bash
cd ~/Projects/sayfa
npm install
npm run dev      # tarayıcıda dene
npm test         # testler
```

## Telefona kurmak

```bash
npm i @capacitor/core @capacitor/cli @capacitor/ios @capacitor/android
npm i @capacitor/preferences @capacitor/local-notifications @capacitor/share @capacitor/filesystem \
      @capacitor/haptics @capacitor/app @capacitor/camera
npm i @capacitor-mlkit/barcode-scanning                 # barkodla kitap ekleme
npm i @pantrist/capacitor-plugin-ml-kit-text-recognition # sayfadan alıntı tarama (doğrulanacak)
npm i @revenuecat/purchases-capacitor                   # Sayfa+ satın alma

npx cap add ios
npx cap add android
npm run ios
```

iOS `Info.plist`: `NSCameraUsageDescription` ("Kitap barkodunu ve alıntı sayfalarını taramak için").

Satın alma için `.env` dosyası:

```
VITE_RC_IOS_KEY=appl_...
VITE_RC_ANDROID_KEY=goog_...
```

Eklentiler kurulmadan da uygulama çalışır; ilgili butonlar gizlenir ya da "telefonda çalışır" der.

## Klasörler

```
src/
  main.js         giriş, sekmeler, olay yönlendirme, açılış kontrolleri
  store.js        durum + kalıcılık + track()
  premium.js      Sayfa+ yetkileri, kotalar, seri koruyucu, RevenueCat
  offers.js       teklif anları ve kuralları
  share.js        paylaşım kartları (canvas)
  scan.js         sayfadan alıntı tarama
  themes.js       temalar
  i18n.js         TR/EN metinler
  lib/            saf hesaplar (istatistik, Goodreads, CSV, tarih, kitap arama)
  screens/        Bugün, Kitaplık, Kitap, İstatistik, Ayarlar, Karşılama, Sayfa+, Kartlar
tests/            vitest
```
