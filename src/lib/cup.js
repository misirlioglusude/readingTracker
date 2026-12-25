// Raftaki fincanın üç boyutlu duruşu: eğim açısından çizgiler. Saf: tests/cup.test.js. Oynatan: src/mug.js
// Ölçüler raftaki çizimle (screens/art.js mugArt) aynı; (0, 0) ağzın ortası. Açı 0: yandan, 90: tam tepeden.
export const R = 25, H = 54;
const IN = R - 2.4, BEND = H - 16, FLOOR = H - 3;
/** Kahvenin ağızdan derinliği: dolu, bir yudum sonra, bitince (dipte yalnız telve). */
export const LEVELS = [7, 27, FLOOR];

/** O derinlikte fincanın iç yarıçapı: dibe doğru yuvarlanarak daralır. */
export const innerRadius = (d) => (d <= BEND ? IN : IN - (IN - 10) * ((Math.min(d, FLOOR) - BEND) / (FLOOR - BEND)) ** 2);

const n = (v) => +v.toFixed(2);
/**
 * @param deg eğim (0–90) @param level kahvenin derinliği @param slosh içerken yüzeyin dudağa kayması (0–1)
 * @returns svg yolları ve elipsler ({cy, rx, ry})
 */
export function cup(deg, level, slosh = 0) {
  const a = (deg * Math.PI) / 180, s = Math.sin(a), c = Math.cos(a);
  const y1 = BEND * c, yb = Math.max(H * c + 9 * s, y1 + R * s), px = 9 * c, qx = 17.8 * c + 13.8 * s, qy = y1 + (yb - y1) * 0.55;
  const ring = (d, r) => ({ cy: n(d * c), rx: n(r), ry: n(r * s) });
  const front = (y, flip) => `A${R} ${n(R * s)} 0 0 ${flip ? 1 : 0} ${flip ? -R : R} ${n(y)}`;   // ön yarı (elipsin altı)
  const surface = ring(level, innerRadius(level));
  surface.cy = n(surface.cy + slosh * 5 * s);
  return {
    body: `M${-R} 0V${n(y1)}C${-R} ${n(qy)} ${n(-qx)} ${n(yb)} ${n(-px)} ${n(yb)}H${n(px)}C${n(qx)} ${n(yb)} ${R} ${n(qy)} ${R} ${n(y1)}V0Z`,
    band: `M${-R} ${n(14 * c)}${front(14 * c)}V${n(23 * c)}${front(23 * c, true)}Z`,
    handle: `M23 ${n(12 * c)}h7a10 ${n(Math.max(10.5 * c, 0.01))} 0 010 ${n(21 * c)}h-8`,
    rim: ring(0, R), inner: ring(0, IN), bend: ring(BEND + 4, innerRadius(BEND + 4)), surface
  };
}
