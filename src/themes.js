// Temalar. "auto" sistem ayarına göre paper/night seçer. Kâğıt ve gece ÜCRETSİZ (erişilebilirlik),
// diğerleri Sayfa+.
import { S } from './store.js';
import { plugin } from './native.js';
import { passOpen } from './lib/ads.js';

export const THEMES = [
  { id: 'auto', free: true, swatch: ['#f4ede1', '#17130f'] },
  { id: 'paper', free: true, swatch: ['#f4ede1', '#c2412f'] },
  { id: 'night', free: true, swatch: ['#17130f', '#e05a45'] },
  { id: 'sage', free: false, swatch: ['#e9eee4', '#4d6b2f'] },
  { id: 'ink', free: false, swatch: ['#111827', '#f2b84b'] },
  { id: 'rose', free: false, swatch: ['#f6ebe8', '#b8475b'] }
];

const mq = typeof window !== 'undefined' && window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;

export function resolvedTheme(premium) {
  let id = S.theme;
  const th = THEMES.find((x) => x.id === id);
  if (!th || (!th.free && !premium && !passOpen(S.ads, 'theme', id))) id = 'auto';   // abonelik biterse ücretsiz temaya dön
  if (id === 'auto') id = mq && mq.matches ? 'night' : 'paper';
  return id;
}

const DARK = ['night', 'ink'];
let barsFor = null;
export function applyTheme(premium) {
  const id = resolvedTheme(premium);
  document.documentElement.dataset.theme = id;
  const bg = getComputedStyle(document.documentElement).getPropertyValue('--bg').trim() || '#f4ede1';
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.content = bg;
  if (id === barsFor) return;
  barsFor = id;
  // Saat ve pil simgeleri uygulamanın temasına uysun (telefon açık, uygulama gece temasında olabilir).
  const bars = plugin('SystemBars'), back = plugin('Backdrop');   // Backdrop yalnız Android
  if (bars) Promise.resolve(bars.setStyle({ style: DARK.includes(id) ? 'DARK' : 'LIGHT' })).catch(() => {});
  if (back) Promise.resolve(back.setColor({ color: bg })).catch(() => {});
}

export function watchSystemTheme(cb) { if (mq && mq.addEventListener) mq.addEventListener('change', cb); }
