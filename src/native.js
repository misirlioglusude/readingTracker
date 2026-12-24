// Capacitor eklentilerine tek yerden erişim. Eklenti yoksa (tarayıcı) null döner, uygulama yine çalışır.
// Eklentiler npm ile kurulup `npx cap sync` yapılınca window.Capacitor.Plugins altında görünür.

const cap = () => (typeof window !== 'undefined' ? window.Capacitor : undefined);
export const isNative = () => !!(cap() && cap().isNativePlatform && cap().isNativePlatform());
export const platform = () => (cap() && cap().getPlatform ? cap().getPlatform() : 'web');
export const plugin = (name) => (cap() && cap().Plugins && cap().Plugins[name]) || null;

export const Preferences = () => plugin('Preferences');
export const LocalNotifications = () => plugin('LocalNotifications');
export const Share = () => plugin('Share');
export const Filesystem = () => plugin('Filesystem');
export const Haptics = () => plugin('Haptics');
export const BarcodeScanner = () => plugin('BarcodeScanner');
export const Camera = () => plugin('Camera');
export const Purchases = () => plugin('Purchases');
export const App = () => plugin('App');

/** Kullanıcı vazgeçti mi (kamera/paylaşım/barkod sayfasını kapattı)? Gerçek hatadan ayırmak için. */
export function isCancel(e) {
  if (!e) return true;
  if (e.name === 'AbortError') return true;
  return /cancel|vazge|dismiss/i.test(String(e.message || e.errorMessage || e.code || e));
}

export function haptic(style = 'LIGHT') {
  const h = Haptics();
  if (h) h.impact({ style }).catch(() => {});
}

/** Uygulama arka plandan dönünce çağrılır (sayaç, seri koruyucu, teklif kontrolü). */
// Telefonda visibilitychange ve appStateChange ikisi birden gelir: 1 sn içindeki ikinci çağrı yok sayılır
// (aksi hâlde açılış kontrolleri ve teklif iki kez çalışır).
export function onResume(fn) {
  let last = 0;
  const once = () => { const n = Date.now(); if (n - last < 1000) return; last = n; fn(); };
  document.addEventListener('visibilitychange', () => { if (!document.hidden) once(); });
  const app = App();
  if (app) app.addListener('appStateChange', (s) => { if (s.isActive) once(); });
}
