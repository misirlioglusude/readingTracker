// Raftaki eşyaya yakından bakma (fincan, bitki): eşya raftan ekrana yaklaşır, sahnesi oynar, rafına döner.
const clamp = (v) => Math.min(1, Math.max(0, v));
const ease = (v) => { const p = clamp(v); return p < 0.5 ? 4 * p ** 3 : 1 - (2 - 2 * p) ** 3 / 2; };
const mix = (a, b, p) => a + (b - a) * p;
export { clamp, ease, mix };

let active = null;   // { stop }
export const closeUpOpen = () => !!active;
/** Geri tuşu: eşya hemen rafına döner. */
export function cancelCloseUp() { if (active) active.stop(); }
export const calmMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * @param el raftaki öğe (sahne boyunca görünmez) @param html ekran boyu svg'nin içi; parçalar class adıyla bulunur
 * @param time [yaklaşma, sahne, dönüş] ms
 * @param draw (t, near, set) her karede: near 0 rafta – 1 yakında; set(class, {öznitelik: değer})
 * @param done rafına dönünce (erken kapatılınca çağrılmaz)
 */
export function closeUp(el, html, [come, scene, back], draw, done = () => {}) {
  if (active) return;
  const root = document.createElement('div'), all = come + scene + back, parts = {};
  root.className = 'pull closeup'; root.setAttribute('aria-hidden', 'true');
  root.innerHTML = `<i class="pdim"></i><svg width="${window.innerWidth}" height="${window.innerHeight}">${html}</svg>`;
  const set = (c, o) => { for (const e of parts[c] || (parts[c] = [...root.querySelectorAll('.' + c)])) for (const k in o) e.setAttribute(k, o[k]); };
  const paint = (t) => {
    const near = t < come + scene ? ease(t / come) : 1 - ease((t - come - scene) / back);
    root.firstChild.style.opacity = near;
    draw(t, near, set);
  };
  let raf, start;
  const stop = () => { cancelAnimationFrame(raf); root.remove(); el.style.opacity = ''; active = null; };
  const frame = (now) => {
    start = start || now;
    if (now - start >= all) { stop(); done(); return; }
    paint(now - start);
    raf = requestAnimationFrame(frame);
  };
  paint(0);
  document.body.append(root);
  el.style.opacity = '0';
  active = { stop };
  root.addEventListener('click', stop);   // beklemek istemeyen dokunur
  raf = requestAnimationFrame(frame);
}
