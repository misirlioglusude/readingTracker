// Ücretsiz kitaplık kataloğu: hangi kitap, nereden, hangi lisansla. Yeni kitap eklemeden önce:
//  - Türkiye'de telif yazar (ve ÇEVİRMEN) öldükten sonraki yıldan başlayarak 70 yıl sürer: 2026'da en geç 1955'te ölenler serbest.
//  - Sadeleştirilmiş/yeni baskılar korumalı olabilir; Vikikaynak sayfasındaki kaynak notuna bak.
//  - Lisansı "değiştirilemez" (nd) olan metinde dizgi değişir, sözcük değişmez.
// Derleme: node scripts/catalog/build.mjs  (çıktı public/books/, önbellek .catalog-cache/)

import { readFileSync } from 'node:fs';

// Gutenberg'den otomatik seçilen kitaplar (node scripts/catalog/pg-pick.mjs üretir; elle düzeltilebilir).
const AUTO = JSON.parse(readFileSync(new URL('./pg-auto.json', import.meta.url), 'utf8'));

/*
 * İzinli kitap (yayıncının verdiği dosya): dosyayı books-in/ altına koy, buraya ekle, `node scripts/catalog/build.mjs <id>`.
 * İzin kaydı zorunlu; eksikse kitap derlenmez. ref: iznin nerede durduğu (e-posta konusu/tarihi, sözleşme no, dosya yolu).
 *   { id: 'kitap-adi', title: '…', author: '…', lang: 'tr', cat: 'roman', license: 'izin',
 *     permit: { from: 'X Yayınları', date: '2026-12-21', ref: 'e-posta 21.12.2026, "Sayfa izin" konulu' },
 *     src: { file: 'kitap-adi.pdf', chapterRe: /^\d+\. BÖLÜM$/ } }   // chapterRe, dropRe isteğe bağlı (PDF)
 * Dosya önizleme (yazmadan): node scripts/catalog/import-file.mjs books-in/kitap-adi.pdf
 */
