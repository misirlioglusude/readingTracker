// Raftaki kahve fincanı: dokununca fincan yaklaşır, içi görünür, bir yudum alınır; bitince cezveyle yeniden doldurulur.
// Yalnız süs: kayıt tutmaz, ekran okuyucu görmez. Hareketi azalt açıksa yalnız duman değişir.
import { mugArt } from './screens/art.js';
import { haptic } from './native.js';
import { register } from './app.js';
import { cup, LEVELS, R } from './lib/cup.js';
import { closeUp, closeUpOpen, calmMotion, clamp, ease, mix } from './closeup.js';

const SIPS = LEVELS.length - 1;   // fincan kaç yudumda biter
let sips = 0;        // alınan yudum (uygulama kapanınca kahve tazelenir)
let busy = false;    // cezve dolduruyor

export const mugHtml = () => `<span class="toy mug" data-act="sip" data-sips="${sips}">${mugArt}</span>`;

const EASE = 'cubic-bezier(.4, 0, .2, 1)';

/** Fincan yaklaşır, ağza doğru eğilir (içi görünür), kahve azalır, rafına döner. */
const COME = 950, DRINK = 850, BACK = 750;
function sipAnim(el) {
  const svg = el.querySelector('svg'), from = svg.getBoundingClientRect(), before = LEVELS[sips - 1], after = LEVELS[sips];
  const vw = window.innerWidth, vh = window.innerHeight, wide = Math.min(vw, 480);
  const html = `<clipPath id="cupin"><ellipse class="inner"/></clipPath><g class="all">
    <path class="handle" fill="none" stroke="#2f7075" stroke-width="7"/><path class="body" fill="#2f7075"/><path class="band" fill="#ffb23e"/>
    <ellipse class="rim" fill="#3d878c"/><ellipse class="inner" fill="#f6e7cf"/>
    <g clip-path="url(#cupin)"><ellipse class="bend" fill="#e4d0b2"/><ellipse class="foam" fill="#94592f"/><ellipse class="surface" fill="#4a2412"/><ellipse class="shine" fill="#7a4526"/></g>
    <g fill="none" stroke="#cbbdb0" stroke-width="4" stroke-linecap="round"><path class="v1" d="M-9-10c-6-8 6-12 0-21"/><path class="v2" d="M8-10c-6-8 6-12 0-21"/></g></g>`;
  // Raftaki yeri: ağzın ortası çizimde (31, 38)
  const x0 = from.left + 31, y0 = from.top + 38, k1 = (wide * 0.8) / (2 * R);
  closeUp(el, html, [COME, DRINK, BACK], (t, near, set) => {
    const d = clamp((t - COME * 0.86) / (DRINK * 1.1)), sip = Math.sin(Math.PI * d), gone = ease((d - 0.12) / 0.7);
    const k = mix(1, k1, near) * (1 + 0.5 * sip), deg = mix(0, 58, near) + 22 * sip;
    const f = cup(deg, mix(before, after, gone), sip * (1 + 0.25 * Math.sin(d * 26)));
    set('all', { transform: `translate(${mix(x0, vw / 2, near)} ${mix(y0, vh * 0.46, near) - 40 * Math.sin(Math.PI * near) + vh * 0.13 * sip}) scale(${k})` });
    for (const c of ['body', 'band', 'handle']) set(c, { d: f[c] });
    for (const c of ['rim', 'inner', 'bend', 'surface']) set(c, f[c]);
    set('foam', f.surface); set('surface', { ...f.surface, rx: f.surface.rx * 0.93, ry: f.surface.ry * 0.93 });
    set('shine', { cx: -f.surface.rx * 0.3, cy: f.surface.cy - f.surface.ry * 0.42, rx: f.surface.rx * 0.34, ry: f.surface.ry * 0.13, opacity: 0.8 });
    // Duman yaklaşırken seyrelir; bu yudumla giden, bir daha görünmez
    const thin = 0.7 * (1 - 0.75 * near), left = 1 - clamp(d * 3), lift = `translate(${3 * Math.sin(t / 260)} ${-5 * near})`;
    set('v1', { opacity: sips > 1 ? thin * left : thin, transform: lift }); set('v2', { opacity: sips > 1 ? 0 : thin * left, transform: lift });
  }, () => land(el));
}
/** Rafa inince hafifçe esner; içinde kahve kaldıysa iki damla sıçrar. */
function land(el) {
  if (!el.isConnected) return;
  const $ = (s) => el.querySelector(s);
  $('.mbody').animate([{ transform: 'scale(1.05, .93)' }, { transform: 'none' }], { duration: 160 });
  if (sips < SIPS) [['.d1', -13], ['.d2', 11]].forEach(([s, x]) => $(s).animate([
    { opacity: 1, transform: 'none', easing: 'cubic-bezier(.2, .7, .5, 1)' },
    { opacity: 1, transform: `translate(${x * 0.6}px, -17px)`, offset: 0.45, easing: 'cubic-bezier(.5, 0, .9, .5)' },
    { opacity: 1, transform: `translate(${x}px, 3px)` }
  ], { duration: 380 }));
}
function pourAnim($) {
  const T = 1500, up = 'translate(10px, 4px)';
  $('.cezve').animate([
    { opacity: 0, transform: 'translate(-14px, -8px)', easing: EASE },
    { opacity: 1, transform: up, offset: 0.16, easing: EASE },
    { opacity: 1, transform: up + ' rotate(55deg)', offset: 0.32 },
    { opacity: 1, transform: up + ' rotate(60deg)', offset: 0.7, easing: EASE },
    { opacity: 1, transform: up, offset: 0.84, easing: EASE },
    { opacity: 0, transform: 'translate(-14px, -8px)' }
  ], { duration: T });
  // Akış yukarıdan iner, sonunda yine yukarıdan kesilir
  $('.pour').animate([
    { opacity: 1, clipPath: 'inset(0 0 100% 0)', offset: 0 }, { opacity: 1, clipPath: 'inset(0 0 0 0)', offset: 0.25 },
    { opacity: 1, clipPath: 'inset(0 0 0 0)', offset: 0.75 }, { opacity: 1, clipPath: 'inset(100% 0 0 0)', offset: 1 }
  ], { delay: T * 0.3, duration: T * 0.44 });
  $('.mbody').animate([{ transform: 'none' }, { transform: 'scale(1.03, .97)' }, { transform: 'none' }], { delay: T * 0.4, duration: T * 0.2, iterations: 2 });
  ['.s1', '.s2'].forEach((s, i) => $(s).animate([{ opacity: 0, transform: 'translateY(14px)' }, { opacity: 1, transform: 'none' }], { delay: T * (0.74 + i * 0.08), duration: 420, easing: 'ease-out', fill: 'backwards' }));
  return T + 150;
}

register({
  sip(el) {
    if (busy || closeUpOpen()) return;
    sips = sips >= SIPS ? 0 : sips + 1;
    el.dataset.sips = sips;
    haptic();
    if (!el.animate || calmMotion()) return;
    if (sips) { sipAnim(el); return; }
    busy = true;
    setTimeout(() => { busy = false; }, pourAnim((s) => el.querySelector(s)));
  }
});
