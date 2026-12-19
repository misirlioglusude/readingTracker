// Deneme sınırı: anahtar başına pencere içinde en çok N deneme. Bellekte tutulur (sunucu yeniden başlarsa sıfırlanır;
// birden çok sunucuya geçilirse ortak bir yere taşınmalı).
export function createLimiter(now = Date.now) {
  const m = new Map();
  const live = (k) => { const e = m.get(k); return e && e.until > now() ? e : null; };
  return {
    /** Denemeyi sayar. @returns 0 (izinli) ya da kaç saniye beklenmeli */
    hit(key, max, windowMs) {
      if (m.size > 10000) for (const [k, e] of m) if (e.until <= now()) m.delete(k);
      const e = live(key) || { n: 0, until: now() + windowMs };
      e.n++; m.set(key, e);
      return e.n > max ? Math.ceil((e.until - now()) / 1000) : 0;
    },
    clear(key) { m.delete(key); }
  };
}
