// Temalar. "auto" sistem ayarına göre paper/night seçer. Kâğıt ve gece ÜCRETSİZ (erişilebilirlik),
// diğerleri Sayfa+.
import { S } from './store.js';
import { plugin } from './native.js';
import { passOpen } from './lib/ads.js';
import { isLightColor } from './lib/palette.js';
import { FULL } from './config.js';

export const THEMES = [
  { id: 'auto', free: true, swatch: ['#fbf7f2', '#17110d'] },
  { id: 'paper', free: true, swatch: ['#fbf7f2', '#f97316'] },
  { id: 'night', free: true, swatch: ['#17110d', '#f97316'] },
  { id: 'sage', free: false, swatch: ['#e9eee4', '#4d6b2f'] },
  { id: 'ink', free: false, swatch: ['#111827', '#f2b84b'] },
  { id: 'rose', free: false, swatch: ['#f6ebe8', '#b8475b'] }
];

const mq = typeof window !== 'undefined' && window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;

export function resolvedTheme(premium) {
  let id = S.theme;
  const th = THEMES.find((x) => x.id === id);
  if (!th || (!th.free && !FULL) || (!th.free && !premium && !passOpen(S.ads, 'theme', id))) id = 'auto';   // abonelik biterse ücretsiz temaya dön
  if (id === 'auto') id = mq && mq.matches ? 'night' : 'paper';
  return id;
}

const DARK = ['night', 'ink'];
export function applyTheme(premium) { document.documentElement.dataset.theme = resolvedTheme(premium); }

let topFor = null;
/**
 * Ekranın en üstünü (saatin arkası) boyar ve saat/pil simgelerini ona göre açık ya da koyu yapar.
 * @param color ekranın üstündeki renkli alanın rengi; null: sayfa zemini
 */
export function paintTop(color = null) {
  const root = document.documentElement, id = root.dataset.theme;
  const bg = getComputedStyle(root).getPropertyValue('--bg').trim() || '#fbf7f2', top = color || bg;
  if (topFor === top + bg) return;
  topFor = top + bg;
  root.style.setProperty('--top', top);   // sayfa aşağı çekilince üstte beyazlık görünmesin
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.content = top;
  const style = (dark) => (dark ? 'DARK' : 'LIGHT');
  const bars = plugin('SystemBars'), back = plugin('Backdrop');   // Backdrop yalnız Android
  if (bars) {
    Promise.resolve(bars.setStyle({ style: style(color ? !isLightColor(color) : DARK.includes(id)), bar: 'StatusBar' })).catch(() => {});
    Promise.resolve(bars.setStyle({ style: style(DARK.includes(id)), bar: 'NavigationBar' })).catch(() => {});
  }
  if (back) Promise.resolve(back.setColor({ color: bg, top })).catch(() => {});
}

export function watchSystemTheme(cb) { if (mq && mq.addEventListener) mq.addEventListener('change', cb); }
