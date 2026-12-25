// Raftaki bitki: dokununca yaklaşır, sulanır ve dalları uzar; iki sulamadan sonraki dokunuşta makas gelip budar.
// Yalnız süs. Boyu yalnız bu telefonda durur (sayfa.plant), hesaba gitmez. Hareketi azalt açıksa yalnız boyu değişir.
import { plantArt, plantPot } from './screens/art.js';
import { haptic } from './native.js';
import { register } from './app.js';
import { closeUp, closeUpOpen, calmMotion, clamp, ease, mix } from './closeup.js';
import { STAGES, CUT, SHOOTS, shoot, shootLength, pointAt } from './lib/plant.js';

const KEY = 'sayfa.plant';   // store.js reset() de temizler
const read = () => { try { const v = +localStorage.getItem(KEY); return v > 0 && v <= STAGES ? Math.floor(v) : 0; } catch (e) { return 0; } };
const write = (v) => { try { localStorage.setItem(KEY, v); } catch (e) { /* yer yok: bu açılışta durur */ } };
let stage = null;   // kaç kez sulandı (0–STAGES)

const LEAF = 'M0 0C3-9 12-13 23-10 21 0 11 5 0 0z';
/** Bir dal; id verilirse parçaları her karede set() ile değişir. */
const shootHtml = (s, id = '') => `<g class="${id}"><path class="${id}s" d="${s.stem}" stroke="#1e7553" stroke-width="3" stroke-linecap="round" fill="none"/>${s.leaves.map((l, k) => `<path class="${id}l${k}" d="${LEAF}" transform="${l}" fill="${k % 2 ? '#2f8f66' : '#46a676'}"/>`).join('')}</g>`;
const svgHtml = () => `<svg width="78" height="128" viewBox="0 0 78 128" aria-hidden="true">${stage ? SHOOTS.map((_, i) => shootHtml(shoot(i, 0, shootLength(i, stage)))).join('') : ''}${plantArt}${plantPot}</svg>`;

export function plantHtml() {
  if (stage === null) stage = read();
  return `<span class="toy" data-act="tendPlant" data-stage="${stage}">${svgHtml()}</span>`;
}

const CAN = `<g class="can"><path d="M14-9c22-10 26 22 3 24" fill="none" stroke="#245a5e" stroke-width="5" stroke-linecap="round"/><path d="M-15 9l-24-20" stroke="#2f7075" stroke-width="6" stroke-linecap="round"/>
  <path d="M-16-13h32l4 31a3 3 0 01-3 3h-34a3 3 0 01-3-3z" fill="#2f7075"/><path d="M-17.200-3h34.400l1.200 9h-36.800z" fill="#ffb23e"/><path d="M-46-9l11-11" stroke="#245a5e" stroke-width="6" stroke-linecap="round"/></g>`;
const half = (c) => `<g class="${c}"><path d="M2-2.500L-19-.5-19 .5 2 2.500z" fill="#e8ebec"/><path d="M0 0l11 3" stroke="#e2402d" stroke-width="4" stroke-linecap="round"/><ellipse cx="18" cy="6" rx="7" ry="5" fill="none" stroke="#e2402d" stroke-width="3.500"/></g>`;
const SHEARS = `<g class="shears">${half('sa')}<g transform="scale(1 -1)">${half('sb')}</g><circle r="1.800" fill="#5b6467"/></g>`;
const DROPS = 28, FALL = 460;

/** Sahnenin ortak kısmı: bitki raftan ekranın ortasına yaklaşır. */
function frameOf(el) {
  const from = el.querySelector('svg').getBoundingClientRect(), vw = window.innerWidth, vh = window.innerHeight;
  const k1 = Math.min((vh * 0.62) / 240, (vw * 0.5) / 88);
  return (near) => { const k = mix(1, k1, near); return `translate(${mix(from.left, vw / 2 - 39 * k1, near)} ${mix(from.top, vh / 2 - 8 * k1, near)}) scale(${k})`; };
}
const setShoot = (set, id, s) => { set(id + 's', { d: s.stem }); s.leaves.forEach((l, k) => set(id + 'l' + k, { transform: l })); };
const scene = (extra) => `<g class="all"><g class="sway">${SHOOTS.map((_, i) => shootHtml(shoot(i, 0, 0), 'a' + i)).join('')}${plantArt}</g>${plantPot}${extra}</g>`;

