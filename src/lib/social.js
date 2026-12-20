// Hangi telefonda hangi giriş düğmeleri görünür ve giriş penceresinden vazgeçme. Saf: tests/social.test.js

/**
 * iPhone'da Google ancak Apple da açıksa görünür: App Store, Google girişi olan uygulamada gizliliği koruyan eşdeğer
 * bir giriş de ister (4.8). Android'de yalnız Google. Kimlikler boşsa düğme yok; tarayıcıda hiç yok.
 * @param c { accounts, googleWeb, googleIos, apple }
 * @returns {('apple'|'google')[]}
 */
export function socialProviders(platform, c) {
  if (!c.accounts) return [];
  if (platform === 'android') return c.googleWeb ? ['google'] : [];
  if (platform === 'ios' && c.apple) return c.googleIos && c.googleWeb ? ['apple', 'google'] : ['apple'];
  return [];
}

/** Kullanıcı Apple penceresini kapattı: sistemin dilinde gelir, yalnız kod numarası (1001) değişmez. Google "cancel" yazar. */
export const socialCancelled = (e) => { const m = String((e && (e.message || e.errorMessage)) || e || ''); return /cancel/i.test(m) || (/AuthorizationError/.test(m) && /\b1001\b/.test(m)); };
