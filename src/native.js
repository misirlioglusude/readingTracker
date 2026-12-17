// Capacitor eklentilerine tek yerden erişim. Eklenti yoksa (tarayıcı) null döner, uygulama yine çalışır.
// Eklentiler npm ile kurulup `npx cap sync` yapılınca window.Capacitor.Plugins altında görünür.

const cap = () => (typeof window !== 'undefined' ? window.Capacitor : undefined);
export const isNative = () => !!(cap() && cap().isNativePlatform && cap().isNativePlatform());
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

export function haptic(style = 'LIGHT') {
  const h = Haptics();
  if (h) h.impact({ style }).catch(() => {});
}

/** Uygulama arka plandan dönünce çağrılır (sayaç, seri koruyucu, teklif kontrolü). */
export function onResume(fn) {
  document.addEventListener('visibilitychange', () => { if (!document.hidden) fn(); });
  const app = App();
  if (app) app.addListener('appStateChange', (s) => { if (s.isActive) fn(); });
}
