// Açılış sırası ve hesapsız kullanımın sınırı. Saf: tests/access.test.js
// Tanıtım → Giriş/Kayıt (hesapsız geçilebilir) → kurulum (hedef, kitap, hatırlatma) → uygulama.

const signedIn = (s) => !!(s.sync && s.sync.token);

/** @param accounts bu derlemede hesap var mı (VITE_API_URL). Yoksa giriş ekranı hiç çıkmaz. */
export function stageOf(s, accounts) {
  if (!s.onboarded && !s.introSeen && !signedIn(s)) return 'intro';
  if (accounts && !signedIn(s) && !s.guest) return 'auth';
  return s.onboarded ? 'app' : 'setup';
}

/**
 * İstatistik ve "Sana göre" ücretsiz hesapla açılır. Hesap olmayan derlemede ve Sayfa+ alanda kilit yok
 * (açılamayacak bir kilit konmaz, parası ödenmiş özellik saklanmaz). Sayaç, seri, kitaplık ve alıntılar hep açık.
 */
export const isLimited = (s, accounts, premium) => accounts && !premium && !signedIn(s);