/** cat: roman · oyku · siir · dini · felsefe · cocuk */
export const BOOKS = [
  /* ---------- Türkçe (Vikikaynak) ---------- */
  { id: 'kurk-mantolu-madonna', title: 'Kürk Mantolu Madonna', author: 'Sabahattin Ali', died: 1948, year: 1943, lang: 'tr', cat: 'roman',
    src: { ws: ['Kürk Mantolu Madonna'] } },
  // Kuyucaklı Yusuf: Vikikaynak'ta yalnız boş bölüm bağlantıları var (21.12.2026); metin eklenince buraya.
  { id: 'omer-seyfettin-hikayeler', title: 'Hikâyeler', author: 'Ömer Seyfettin', died: 1920, lang: 'tr', cat: 'oyku',
    src: { wsAuthor: 'Kişi:Ömer Seyfettin', minWords: 250 } },
  // Mehmet Rauf: Vikikaynak'ta eser sayfaları henüz yok (yalnız kırmızı bağlantı, 21.12.2026).
  // Recaizade Mahmut Ekrem: eser sayfaları henüz yok (21.12.2026).
  { id: 'mehmet-akif-siirler', title: 'Şiirler', author: 'Mehmet Âkif Ersoy', died: 1936, lang: 'tr', cat: 'siir',
    src: { wsAuthor: 'Kişi:Mehmet Âkif Ersoy', minWords: 40, skip: /Yönetmelik|Anma Günü|Vaazı|Kürsü/ } },
  { id: 'mehmet-akif-vaazlar', title: 'Vaazlar ve Kürsü Şiirleri', author: 'Mehmet Âkif Ersoy', died: 1936, lang: 'tr', cat: 'dini',
    src: { ws: ['Balıkesir Vaazı', 'Kastamonu Vaazı', 'Fatih Kürsüsü\'nden', 'Süleymaniye Kürsüsünden'] } },
  { id: 'tevfik-fikret-siirler', title: 'Şiirler', author: 'Tevfik Fikret', died: 1915, lang: 'tr', cat: 'siir',
    src: { wsAuthor: 'Kişi:Tevfik Fikret', minWords: 40, skip: /^Tevfik Fikrete$/ } },
  { id: 'namik-kemal-siirler', title: 'Şiirler', author: 'Namık Kemal', died: 1888, lang: 'tr', cat: 'siir',
    src: { wsAuthor: 'Kişi:Namık Kemal', minWords: 20 } },
  { id: 'fuzuli-siirler', title: 'Gazeller, Kasideler ve Mektuplar', author: 'Fuzûlî', died: 1556, lang: 'tr', cat: 'siir',
    src: { wsAuthor: 'Kişi:Fuzûlî', minWords: 20, skip: /^Leylâ vü Mecnûn$/ } },

  /* ---------- Kutsal kitaplar ---------- */
  { id: 'kuran-meal-tr', title: 'Kur\'an-ı Kerim Meali', author: 'Ruvvâd Tercüme Merkezi', lang: 'tr', cat: 'dini', rtlPart: true,
    license: 'quranenc', src: { quranenc: 'turkish_rwwad' } },
  { id: 'quran-en', title: 'The Noble Qur\'an (Saheeh International)', author: 'Saheeh International', lang: 'en', cat: 'dini', rtlPart: true,
    license: 'quranenc', src: { quranenc: 'english_saheeh' } },
  { id: 'tevrat-ytc', title: 'Tevrat: Musa\'nın Beş Kitabı', author: 'Yorumsuz Türkçe Çeviri', lang: 'tr', cat: 'dini',
    license: 'ytc', src: { ytc: ['GEN', 'EXO', 'LEV', 'NUM', 'DEU'] } },
  { id: 'zebur-ytc', title: 'Zebur: Mezmurlar', author: 'Yorumsuz Türkçe Çeviri', lang: 'tr', cat: 'dini',
    license: 'ytc', src: { ytc: ['PSA'] } },
  { id: 'incil-ytc', title: 'İncil: Yeni Ahit', author: 'Yorumsuz Türkçe Çeviri', lang: 'tr', cat: 'dini',
    license: 'ytc', src: { ytc: ['MAT', 'MRK', 'LUK', 'JHN', 'ACT', 'ROM', '1CO', '2CO', 'GAL', 'EPH', 'PHP', 'COL', '1TH', '2TH', '1TI', '2TI', 'TIT', 'PHM', 'HEB', 'JAS', '1PE', '2PE', '1JN', '2JN', '3JN', 'JUD', 'REV'] } },

  /* ---------- English (Project Gutenberg; yazar/çevirmen 1955'ten önce ölmüş) ---------- */
  ...[
    [1342, 'Pride and Prejudice', 'Jane Austen', 1817, 'roman'],
    [84, 'Frankenstein', 'Mary Shelley', 1851, 'roman'],
    [345, 'Dracula', 'Bram Stoker', 1912, 'roman'],
    [11, 'Alice\'s Adventures in Wonderland', 'Lewis Carroll', 1898, 'cocuk'],
    [1661, 'The Adventures of Sherlock Holmes', 'Arthur Conan Doyle', 1930, 'oyku'],
    [2852, 'The Hound of the Baskervilles', 'Arthur Conan Doyle', 1930, 'roman'],
    [98, 'A Tale of Two Cities', 'Charles Dickens', 1870, 'roman'],
    [1400, 'Great Expectations', 'Charles Dickens', 1870, 'roman'],
    [46, 'A Christmas Carol', 'Charles Dickens', 1870, 'roman'],
    [74, 'The Adventures of Tom Sawyer', 'Mark Twain', 1910, 'roman'],
    [76, 'Adventures of Huckleberry Finn', 'Mark Twain', 1910, 'roman'],
    [174, 'The Picture of Dorian Gray', 'Oscar Wilde', 1900, 'roman'],
    [43, 'The Strange Case of Dr. Jekyll and Mr. Hyde', 'Robert Louis Stevenson', 1894, 'roman'],
    [120, 'Treasure Island', 'Robert Louis Stevenson', 1894, 'cocuk'],
    [35, 'The Time Machine', 'H. G. Wells', 1946, 'roman'],
    [36, 'The War of the Worlds', 'H. G. Wells', 1946, 'roman'],
    [215, 'The Call of the Wild', 'Jack London', 1916, 'roman'],
    [219, 'Heart of Darkness', 'Joseph Conrad', 1924, 'roman'],
    [1260, 'Jane Eyre', 'Charlotte Brontë', 1855, 'roman'],
    [768, 'Wuthering Heights', 'Emily Brontë', 1848, 'roman'],
    [514, 'Little Women', 'Louisa May Alcott', 1888, 'roman'],
    [64317, 'The Great Gatsby', 'F. Scott Fitzgerald', 1940, 'roman'],
    [2554, 'Crime and Punishment', 'Fyodor Dostoyevsky (tr. Constance Garnett)', 1946, 'roman'],
    [1727, 'The Odyssey', 'Homer (tr. Samuel Butler)', 1902, 'siir'],
    [2680, 'Meditations', 'Marcus Aurelius (tr. Meric Casaubon)', 1671, 'felsefe'],
    [1497, 'The Republic', 'Plato (tr. Benjamin Jowett)', 1893, 'felsefe'],
    [2591, 'Grimms\' Fairy Tales', 'Brothers Grimm (tr. Margaret Hunt)', 1912, 'cocuk'],
    [1952, 'The Yellow Wallpaper', 'Charlotte Perkins Gilman', 1935, 'oyku']
  ].map(([n, title, author, died, cat]) => ({ id: 'pg' + n, title, author, died, lang: 'en', cat, src: { pg: n } })),
  ...AUTO.map(({ pg, title, author, died, cat }) => ({ id: 'pg' + pg, title, author, died, lang: 'en', cat, src: { pg } }))
];

