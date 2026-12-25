// Android geri tuşu/hareketi ve iPhone'da kenardan kaydırma: şu anki ekranda ne yapmalı? Saf: tests/back.test.js. Uygulaması: src/back.js
/**
 * Sıra: açık pencere → akışta bir önceki sayfa → Bugün → uygulamayı arka plana al (kapatma yok: sayaç ve defter durur).
 * @returns {'pull'|'reader'|'reading'|'sheet'|'introPrev'|'authLogin'|'toIntro'|'toAuth'|'setupPrev'|'today'|'minimize'}
 */
export function backStep({ pull = false, reader, reading = false, sheet, stage, introPage = 0, authMode = 'login', onboarded, guest, accounts, onbStep = 1, tab = 'today' }) {
  if (pull) return 'pull';   // kitap ya da eşya raftan alınıyor (src/pull.js, src/closeup.js): rafa döner
  if (reader) return 'reader';   // gizlilik / koşullar metni, pencerenin de üstünde
  if (reading) return 'reading';   // ücretsiz kitaplıktaki kitap (screens/read.js)
  if (sheet) return 'sheet';
  if (stage === 'intro') return introPage > 0 ? 'introPrev' : 'minimize';
  if (stage === 'auth') return ['forgot', 'reset', 'link'].includes(authMode) ? 'authLogin' : onboarded ? 'minimize' : 'toIntro';
  if (stage === 'setup') return onbStep > 1 ? 'setupPrev' : accounts && guest ? 'toAuth' : 'minimize';
  return tab === 'today' ? 'minimize' : 'today';
}

/* ---------- iPhone: sol kenardan kaydırarak geri (src/back.js watchSwipeBack) ---------- */
/** Dokunuş ekranın en solundan mı başladı? Dar tutulur: ayraç, yatay listeler ve düğmeler etkilenmesin. */
export const EDGE = 24;
/** Sekmeler arasında çalışmaz (iPhone'da sekme değişimi geri sayılmaz); tanıtımın kendi kaydırması var. */
export const swipeable = (step) => !['today', 'minimize', 'introPrev', 'pull'].includes(step);
/** Parmak kalkınca geri dönülsün mü: ekranın üçte biri geçildiyse ya da kısa ama hızlı kaydırıldıysa. */
export const swipeDone = (dx, ms, width) => dx > width / 3 || (dx > 40 && dx / Math.max(1, ms) > 0.5);
