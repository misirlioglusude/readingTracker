// Sayfadan alıntı tarama: fotoğraf (kamera ya da galeri) → metin tanıma (cihaz üstünde, internet gerekmez).
// Kitap barkodu da aynı yoldan: fotoğraf → ISBN (isbnFromPhoto).
// Ücretsizde ayda 5 tarama, Sayfa+'ta sınırsız (premium.js LIMITS).
//
// Gerekli eklentiler (kurulum README'de):
//   @capacitor/camera                                   → fotoğraf
//   @pantrist/capacitor-plugin-ml-kit-text-recognition  → ML Kit metin tanıma
// iOS'ta metin tanıma modeli ios/App/App/LatinOCRResources.bundle'dadır; projede yoksa ilk taramada uygulama çöker (CLAUDE.md "Tarama").
// Farklı bir eklenti seçilirse yalnızca recognize() fonksiyonu değişir.
import { Camera, BarcodeScanner, plugin } from './native.js';
import { t } from './i18n.js';

/** Telefonun kendi "Fotoğraf çek / Galeriden seç" penceresi. Yalnız kamera açmak simülatörde ve kamera izni
 *  olmayınca taramayı tümden kapatıyordu; galeri her zaman bir yol bırakır. */
const photo = (resultType) => Camera().getPhoto({
  resultType, source: 'PROMPT', quality: 85, correctOrientation: true,
  promptLabelHeader: t('photoAsk'), promptLabelPicture: t('photoTake'), promptLabelPhoto: t('photoPick'), promptLabelCancel: t('cancel')
});

export const scanAvailable = () => !!(Camera() && plugin('CapacitorPluginMlKitTextRecognition'));

async function recognize(base64) {
  const ocr = plugin('CapacitorPluginMlKitTextRecognition');
  const r = await ocr.detectText({ base64Image: base64 });
  // Eklenti blok/satır listesi döndürür; satırları düz metne indir.
  const lines = [];
  for (const b of r.blocks || []) for (const l of b.lines || []) if (l.text && l.text.trim()) lines.push(l.text.trim());
  if (!lines.length && r.text) lines.push(...r.text.split(/\n+/).map((s) => s.trim()).filter(Boolean));
  return lines;
}

/** @param onPhoto fotoğraf çekildi, metin tanıma başlıyor (bekleme göstergesi için)
 *  @returns satır listesi; kullanıcı vazgeçerse null */
export async function scanPage(onPhoto = () => {}) {
  const p = await photo('base64');
  if (!p || !p.base64String) return null;
  onPhoto();
  // Kamera hatası (izin/iptal) ile metin tanıma hatasını ayır: ekranda farklı mesaj.
  try { return await recognize(p.base64String); } catch (e) { const err = new Error('ocr'); err.cause = e; throw err; }
}

/** Kitabın arkasındaki barkodun fotoğrafından ISBN. ISBN barkodu EAN-13'tür (978/979 ile başlar).
 *  @returns ISBN; barkod yoksa ''; kullanıcı vazgeçerse null */
export async function isbnFromPhoto() {
  const p = await photo('uri');
  if (!p || !p.path) return null;
  const r = await BarcodeScanner().readBarcodesFromImage({ path: p.path, formats: ['EAN_13'] });
  const codes = ((r && r.barcodes) || []).map((b) => String(b.rawValue || ''));
  return codes.find((c) => /^97[89]\d{10}$/.test(c)) || codes[0] || '';
}

/** Seçilen satırları birleştirir; satır sonu tirelerini düzeltir ("oku-\nmak" → "okumak"). */
export function joinLines(lines) {
  return lines.reduce((acc, l) => (acc.endsWith('-') ? acc.slice(0, -1) + l : acc ? acc + ' ' + l : l), '').replace(/\s+/g, ' ').trim();
}
