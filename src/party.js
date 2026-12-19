// Kutlama: tema renklerinde havai fişek (canvas) ve ortada kısa bir söz. Dokunuşları engellemez, kendiliğinden gider.
// Hareket azaltma açıksa yalnız söz görünür.
import { $, esc, ribbonSvg } from './ui.js';

const SHOW = 3200;
let raf = 0, hideTimer = 0;

function colors() {
  const s = getComputedStyle(document.documentElement), v = (k) => s.getPropertyValue(k).trim();
  return [v('--accent'), v('--hl'), v('--sel'), `color-mix(in srgb, ${v('--accent')} 45%, ${v('--hl')})`];
}

export function fireworks(bursts = 5) {
  if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  stopFireworks();
  const W = window.innerWidth, H = window.innerHeight, dpr = Math.min(2, window.devicePixelRatio || 1);
  const cv = document.createElement('canvas');
  cv.id = 'fireworks'; cv.setAttribute('aria-hidden', 'true');
  cv.width = W * dpr; cv.height = H * dpr;
  document.body.append(cv);
  const g = cv.getContext('2d');
  if (!g) { cv.remove(); return; }
  g.scale(dpr, dpr);
  const pal = colors(), rnd = (a, b) => a + Math.random() * (b - a);
  // Roketler alttan çıkar; ilki hemen, sırayla sağa sola dağılır.
  const rockets = Array.from({ length: bursts }, (_, i) => ({ at: i * 0.28, x: W * (i % 2 ? rnd(0.58, 0.85) : rnd(0.15, 0.42)), y: H * rnd(0.14, 0.4), c: pal[i % pal.length], up: 0.45 }));
  const sparks = [];
  const burst = (r) => {
    for (let i = 0; i < 46; i++) {
      const a = (i / 46) * Math.PI * 2 + rnd(-0.08, 0.08), sp = rnd(70, 250);
      // Üçte biri kâğıt parçası: döne döne, daha yavaş düşer.
      sparks.push({ x: r.x, y: r.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: rnd(0.9, 1.5), t: 0, c: i % 4 ? r.c : pal[i % pal.length], page: i % 3 === 0, rot: rnd(0, 6), vr: rnd(-9, 9) });
    }
  };
  let last = performance.now(), time = 0;
  const frame = (now) => {
    const dt = Math.min(0.05, (now - last) / 1000); last = now; time += dt;
    g.clearRect(0, 0, W, H);
    for (const r of rockets) {
      const k = (time - r.at) / r.up;
      if (r.done || k < 0) continue;
      if (k >= 1) { r.done = true; burst(r); continue; }
      const y = H + (r.y - H) * (1 - (1 - k) ** 2);
      g.globalAlpha = 0.9; g.strokeStyle = r.c; g.lineWidth = 3; g.lineCap = 'round';
      g.beginPath(); g.moveTo(r.x, y); g.lineTo(r.x, y + 26 * (1 - k) + 6); g.stroke();
    }
    for (let i = sparks.length - 1; i >= 0; i--) {
      const p = sparks[i]; p.t += dt;
      if (p.t >= p.life) { sparks.splice(i, 1); continue; }
      const drag = Math.exp(-(p.page ? 2.6 : 1.9) * dt);
      p.vx *= drag; p.vy = p.vy * drag + (p.page ? 120 : 170) * dt;
      p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt;
      g.globalAlpha = Math.min(1, (p.life - p.t) * 2.2);
      g.fillStyle = p.c;
      if (p.page) { g.save(); g.translate(p.x, p.y); g.rotate(p.rot); g.fillRect(-4, -5.5, 8 * Math.abs(Math.cos(p.rot)) + 1, 11); g.restore(); }
      else { g.beginPath(); g.arc(p.x, p.y, 2.6, 0, 7); g.fill(); }
    }
    if (sparks.length || rockets.some((r) => !r.done)) raf = requestAnimationFrame(frame); else stopFireworks();
  };
  raf = requestAnimationFrame(frame);
}
function stopFireworks() {
  cancelAnimationFrame(raf);
  const cv = $('#fireworks');
  if (cv) cv.remove();
}

/** Havai fişek + ortada başlık ve en çok iki satır. */
export function party({ title, lines = [], big = false }) {
  const el = $('#party');
  el.innerHTML = `<div>${ribbonSvg(26, 36)}<p class="serif">${esc(title)}</p>${lines.filter(Boolean).map((l, i) => `<p class="${i ? 'mute' : 'lead'}">${esc(l)}</p>`).join('')}</div>`;
  el.classList.remove('on'); void el.offsetWidth; el.classList.add('on');
  fireworks(big ? 8 : 5);
  clearTimeout(hideTimer);
  hideTimer = setTimeout(() => { el.classList.remove('on'); el.innerHTML = ''; }, SHOW);
}
