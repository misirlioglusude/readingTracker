// Premium teklif anları. Kullanıcıyı rastgele değil, bir şeyi en çok istediği anda yakala.
// KURALLAR (CLAUDE.md):
//  - Sayaç çalışırken ya da okuma ekranındayken ASLA gösterme.
//  - Kullanıcının başlatmadığı teklifler günde en fazla 1 kez (20 saat arayla).
//  - Aynı teklif 3 kez kapatıldıysa bir daha gösterme.
//  - Premium kullanıcıya hiç gösterme.
import { S, save, track } from './store.js';
import { isPremium } from './premium.js';
import { byDay, streak, streakAtRisk, finishedByYear } from './lib/stats.js';
import { breakToday } from './lib/ads.js';
import { dkey, mkey, daysBetween } from './lib/dates.js';

const H = 36e5;

/** Her teklifin tekrar aralığı (ms). Infinity = bir kez. */
const COOLDOWN = {
  streak_risk: 3 * 24 * H,
  week_one: Infinity,
  first_book: Infinity,
  journey: 14 * 24 * H,
  month_recap: 25 * 24 * H,
  scan_limit: 0,        // kullanıcı tarama butonuna bastığında: her zaman gösterilebilir
  card_design: 0        // kullanıcı kilitli tasarıma dokunduğunda
};

const USER_INITIATED = new Set(['scan_limit', 'card_design', 'theme', 'settings']);
export const ALL_OFFERS = ['streak_risk', 'month_recap', 'week_one', 'first_book', 'journey', 'scan_limit', 'card_design', 'theme', 'settings'];

/**
 * Teklif sayfası ŞU AN açılabilir mi: Sayfa+ üyesine hiç, sayaç çalışırken hiç (kullanıcı kilitli bir şeye dokunsa da).
 * showOffer her çağrıda buna bakar; sıklık kuralları (canShow) ayrıca geçerlidir.
 */
export const offerAllowedNow = () => !isPremium() && !S.timer.running;

export function canShow(id, now = Date.now()) {
  if (isPremium()) return false;
  if (S.timer.running) return false;
  if ((S.offers.dismissed[id] || 0) >= 3) return false;
  const last = S.offers.shown[id];
  if (last && (COOLDOWN[id] === Infinity || now - last < (COOLDOWN[id] || 0))) return false;
  if (!USER_INITIATED.has(id) && now - S.offers.lastShownAt < 20 * H) return false;
  return true;
}

export function markShown(id, now = Date.now()) {
  S.offers.shown[id] = now;
  if (!USER_INITIATED.has(id)) S.offers.lastShownAt = now;
  track('offer_shown', { id });
  save();
}

export function markDismissed(id) {
  S.offers.dismissed[id] = (S.offers.dismissed[id] || 0) + 1;
  track('offer_dismissed', { id });
  save();
}

/**
 * Uygulama açılınca / öne gelince bakılan pasif tetikler. En önemlisi önce.
 * @returns teklif kimliği ya da null
 */
export function evaluatePassive(now = new Date()) {
  if (breakToday(S.ads, now)) return null;   // aynı gün hem reklam hem teklif olmaz
  const m = byDay(S.sessions);
  const t = now.getTime();

  // 1) Seri tehlikede: akşam 19'dan sonra, bugün okunmamış, seri en az 3 gün.
  if (now.getHours() >= 19 && streakAtRisk(m, S.freezes, now) && streak(m, S.freezes, now) >= 3 && canShow('streak_risk', t)) return 'streak_risk';

  // 2) Ayın ilk 3 günü: geçen ayın özeti hazır.
  if (now.getDate() <= 3) {
    const prev = new Date(now.getFullYear(), now.getMonth() - 1, 15);
    const had = S.sessions.some((s) => mkey(s.start) === mkey(prev));
    const lastShown = S.offers.shown.month_recap;
    if (had && (!lastShown || mkey(lastShown) !== mkey(now)) && canShow('month_recap', t)) return 'month_recap';
  }

  // 3) İlk hafta: 7 gündür yüklü ve en az 4 farklı gün okumuş.
  const readDays = Object.keys(m).filter((k) => m[k].min > 0).length;
  if (daysBetween(S.installedAt, now) >= 7 && readDays >= 4 && canShow('week_one', t)) return 'week_one';

  return null;
}

/** Goodreads aktarımından sonra: birden fazla yıl geçmişi varsa yolculuk teklifi. */
export function afterImport() {
  const years = Object.keys(finishedByYear(S.books)).length;
  return years >= 2 && canShow('journey') ? 'journey' : null;
}

/** İlk kitap bittiğinde. */
export function afterFirstBook() {
  const done = S.books.filter((b) => b.status === 'done' && b.source !== 'goodreads').length;
  return done === 1 && canShow('first_book') ? 'first_book' : null;
}

export const todayKey = () => dkey(new Date());
