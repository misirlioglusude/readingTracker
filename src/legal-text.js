// Gizlilik politikası ve kullanım koşulları. Kodun GERÇEKTEN yaptığını anlatır: dışarıya yeni bir veri gidiyorsa ya da
// yeni bir servis ekleniyorsa burayı da güncelle. Yayından önce bir hukukçu okumalı (KVKK aydınlatma metni dahil).
// Biçim: [başlık, [paragraflar]]. Tarih: UPDATED.
import { PUBLISHER } from './config.js';

export const UPDATED = '2026-12-20';

export const LEGAL = {
  tr: {
    privacy: [
      ['Kısaca', [`Sayfa’yı ${PUBLISHER.name} (“biz”) işletir. Bu metin uygulamada ve internet sitemizde neler olduğunu anlatır.`, 'Defterin senin ve satılmaz. Ücretsiz sürümde az sayıda reklam var; reklamlar kişiselleştirilmez, Sayfa+’ta hiç reklam yok. Hesap oluşturmazsan defterin yalnız telefonunda durur.']],
      ['Telefonunda duranlar', [
        'Kitapların, okuma oturumların, alıntıların, notların, hedeflerin ve ayarların telefonunda saklanır. Telefonunun kendi yedeği (iCloud ya da Google) açıksa bu yedeğe girebilir.',
        'Uygulamanın nasıl kullanıldığına dair kısa bir liste (ör. “alıntı eklendi”) yalnız telefonunda tutulur, kimseye gönderilmez.']],
      ['Hesap oluşturursan', [
        'E-posta adresin, şifrenin geri çevrilemeyen özeti ve defterin (kitaplar, oturumlar, alıntılar, notlar, hedefler, hatırlatma saati, tema, dil) sunucumuzda saklanır. Bunu defterini yedeklemek ve telefonların arasında eşitlemek için yaparız. Şifrenin kendisi saklanmaz.',
        'Google ya da Apple ile girersen o servisten yalnız e-posta adresini ve seni tanıyan bir numarayı alıp saklarız. Servis, adını ve profil resmini de telefonuna gönderebilir; bunları kullanmayız ve saklamayız. Şifreni görmeyiz; Google’daki ya da Apple’daki başka verilerine erişmeyiz. Giriş yaptığını o servis bilir. Apple’da “E-postamı gizle”yi seçebilirsin.',
        'Kötüye kullanımı önlemek için bağlandığın IP adresi deneme sınırlarında kısa süre kullanılır; defterinle birlikte saklanmaz.']],
      ['Başka servislere gidenler', [
        'Kitap ararken yazdığın sözcükler ya da ISBN, önerilerde sevdiğin yazar ve konu adları Google Books ve Open Library’ye gönderilir. Kapak resimleri de bu servislerden gelir; bu servisler IP adresini görebilir. Alıntıların ve oturumların gönderilmez.',
        'Sayfa+ alırsan ödemeyi App Store ya da Google Play alır; kart bilgini görmeyiz. Satın alımın geçerli olup olmadığını RevenueCat adlı servis anonim bir kimlikle doğrular.']],
      ['Reklamlar', [
        'Ücretsiz sürümde reklamları Google AdMob gösterir. Google’a kitapların, alıntıların, notların ya da e-posta adresin gönderilmez. Google, reklamı göstermek, sayısını sınırlamak ve sahte tıklamaları önlemek için IP adresini (yaklaşık konum çıkarılabilir), cihaz bilgisini ve reklamla etkileşimini alır.',
        'İlgi alanına göre kişiselleştirilmemiş reklam isteriz. Diğer uygulamalardaki hareketlerini izlemek için izin istemeyiz. Bulunduğun ülkede onay gerekiyorsa Google’ın penceresinde seçersin; seçimini sonra Ayarlar → Reklam tercihleri’nden değiştirebilirsin.',
        'Sayfa+ üyesiysen Google’a reklam isteği gitmez.']],
      ['Kamera ve bildirim', [
        'Kamera yalnız sen barkod ya da sayfa taramak istediğinde açılır. Sayfadaki yazı telefonunda okunur; fotoğraf saklanmaz ve bize gönderilmez. Tarama, Google’ın ML Kit aracını kullanır; bu araç Google’a cihaz ve performans bilgisi gönderebilir, fotoğrafını göndermez.',
        'Hatırlatmalar telefonunda kurulur.']],
      ['Silme ve hakların', [
        'Ayarlar → Hesabı sil: hesabın ve sunucudaki defterin silinir; günlük yedeklerimizden de yaklaşık 14 gün içinde çıkar. Ayarlar → Çıkış yap: istersen defteri telefondan da silebilirsin.',
        `Verilerini öğrenme, düzeltme ve silinmesini isteme hakkın var. Bunun için ${PUBLISHER.email} adresine yazabilirsin. Türkiye’de, Avrupa Ekonomik Alanı’nda ya da Birleşik Krallık’taysan yasadan doğan başka hakların da olabilir (KVKK / GDPR).`]],
      ['Çocuklar', ['Sayfa 13 yaşından küçüklere yönelik değildir; bilerek onların verisini toplamayız.']],
      ['Değişiklikler', ['Bu metin değişirse yenisini burada yayınlar ve üstteki tarihi güncelleriz.']]
    ],
    terms: [
      ['Uygulama', ['Sayfa, kişisel bir okuma defteridir. Sayaç, seri, kitaplık, alıntılar, Goodreads aktarımı, hesap ve eşitleme ücretsizdir. Ücretsiz sürümde reklam gösterilir; bazı özellikleri kısa süre açmak için isteğe bağlı reklam izleyebilirsin.']],
      ['Defterin', [
        'Yazdıkların sana aittir. Alıntı paylaşırken kitabın telif hakkına saygı göstermek senin sorumluluğundadır.',
        'Hesapsız kullanırsan defterin yalnız telefonundadır; telefonun kaybolursa geri getiremeyiz.']],
      ['Hesabın', ['Şifreni kimseyle paylaşma. Başkasının hesabına girmeye ya da servisi bozmaya çalışmak yasaktır; böyle hesaplar kapatılabilir.']],
      ['Sayfa+', [
        'Sayfa+ aylık ya da yıllık abonelik veya tek seferlik satın alımdır. Fiyat satın alma ekranında yazar.',
        'Abonelik, dönem bitmeden en az 24 saat önce iptal etmezsen aynı süreyle kendiliğinden yenilenir. İptali telefonunun abonelik ayarlarından yaparsın; dönem sonuna kadar Sayfa+ açık kalır. Deneme süresi içinde iptal edersen ücret alınmaz.',
        'İadeler App Store ve Google Play kurallarına göre yapılır.']],
      ['Sorumluluk', ['Uygulamayı düzgün çalışır tutmak için uğraşırız ama kesintisiz ya da hatasız olacağını garanti edemeyiz. Kitap bilgileri dış kaynaklardan gelir ve yanlış olabilir. Yasaların sana tanıdığı haklar saklıdır.']],
      ['Hukuk', [`Bu koşullar seninle ${PUBLISHER.name} arasındadır ve Türkiye Cumhuriyeti hukukuna tabidir. Bir madde geçersiz sayılırsa geri kalanı yürürlükte kalır.`]]
    ]
  },
  en: {
    privacy: [
      ['In short', [`Sayfa is operated by ${PUBLISHER.name} (“we”). This text explains what happens in the app and on our website.`, 'Your notebook is yours and is never sold. The free version has a few ads; they are not personalised, and Sayfa+ has none. Without an account, your notebook stays on your phone only.']],
      ['What stays on your phone', [
        'Your books, reading sessions, quotes, notes, goals and settings are stored on your phone. If your phone’s own backup (iCloud or Google) is on, they may be included in it.',
        'A short list of how the app is used (such as “quote added”) is kept on your phone only and is not sent to anyone.']],
      ['If you create an account', [
        'Your email address, a one-way hash of your password and your notebook (books, sessions, quotes, notes, goals, reminder time, theme, language) are stored on our server. We do this to back up your notebook and sync it between your phones. The password itself is not stored.',
        'If you sign in with Google or Apple, we receive and store only your email address and a number that identifies you. The service may also send your name and profile picture to your phone; we do not use or store them. We never see your password and do not access your other Google or Apple data. The service knows that you signed in. With Apple you can choose “Hide My Email”.',
        'To prevent abuse, the IP address you connect from is used briefly for attempt limits; it is not stored with your notebook.']],
      ['What goes to other services', [
        'When you search for a book, the words or ISBN you enter, and for suggestions the authors and subjects you like, are sent to Google Books and Open Library. Covers also come from them; these services can see your IP address. Your quotes and sessions are not sent.',
        'If you buy Sayfa+, the App Store or Google Play takes the payment; we do not see your card. A service called RevenueCat checks whether your purchase is valid, using an anonymous ID.']],
      ['Ads', [
        'In the free version, ads are shown by Google AdMob. Your books, quotes, notes and email address are not sent to Google. To show ads, limit how often they appear and prevent fraudulent clicks, Google receives your IP address (which can indicate an approximate location), device information and how you interact with the ad.',
        'We ask for ads that are not personalised to your interests. We do not ask for permission to track you across other apps. Where consent is required, you choose in Google’s window and can change it later in Settings → Ad preferences.',
        'With Sayfa+, no ad requests are sent to Google.']],
      ['Camera and notifications', [
        'The camera opens only when you choose to scan a barcode or a page. The text is read on your phone; the photo is not stored and not sent to us. Scanning uses Google’s ML Kit, which may send device and performance information to Google, but not your photo.',
        'Reminders are set on your phone.']],
      ['Deletion and your rights', [
        'Settings → Delete account removes your account and the notebook on the server; they also leave our daily backups within about 14 days. Settings → Log out can also erase the notebook from the phone if you want.',
        `You have the right to ask what we hold about you, and to have it corrected or deleted. Write to ${PUBLISHER.email} for this. If you are in Turkey, the European Economic Area or the UK, you may have further rights by law (KVKK / GDPR).`]],
      ['Children', ['Sayfa is not directed at children under 13, and we do not knowingly collect their data.']],
      ['Changes', ['If this text changes, we publish the new version here and update the date at the top.']]
    ],
    terms: [
      ['The app', ['Sayfa is a personal reading notebook. The timer, streak, library, quotes, Goodreads import, account and sync are free. The free version shows ads; you can also choose to watch one to open some features for a short time.']],
      ['Your notebook', [
        'What you write belongs to you. When you share a quote, respecting the book’s copyright is your responsibility.',
        'Without an account your notebook is only on your phone; if the phone is lost, we cannot bring it back.']],
      ['Your account', ['Do not share your password. Trying to enter someone else’s account or to disrupt the service is not allowed; such accounts may be closed.']],
      ['Sayfa+', [
        'Sayfa+ is a monthly or yearly subscription, or a one-time purchase. The price is shown on the purchase screen.',
        'A subscription renews automatically for the same period unless you cancel at least 24 hours before it ends. You cancel in your phone’s subscription settings; Sayfa+ stays on until the period ends. If you cancel during the trial you are not charged.',
        'Refunds follow the App Store and Google Play rules.']],
      ['Responsibility', ['We work to keep the app running well but cannot promise it will be uninterrupted or free of errors. Book details come from outside sources and may be wrong. Your rights under the law are not affected.']],
      ['Law', [`These terms are between you and ${PUBLISHER.name} and are governed by the laws of the Republic of Turkey. If a clause is found invalid, the rest still applies.`]]
    ]
  }
};