/** Lisans metinleri okuyucuda ve kitap kartında görünür. */
export const LICENSES = {
  izin: { tr: '{from} izniyle yayımlanmıştır.', en: 'Published with permission from {from}.' },
  pd: { tr: 'Kamu malı (telif süresi dolmuş)', en: 'Public domain' },
  quranenc: { tr: 'Kaynak: QuranEnc.com. Metin değiştirilmeden sunulur.', en: 'Source: QuranEnc.com. Presented without changes.' },
  ytc: { tr: 'Yorumsuz Türkçe Çeviri (YTC) © 2023-2025 İsmail Serinken ve eBible.org. CC BY-ND 4.0: metin değiştirilmeden sunulur.',
    en: 'Yorumsuz Türkçe Çeviri (YTC) © 2023-2025 İsmail Serinken and eBible.org. CC BY-ND 4.0: presented unchanged.' }
};

/** Kur'an sûre adları (Türkçe okunuşla). */
export const SURAS = ['Fâtiha', 'Bakara', 'Âl-i İmrân', 'Nisâ', 'Mâide', 'En\'âm', 'A\'râf', 'Enfâl', 'Tevbe', 'Yûnus', 'Hûd', 'Yûsuf', 'Ra\'d',
  'İbrâhîm', 'Hicr', 'Nahl', 'İsrâ', 'Kehf', 'Meryem', 'Tâhâ', 'Enbiyâ', 'Hac', 'Mü\'minûn', 'Nûr', 'Furkân', 'Şuarâ', 'Neml', 'Kasas',
  'Ankebût', 'Rûm', 'Lokmân', 'Secde', 'Ahzâb', 'Sebe\'', 'Fâtır', 'Yâsîn', 'Sâffât', 'Sâd', 'Zümer', 'Mü\'min', 'Fussilet', 'Şûrâ',
  'Zuhruf', 'Duhân', 'Câsiye', 'Ahkâf', 'Muhammed', 'Fetih', 'Hucurât', 'Kâf', 'Zâriyât', 'Tûr', 'Necm', 'Kamer', 'Rahmân', 'Vâkıa',
  'Hadîd', 'Mücâdele', 'Haşr', 'Mümtehine', 'Saf', 'Cuma', 'Münâfikûn', 'Teğâbün', 'Talâk', 'Tahrîm', 'Mülk', 'Kalem', 'Hâkka',
  'Meâric', 'Nûh', 'Cin', 'Müzzemmil', 'Müddessir', 'Kıyâme', 'İnsân', 'Mürselât', 'Nebe\'', 'Nâziât', 'Abese', 'Tekvîr', 'İnfitâr',
  'Mutaffifîn', 'İnşikâk', 'Bürûc', 'Târık', 'A\'lâ', 'Gâşiye', 'Fecr', 'Beled', 'Şems', 'Leyl', 'Duhâ', 'İnşirâh', 'Tîn', 'Alak',
  'Kadr', 'Beyyine', 'Zilzâl', 'Âdiyât', 'Kâria', 'Tekâsür', 'Asr', 'Hümeze', 'Fîl', 'Kureyş', 'Mâûn', 'Kevser', 'Kâfirûn', 'Nasr',
  'Tebbet', 'İhlâs', 'Felak', 'Nâs'];
