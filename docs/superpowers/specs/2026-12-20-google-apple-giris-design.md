# Google ve Apple ile giriş — tasarım (onaylandı 20.12.2026)

**Amaç:** şifre uydurmadan, iki dokunuşla hesap açmak. E-posta + şifre ve "Hesapsız devam et" aynen kalır.

## Yaklaşımlar
1. **Telefonun kendi giriş penceresi + kimliği bizim sunucuda doğrulamak (seçildi).** Kendi hesap sistemimiz sürer, veri bizde kalır.
2. Firebase/Auth0 gibi hazır servis: daha az kod, ama kullanıcı verisi üçüncü tarafa gider ve mevcut giriş ikiye bölünür.
3. Tarayıcıda web girişi: eklentisiz, ama daha kaba bir deneyim ve herkese açık bir dönüş adresi ister.

## Kurallar
- iPhone'da Google düğmesi ancak Apple da açıksa görünür (App Store 4.8). Android'de yalnız Google. Kimlikler boşsa düğme hiç yok.
- Akış: `challenge` (tek kullanımlık nonce) → telefonda giriş → `social` (kimlik sunucuda doğrulanır: imza, iss, aud, exp, nonce).
- Hesap `sub` ile bulunur, e-postayla DEĞİL (e-posta değişebilir).
- Aynı e-postayla şifreli hesap varsa sessizce bağlanmaz: Sayfa şifresi sorulur. E-postalar doğrulanmadığı için yoksa başkası
  senin adresinle önceden hesap açıp defterini bekleyebilirdi. Şifre bilinmiyorsa "Şifremi unuttum".
- O e-postadaki hesap öteki servisle açılmışsa (şifresi yoksa) onunla girilmesi istenir.
- Şifresiz hesap: şifre değiştirme görünmez; silmeyi yeniden Google/Apple girişi onaylar. "Şifremi unuttum" ile şifre edinebilir
  (Apple'la açıp Android'e geçenin yolu da bu).
- Hesap silinince Apple yetkisi de geri alınır (App Store 5.1.1(v)); Apple anahtarı sunucuda yoksa atlanır ve günlüğe yazılır.
- Telefonda başka hesabın defteri varken yeni hesap, kullanıcı seçim yapmadan açılmaz.
- Eklentinin Facebook ve Twitter parçaları derlemeye girmez (`capacitor.config.json`).

## Kapsam dışı
Var olan hesaba Ayarlar'dan ikinci giriş yolu ekleme; Android'de Apple; web'de giriş.
