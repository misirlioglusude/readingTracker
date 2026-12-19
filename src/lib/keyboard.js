// Ekran klavyesinin sayfanın altını kaç piksel örttüğü. Saf fonksiyon: testleri tests/keyboard.test.js
// iOS'ta klavye sayfayı küçültmez, yalnız görünen alanı (visualViewport) küçültür: altta sabit duran pencere arkada kalır.

/** @param {number} pageHeight window.innerHeight  @param {{height:number, offsetTop:number, scale:number}} vv visualViewport */
export function keyboardInset(pageHeight, vv) {
  if (!vv || vv.scale > 1.01) return 0;   // parmakla yakınlaştırma klavye değildir
  const hidden = Math.round(pageHeight - vv.height - vv.offsetTop);
  return hidden > 60 ? hidden : 0;        // küçük farklar (adres çubuğu vb.) pencereyi oynatmasın
}

/** iOS'un görünen alanı yukarıdan kaç piksel kaydırdığı; pencere bu kadar kısalmazsa başlığı ekranın üstünden taşar. */
export const visibleTop = (vv) => (!vv || vv.scale > 1.01 ? 0 : Math.max(0, Math.round(vv.offsetTop)));
