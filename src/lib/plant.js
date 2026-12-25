// Raftaki bitkinin uzayan dalları: büyümeye göre çizgi ve yapraklar. Saf: tests/plant.test.js. Oynatan: src/plant.js
// Ölçüler saksı çiziminin (screens/art.js) 78×128 alanına göre; dallar yukarı taşar, raf boyunu (178) aşmaz.
export const STAGES = 2;     // kaç sulamada tam uzar; sonraki dokunuş budar
export const CUT = 0.5;      // makasın dalı kestiği yer (0 dip, 1 uç)
/** Dallar: dip, büküm, uç; mid: ilk sulamadan sonraki boyu (yapraklar arasından görünecek kadar). */
export const SHOOTS = [
  { p: [38, 86, 24, 20, 8, -14], mid: 0.78 },
  { p: [40, 86, 56, 10, 72, -22], mid: 0.72 },
  { p: [39, 86, 34, -10, 44, -40], mid: 0.68 }
];
const LEAVES = [0.56, 0.68, 0.8, 0.9];
const n = (v) => +v.toFixed(2);

/** Büyüme (0–2) → dalın boyu (0–1). */
export const shootLength = (i, g) => (g <= 1 ? g * SHOOTS[i].mid : SHOOTS[i].mid + (1 - SHOOTS[i].mid) * Math.min(1, g - 1));

export function pointAt(i, u) {
  const [x0, y0, x1, y1, x2, y2] = SHOOTS[i].p, v = 1 - u;
  const dx = 2 * v * (x1 - x0) + 2 * u * (x2 - x1), dy = 2 * v * (y1 - y0) + 2 * u * (y2 - y1);
  return { x: v * v * x0 + 2 * v * u * x1 + u * u * x2, y: v * v * y0 + 2 * v * u * y1 + u * u * y2, a: (Math.atan2(dy, dx) * 180) / Math.PI };
}

/** Dalın u0–u1 arası: gövde çizgisi ve yaprakların yeri (sonuncusu uçtaki yaprak). */
export function shoot(i, u0, u1) {
  const a = pointAt(i, u0), b = pointAt(i, u1), [x0, y0, x1, y1, x2, y2] = SHOOTS[i].p;
  // Bézier parçasının denetim noktası
  const cx = (1 - u0) * ((1 - u1) * x0 + u1 * x1) + u0 * ((1 - u1) * x1 + u1 * x2), cy = (1 - u0) * ((1 - u1) * y0 + u1 * y1) + u0 * ((1 - u1) * y1 + u1 * y2);
  const place = (q, turn, s) => `translate(${n(q.x)} ${n(q.y)}) rotate(${n(q.a + turn)}) scale(${n(s)})`;
  return {
    stem: `M${n(a.x)} ${n(a.y)}Q${n(cx)} ${n(cy)} ${n(b.x)} ${n(b.y)}`,
    leaves: [...LEAVES.map((u, k) => place(pointAt(i, u), k % 2 ? 48 : -48, u < u0 ? 0 : Math.min(1, Math.max(0, (u1 - u) / 0.16)) * (1.05 - u * 0.35))),
      place(b, 0, u1 > u0 ? Math.min(1, u1 / 0.4) * 0.72 : 0)]
  };
}
