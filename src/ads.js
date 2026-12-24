// Reklam köprüsü (AdMob). Kurallar lib/ads.js'te. Kimlikler .env'de boşsa ya da Sayfa+ varsa hiçbir istek atılmaz.
// Kişiselleştirilmemiş reklam istenir (npa) ve iPhone'da izleme izni SORULMAZ; değişirse gizlilik metni de değişmeli.
import { S, save, track } from './store.js';
import { plugin } from './native.js';
import { isPremium } from './premium.js';
import { ADS } from './config.js';
import { canReward, canBreak } from './lib/ads.js';

const AdMob = () => plugin('AdMob');
const units = () => ADS.units[window.Capacitor && window.Capacitor.getPlatform && window.Capacitor.getPlatform() === 'android' ? 'android' : 'ios'];
const E = { shown: 'interstitialAdShowed', closed: 'interstitialAdDismissed', failed: 'interstitialAdFailedToShow', rewardClosed: 'onRewardedVideoAdDismissed' };
const BREAK_FRESH = 50 * 6e4;   // hazır reklam 1 saatte geçersizleşir

/** Bu derlemede reklam var mı (Sayfa+ ekranında "Reklamsız" yalnız o zaman yazar). */
export const adsConfigured = () => !!(ADS.units.ios.rewarded || ADS.units.android.rewarded);
const usable = () => !!AdMob() && !isPremium() && !S.timer.running;

const limit = (p, ms) => new Promise((ok, no) => {
  const h = setTimeout(() => no(new Error('timeout')), ms);
  p.then((v) => { clearTimeout(h); ok(v); }, (e) => { clearTimeout(h); no(e); });
});

/* ---------- onay ve başlatma ---------- */
let started = false, starting = null;
/** Avrupa'da Google'ın onay penceresi gerekiyorsa yalnız ask:true iken açılır. @returns reklam istenebilir mi */
async function start(ask) {
  const A = AdMob();
  let can = ADS.test;   // deneme kimliğinde onay metni tanımlı değildir
  try {
    let c = await limit(A.requestConsentInfo(), 8000);
    if (c.status === 'REQUIRED' && c.isConsentFormAvailable && ask && !S.timer.running) c = await A.showConsentForm();
    S.ads.privacy = c.privacyOptionsRequirementStatus === 'REQUIRED';
    can = c.canRequestAds;
  } catch (e) { /* çevrimdışı ya da AdMob'da onay metni yok */ }
  if (!can) return false;
  await limit(A.initialize(), 8000);
  return (started = true);
}
async function ready(ask = false) {
  if (started) return true;
  while (starting) { if (await starting) return true; if (!ask) return false; }
  starting = start(ask).catch(() => false);
  const ok = await starting;
  starting = null;
  return ok;
}
/** Ayarlar'da "Reklam tercihleri" satırı gerekli mi (onay verilen bölgelerde). */
export const adPrivacyNeeded = () => !!AdMob() && !!S.ads.privacy && !isPremium();
export async function openAdPrivacy() {
  await limit(AdMob().requestConsentInfo(), 8000);   // bu açılışta henüz sorulmamış olabilir
  await AdMob().showPrivacyOptionsForm();
}

/* ---------- ekranda reklam ---------- */
let showing = false, closedAt = 0;
/** Reklam açık ya da az önce kapandı: uygulama "öne geldi" sayılıp teklif açılmasın. */
export const adShowing = () => showing || Date.now() - closedAt < 3000;
const done = () => { showing = false; closedAt = Date.now(); };

/* ---------- ödüllü reklam ---------- */
/** Bu karşılık için reklam düğmesi gösterilsin mi. id: scan | design | theme | streak */
export const rewardOpen = (id) => usable() && !!units().rewarded && canReward(S.ads, id);

/**
 * Kullanıcının başlattığı reklam. Karşılık yalnız sonuna kadar izlenince verilir.
 * @param still reklam yüklenirken kullanıcı vazgeçtiyse false döner; reklam açılmaz
 * @param grant karşılığı verir; reklam kapanmadan çalışır (uygulama o an öldürülse de hak kaybolmaz)
 * @returns 'ok' | 'cancel' | 'none' (şu an reklam yok)
 */
export async function watchAd(id, { still, grant }) {
  if (showing || !rewardOpen(id)) return 'none';
  const A = AdMob(), adId = units().rewarded;
  try {
    if (!await ready(true)) return 'none';
    await limit(A.prepareRewardVideoAd({ adId, npa: true }), 10000);
  } catch (e) { return 'none'; }
  if (!still() || showing || !usable()) return 'cancel';
  showing = true;
  let close, h;
  const closed = new Promise((r) => { close = r; });
  try {
    h = await A.addListener(E.rewardClosed, close);
    await A.showRewardVideoAd({ adId });
    S.ads.last[id] = Date.now();
    grant();
    track('ad_reward', { id });
    save();
    await closed;
    return 'ok';
  } catch (e) {
    return e && e.code === 'REWARDED_AD_CANCELLED' ? 'cancel' : 'none';
  } finally { if (h) h.remove(); done(); }
}

/* ---------- kaydettikten sonra kısa reklam ---------- */
let loadedAt = 0, loading = false;
const breakAllowed = () => ADS.interstitial && usable() && !!units().interstitial
  && canBreak({ ads: S.ads, installedAt: S.installedAt, offerAt: S.offers.lastShownAt });

/** "Bitir"e basılınca arkada yüklenir; kullanıcı bekletilmez. */
export async function prepareBreak() {
  if (loading || breakReady() || !breakAllowed()) return;
  loading = true;
  try {
    if (await ready()) { await limit(AdMob().prepareInterstitial({ adId: units().interstitial, npa: true }), 20000); loadedAt = Date.now(); }
  } catch (e) { /* reklam yok: kaydetme olduğu gibi sürer */ } finally { loading = false; }
}
export const breakReady = () => Date.now() - loadedAt < BREAK_FRESH && !showing && breakAllowed();

/** Hazır reklamı gösterir; kapanınca (ya da açılamazsa) biter. Hiç hata fırlatmaz. */
export async function showBreak() {
  if (!breakReady()) return;
  const A = AdMob(), hs = [];
  loadedAt = 0; showing = true;
  let end, opened = false;
  const over = new Promise((r) => { end = r; });
  try {
    hs.push(await A.addListener(E.shown, () => { opened = true; S.ads.last.break = Date.now(); track('ad_break'); save(); }));
    hs.push(await A.addListener(E.closed, end), await A.addListener(E.failed, end));
    await A.showInterstitial({ adId: units().interstitial });
    setTimeout(() => { if (!opened) end(); }, 3000);   // açılmadıysa kutlama beklemesin
    await over;
  } catch (e) { /* açılamadı */ } finally { for (const h of hs) h.remove(); done(); }
}

/** Uygulama açılınca: Avrupa'da onay penceresi, kısa reklam çıkabilecek ilk günden itibaren ve okuma yokken sorulur. */
export function askConsent() { if (breakAllowed()) ready(true); }
