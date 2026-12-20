# Google ve Apple girişini açma

Kod hazır; düğmeler aşağıdaki değerler `.env` dosyasına yazılana kadar görünmez. İstemci kimlikleri gizli değildir.
**Google'ın verdiği "istemci gizli anahtarı" (client secret) gerekmez; hiçbir yere yazma.**

## 1. Google (yaklaşık 10 dakika)
1. https://console.cloud.google.com → yeni proje: `Sayfa`.
2. **Google Auth Platform** (OAuth izin ekranı) → uygulama adı `Sayfa`, destek e-postası, kullanıcı türü **Harici (External)**.
   Kapsam ekleme; yalnız varsayılanlar (e-posta, profil, openid) yeter. Deneme aşamasında kendi Google hesabını "Test kullanıcıları"na ekle.
3. **İstemciler (Clients) → İstemci oluştur** ile üç kimlik aç:

| Tür | Gireceğin | Nereye |
|---|---|---|
| Web uygulaması | Yalnız ad: `Sayfa sunucu` (adres ekleme) | `VITE_GOOGLE_WEB_CLIENT_ID` |
| iOS | Paket kimliği: `com.sayfadefteri.app` | `VITE_GOOGLE_IOS_CLIENT_ID` |
| Android | Paket adı: `com.sayfadefteri.app` · SHA-1: `97:5B:C5:DD:F8:47:4B:70:F7:AD:29:DC:27:64:CE:C9:2B:0B:E5:3A` | Hiçbir yere; açılması yeter |

Bu SHA-1 yalnız bu Mac'teki deneme derlemesi içindir. Play Store için ikinci bir Android istemcisi aç:
SHA-1'i Play Console → Uygulama bütünlüğü → "Uygulama imzalama anahtarı"ndan al.

## 2. Apple (ücretli Apple Developer üyeliği gerekir)
1. https://developer.apple.com → Identifiers → `com.sayfadefteri.app` → **Sign in with Apple**'ı işaretle.
2. Xcode → App hedefi → Signing & Capabilities → takımını seç. (Yetki dosyası `App.entitlements` projede hazır. Ücretsiz Apple hesabı bu yetkiyi
   vermez: üyelik yokken gerçek iPhone'a kurmak için bu yetkiyi geçici olarak kaldır. Simülatör etkilenmez.)
3. `.env` → `VITE_APPLE_SIGN_IN=1`. iPhone'da Google düğmesi de ancak bundan sonra görünür (App Store 4.8).
4. Yayından önce: Keys → yeni anahtar → Sign in with Apple. İnen `.p8` dosyası **gizlidir**; içeriği yalnız sunucuda `APPLE_PRIVATE_KEY`'e
   (satır sonları `\n`), ayrıca `APPLE_KEY_ID` ve `APPLE_TEAM_ID`. Hesap silinince Apple'daki yetkiyi geri almak için; App Store bunu ister.
5. "E-postamı gizle" seçenlere sıfırlama kodu ulaşsın diye: Services → Sign in with Apple for Email Communication'a gönderen adresi ekle.

## 3. Denemek
Sunucuyu yeniden başlat (`npm run server`), sonra `VITE_API_URL=http://localhost:8787 npm run android:run` ya da `npm run ios`.
- Android "28444" ya da "developer console is not set up": paket adı ya da SHA-1 uyuşmuyor; düzelttikten sonra etkisi birkaç dakika sürebilir.
- Simülatörde Apple hemen "Giriş tamamlanamadı" derse: bellek tasarrufu için Apple hesap servisi (`akd`) kapalı olabilir. Servisi açık bir simülatörde ya da gerçek iPhone'da dene.
- `VITE_GOOGLE_IOS_CLIENT_ID` değişince `npx cap sync` şart (dönüş adresi `Info.plist`'e yazılır).
