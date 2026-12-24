// Sayfa+ (premium). Kural: ALIŞKANLIK ÜCRETSİZ, KEYİF VE GÜÇ PREMIUM. Ayrıntı: CLAUDE.md "Ücretsiz / Premium".
// Asla kilitlenmeyecekler: sayaç, seri, günlük hedef, sınırsız kitap, Goodreads aktarımı, elle JSON/CSV yedeği.
import { S, save, track } from './store.js';
import { mkey, dkey, addDays } from './lib/dates.js';
import { Purchases, isNative } from './native.js';
import { DEFAULT_PRICES } from './config.js';
import { passOpen, SCAN_BONUS, PASS_MS } from './lib/ads.js';

export const LIMITS = { scansPerMonth: 5, freezesPerMonth: 2 };

export const FEATURES = {
  streakFreeze: 'streakFreeze',     // ayda 2 kaçırılan gün seriyi bozmaz
  themes: 'themes',                 // kâğıt/gece dışındaki temalar
  unlimitedScans: 'unlimitedScans', // sayfadan alıntı tarama sınırı yok
  cardDesigns: 'cardDesigns',       // tüm paylaşım kartı tasarımları
  noWatermark: 'noWatermark',       // kartlardaki imza şeridini (logo + QR) kapatabilme
  journey: 'journey',               // geçmiş yıllar yolculuğu (Goodreads geçmişi dahil)
  noAds: 'noAds',                   // reklamsız (src/ads.js)
  advancedStats: 'advancedStats',
  readingClub: 'readingClub'        // 5 kişilik okuma kulübü (yol haritası; ücretsizde 1 okuma eşi)
};

export function isPremium() {
  const p = S.premium;
  if (!p.active) return false;
  if (p.dev && !import.meta.env.DEV) return false;   // geliştirici anahtarı yayın derlemesinde yetki vermez
  if (p.until && Date.now() > p.until) return false;
  return true;
}

export const has = () => isPremium(); // tüm premium özellikler tek yetkiye bağlı

/** Kartta imza şeridi var mı: herkeste varsayılan açık; yalnız Sayfa+ kapatabilir (abonelik biterse yine açık). */
export const signatureShown = () => !isPremium() || S.cardSignature !== false;

/* ---------- sayfa tarama kotası ---------- */
export function scansLeft() {
  if (isPremium()) return Infinity;
  const k = mkey(new Date());
  return Math.max(0, LIMITS.scansPerMonth + (S.ads.scans[k] || 0) - (S.scans[k] || 0));
}
export function recordScan() {
  const k = mkey(new Date());
  S.scans[k] = (S.scans[k] || 0) + 1;
  save();
}

/* ---------- reklamla kazanılanlar (src/ads.js watchAd) ---------- */
export function grantScans() {
  const k = mkey(new Date());
  S.ads.scans[k] = (S.ads.scans[k] || 0) + SCAN_BONUS;
}
/** Tasarım ya da tema 24 saat açılır. Tema bitince dönülecek tema `back`'te durur. */
export function grantPass(kind, id) {
  const back = kind === 'theme' ? (S.ads.theme ? S.ads.theme.back : S.theme) : undefined;
  S.ads[kind] = { id, until: Date.now() + PASS_MS, ...(back && { back }) };
}
/** Kilitli bir tasarım / tema şu an kullanılabilir mi (Sayfa+ ya da süren deneme). */
export const unlocked = (kind, item) => item.free || isPremium() || passOpen(S.ads, kind, item.id);
/** Süresi dolan denemeyi kaldırır; tema hâlâ denenen temaysa eskisine döner. Sayfa+ alındıysa tema kalır. */
export function endPasses(now = Date.now()) {
  const th = S.ads.theme, de = S.ads.design;
  const over = (p) => p && (isPremium() || now >= p.until);
  if (!over(th) && !over(de)) return;
  if (over(th)) { if (!isPremium() && S.theme === th.id) S.theme = th.back || 'auto'; S.ads.theme = null; }
  if (over(de)) S.ads.design = null;
  save();
}
/** Kaçan günü korur (reklamla; ayda 1). Kota, koruyucuyla aynı yerde tutulur. */
export function rescueDay(key) {
  if (S.freezes.includes(key)) return;
  const m = key.slice(0, 7);
  S.freezes.push(key);
  S.freezeUse[m] = (S.freezeUse[m] || 0) + 1;
}

