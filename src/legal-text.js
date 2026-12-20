// Gizlilik politikası ve kullanım koşulları. Kodun GERÇEKTEN yaptığını anlatır: dışarıya yeni bir veri gidiyorsa ya da
// yeni bir servis ekleniyorsa burayı da güncelle. Yayından önce bir hukukçu okumalı (KVKK aydınlatma metni dahil).
// Biçim: [başlık, [paragraflar]]. Tarih: UPDATED.
export const UPDATED = '2026-12-20';

export const LEGAL = {
  tr: {
    privacy: [
      ['Kısaca', ['Defterin senin. Reklam yok, izleme yok, verin satılmaz. Hesap oluşturmazsan defterin yalnız telefonunda durur.']],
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
      ['Kamera ve bildirim', [
        'Kamera yalnız sen barkod ya da sayfa taramak istediğinde açılır. Sayfadaki yazı telefonunda okunur; fotoğraf saklanmaz ve bize gönderilmez. Tarama, Google’ın ML Kit aracını kullanır; bu araç Google’a cihaz ve performans bilgisi gönderebilir, fotoğrafını göndermez.',
        'Hatırlatmalar telefonunda kurulur.']],
      ['Silme ve hakların', [
        'Ayarlar → Hesabı sil: hesabın ve sunucudaki defterin silinir. Ayarlar → Çıkış yap: istersen defteri telefondan da silebilirsin.',
        'Verilerini öğrenme, düzeltme ve silinmesini isteme hakkın var.']]
    ],
    terms: [
      ['Uygulama', ['Sayfa, kişisel bir okuma defteridir. Sayaç, seri, kitaplık, alıntılar, Goodreads aktarımı, hesap ve eşitleme ücretsizdir.']],
      ['Defterin', [
        'Yazdıkların sana aittir. Alıntı paylaşırken kitabın telif hakkına saygı göstermek senin sorumluluğundadır.',
        'Hesapsız kullanırsan defterin yalnız telefonundadır; telefonun kaybolursa geri getiremeyiz.']],
      ['Hesabın', ['Şifreni kimseyle paylaşma. Başkasının hesabına girmeye ya da servisi bozmaya çalışmak yasaktır; böyle hesaplar kapatılabilir.']],
      ['Sayfa+', [
        'Sayfa+ aylık ya da yıllık abonelik veya tek seferlik satın alımdır. Fiyat satın alma ekranında yazar.',
        'Abonelik, dönem bitmeden en az 24 saat önce iptal etmezsen aynı süreyle kendiliğinden yenilenir. İptali telefonunun abonelik ayarlarından yaparsın; dönem sonuna kadar Sayfa+ açık kalır. Deneme süresi içinde iptal edersen ücret alınmaz.',
        'İadeler App Store ve Google Play kurallarına göre yapılır.']],
      ['Sorumluluk', ['Uygulamayı düzgün çalışır tutmak için uğraşırız ama kesintisiz ya da hatasız olacağını garanti edemeyiz. Kitap bilgileri dış kaynaklardan gelir ve yanlış olabilir. Yasaların sana tanıdığı haklar saklıdır.']]
    ]
  },
  en: {
    privacy: [
      ['In short', ['Your notebook is yours. No ads, no tracking, and your data is never sold. Without an account, your notebook stays on your phone only.']],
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
      ['Camera and notifications', [
        'The camera opens only when you choose to scan a barcode or a page. The text is read on your phone; the photo is not stored and not sent to us. Scanning uses Google’s ML Kit, which may send device and performance information to Google, but not your photo.',
        'Reminders are set on your phone.']],
      ['Deletion and your rights', [
        'Settings → Delete account removes your account and the notebook on the server. Settings → Log out can also erase the notebook from the phone if you want.',
        'You have the right to ask what we hold about you, and to have it corrected or deleted.']]
    ],
    terms: [
      ['The app', ['Sayfa is a personal reading notebook. The timer, streak, library, quotes, Goodreads import, account and sync are free.']],
      ['Your notebook', [
        'What you write belongs to you. When you share a quote, respecting the book’s copyright is your responsibility.',
        'Without an account your notebook is only on your phone; if the phone is lost, we cannot bring it back.']],
      ['Your account', ['Do not share your password. Trying to enter someone else’s account or to disrupt the service is not allowed; such accounts may be closed.']],
      ['Sayfa+', [
        'Sayfa+ is a monthly or yearly subscription, or a one-time purchase. The price is shown on the purchase screen.',
        'A subscription renews automatically for the same period unless you cancel at least 24 hours before it ends. You cancel in your phone’s subscription settings; Sayfa+ stays on until the period ends. If you cancel during the trial you are not charged.',
        'Refunds follow the App Store and Google Play rules.']],
      ['Responsibility', ['We work to keep the app running well but cannot promise it will be uninterrupted or free of errors. Book details come from outside sources and may be wrong. Your rights under the law are not affected.']]
    ]
  }
};
