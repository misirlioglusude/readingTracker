// Uygulama genelinde sabitler.

/**
 * Uygulamanın kapsamı. false (varsayılan): sade sürüm = kitap kaydet, kaldığın sayfayı not et, bak. Şunlar GİZLİ (silinmedi):
 * ücretsiz kitaplık ve okuyucu, sayaç/seri/hedef, hatırlatma, alıntı ve tarama, istatistik, öneri, paylaşım kartı, Sayfa+ ve reklam.
 * VITE_FULL=1 hepsini geri açar (gizli bölümlerin denemeleri de bununla koşar: npm run e2e:full).
 */
export const FULL = import.meta.env.VITE_FULL === '1';

/**
 * Paylaşım kartlarındaki QR kodun açtığı link (uygulamanın mağaza / indirme sayfası).
 * YER TUTUCU: mağaza linkleri hazır olunca gerçek adresle değiştir. Tek bir link olmalı; iOS/Android
 * yönlendirmesini o sayfa yapsın (QR kodu herkes aynı görür).
 */
export const SHARE_URL = 'https://example.com/sayfa';

/**
 * Sayfa+ ekranında, mağaza fiyatı gelene kadar görünen fiyatlar (dil → para birimi ve tutarlar).
 * GEÇİCİ: App Store Connect / Play Console'da ürünler açılırken AYNI tutarlar girilmeli. Mağaza fiyatı gelince o gösterilir.
 */
export const DEFAULT_PRICES = {
  tr: { currency: 'TRY', monthly: 49.99, yearly: 299.99, lifetime: 699.99 },
  en: { currency: 'USD', monthly: 2.99, yearly: 17.99, lifetime: 39.99 }
};

/** Goodreads "Import and export" sayfası: Export Library düğmesi burada. */
export const GOODREADS_EXPORT_URL = 'https://www.goodreads.com/review/import';

/**
 * Reklam (docs/reklam-revenuecat-kurulum.md). Kimlikler gizli değildir; boşsa reklam tamamen kapalı.
 * VITE_ADS_TEST=1: Google'ın deneme reklamları (para kazandırmaz). Mağaza derlemesinde OLMAMALI.
 * interstitial: false → kaydettikten sonraki kısa reklam kapanır, isteğe bağlı reklamlar kalır.
 */
const env = import.meta.env, test = env.VITE_ADS_TEST === '1', G = 'ca-app-pub-3940256099942544/';
export const ADS = {
  test,
  interstitial: true,
  units: {
    ios: test ? { interstitial: G + '4411468910', rewarded: G + '1712485313' } : { interstitial: env.VITE_ADMOB_IOS_INTERSTITIAL || '', rewarded: env.VITE_ADMOB_IOS_REWARDED || '' },
    android: test ? { interstitial: G + '1033173712', rewarded: G + '5224354917' } : { interstitial: env.VITE_ADMOB_ANDROID_INTERSTITIAL || '', rewarded: env.VITE_ADMOB_ANDROID_REWARDED || '' }
  }
};

/** Hesap sunucusu (server/README.md). Boşsa hesap ve eşitleme tamamen kapalı: uygulama ağa hiç istek atmaz. */
export const API_URL = (import.meta.env.VITE_API_URL || '').replace(/\/+$/, '');

/**
 * Gizlilik metninde, Ayarlar'da ve internetteki sayfalarda görünen yayıncı bilgisi (ChefLab ile aynı yayıncı). Değişirse `npm run site` ile siteyi yenile.
 * Boşken "Destek" satırı çıkmaz, metinlerde iletişim bölümü görünmez. Kişisel e-posta yerine uygulamaya ait bir adres kullan.
 */
export const PUBLISHER = { name: 'Misu Tech Company', email: 'misutechcompany@gmail.com' };

/**
 * Google / Apple ile giriş (docs/google-apple-kurulum.md). İstemci kimlikleri gizli değildir. Boşsa düğmeler görünmez.
 * iPhone'da Google, APPLE_SIGN_IN açık değilse görünmez (App Store 4.8).
 */
export const GOOGLE_WEB_CLIENT_ID = import.meta.env.VITE_GOOGLE_WEB_CLIENT_ID || '';
export const GOOGLE_IOS_CLIENT_ID = import.meta.env.VITE_GOOGLE_IOS_CLIENT_ID || '';
export const APPLE_SIGN_IN = import.meta.env.VITE_APPLE_SIGN_IN === '1';