/* ---------- seri koruyucu ---------- */
// Kural: "ayda 2 kaçırılan gün". Kota KAÇIRILAN GÜNÜN ayından düşer (30 Kasım'ı kurtarmak Kasım hakkını kullanır,
// 1 Aralık'ta açılsa bile). Testleri: tests/premium.test.js
export function freezesLeft(now = new Date()) {
  if (!isPremium()) return 0;
  return Math.max(0, LIMITS.freezesPerMonth - (S.freezeUse[mkey(now)] || 0));
}

/**
 * Uygulama açılınca / öne gelince çağrılır. Premium kullanıcı dün (ve öncesinde üst üste) okumadıysa ve
 * öncesinde okunmuş (ya da korunmuş) bir gün varsa, kaçan günler her ayın kalan kotasına sığıyorsa hepsini kapatır.
 * Sığmıyorsa hiçbirini kapatmaz (seri zaten bozulacak; kotayı boşa harcamaz). Aynı gün tekrar çalışması zararsız.
 * @param byDayMap byDay(sessions) çıktısı
 * @returns kurtarılan gün sayısı
 */
export function autoFreeze(byDayMap, now = new Date()) {
  if (!isPremium()) return 0;
  const read = (k) => (byDayMap[k] && byDayMap[k].min > 0) || S.freezes.includes(k);
  const maxGap = LIMITS.freezesPerMonth * 2;   // iki ayın kotası en fazla bu kadar boşluğu kapatabilir
  const missing = [];
  let d = addDays(now, -1);
  while (!read(dkey(d)) && missing.length <= maxGap) { missing.push(d); d = addDays(d, -1); }
  if (!missing.length || missing.length > maxGap || !read(dkey(d))) return 0;
  const need = {};
  for (const x of missing) need[mkey(x)] = (need[mkey(x)] || 0) + 1;
  for (const mk in need) if ((S.freezeUse[mk] || 0) + need[mk] > LIMITS.freezesPerMonth) return 0;
  for (const x of missing) S.freezes.push(dkey(x));
  for (const mk in need) S.freezeUse[mk] = (S.freezeUse[mk] || 0) + need[mk];
  track('freeze_used', { n: missing.length });
  save();
  return missing.length;
}

/* ---------- satın alma (RevenueCat) ---------- */
// Ürün kimlikleri App Store Connect / Play Console'da aynı adla açılmalı.
export const PRODUCTS = {
  monthly: 'sayfa_plus_monthly',
  yearly: 'sayfa_plus_yearly',     // 7 gün ücretsiz deneme bu üründe
  lifetime: 'sayfa_plus_lifetime'
};

const platform = () => (window.Capacitor && window.Capacitor.getPlatform ? window.Capacitor.getPlatform() : 'web');
const RC_KEY = () => (platform() === 'android'
  ? import.meta.env.VITE_RC_ANDROID_KEY : import.meta.env.VITE_RC_IOS_KEY);

let configuring = null;   // aynı anda iki çağrı iki kez kurmasın
let onChange = () => {};
/** Sayfa+ mağazada değişince (yenileme, iade, bekleyen ödemenin onayı) haber verilir. */
export const watchEntitlement = (fn) => { onChange = fn; };
async function rc() {
  const P = Purchases();
  if (!P || !RC_KEY()) return null;
  configuring ||= P.configure({ apiKey: RC_KEY() })
    .then(() => P.addCustomerInfoUpdateListener((info) => { const was = isPremium(); applyCustomerInfo(info); if (was !== isPremium()) onChange(); }));
  try { await configuring; } catch (e) { configuring = null; throw e; }
  return P;
}

/**
 * Ekranda gösterilecek fiyat. Mağaza fiyatları geldiyse YALNIZ onlar kullanılır (biri eksikse o plan null; farklı
 * para birimleri yan yana gelmesin); gelmediyse config.js DEFAULT_PRICES.
 * @returns {{ price:string, perMonth:string|null } | null} perMonth yalnız yıllıkta
 */
