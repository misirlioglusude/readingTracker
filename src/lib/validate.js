// Form girişlerinin denetimi. Saf: hata anahtarı (i18n) + değişkenleri döner. Testleri: tests/validate.test.js
import { dkey } from './dates.js';

const INT = /^\d+$/;

/**
 * Sayfa numarası. pages verilmişse ondan büyük olamaz.
 * @param {{allowEmpty?:boolean}} o boş bırakılabilir mi (alıntı sayfası isteğe bağlı)
 * @returns {{value:number|''}|{error:string, vars?:object}}
 */
export function checkPage(raw, pages = 0, { allowEmpty = false } = {}) {
  const s = String(raw == null ? '' : raw).trim();
  if (!s) return allowEmpty ? { value: '' } : { error: 'errPageEmpty' };
  if (s.startsWith('-')) return { error: 'errNegative' };
  if (!INT.test(s)) return { error: 'errWhole' };
  const n = parseInt(s, 10);
  if (pages > 0 && n > pages) return { error: 'errPageMax', vars: { max: pages } };
  if (n > 100000) return { error: 'errWhole' };
  return { value: n };
}

/** Dakika: boş, negatif, 0, küsuratlı ve bir günden uzun olamaz. */
export function checkMinutes(raw) {
  const s = String(raw == null ? '' : raw).trim();
  if (!s) return { error: 'errMinEmpty' };
  if (s.startsWith('-')) return { error: 'errNegative' };
  if (!INT.test(s) || parseInt(s, 10) === 0) return { error: 'errMinPositive' };
  const n = parseInt(s, 10);
  if (n > 1440) return { error: 'errMinMax' };
  return { value: n };
}

/** Oturum tarihi ("YYYY-MM-DD"): boş ya da gelecekte olamaz. */
export function checkDate(raw, now = Date.now()) {
  const s = String(raw == null ? '' : raw).trim();
  const m = s.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return { error: 'errDate' };
  const d = new Date(+m[1], +m[2] - 1, +m[3], 12);
  if (dkey(d) !== s) return { error: 'errDate' };   // 2026-02-31 gibi
  if (s > dkey(now)) return { error: 'errFuture' };
  return { value: s };
}

/** Ayarlardaki hedefler ve kitabın sayfa sayısı: 1–max arası tam sayı. allowEmpty: boş = bilinmiyor (0). */
export function checkCount(raw, max, { allowEmpty = false } = {}) {
  const s = String(raw == null ? '' : raw).trim();
  if (!s && allowEmpty) return { value: 0 };
  const n = INT.test(s) ? parseInt(s, 10) : 0;
  if (allowEmpty && s === '0') return { value: 0 };
  return n >= 1 && n <= max ? { value: n } : { error: 'errCount', vars: { max } };
}

/** Oturumun sayfa aralığı: bitiş başlangıçtan küçük olamaz. */
export const checkRange = (from, to) => (to < from ? { error: 'errRange' } : { value: to });