function water(el, before) {
  const place = frameOf(el), T0 = 950, T1 = 1850, rose = { x: 43, y: -64 };   // dökmeye başlama, bitiş; süzgecin yeri
  closeUp(el, scene(Array.from({ length: DROPS }, (_, i) => `<path class="w${i}" d="M0-5v6" stroke="#8fd3ee" stroke-width="2.600" stroke-linecap="round" opacity="0"/>`).join('') + CAN), [600, 1500, 650], (t, near, set) => {
    set('all', { transform: place(near) });
    const g = mix(before, before + 1, ease((t - T0 - 200) / (T1 - T0))), tilt = ease((t - T0 + 260) / 300) - ease((t - T1) / 280), here = ease((t - 380) / 420) - ease((t - T1 - 180) / 380);
    SHOOTS.forEach((_, i) => setShoot(set, 'a' + i, shoot(i, 0, shootLength(i, g))));
    set('sway', { transform: `rotate(${near * 1.3 * Math.sin(t / 170)} 39 84)` });
    set('can', { transform: `translate(${mix(170, 85, here)} ${mix(-100, -79, here)}) rotate(${-38 * tilt})`, opacity: clamp(here * 3) });
    for (let i = 0; i < DROPS; i++) {
      const p = (t / FALL + i * 0.618) % 1, born = t - p * FALL, col = (i % 5) - 2;
      set('w' + i, { transform: `translate(${rose.x + col * (2.8 + 4 * p) - 3 * p} ${rose.y + (142 + (i % 3) * 5) * p ** 1.6})`, opacity: born > T0 && born < T1 ? Math.min(1, (1 - p) * 5) : 0 });
    }
  });
}

function prune(el) {
  const place = frameOf(el), first = 560, each = 430, snip = 300, order = [1, 0, 2];   // makas sağdan gelir
  let snips = 0;
  closeUp(el, scene(SHOOTS.map((_, i) => `<g class="f${i}">${shootHtml(shoot(i, CUT, 1), 'b' + i)}</g>`).join('') + SHEARS), [600, 1650, 600], (t, near, set) => {
    set('all', { transform: place(near) });
    order.forEach((i, k) => {
      const at = first + k * each + snip, c = (t - at) / 620, mid = pointAt(i, 0.75), fall = clamp(c), dir = i === 0 ? -1 : 1;
      setShoot(set, 'a' + i, c < 0 ? shoot(i, 0, 1) : shoot(i, 0, CUT * (1 - ease((t - at) / 500))));
      set('f' + i, { opacity: c < 0 ? 0 : 1 - clamp((fall - 0.65) / 0.35), transform: `translate(${dir * 16 * fall} ${150 * fall * fall - 10 * Math.sin(Math.PI * Math.min(1, fall * 2))}) rotate(${dir * 95 * fall} ${mid.x} ${mid.y})` });
      if (c >= 0 && snips === k) { snips++; haptic(); }
    });
    // Makas daldan dala geçer; her dalda açılıp kapanır
    const q = clamp((t - first) / each / order.length) * order.length, k = Math.min(order.length - 1, Math.floor(q)), w = (t - first - k * each) / each;
    const spot = (j) => (j < 0 || j >= order.length ? { x: 170, y: -40 } : pointAt(order[j], CUT));
    const a = spot(k - 1), b = spot(k), go = ease(w / 0.55), out = ease((t - first - order.length * each) / 400), shut = clamp((w - 0.58) / 0.12) - clamp((w - 0.86) / 0.14) * (k < order.length - 1 ? 1 : 0);
    const x = mix(mix(a.x, b.x, go), 170, out) + 12, y = mix(mix(a.y, b.y, go), -40, out) - 8 * Math.sin(Math.PI * go) * (k ? 1 : 0), open = 26 * (1 - shut) + 1;
    set('shears', { transform: `translate(${x} ${y}) rotate(-8)`, opacity: clamp((t - first) / 120) * (1 - clamp((out - 0.6) / 0.4)) });
    set('sa', { transform: `rotate(${open})` }); set('sb', { transform: `rotate(${open})` });
    set('sway', { transform: `rotate(${near * 0.8 * Math.sin(t / 150)} 39 84)` });
  });
}

register({
  tendPlant(el) {
    if (closeUpOpen()) return;
    const before = stage;
    stage = stage >= STAGES ? 0 : stage + 1;
    write(stage);
    el.dataset.stage = stage; el.innerHTML = svgHtml();
    haptic();
    if (calmMotion()) return;
    if (stage) water(el, before); else prune(el);
  }
});
