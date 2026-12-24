// Android geri tuşu/hareketi: şu anki ekranda ne yapmalı? Saf: tests/back.test.js. Uygulaması: src/back.js
/**
 * Sıra: açık pencere → akışta bir önceki sayfa → Bugün → uygulamayı arka plana al (kapatma yok: sayaç ve defter durur).
 * @returns {'reader'|'reading'|'sheet'|'introPrev'|'authLogin'|'toIntro'|'toAuth'|'setupPrev'|'today'|'minimize'}
 */
export function backStep({ reader, reading = false, sheet, stage, introPage = 0, authMode = 'login', onboarded, guest, accounts, onbStep = 1, tab = 'today' }) {
  if (reader) return 'reader';   // gizlilik / koşullar metni, pencerenin de üstünde
  if (reading) return 'reading';   // ücretsiz kitaplıktaki kitap (screens/read.js)
  if (sheet) return 'sheet';
  if (stage === 'intro') return introPage > 0 ? 'introPrev' : 'minimize';
  if (stage === 'auth') return ['forgot', 'reset', 'link'].includes(authMode) ? 'authLogin' : onboarded ? 'minimize' : 'toIntro';
  if (stage === 'setup') return onbStep > 1 ? 'setupPrev' : accounts && guest ? 'toAuth' : 'minimize';
  return tab === 'today' ? 'minimize' : 'today';
}
