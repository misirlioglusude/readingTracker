# Karşılama: üç adımlı onboarding — tasarım

Tarih: 2026-12-19 · Durum: onaylandı, uygulandı

## Amaç
İlk açılışta kişi üç kısa soruyla sayacı başlatmaya hazır olsun: ne kadar, hangi kitap, ne zaman.
Bugün karşılama tek ekran; hatırlatma yalnız Ayarlar'da durduğu için ilk açılışta hiç sorulmuyor.

**Hedef değil:** video, uygulama turu, hesap açma, sayfa cinsinden günlük hedef.
**Olmaması gereken:** adımların içinde Sayfa+ satışı; kitap ya da bildirim izni vermeden geçilememesi.

## Yaklaşımlar
- **A. Üç ayrı ekran (seçildi).** Her ekranda tek soru; hatırlatma, kişi en istekliyken sorulur. Eksisi iki dokunuş fazlası.
- B. Tek ekran, hatırlatma ilk oturumdan sonra. Daha hızlı başlar; ama ilk gün okumayan hatırlatmayı hiç görmez.
- C. Videolu tanıtım. Uygulamayı büyütür, iki dilde ayrı hazırlanır, çoğu kişi geçer.

## Ortak davranış
- Üstte üç çubuklu ilerleme göstergesi (sayaçtaki çubukların dili). 2. ve 3. adımda geri düğmesi. Alt sekmeler gizli.
- Kalınan adım ve seçilen hedef kaydedilir; uygulama kapanıp açılınca aynı adımdan sürer.
- `onboarded` yalnız 3. adım bitince `true` olur. Mevcut kullanıcılar (`onboarded: true`) bu ekranları görmez.
- "Tüm verileri sil" sonrası 1. adımdan başlar.
- Yeni renk ve köşe ölçüsü yok; beş tema, 360 px genişlik ve ekran okuyucu desteklenir. Adım değişince odak başlığa gider.

## Adımlar
1. **Hedef** — "Günde ne kadar okumak istersin?" 10 / 20 / 30 / 45 dakika, 20 seçili. Düğme: "Devam".
2. **Kitap** — "Şu an ne okuyorsun?"
   - Arama, barkod (eklenti varsa) ve elle ekleme mevcut "Kitap ekle" penceresiyle yapılır; Goodreads mevcut rehberle.
   - Kitap eklenince ekranda görünür ve sayacın kitabı olur. "Devam" kitap varken, "Şimdilik atla" kitap yokken görünür.
   - İnternet yoksa arama mevcut hata metnini gösterir, elle ekleme çalışır.
3. **Hatırlatma** — "Ne zaman hatırlatalım?" 08:00 / 12:30 / 21:30 ya da başka bir saat; 21:30 seçili.
   Bildirimin örneği seçilen hedefle gösterilir.
   - "Hatırlat ve başla": bildirim izni ancak burada istenir. İzin verilmezse ya da kurulamazsa mevcut mesaj çıkar,
     hatırlatma kapalı kalır, uygulama yine açılır.
   - "Hatırlatma istemiyorum": izin sorulmadan açılır.
   - İki yol da Bugün ekranına gider; kitap ekleme penceresi artık kendiliğinden açılmaz.

## Goodreads ile gelenler
- Aktarım bugün karşılamayı bitmiş sayıyor; artık saymayacak. Özet kapanınca kişi 3. adıma geçer.
- Okuma yolculuğu teklifi (Sayfa+) kaybolmaz: 3. adım bitip uygulama açıldıktan sonra, mevcut teklif kurallarıyla gelir.
- Ayarlar'dan yapılan aktarım aynen kalır.

## Dokunulacak yerler
`src/screens/welcome.js` (adımlar), `src/screens/goodreads.js` (aktarım sonu), `src/screens/settings.js`
(`scheduleReminder` yeniden kullanılır), `src/store.js` (adım alanı; `migrate()` geçersiz değeri 1. adıma çeker),
`src/i18n.js` (TR + EN), `src/styles.css`, `CLAUDE.md`.

## Ölçüm
`onboarding_step` {step, skipped}; mevcut `onboarded` olayına {goal, book, reminder} eklenir. Şimdilik cihazda tutulur.

## Deneme
- Vitest: adım geçişleri, kaldığı yerden sürme, izin reddi, Goodreads sonrası 3. adım, eski kayıtların etkilenmemesi.
- `scripts/e2e.mjs` ve `scripts/shots.mjs`: "Başla" düğmesine dayanan adımlar yeni akışa uyarlanır; üç ekran TR/EN, açık/gece.
- iPhone 17 simülatörü: baştan sona akış, izin verme ve reddetme, bildirimin gelmesi.

## Yapana bırakılan
Metinlerin son hali, adım geçişindeki küçük hareket ve kod bölünmesi.