export function priceInfo(plan, prices, lang = S.lang) {
  const loc = lang === 'tr' ? 'tr-TR' : 'en-US';
  const money = (n, currency) => new Intl.NumberFormat(loc, { style: 'currency', currency }).format(n);
  const perMonth = (n, currency) => (plan === 'yearly' && n && currency ? money(n / 12, currency) : null);
  if (prices && Object.keys(prices).length) {
    const p = prices[plan];
    return p ? { price: p.price, perMonth: perMonth(p.amount, p.currency) } : null;
  }
  const d = DEFAULT_PRICES[lang] || DEFAULT_PRICES.tr;
  return { price: money(d[plan], d.currency), perMonth: perMonth(d[plan], d.currency) };
}

/** Mağaza fiyatlarını getirir. Mağaza yoksa null → priceInfo() varsayılan fiyatları gösterir. */
export async function loadPrices() {
  try {
    const P = await rc();
    if (!P) return null;
    const { current } = await P.getOfferings();
    if (!current) return null;
    const out = {};
    for (const pkg of current.availablePackages) {
      const id = pkg.product.identifier.split(':')[0];   // Google Play aboneliklerinde "ürün:temelPlan" gelir
      const key = Object.keys(PRODUCTS).find((k) => PRODUCTS[k] === id);
      if (key) out[key] = { price: pkg.product.priceString, amount: pkg.product.price, currency: pkg.product.currencyCode, pkg };
    }
    return out;
  } catch (e) { return null; }
}

/** Aboneliğin yönetildiği mağaza sayfası; abonelik yoksa (ör. ömür boyu) null. */
export function manageUrl() {
  const p = S.premium;
  if (!isPremium() || p.plan === PRODUCTS.lifetime || p.plan === 'lifetime') return null;
  if (/^https:\/\//.test(p.manage || '')) return p.manage;
  return platform() === 'android' ? 'https://play.google.com/store/account/subscriptions?package=com.sayfadefteri.app' : 'https://apps.apple.com/account/subscriptions';
}

function applyCustomerInfo(info) {
  const ent = info && info.entitlements && info.entitlements.active && info.entitlements.active.plus;
  S.premium.active = !!ent || (import.meta.env.DEV && S.premium.dev);
  S.premium.plan = ent ? ent.productIdentifier : S.premium.plan;
  S.premium.manage = (info && info.managementURL) || null;
  S.premium.until = ent && ent.expirationDate ? Date.parse(ent.expirationDate) : null;
  save();
}

/** @returns 'ok' | 'cancel' | 'unavailable' | 'error' */
export async function purchase(plan, prices) {
  track('purchase_start', { plan });
  const P = await rc().catch(() => null);
  if (!P || !prices || !prices[plan]) {
    // Geliştirme: tarayıcıda (npm run dev) satın almayı taklit et. Yayın derlemesinde çalışmaz.
    if (import.meta.env.DEV && !isNative()) { devPremium(true, plan); return 'ok'; }
    return 'unavailable';
  }
  try {
    const r = await P.purchasePackage({ aPackage: prices[plan].pkg });
    applyCustomerInfo(r.customerInfo);
    track('purchase_ok', { plan });
    return isPremium() ? 'ok' : 'error';
  } catch (e) {
    if (e && (e.userCancelled || e.code === '1')) { track('purchase_cancel', { plan }); return 'cancel'; }
    track('purchase_error', { plan });
    return 'error';
  }
}

export async function restore() {
  try {
    const P = await rc();
    if (!P) return false;
    const r = await P.restorePurchases(); applyCustomerInfo(r.customerInfo); return isPremium();
  } catch (e) { return false; }
}

/** Açılışta abonelik durumunu tazele (iptal/yenileme mağazada olur). */
export async function refreshEntitlement() {
  try {
    const P = await rc();
    if (!P) return;
    const r = await P.getCustomerInfo(); applyCustomerInfo(r.customerInfo);
  } catch (e) { /* çevrimdışı: son durum kalır */ }
}

export function devPremium(on, plan = 'dev') {
  S.premium = { active: on, plan: on ? plan : null, until: null, dev: on };
  save();
}
