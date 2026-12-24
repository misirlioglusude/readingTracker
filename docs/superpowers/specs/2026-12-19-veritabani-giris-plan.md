# Veritabanı ve giriş planı

Durum: **beş adım da bitti** (19.12.2026), yalnız bu Mac'te çalışır. Mağaza derlemesinde hesap bölümü görünmez.

## Karar (19.12.2026)
Supabase kullanılmayacak. Veritabanı **PostgreSQL 18**, MacBook'ta **Docker** içinde çalışacak. Önünde bizim yazdığımız küçük bir **Node sunucusu** duracak.

Neden araya sunucu giriyor: telefon veritabanına doğrudan bağlanmamalı; bağlanırsa veritabanı şifresi uygulamanın içinde olur ve herkesin
verisine ulaşılabilir. Sunucu kim olduğunu denetler ve yalnız o kişinin verisini verir.

```
Telefon / simülatör  →  Node sunucusu (Mac, 8787)  →  PostgreSQL (Docker, 5432)
```

## Neden PostgreSQL
| | PostgreSQL (seçilen) | SQLite | MySQL |
|---|---|---|---|
| Bu Mac'te | Docker ile, Apple işlemciye uygun imaj | Zaten kurulu | Docker ile |
| Çok kullanıcı aynı anda yazar | Rahat | Zayıf | Rahat |
| Kullanıcıya göre satır güvenliği | Var | Yok | Yok |
| Yayında aynen kullanılır | Evet | Tek sunucuyla sınırlı | Evet |

## Yerel olmanın sınırı
- **Simülatör:** çalışır.
- **Kendi telefonun:** Mac açıkken ve aynı Wi-Fi'dayken, sunucu bilerek ağa açılırsa çalışır. İlk sürümde kapalı, yalnız bu Mac'ten erişilir.
- **Başka kullanıcılar:** ulaşamaz. Uygulama mağazaya çıkmadan önce aynı kurulumun internetteki bir sunucuya taşınması gerekir. Docker
  kullandığımız için taşınan şey aynı dosyalar olur; kod değişmez, sunucu adresi değişir. O gün sunucu kirası ve bir alan adı gerekir.
- **Mac bozulursa veri gider.** `npm run db:backup` ile yedek alınır; gerçek kullanıcı verisi bu Mac'te tutulmaz.

## Kurulanlar
| Ne | Nereden | Boyut |
|---|---|---|
| `postgres:18-alpine` imajı | Docker Hub, resmî | 121 MB indirme |
| `pg` paketi (Node'dan PostgreSQL'e bağlanır) | npm | küçük |

Sunucunun geri kalanı Node'un kendi parçalarıyla yazılır. Veritabanı 5432, sunucu 8787 portunu kullanır.

## Dosyalar
- `docker-compose.yml`: PostgreSQL; yalnız `127.0.0.1`'e açık, veri kalıcı bir Docker biriminde.
- `server/`: giriş, eşitleme, tablolar (`server/migrations/*.sql`), testler. Uygulamadan ayrı `package.json`.
- `.env`: veritabanı şifresi (rastgele üretilir, repoya girmez); `.env.example` boş örnek.
- Komutlar: `npm run db:up`, `db:down` (veri kalır), `db:backup`, `npm run server`.

## Giriş (artık bizim sorumluluğumuz)
- Şifre asla düz yazılmaz: kullanıcıya özel tuzla `scrypt` özeti saklanır. En az 10 karakter.
- Giriş yapınca rastgele bir oturum anahtarı verilir; veritabanında yalnız özeti durur. Çıkışta ve şifre değişince geçersiz olur.
- Yanlış denemeler e-posta ve adres başına sınırlanır. Girişte ve şifre sıfırlamada "bu e-posta kayıtlı değil"
  denmez; tek ortak mesaj verilir. Kayıtta ise "bu e-posta alınmış" denir (e-posta doğrulaması olmadan kaçınılmaz).
- Şifre sıfırlama: tek kullanımlık, 30 dakikalık kod. Yerelde e-posta gönderilmez, kod sunucu ekranına yazılır. **Yayından önce bir e-posta
  servisi gerekir.**
- Apple/Google ile giriş sonradan eklendi (20.12.2026): `2026-12-20-google-apple-giris-design.md`.

## Nasıl çalışacak
- **Hesap isteğe bağlı** (karar verildi). Tanıtımdan sonra giriş/kayıt sayfası çıkar, "Hesapsız devam et" ile geçilir. Hesapsızken
  İstatistik ve "Sana göre" kapalıdır (20.12.2026); hesap ücretsizdir.
- **Telefon asıl kopya, sunucu eş kopya.** Sayaç ve kayıt hiç beklemez; Mac kapalıysa değişiklikler bağlantı gelince gider.
- **Herkes yalnız kendi satırlarını görür:** hem sunucu her sorguda kullanıcıyı denetler hem PostgreSQL satır güvenliği açıktır. Testi: bir
  kullanıcı başkasının kitabını okuyamaz, değiştiremez, silemez.

