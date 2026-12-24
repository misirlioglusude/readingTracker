# ChefLab tasarım rehberi

ChefLab 1.1.0 arayüzünün başka bir projede yeniden kurulabilmesi için çıkarılmış notlar. Değerler koddan alındı (24 Aralık 2026). Bu dosya tek başına yeterlidir: yeni projeye kopyalayıp oradaki geliştiriciye veya Claude'a verebilirsin.

**İçindekiler:** [1. Tasarımın özü](#1-tasarımın-özü) · [2. Renkler](#2-renkler) · [3. Tipografi](#3-tipografi) · [4. Boşluk, köşe, gölge](#4-boşluk-köşe-gölge) · [5. Bileşenler](#5-bileşenler) · [6. Ekran düzenleri](#6-ekran-düzenleri) · [7. Hareket](#7-hareket) · [8. Görseller](#8-görseller) · [9. Web uyarlaması](#9-web-uyarlaması) · [10. Kopyalanacak kod](#10-kopyalanacak-kod) · [11. Taşırken düzeltilecekler](#11-taşırken-düzeltilecekler) · [12. Yeni projeye geçiş](#12-yeni-projeye-geçiş)

---

## 1. Tasarımın özü

Görünümü asıl oluşturan yedi karar:

1. **Sakin zemin, cesur kartlar.** Sayfa sıcak kırık beyazdır (`#fbf7f2`). Doygun renk yalnızca içerik kartlarında ve hero alanında kullanılır.
2. **Rengi içerik belirler.** Her yemeğin dört renkli bir paleti vardır: zemin, yazı, vurgu, vurgu üstü yazı. Hero, buton, bildirim düğmesi ve sayfa noktaları o paletten boyanır.
3. **Marka turuncusu eylem rengidir.** `#F97316` ana buton, açık sekme, gönder düğmesi ve seçili durum içindir. Büyük yüzey boyamaz (istisna: tanıtım sitesinin kapanış bölümü).
4. **Nötrler gri değil, kahve tonlu.** Siyah `#1c1714`, ikincil metin `#7b6e65`, kenarlık `#efe4d9`, koyu tema zemini `#17110d`. Gölge bile kahverengidir (`#3a1d08`).
5. **Çok kalın, sıkı başlık; yumuşak gövde.** Inter ExtraBold (-%3 harf aralığı) ile Nunito Sans.
6. **Her şey yuvarlak.** Kartlar 24-32, etiket ve butonlar tam hap, ikon düğmeleri tam daire.
7. **Görsel zemine karışır.** Yemek fotoğrafının çerçevesi yoktur; kartın rengine geçişle erir ve havada süzülüyor gibi görünür.

---

## 2. Renkler

### 2.1 Marka

| Ad | Değer | Kullanım |
|---|---|---|
| `primary` | `#F97316` | Ana buton, açık sekme, adım numarası, okunmadı noktası |
| `orange600` | `#ea580c` | Koyu temada buton geçişinin sonu, silme ikonu |
| `orange400` | `#fb923c` | Koyu temada turuncu metin, link ve odak rengi |
| `orangeText` | `#b84f06` | Açık temada turuncu **metin** (`primary` metin için fazla açık) |
| `primaryDark` | `#C2410C` | Form hata metni |
| `orangeSoft` | `#fff0e3` | Kredi etiketi ve ipucu kutusu zemini, açık |
| `orangeSoftDark` | `rgba(249,115,22,0.18)` | Aynısı, koyu |

### 2.2 Nötrler: açık ve koyu tema eşleri

| Rol | Açık | Koyu |
|---|---|---|
| Sayfa zemini | `#fbf7f2` | `#17110d` |
| Kart / yüzey | `#ffffff` | `#261c15` |
| Büyük form kartı | `#fffdfa` | `#261c15` |
| Yüzen menü | `#ffffff` | `#2f241c` |
| Seçilmemiş etiket, pasif buton | `#f5ece3` | `#2f241c` |
| Input zemini | `#fbf5ee` (odakta `#ffffff`) | `rgba(255,240,225,0.07)` |
| Ana metin | `#1c1714` | `#fbf3ea` |
| Form etiketi | `#4a3f38` | `#b5a598` |
| İkincil metin, pasif ikon | `#7b6e65` | `#b5a598` |
| Placeholder | `#a3968c` | `#8c7d71` |
| Kart kenarlığı | `#efe4d9` | `rgba(255,240,225,0.09)` |
| Input ve etiket kenarlığı | `#ecdfd3` | `rgba(255,240,225,0.09)` |
| Odak kenarlığı | `rgba(249,115,22,0.3)` | `#fb923c` |
| Seçili segment (zemin / yazı) | `#1c1714` / `#ffffff` | `#fbf3ea` / `#1c1714` |

Koyu temada yüzeyler yükseldikçe açılır: `#17110d` → `#261c15` → `#2f241c`. Seçili segment ters döner; turuncu değildir.

### 2.3 İçerik paletleri

Tasarımın en ayırt edici parçası. Dört rol birlikte kullanılır, tek tek karıştırılmaz.

| Palet | `background` | `main` (yazı) | `accent` (buton) | `onAccent` | Örnek |
|---|---|---|---|---|---|
| red | `#e2402d` | `#fff1dc` | `#3b0604` | `#fff1dc` | Burger |
| mustard | `#dba71f` | `#3f2000` | `#4a2600` | `#fff6de` | Kulüp sandviç |
| saffron | `#e9b434` | `#4a2600` | `#4a2600` | `#fff6de` | Karnıyarık |
| navy | `#12263b` | `#fff1dc` | `#ff5a3c` | `#0a1428` | Ramen |
| green | `#1e7553` | `#fff6de` | `#ffd23f` | `#063d28` | Kumpir |
| pink | `#ee859f` | `#4d0826` | `#6b0f3a` | `#fff7f0` | Pankek |
| cream | `#efdcc2` | `#3b1d10` | `#a3461f` | `#fff6e8` | Tiramisu |
| teal | `#2f7075` | `#fff6e4` | `#ffb23e` | `#083b40` | Mercimek çorbası |

**Paletin mantığı** (yeni renk eklerken):

- Koyu veya doygun zeminde yazı saf beyaz değil, krem tonudur.
- Açık zeminde yazı siyah değil, zeminin ailesinden çok koyu bir tondur: pembede bordo, sarıda kahve.
- Vurgu ya zeminin çok koyu hali (red, pink) ya da parlak karşıtıdır (navy üstünde mercan, green üstünde sarı).
- İkincil yazı için yeni renk eklenmez; `main` rengi %78-92 opaklıkla kullanılır.
- Yan yana duran kartlar farklı paletlerden seçilir.

**Renkli zemin üstünde ikon düğmesi:** zemin `main` + `2e` (yaklaşık %18 opak), ikon `main`.

**Durum çubuğu:** parlaklık `(R×299 + G×587 + B×114) / 1000`. 165'in üstündeyse koyu, değilse açık ikon. Sınırın üstünde kalanlar mustard, saffron, pink ve cream.

**Besin kutuları:** protein red, karbonhidrat saffron, yağ teal.

### 2.4 Durum renkleri

| Rol | Açık | Koyu |
|---|---|---|
| Başarı | `#4ADE80`, zemin `#ecfdf5` | `#4ADE80`, zemin `#052e16` |
| Tehlike metni | `#DC2626` | `#FCA5A5` |
| Tehlike zemini / kenarlığı | `#FEF2F2` / `#FECACA` | `#3F1D1D` / `#7F1D1D` |
| Beğen / geç | `#22C55E` / `#EF4444` | aynı |
| Kaydırırken renk örtüsü | beğen ve geç rengi, %30 | aynı |

### 2.5 Örtüler ve gölge

| Ad | Değer | Kullanım |
|---|---|---|
| `imageScrim` | `rgba(20,10,4,0.72)` | Fotoğraf altı yazı geçişinin koyu ucu |
| `imageScrimClear` | `rgba(20,10,4,0)` | Aynı geçişin saydam ucu |
| `onImageMuted` | `rgba(255,255,255,0.78)` | Fotoğraf üstünde ikincil yazı |
| Pencere arkası | `rgba(0,0,0,0.4)` - `rgba(0,0,0,0.45)` | Pencere ve alttan açılan panel |
| `shadowBlack` | `#3a1d08` | Bütün nötr gölgeler |
| `shadowPrimary` | `#f97316` | Turuncu butonun kendi rengindeki gölgesi |

---

## 3. Tipografi

### 3.1 Fontlar

| Font | Dosya | Nerede |
|---|---|---|
| Inter ExtraBold (800) | `Inter-ExtraBold.ttf` | 20 px ve üstü kalın yazılar |
| Nunito Sans Black (900) | `NunitoSans-Black.ttf` | 20 px altı kalın yazılar: buton, etiket, rakam |
| Nunito Sans SemiBold (600) | `NunitoSans-SemiBold.ttf` | Diğer bütün metinler |
| Cairo Black / SemiBold | `Cairo-*.ttf` | Arapça |

Dosyalar `frontend/assets/fonts/` içinde. Hepsi SIL Open Font License; kopyalarken `OFL-*.txt` dosyalarını da al.

**Kural:** ağırlık 700 ve üstü, boyut 20 ve üstüyse Inter; ağırlık 700 ve üstü ama daha küçükse Nunito Black; geri kalanı Nunito SemiBold. Yani 400, 500 ve 600 aynı görünür; normal kalınlıkta metin yoktur. Bu, tasarımın dolgun havasının ana nedenlerinden biridir.

- Başlık harf aralığı: `fontSize × -0.03`.
- Her dosya tek ağırlıktır. React Native'de `fontWeight: 'normal'` verilir, yoksa sistem üstüne sahte kalınlık ekler.
- Arapçada satır yüksekliği en az `fontSize × 1.6`, harf aralığı 0.

### 3.2 Boyutlar

| Rol | Boyut / satır | Ağırlık |
|---|---|---|
| Tanıtım ve giriş başlığı | 42 / 45-46 | 800 |
| Bekleme ekranı başlığı | 38 / 42 | 800 |
| Ana sayfa hero başlığı | en çok 38, satır ×1.1 | 800 |
| Sayfa başlığı | 32 / 35-40 | 700-800 |
| Bölüm başlığı (ana sayfa) | 26 / 32 | 800 |
| Bölüm başlığı (detay) | 24 / 30 | 800 |
| Alt bölüm, sayısal değer | 22 / 27-28 | 800 |
| Kart başlığı | en çok 18-25, satır ×1.1 | 800 |
| Prompt metni | 17 / 24 | 400 |
| Gövde | 16 / 24 | 400 |
| Buton | 14-16 | 800 |
| Etiket (chip) | 14 | 700-800 |
| Yardımcı metin | 13 / 18 | 400-600 |
| Kart alt bilgisi | 12 | 700 |
| En küçük etiket | 11 | 400 |

### 3.3 Başlığı kutuya sığdırma

Renkli kart başlıkları sabit boyutlu değildir. En uzun kelime genişliğe sığana kadar küçülür, böylece kelime ortadan bölünmez. Kod: [10.4](#104-başlık-sığdırma).

---

## 4. Boşluk, köşe, gölge

### 4.1 Boşluk

- **Sayfa yan boşluğu:** 20. Renkli tam ekranlarda 22-26.
- **Bölümler arası:** 34. **Başlık ile içerik arası:** 14.
- **Kartlar arası:** 10-12. **Etiketler arası:** 8. **İkon ile yazı arası:** 5-8.
- **Kart iç boşluğu:** 14 (küçük), 18 (liste), 22 (hero), 24 (form).
- **En sık kullanılan aralıklar:** 6, 8, 10, 12, 14, 16. Kesin bir 4 veya 8 px ızgarası yoktur.
- **Alt boşluk:** menü yüksekliği (62) + güvenli alan (en az 8) + 24.

### 4.2 Köşe yarıçapı

| Değer | Nerede |
|---|---|
| 999 | Etiket, hap buton |
| Boyutun yarısı | İkon düğmeleri, menü |
| 40 | Giriş ekranı renkli alanının alt köşeleri, web'de kayan sayfa |
| 34 | Hero üstüne binen sayfa, yüzen işlem çubuğu |
| 32 | Form kartı, tarif görselinin alt köşeleri |
| 30 | Sayfa içi hero kartı, keşfet kartı |
| 28 | Form butonu, pencere, profil bilgi kartı |
| 26 | Prompt kutusu, kısayol ve durum kartı |
| 24 | **Varsayılan:** tarif karosu, liste kartı, alt panel |
| 18-20 | Input, bilgi kutusu, besin kutusu |

Kural: yüzey büyüdükçe yarıçap büyür.

### 4.3 Gölge

Gölgeler geniş, düşük opaklıklı ve kahverengidir. Kartların çoğu gölgesizdir; ayrımı renk veya 1 px kenarlık sağlar.

| Öğe | y | Opaklık | Yayılma | Android |
|---|---|---|---|---|
| Yüzen menü | 10 | 0.16 | 24 | 12 |
| Tarif işlem çubuğu | 10 | 0.18 | 24 | 12 |
| Prompt kutusu | 10 | 0.07 | 22 | 4 |
| Form kartı | 10 | 0.05 | 25 | 8 |
| Profil bilgi kartı | 4 | 0.05 | 10 | 2 |
| Keşfet kartı | 8 | 0.28 | 18 | 12 |
| Yuvarlak eylem düğmesi | 4 | 0.18 | 8 | 6 |
| Turuncu buton (`#f97316`) | 4 | 0.25 | 12 | 6 |

---

## 5. Bileşenler

Yollar `frontend/` dizinine göredir.

### Yüzen menü: `components/ui/glass-tab-bar.tsx`
- Yükseklik 62, en çok 430 geniş, yanlardan 20, iç boşluk 7, ince kenarlık (hairline).
- Açık sekme turuncu haptır: ikon + yazı, `flex: 1.9`. Diğerleri yalnızca ikon, `flex: 1`.
- Sekme yüksekliği 48, ikon 24. Geçiş 220 ms.
- Dosya adında "glass" geçse de menü **opaktır**, bulanıklık yoktur.

### Prompt kutusu: `components/create-image/PromptBox.tsx`
- Köşe 26, iç boşluk 14, 1 px kenarlık, yumuşak gölge.
- Üstte metin alanı; altta solda kredi etiketi, sağda gönder düğmesi.
- Küçük halinde 44 px daire ve yukarı ok. Büyük halinde 48 px yüksek hap: yazı + ok.
- Metin boşken düğme turuncu değil, bej olur.

### Butonlar

| Tür | Görünüm |
|---|---|
| Form ana butonu (`components/ui/Button.tsx`) | En az 56 yüksek, köşe 28, beyaz 16/800 yazı, turuncu gölge. Koyu temada `#F97316` → `#ea580c` yatay geçiş |
| Renkli zemindeki buton | Hap, `accent` zemin, `onAccent` yazı, sağda ok. İç boşluk 17×12, tanıtımda 24×17 |
| İkon düğmesi | 42-44 daire. Nötr zeminde yüzey rengi + 1 px kenarlık |
| İkincil | Saydam zemin, 1 px kenarlık, 54 yüksek, köşe 27 |
| Yazı linki | 14-15, 700-800, `orangeText` (koyuda `orange400`) |
| Google / Apple | 52 yüksek, köşe 16, solda 32 px daire içinde logo, yazı ortada |

### Etiket ve segment
- Hap, 14 px yazı, dikey iç boşluk 10, yatay 14-16.
- **Öneri:** beyaz zemin + kenarlık. **Segment:** seçili koyu mürekkep, diğerleri bej. **Tekli seçim listesi:** seçili turuncu.

### Tarif karosu: `components/recipe/RecipeTile.tsx`
- Zemin paletin rengi, köşe 24. Yemek sağ üstte, karonun en çok %66'sı genişlikte.
- Başlık sol altta (14 px içeride), en çok 21 px ve 3 satır. Altında 12 px zaman bilgisi.
- Altta karo yüksekliğinin %46'sı kadar, kart rengine geçiş.
- Ana sayfada 168×244. Izgarada iki sütun, yükseklik genişliğin 1.62 ve 1.34 katı olarak dönüşümlü; bu, kademeli düzeni verir.
- Seçim modunda 3 px turuncu kenarlık ve 26 px onay dairesi.

### Öğün karoları: `components/home/MealIdeas.tsx`
Solda 262 yüksek bir büyük karo, sağda alt alta 126 yüksek iki küçük karo, aralık 10. Başlık sol üstte, görsel sağda. Saate göre doğru öğün seçili gelir.

### Input: `components/ui/Input.tsx`
52 yüksek, köşe 18, yatay iç boşluk 16, solda 20 px ikon. Etiket üstte 14/700. Odakta zemin beyazlaşır, kenarlık ve ikon turuncuya döner. Hata altta 12/600.

### Liste kartı ve bilgi kutuları: `components/ui/recipe-details.tsx`
- Liste kartı: köşe 24, yatay iç boşluk 18, satırlar arasında 1 px çizgi, satır iç boşluğu 13. Solda emoji, sağda kalın miktar.
- Bilgi kutusu: köşe 18, turuncu 17 px ikon, 11 px etiket, 15/800 değer.
- Besin kutusu: köşe 20, palet renginde zemin, 22/800 değer.
- Adım kartı: solda 32 px turuncu rakam, yanında 17/800 başlık ve 16/24 metin.
- İpucu kutusu: `orangeSoft` zemin, kenarlıksız.

### Yüzen işlem çubuğu: `components/recipe/RecipeScreen.tsx`
Ekranın altında hap biçiminde: solda esneyen turuncu ana eylem (50 yüksek), sağda 50 px bej daire düğmeler. İç boşluk 8, köşe 34. Menüyle aynı aileden görünür.

### Alttan açılan panel ve pencere
Panel: üst köşeler 24, yatay iç boşluk 20, 40×4 tutamak. Pencere: köşe 28, 1 px kenarlık, yanlardan 24 boşluk.

### Boş, yükleniyor ve hata durumu
Aynı kart kullanılır: köşe 26, dikey boşluk 28, ortalı. Boşta 56 px daire içinde ikon, 16/700 başlık, 14/20 açıklama. Hatada turuncu hap "Tekrar dene".

### İkonlar
Ionicons. Menüde iOS'ta SF Symbols, Android'de Material Icons. Pasif eylemler çizgili (`bookmark-outline`), etkin olanlar dolu (`bookmark`). Boyutlar: 14-17 satır içi, 19-22 düğme, 24 menü.

---

## 6. Ekran düzenleri

**Ana sayfa:** tam genişlikte renkli hero → sayfa 34 px yukarı binerek başlar → soru başlığı ve prompt kutusu → yatay öneri etiketleri → öğün karoları → yatay tarif şeridi. Sayfa aşağı çekilince üstte hero rengi devam eder, beyazlık görünmez.

**Hero:** yazı solda, genişliğin %47'si: üst satır, büyük başlık, bilgi, hap buton. Yemek sağda, genişliğin %56'sı (en çok 300). Yatay kaydırılır; geçerli nokta 22×7, diğerleri 7×7 ve %40 opak.

**Tanıtım:** her adım tam ekran tek renk. Yemek sağ üstte, 42 px başlık sol altta, altta noktalar ve hap buton.

**Oluştur:** 216 yüksek yeşil hero kartı → büyük prompt kutusu → kendi içinde kayan öneri kutusu. Son satır bilerek yarım görünür, listenin kaydığı anlaşılsın diye.

**Bekleme:** tam ekran renk 3,6 saniyede bir değişir, yeni yemek aşağıdan gelir. Sol altta başlık ve aşama hapı.

**Tarif:** kart görseli kenardan kenara, alt köşeler 32. Üst çubuk saydam başlar, kaydırınca kart rengine dolar. Altında yazılı tarif, en altta yüzen işlem çubuğu.

**Giriş:** üstte alt köşeleri 40 olan kırmızı alan ve burger; form kartı bu alanın üstüne biner.

**Keşfet:** üst üste kartlar, en çok 4. Altta 64 px geç ve beğen, ortada 46 px bildir düğmesi.

**Profil:** 230 yüksek renkli hero kartı → yan yana iki renkli kısayol (128 yüksek) → beyaz ayar kartı.

---

## 7. Hareket

Kısa, yaylı ve az. Sürekli hareket eden tek şey hero'da süzülen yemektir.

| An | Ayar |
|---|---|
| Karoya basma | Opaklık 0.88, ölçek 0.98 |
| Düğmeye basma | Opaklık 0.85, ölçek 0.97 |
| Keşfet düğmesi | Basınca 0.86 (`damping 12, stiffness 320`), bırakınca 1 (`9, 260`) |
| Menü geçişi | 220 ms |
| Hero yazısı girişi | 60 ms gecikme, 18 px aşağıdan, yay `damping 16, stiffness 120` |
| Hero yemeği süzülme | 16 px, 2600 ms, sinüs, gidip gelir |
| Bekleme ekranı renk geçişi | 500 ms, yemek yayı `damping 18, stiffness 90` |
| Tarif içeriği girişi | 150 ms gecikme, 350 ms, aşağıdan |
| Kart geri dönüşü | Yay `damping 18, stiffness 220, mass 0.9` |
| Kart uçuşu | 320 ms, en çok 9° dönüş |
| Görsel yüklenmesi | 200-250 ms belirme |

- Hero, tanıtım ve kart kaydırmada hafif titreşim verilir.
- Hero süzülmesi "hareketi azalt" ayarı açıksa çalışmaz; web'de bu ayarda bütün geçişler kapanır.

---

## 8. Görseller

Tasarımın yarısı fotoğraftır. Aynı etki için görseller şu kurala uymalı:

- Katmanlar havada, tek dikey dizi halinde, aralarında boşluk olacak şekilde durur.
- Dizi karenin **sağ yarısında**; sol yarı düz ve boştur.
- Zemin düz tek renk ve kartın `background` rengiyle aynı aileden.
- Göz hizası, yumuşak stüdyo ışığı, birkaç kırıntı ve damla. Yazı, logo, çerçeve yok.

**Üretim prompt'u** (`backend/src/utils/recipe-card-design.ts` içinden; köşeli parantezleri doldur):

```text
Exploded-view levitating [ÜRÜN], every layer floating separately in mid-air in one perfect vertical stack with clear empty gaps between layers. From top to bottom exactly: [KATMANLAR]. Frozen motion, a few tiny crumbs and droplets flying. Straight-on eye-level view. Plain flat seamless [RENK] background with soft studio light. The stack is narrow, fully visible and positioned in the RIGHT half of the frame, the LEFT half is completely empty flat background. Ultra detailed commercial advertising food photography. Vertical 4:5 portrait frame. Absolutely no text, no letters, no numbers, no logos, no watermark, no border.
```

Prompt'taki renk adları: `vivid tomato-red`, `vivid mustard yellow`, `deep midnight blue`, `rich emerald green`, `hot pink`, `warm light beige cream`, `deep teal turquoise`.

**Zemine karıştırma** (`components/recipe/FoodArt.tsx`): görsel kutunun iki katı genişlikte çizilip sağa yaslanır, yani yalnızca sağ yarısı görünür. Solda %26 genişlikte, altta %12 yükseklikte kart rengine geçiş vardır.

**Önemli:** üretilen fotoğrafın zemini istenen renkle birebir çıkmaz. ChefLab arka plan rengini görselin kendisinden okur (üst kenarda, genişliğin %46'sında 24×24 px'lik alanın ortalaması) ve kartı o renge boyar. Sabit renk kullanırsan ek yeri görünür.

---

## 9. Web uyarlaması

Kaynak: `backend/public/site/styles.css`. Aynı dil, şu farklarla:

- Başlık harf aralığı `-0.035em`, satır 1.06. `h1` `clamp(2.6rem, 6.4vw, 5rem)`, `h2` `clamp(2rem, 4.4vw, 3.25rem)`.
- Gövde `600 17px/1.55` Nunito Sans. İkincil metin biraz daha koyu: `#6f6259`.
- İçerik en çok 1200 px, yanlardan 20.
- Hero ekran yüksekliğinde (en çok 860), renk 0,5 saniyede değişir. Altındaki sayfa 40 px yarıçapla üstüne biner.
- Karolar 32 yarıçap (mobilde 26), ana buton 58 yüksek hap; üzerine gelince 2 px yükselir.
- Görsel zemine `mask-image` ile karışır, renk geçişi gerekmez.
- Klavye odağı: 3 px turuncu çerçeve, 3 px boşluk; renkli alanda yazı renginde.
- Tema `prefers-color-scheme` ile değişir. Palet zeminleri web görsellerine göre biraz farklıdır (ör. burger `#d93826`, ramen `#0f1f32`).

---

## 10. Kopyalanacak kod

Adlar sadeleştirildi, değerler aynıdır.

### 10.1 TypeScript

```ts
export const light = {
  bg: '#fbf7f2', surface: '#ffffff', formCard: '#fffdfa', floating: '#ffffff', chip: '#f5ece3',
  input: '#fbf5ee', inputFocus: '#ffffff',
  text: '#1c1714', textLabel: '#4a3f38', textMuted: '#7b6e65', placeholder: '#a3968c',
  border: '#efe4d9', borderInput: '#ecdfd3', focus: 'rgba(249,115,22,0.3)',
  primary: '#F97316', primaryEnd: '#F97316', primaryText: '#b84f06', primarySoft: '#fff0e3',
  selected: '#1c1714', onSelected: '#ffffff',
  danger: '#DC2626', dangerBg: '#FEF2F2', dangerBorder: '#FECACA',
  success: '#4ADE80', successBg: '#ecfdf5',
};

export const dark: typeof light = {
  bg: '#17110d', surface: '#261c15', formCard: '#261c15', floating: '#2f241c', chip: '#2f241c',
  input: 'rgba(255,240,225,0.07)', inputFocus: 'rgba(255,240,225,0.07)',
  text: '#fbf3ea', textLabel: '#b5a598', textMuted: '#b5a598', placeholder: '#8c7d71',
  border: 'rgba(255,240,225,0.09)', borderInput: 'rgba(255,240,225,0.09)', focus: '#fb923c',
  primary: '#F97316', primaryEnd: '#ea580c', primaryText: '#fb923c', primarySoft: 'rgba(249,115,22,0.18)',
  selected: '#fbf3ea', onSelected: '#1c1714',
  danger: '#FCA5A5', dangerBg: '#3F1D1D', dangerBorder: '#7F1D1D',
  success: '#4ADE80', successBg: '#052e16',
};

export type Palette = { background: string; main: string; accent: string; onAccent: string };

export const palettes = {
  red: { background: '#e2402d', main: '#fff1dc', accent: '#3b0604', onAccent: '#fff1dc' },
  mustard: { background: '#dba71f', main: '#3f2000', accent: '#4a2600', onAccent: '#fff6de' },
  saffron: { background: '#e9b434', main: '#4a2600', accent: '#4a2600', onAccent: '#fff6de' },
  navy: { background: '#12263b', main: '#fff1dc', accent: '#ff5a3c', onAccent: '#0a1428' },
  green: { background: '#1e7553', main: '#fff6de', accent: '#ffd23f', onAccent: '#063d28' },
  pink: { background: '#ee859f', main: '#4d0826', accent: '#6b0f3a', onAccent: '#fff7f0' },
  cream: { background: '#efdcc2', main: '#3b1d10', accent: '#a3461f', onAccent: '#fff6e8' },
  teal: { background: '#2f7075', main: '#fff6e4', accent: '#ffb23e', onAccent: '#083b40' },
} satisfies Record<string, Palette>;

export const radius = { field: 18, tile: 24, box: 26, button: 28, hero: 30, card: 32, sheet: 34, pill: 999 };
export const space = { xs: 6, sm: 8, md: 10, lg: 12, xl: 14, page: 20, section: 34 };

export const shadow = {
  floating: { shadowColor: '#3a1d08', shadowOffset: { width: 0, height: 10 }, shadowOpacity: 0.16, shadowRadius: 24, elevation: 12 },
  box: { shadowColor: '#3a1d08', shadowOffset: { width: 0, height: 10 }, shadowOpacity: 0.07, shadowRadius: 22, elevation: 4 },
  primary: { shadowColor: '#f97316', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.25, shadowRadius: 12, elevation: 6 },
};
```

### 10.2 CSS

```css
:root {
  color-scheme: light dark;
  --bg: #fbf7f2; --surface: #fff; --chip: #f5ece3; --input: #fbf5ee;
  --text: #1c1714; --muted: #7b6e65; --border: #efe4d9;
  --primary: #f97316; --primary-text: #b84f06; --primary-soft: #fff0e3;
  --selected: #1c1714; --on-selected: #fff;
  --radius-field: 18px; --radius-tile: 24px; --radius-card: 32px; --radius-pill: 999px;
  --shadow-floating: 0 10px 24px rgba(58, 29, 8, 0.16);
  --shadow-box: 0 10px 22px rgba(58, 29, 8, 0.07);
  --display: 'Inter', system-ui, sans-serif;
  --body: 'Nunito Sans', system-ui, sans-serif;
}
@media (prefers-color-scheme: dark) {
  :root {
    --bg: #17110d; --surface: #261c15; --chip: #2f241c; --input: rgba(255, 240, 225, 0.07);
    --text: #fbf3ea; --muted: #b5a598; --border: rgba(255, 240, 225, 0.09);
    --primary-text: #fb923c; --primary-soft: rgba(249, 115, 22, 0.18);
    --selected: #fbf3ea; --on-selected: #1c1714;
  }
}

.red     { --card: #e2402d; --main: #fff1dc; --accent: #3b0604; --on-accent: #fff1dc; }
.mustard { --card: #dba71f; --main: #3f2000; --accent: #4a2600; --on-accent: #fff6de; }
.saffron { --card: #e9b434; --main: #4a2600; --accent: #4a2600; --on-accent: #fff6de; }
.navy    { --card: #12263b; --main: #fff1dc; --accent: #ff5a3c; --on-accent: #0a1428; }
.green   { --card: #1e7553; --main: #fff6de; --accent: #ffd23f; --on-accent: #063d28; }
.pink    { --card: #ee859f; --main: #4d0826; --accent: #6b0f3a; --on-accent: #fff7f0; }
.cream   { --card: #efdcc2; --main: #3b1d10; --accent: #a3461f; --on-accent: #fff6e8; }
.teal    { --card: #2f7075; --main: #fff6e4; --accent: #ffb23e; --on-accent: #083b40; }

body { margin: 0; background: var(--bg); color: var(--text); font: 600 17px/1.55 var(--body); }
h1, h2, h3 { font-family: var(--display); font-weight: 800; letter-spacing: -0.035em; line-height: 1.06; text-wrap: balance; }
.tile { background: var(--card); color: var(--main); border-radius: var(--radius-tile); overflow: hidden; }
.tile .btn { background: var(--accent); color: var(--on-accent); border-radius: var(--radius-pill); font-weight: 900; }
```

Web fontları:

```html
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@800&amp;family=Nunito+Sans:wght@600;900&amp;display=swap" rel="stylesheet">
```

### 10.3 Font seçimi (React Native)

```ts
function brandFont(fontSize = 14, fontWeight = 400) {
  if (fontWeight >= 700 && fontSize >= 20) {
    return { fontFamily: 'Inter-ExtraBold', fontWeight: 'normal', letterSpacing: fontSize * -0.03 } as const;
  }
  return { fontFamily: fontWeight >= 700 ? 'NunitoSans-Black' : 'NunitoSans-SemiBold', fontWeight: 'normal' } as const;
}
```

Arapça destekli tam hali: `components/ui/app-text.tsx`.

### 10.4 Başlık sığdırma

```ts
export function fitHeading(title: string, width: number, maxSize: number) {
  const longest = Math.max(1, ...title.split(/\s+/).map((w) => w.length + (w.match(/[mw]/gi)?.length ?? 0) / 2));
  const fontSize = Math.max(12, Math.floor(Math.min(maxSize, width / (longest * 0.62))));
  return { fontSize, lineHeight: Math.round(fontSize * 1.1), letterSpacing: fontSize * -0.03 };
}
```

### 10.5 Zemin açık mı?

```ts
export function isLightColor(hex: string) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  return (r * 299 + g * 587 + b * 114) / 1000 > 165;
}
```

---

## 11. Taşırken düzeltilecekler

Mevcut kodda olan ama yeni projeye aynen taşınmaması gerekenler.

**Kontrast.** Normal metin için WCAG AA sınırı 4.5, büyük ve kalın metin için 3.

| Çift | Oran | Öneri |
|---|---|---|
| Beyaz yazı / `#F97316` | 2.80 | En zayıf nokta: ana butonlar. Yazıyı `#1c1714` yap (6.34); sitenin kapanış bölümü bunu zaten kullanıyor. Beyaz kalacaksa daha koyu bir turuncu seç |
| Placeholder `#a3968c` / beyaz | 2.88 | `#7b6e65` kullan |
| red: `main` / `background` | 3.77 | Yalnızca büyük başlıkta kullan |
| `#7b6e65` / `#f5ece3` (pasif segment) | 4.22 | `#6f6259` kullan |

Diğer yedi palette yazı ile zemin oranı 5.2 ve üstüdür; vurgu üstü yazı sekiz palette de 5.6'yı geçer. Açık temada ikincil metin / zemin 4.62, `orangeText` / zemin 4.73'tür; ikisi de sınırı az farkla geçer.

**Eski kalıntılar.** Bunları kopyalama:

- `constants/theme.ts`: Expo şablonunun mavi (`#0a7ea4`) renkleri.
- `constants/fonts.ts`: ekranlar bu ölçeği kullanmıyor; gerçek boyutlar bölüm 3.2'de.
- `constants/colors.ts` içindeki cam etiket (`chipGlass*`), mor geçişli (`createGradient*`) ve `circleSlate*` renkleri: önceki tasarımdan. Çoğu hiç kullanılmıyor.
- `components/explore/SwipeCard.tsx` ve `LikeNopeOverlay.tsx` içindeki sabit yazılmış renkler.

**Tutarsızlıklar.** Bazı ekranlar yeni dile tam geçmemiş: abonelik ekranında 10-12 yarıçaplı düğmeler, keşfetin boş durumunda 14, reklam panelinde 16 yarıçaplı butonlar var. Yeni projede hepsini hap yap. Aynı renge birden çok ad verilmesi de (`text900`, `ink`, `createTextPrimaryLight`) bölüm 10.1'deki sade listeyle çözülür.

---

## 12. Yeni projeye geçiş

1. Bölüm 10'daki renkleri, yarıçapları ve gölgeleri ekle.
2. Üç Latin font dosyasını ve lisanslarını kopyala; tek bir `Text` bileşeni üzerinden kullan.
3. Önce şu dördünü yap: sayfa zemini, renkli karo, hap buton, yüzen menü. Görünümün çoğu bunlardan gelir.
4. Paletleri kendi içeriğine bağla. Yemek yerine kategori, proje veya ürün olabilir; aynı öğe her zaman aynı rengi almalı.
5. Görselleri bölüm 8'deki kurala göre üret. Görselin yoksa renkli karoyu yalnızca büyük başlıkla kullan; fotoğrafı rastgele stok görselle doldurma.
6. Marka rengini değiştireceksen yalnızca turuncu ailesini değiştir (`primary`, `primaryEnd`, `primaryText`, `primarySoft`, `focus`). Nötrleri de yeni rengin tonuna hafifçe kaydır; soğuk gri kullanırsan sıcaklık kaybolur.

**Kontrol listesi:** Sayfa zemini sakin mi? Yan yana kartlar farklı renkte mi? Bir ekranda tek ana turuncu eylem mi var? Başlıklar sıkı ve kalın mı? Gölgeler kahverengi ve hafif mi? Koyu temada da denendi mi?
