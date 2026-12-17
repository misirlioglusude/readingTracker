// Tarih yardımcıları. Günler her zaman YEREL saate göre "YYYY-MM-DD" anahtarıyla tutulur
// (toISOString UTC'ye çevirdiği için kullanılmaz).

export const pad = (n) => String(n).padStart(2, '0');

export function dkey(d) {
  d = new Date(d);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function mkey(d) {
  d = new Date(d);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
}

export function dayStart(d) {
  d = new Date(d);
  d.setHours(0, 0, 0, 0);
  return d;
}

export function addDays(d, n) {
  d = new Date(d);
  d.setDate(d.getDate() + n);
  return d;
}

/** "YYYY-MM-DD" anahtarını yerel öğlene çevirir (UTC kayması olmasın diye). */
export function fromKey(k) {
  const [y, m, d] = k.split('-').map(Number);
  return new Date(y, m - 1, d, 12);
}

export function daysBetween(a, b) {
  return Math.round((dayStart(b) - dayStart(a)) / 864e5);
}
