# Sayfa sunucusu ve veritabanı

Veritabanı (PostgreSQL 18, Docker), giriş, eşitleme ve uygulamadaki hesap ekranları çalışıyor. Geliştirme bu Mac'te; yayın sunucusu aşağıda ("Sunucuda").
Plan: `docs/superpowers/specs/2026-12-19-veritabani-giris-plan.md`

İlk kurulum: Docker Desktop açık olsun, `npm --prefix server install`, sonra `npm run db:up`.

| Komut (proje klasöründe) | Ne yapar |
|---|---|
| `npm run db:up` | Şifreleri (yoksa) üretir, veritabanını başlatır, yeni tabloları kurar |
| `npm run db:down` | Durdurur; veri kalır |
| `npm run db:backup` | `backups/` altına yedek yazar |
| `npm run server` | Giriş sunucusu, `http://127.0.0.1:8787` (Ctrl+C ile durur) |
| `npm run e2e:sync` | İki tarayıcı penceresiyle uçtan uca eşitleme denemesi (geçici veritabanında) |
| `npm run test:server` | Güvenlik testleri (ayrı, geçici `sayfa_test…` veritabanlarında) |

## Uygulamayı yerel sunucuyla deneme
- Tarayıcı: bir pencerede `npm run server`, ötekinde `npm run dev` (adres `.env.development`'tan gelir).
- iPhone simülatörü: `VITE_API_URL=http://localhost:8787 npm run ios`. Deneme bitince `npm run cap:sync` çalıştır; yoksa yerel adres pakette kalır.
- Şifre sıfırlama kodu e-postayla gelmez, sunucunun ekranında yazar.

**Veriyi siler:** `docker compose down -v`. Önce yedek al.

## Sunucuda (Hetzner, `deploy` kullanıcısı)
Docker yok: PostgreSQL 18 (PGDG paketi) ve PM2. Kod `~/sayfa/server`, ayarlar `~/sayfa/.env` (`DB_APP_PASSWORD`, giriş kimlikleri).
Yönetici şifresi yalnız `/root/sayfa-admin.env`'de durur, sunucu programına verilmez. Dosyalar `server/deploy/`.

- **Adres:** `https://sayfadefteri.duckdns.org` (DuckDNS, ücretsiz; nginx `sites-available/sayfa-duckdns`). Derlemeye `.env.production.local`
  `VITE_API_URL` ile girer. Eski `https://91-99-131-100.sslip.io` (`sites-available/sayfa`) TestFlight 3 ve 4 için AÇIK KALMALI;
  o sürümleri kullanan kalmayınca kapatılır. Sertifikalar certbot ile kendiliğinden yenilenir. Sunucunun IP'si değişirse duckdns.org'dan güncelle.
- **İnternet sayfaları:** `/gizlilik` `/kosullar` `/destek` `/privacy` `/terms` `/support` ve AdMob için `/app-ads.txt`; nginx `/var/www/sayfa`'dan verir.
  Metin `src/legal-text.js`'ten üretilir, o dosya ya da `PUBLISHER` değişince yenile: `npm run site && rsync -rptz --delete server/deploy/site/ hetzner:/var/www/sayfa/`
- **PM2 iki ayrı listedir:** Sayfa `deploy`'unkinde (`sayfa-api`), öteki projeler `root`'unkinde. Bakmak: `ssh hetzner-deploy pm2 ls`, günlük `pm2 logs sayfa-api`.
- **Yeni sürüm** (Mac'ten; 2. satır yalnız yeni tablo dosyası varsa):

      rsync -az --delete --exclude node_modules --exclude test server/ hetzner-deploy:sayfa/server/
      ssh hetzner 'cd / && set -a && . /root/sayfa-admin.env && runuser -u deploy -- node /home/deploy/sayfa/server/migrate.mjs'
      ssh hetzner-deploy 'cd ~/sayfa/server && npm ci --omit=dev && pm2 startOrReload deploy/ecosystem.config.cjs'

- **Yedek:** her gece 03:15 UTC, `/var/backups/sayfa` (son 14). AYNI diskte: makine giderse yedek de gider, dışarı kopyası henüz yok.
  `backup.sh` değişirse `/usr/local/bin/sayfa-backup`'a yeniden kopyala.

## Yollar
İstek ve yanıt JSON; hata `{ "error": "kod" }`. Oturum gerekenlerde `Authorization: Bearer <token>`.

| Yol | Gövde | Sonuç |
|---|---|---|
| `POST /v1/signup` | email, password | 201 `{token, user}` · `email_taken` `bad_email` `password_short` `password_long` `password_weak` |
| `POST /v1/login` | email, password | 200 `{token, user}` · `bad_login` |
| `POST /v1/social/challenge` | | 200 `{nonce}`; tek kullanımlık, 10 dakika |
| `POST /v1/social` | provider, token, create? | 200 `{token, user, created?}` · 409 `link_password` `new_account` (`ticket`, `email`) · 409 `link_other` · `bad_identity` `no_email` `provider_off` `provider_down` |
| `POST /v1/social/finish` | ticket, password? | 200 `{token, user}` · `bad_login` `ticket_old` `link_other` |
| `GET /v1/me` (oturum) | | 200 `{user}` · `not_signed_in` |
| `POST /v1/logout` (oturum) | | 204 |
| `POST /v1/password/forgot` | email | 202; kod yerelde sunucu ekranına yazılır · yayında e-posta servisi yokken herkese 503 `mail_off` |
| `POST /v1/password/reset` | email, code, password | 200 `{token, user}`, diğer oturumlar kapanır · `bad_code` |
| `POST /v1/password/change` (oturum) | current, password | 204, diğer cihazlar çıkar · `bad_password` |
| `POST /v1/account/delete` (oturum) | password ya da provider, token, code? | 204, bütün veri silinir · `bad_password` `wrong_identity` |
| `POST /v1/sync` (oturum) | epoch, cursor, now, changes | aşağıda |

### Eşitleme
Telefon son gördüğü sıra numarasını (`cursor`) ve değişikliklerini gönderir (en çok 500). Yanıt üç türlüdür:
- `applied: false` + `rows`: telefon geride; HİÇBİR ŞEY yazılmadı. Önce `rows` birleştirilir, sonra yeniden gönderilir.
- `applied: true` + `rejected`: yazıldı (geçersiz satırlar hariç; onlar telefonda kalır).
- `reset: true`: sunucu yedekten dönmüş; telefon baştan birleştirir.

Çakışma kuralları sunucuda değil `src/lib/sync.js`'te. Silinen satırın içeriği veritabanından gerçekten silinir; `tombstones`'ta yalnız kimliği kalır.

Çok denemede 429 `too_many` ve `Retry-After`. Sınırlar bellekte; sunucu yeniden başlayınca sıfırlanır.
Hesap başına en çok 50.000 satır (`full` ile reddedilir) ve günde 64 MB yazma. IPv6'da sınır /64 ağ başınadır.
Dosyalar: `auth.mjs` (kurallar), `http.mjs` (yollar, izinli kaynaklar), `sync.mjs` (eşitleme), `password.mjs`, `limit.mjs`, `index.mjs` (başlatma).

## Yedeği geri yükleme
Mevcut verinin üstüne yazmaz; önce ayrı bir veritabanına açıp bak:

    docker compose exec -T db createdb -U sayfa_admin sayfa_geri
    docker compose exec -T db pg_restore -U sayfa_admin -d sayfa_geri --exit-on-error < backups/DOSYA.dump

**Yedeği asıl veritabanına geri yüklersen** ardından şunu çalıştır; yoksa telefonlar aradaki farkı göremez:
`update users set sync_epoch = gen_random_uuid();`

## Kurallar
- Bilinen sınır: kayıtta "bu e-posta alınmış" denir, yani kayıt ekranından bir e-postanın üye olup olmadığı anlaşılabilir (saatte 20 denemeyle
  sınırlı). E-posta doğrulaması gelince kapatılabilir. E-postalar şu an doğrulanmıyor.
- `NODE_ENV=production` iken sıfırlama kodu günlüğe yazılmaz; e-posta servisi `sendCode`'a bağlanana kadar `forgot` 503 `mail_off` döner.
- `TRUST_PROXY=1` yalnız nginx arkasında: adres `X-Real-IP`'den, yalnız bağlantı aynı makineden geldiyse okunur (`clientIp`).
- Günlüğe istek gövdesi yazma (şifre içerir).
- Tablo değişikliği: `migrations/` altına yeni numaralı dosya. Uygulanmış dosya değiştirilmez (kurulum hata verir).
- Sunucu `sayfa_app` rolüyle bağlanır; `sayfa_admin` yalnız kurulum ve yedek içindir.
- Her istekte işlem içinde `select set_config('app.user_id', <kullanıcı>, true)`. `user_id` taşıyan yeni tabloya satır güvenliği ekle (testi var).
- Google/Apple (`identity.mjs`, kurulum `docs/google-apple-kurulum.md`): kişi `sub` ile tanınır. Şifreli hesaba e-posta eşleşmesiyle sessizce BAĞLAMA
  (e-postalar doğrulanmıyor; hesap ele geçirilebilir). `users.password_hash` boş olabilir. Nonce ve biletler bellekte: birden çok sunucuya geçilirse ortak yere taşınmalı.
- `users`, `auth_sessions`, `reset_codes`, `user_identities` tablolarında satır güvenliği yok (girişten önce kullanıcı bilinmez): sorguda kullanıcıyı kendin denetle.
- `.env` şifreleri ilk kurulumda üretilir. Veri birimi varken `DB_ADMIN_PASSWORD` değiştirilirse bağlantı kopar.
