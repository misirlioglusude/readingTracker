// Deneme sınırı: anahtar başına pencere içinde en çok N deneme. Bellekte tutulur (sunucu yeniden başlarsa sıfırlanır;
// birden çok sunucuya geçilirse ortak bir yere taşınmalı).
/** Sınır anahtarı için adres: IPv6'da bir kişiye koca bir /64 ağ verilir, tek tek adres değiştirerek sınır aşılmasın. */
export function ipKey(ip = '') {
  const v4 = /^(?:::ffff:)?(\d+\.\d+\.\d+\.\d+)$/i.exec(ip);
  if (v4) return v4[1];
  const [a, b] = ip.split('%')[0].toLowerCase().split('::'), left = a ? a.split(':') : [];
  const right = b ? b.split(':') : [], zeros = b === undefined ? 0 : 8 - left.length - right.length;
  return [...left, ...Array(Math.max(0, zeros)).fill('0'), ...right].slice(0, 4).join(':') + '::/64';
}

export function createLimiter(now = Date.now) {
  const m = new Map();
  const live = (k) => { const e = m.get(k); return e && e.until > now() ? e : null; };
  return {
    /** Denemeyi sayar (weight: ör. bayt). @returns 0 (izinli) ya da kaç saniye beklenmeli */
    hit(key, max, windowMs, weight = 1) {
      if (m.size > 10000) for (const [k, e] of m) if (e.until <= now()) m.delete(k);
      const e = live(key) || { n: 0, until: now() + windowMs };
      e.n += weight; m.set(key, e);
      return e.n > max ? Math.ceil((e.until - now()) / 1000) : 0;
    },
    clear(key) { m.delete(key); }
  };
}

/** Tek kullanımlık, süreli kayıtlar (nonce, yarım kalan Google/Apple girişi). Bellekte; sunucu yeniden başlarsa kullanıcı yeniden dener. */
export function createOnce(now = Date.now, max = 10000) {
  const m = new Map();
  const get = (k) => { const e = m.get(k); return e && e.until > now() ? e.value : undefined; };
  return {
    put(key, value, ms) {
      if (m.size >= max) for (const [k, e] of m) if (e.until <= now()) m.delete(k);
      if (m.size >= max) m.delete(m.keys().next().value);
      m.set(key, { value, until: now() + ms });
    },
    get,
    take(key) { const v = get(key); m.delete(key); return v; }
  };
}
