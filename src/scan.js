// Sayfadan alıntı tarama: kamera → metin tanıma (cihaz üstünde, internet gerekmez).
// Ücretsizde ayda 5 tarama, Sayfa+'ta sınırsız (premium.js LIMITS).
//
// Gerekli eklentiler (kurulum README'de):
//   @capacitor/camera                                   → fotoğraf
//   @pantrist/capacitor-plugin-ml-kit-text-recognition  → ML Kit metin tanıma
// NOT: Metin tanıma eklentisinin adı ve API'si cihazda doğrulanmalı (CLAUDE.md "Doğrulanacaklar").
//      Farklı bir eklenti seçilirse yalnızca recognize() fonksiyonu değişir.
import { Camera, plugin } from './native.js';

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
  const cam = Camera();
  const photo = await cam.getPhoto({ resultType: 'base64', source: 'CAMERA', quality: 85, correctOrientation: true });
  if (!photo || !photo.base64String) return null;
  onPhoto();
  // Kamera hatası (izin/iptal) ile metin tanıma hatasını ayır: ekranda farklı mesaj.
  try { return await recognize(photo.base64String); } catch (e) { const err = new Error('ocr'); err.cause = e; throw err; }
}

/** Seçilen satırları birleştirir; satır sonu tirelerini düzeltir ("oku-\nmak" → "okumak"). */
export function joinLines(lines) {
  return lines.reduce((acc, l) => (acc.endsWith('-') ? acc.slice(0, -1) + l : acc ? acc + ' ' + l : l), '').replace(/\s+/g, ' ').trim();
}
