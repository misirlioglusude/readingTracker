// Alıntı düzenleme. Saf fonksiyon: testleri tests/quotes.test.js

/**
 * Bir alıntının metnini ve sayfasını değiştirir; kimlik (id) ve eklenme tarihi (at) aynen kalır.
 * @returns değişen alıntı; metin boşsa ya da alıntı yoksa null (hiçbir şey değişmez)
 */
export function editQuote(quotes, id, text, page) {
  const q = quotes.find((x) => x.id === id);
  const t = String(text == null ? '' : text).trim();
  if (!q || !t) return null;
  q.text = t;
  q.page = String(page == null ? '' : page).trim();
  return q;
}
