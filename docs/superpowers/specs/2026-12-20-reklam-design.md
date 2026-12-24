# Reklam ve RevenueCat — tasarım (20.12.2026, onaylandı: 2. yol)

**Amaç:** ücretsiz kullanıcıdan reklam geliri, ama öncelik kullanıcıyı uygulamada tutmak. Okuma hiç bölünmez.

**Yollar:** (1) yalnız isteğe bağlı reklam: en güvenli, en az gelir. (2) **seçilen:** isteğe bağlı + günde 1 kısa tam ekran.
(3) ek olarak banner: biraz daha gelir, sakin görünümü bozar.

| Yer | Karşılığı | Sınır |
|---|---|---|
| Aylık tarama hakkı bitince | +2 tarama (bu ay) | günde 1 |
| Kilitli kart tasarımı | o tasarım 24 saat | günde 1 |
| Kilitli tema | o tema 24 saat, sonra eski temaya döner | 7 günde 1 |
| Dün okunmadıysa (önceki seri ≥ 3) | dünkü gün korunur | kaçan günün ayında 1 |
| "Bitir → Kaydet" (kendiliğinden) | – | günde 1 |

**Kendiliğinden çıkan reklam:** önce kayıt, sonra reklam, sonra kutlama. İlk 7 gün, kitap bitince ve Sayfa+ teklifi çıkan
gün yok; reklam çıkan gün de kendiliğinden teklif yok. Reklam hazır değilse beklenmez. `config.js` `ADS.interstitial` ile kapanır.

**Asla:** açılış, tanıtım, çalışan sayaç, alıntı yazma, kitap ekleme, bildirim. Sayfa+ hiç reklam görmez.

**Süre:** AdMob'da "High-engagement ads" KAPALI → tam ekran en geç 5 sn'de geçilir. Ödüllü 30 sn'yi bulabilir, kullanıcı başlatır.

**Gizlilik:** kişiselleştirilmemiş reklam (`npa`), iPhone izleme izni istenmez, Android reklam kimliği izni kaldırılır.
Avrupa'da Google onay penceresi. "Reklam yok" sözü tanıtımdan ve gizlilik metninden çıkar.

**Kimlikler:** `.env`; boşsa reklam tamamen kapalı. `VITE_ADS_TEST=1` Google'ın deneme reklamları.

**RevenueCat:** satın alma kodu sağlamlaştırılır (tek kurulum, mağazadan gelen değişikliği dinleme). Reklam geliri AdMob'da izlenir:
Capacitor paketinde reklam takibi yok. Hesap açma, sözleşme, banka ve anahtarlar kullanıcıda.