## Tablolar
| Tablo | Alanlar |
|---|---|
| `users` | id, e-posta (büyük/küçük harf fark etmez, tek), şifre özeti, oluşturma |
| `auth_sessions` | anahtar özeti, user_id, son kullanma |
| `reset_codes` | kod özeti, user_id, son kullanma, kullanıldı mı |
| `profiles` | user_id, dil, günlük hedef, yıllık hedef, hatırlatma, tema |
| `books` | id, user_id, ad, yazar, sayfa, kalınan sayfa, durum, puan, isbn, kapak, özet yanıtları, eklenme, bitiş |
| `reading_sessions` | id, user_id, book_id, kitap adı (silinmiş kitap için), başlangıç, dakika, sayfa aralığı |
| `quotes` | id, user_id, book_id, metin, sayfa, tarih |
| `freezes` | user_id, gün |

Son beş tabloda `updated_at` ve sıra numarası (`rev`) bulunur. Silinenin içeriği gerçekten silinir; `tombstones` tablosunda yalnız kimliği
kalır (silme de diğer telefona ulaşsın). Hatırlatmanın yalnız saati tutulur, açık/kapalı olması telefona özeldir. Sunucuya **gitmeyenler:** çalışan sayaç, olay günlüğü,
teklif geçmişi, Sayfa+ yetkisi (o mağazadan gelir).

## Eşitleme
1. İlk girişte telefondaki defter sunucudakiyle **birleştirilir**, hiçbir şey silinmez. Aynı kitap, Goodreads aktarımındaki kuralla (ISBN ya da
   ad + yazar) tanınır.
2. Aynı kitabın farklı bilgileri iki telefonda değiştiyse ikisi de kalır; aynı bilgi değiştiyse son değişen geçerli olur. Oturumlar hep eklenir.
   Bir telefonda silinen kitap, ötekinde silmeden sonra değiştirildiyse yaşar.
3. Çıkışta telefondaki verinin kalıp kalmayacağı kullanıcıya sorulur.

## Adımlar
1. ~~Docker'da PostgreSQL, tablolar, yedek komutu.~~ Bitti.
2. ~~Sunucu: kayıt, giriş, çıkış, şifre sıfırlama, hesap silme; güvenlik testleri.~~ Bitti (`server/README.md`).
3. ~~Eşitleme: önce saf birleştirme mantığı ve testleri, sonra sunucu ucu.~~ Bitti.
4. ~~Uygulama ekranları: hesap aç, giriş, şifremi unuttum, hesabı sil (Ayarlar'da).~~ Bitti.
5. ~~Deneme.~~ iPhone simülatöründe hesap açma, yedekleme, kapat-aç ve hesap silme denendi. İki telefon, çevrimdışı değişiklik, çakışma ve
   silme iki tarayıcı penceresiyle denendi (`npm run e2e:sync`), iki simülatörle değil. Gerçek telefon ve Android denenmedi.

Bu beş adımda uygulamanın mağaza sürümü değişmez: sunucu adresi ayarlanmamışsa hesap bölümü hiç görünmez.

## Yayından önce (şimdi değil)
- Oturum anahtarı telefonda Keychain/Keystore'a taşınmalı (şu an uygulama deposunda).
- ~~Sunucu, günlük yedek~~ kuruldu (20.12.2026, `server/README.md` "Sunucuda"). Kalan: kendi alan adı isteğe bağlı (`sayfadefteri.duckdns.org` kuruldu, HTTPS açık), yedeğin başka yerde kopyası, e-posta servisi (o gelene kadar şifre sıfırlama kapalı), e-posta doğrulaması.
- Uygulama içinden hesap silme (App Store kuralı; 2. ve 4. adımda yapılıyor) ve veriyi indirme (elle yedek 20.12.2026'da kaldırıldı; KVKK veri taşınabilirliği için bir yol gerekebilir).
- ~~Ara sunucu arkasında gerçek adres~~ bitti (`http.mjs` `clientIp`, `TRUST_PROXY`).
- Android yedeği (`allowBackup`) defterle birlikte oturum anahtarını da taşır; anahtar Keystore'a geçince sorun kalmaz. Hesapsızların defteri için yedek bilerek açık.
- KVKK aydınlatma metni (gizlilik ve koşullar metni uygulamada: `src/legal-text.js`); sunucunun ülkesi için bir hukukçuya danışılmalı.
- "Hesap yok, defterin sadece sende" metinleri (karşılama, Ayarlar) ve App Store gizlilik etiketi aynı sürümde değişir.

## Cevaplanan sorular
1. ~~Hesap isteğe bağlı mı, zorunlu mu?~~ İsteğe bağlı.
2. ~~Eşitleme ücretsiz mi, Sayfa+ mı?~~ Herkese ücretsiz (20.12.2026); Sayfa+ ekranındaki satır kaldırıldı.
