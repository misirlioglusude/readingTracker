// Kitaplıkta kitaba dokununca: kitap raftan çekilir, kapağını dönüp yaklaşır, sayfaları açılır; sonra kitap sayfası gelir.
// Kutu üç boyutludur (kapak, sırt, sayfalar) ve son boyunda çizilip küçültülerek başlar: büyürken yazılar bulanmasın.
import { coverHtml } from './ui.js';

const LIFT = 190, TURN = 400, OPEN = 460, FADE = 220;   // ms: raftan çekme, dönüp yaklaşma, kapağın açılması, sayfaya geçiş
const EASE = 'cubic-bezier(.4, 0, .2, 1)';
let active = null;   // { finish, cancel }

export const pulling = () => !!active;
/** Geri tuşu: kitap rafına döner, sayfa açılmaz. */
export function cancelPull() { if (active) active.cancel(); }

/**
 * @param el raftaki kitap düğmesi (sırt ya da öne bakan kapak)
 * @param open kitap sayfasını açar; hareket azaltılmışsa ya da kitap görünmüyorsa hemen çağrılır
 */
export function pullBook(el, b, open) {
  if (active) return;
  const face = el.querySelector('.cover'), from = (face || el).getBoundingClientRect();
  if (!el.animate || !from.width || window.matchMedia('(prefers-reduced-motion: reduce)').matches) { open(); return; }

  // Son boy: kapak ekranın yarısını geçmez. d: kitabın kalınlığı (raftaki sırtın genişliği)
  const vw = window.innerWidth, vh = window.innerHeight, ratio = face ? 92 / 136 : 148 / 219;
  const h = Math.min(vh * 0.5, (Math.min(vw, 480) * 0.6) / ratio), w = h * ratio, k0 = from.height / h, d = face ? h * 0.12 : from.width / k0;
  const root = document.createElement('div');
  root.className = 'pull'; root.setAttribute('aria-hidden', 'true');
  root.innerHTML = `<i class="pdim"></i><div class="pmove" style="width:${w}px;height:${h}px;left:${(vw - w) / 2}px;top:${(vh - h) / 2}px;perspective:${h * 4}px">
    <div class="pbook" style="transform-origin:50% 50% ${-d / 2}px"><i class="pback" style="transform:translateZ(${-d}px)"></i><i class="ppage"></i>${face ? '<i class="pmark"></i>' : ''}
      ${face ? '' : `<div class="pspine" style="width:${d}px;left:${-d}px"></div>`}<i class="pleaf"></i><i class="pleaf"></i><i class="pleaf"></i>
      <div class="pcover"><div class="pfront">${coverHtml(b, face ? 'lg' : 'xl')}</div><i class="pinside"></i></div></div></div>`;
  const $ = (s) => root.querySelector(s), move = $('.pmove'), box = $('.pbook');
  $('.pfront').style.zoom = h / (face ? 136 : 219);
  if (face) { const z = h / 136, m = $('.pmark').style; m.width = 13 * z + 'px'; m.right = 16 * z + 'px'; m.top = -15 * z + 'px'; }   // raftaki ayraç ucuyla aynı yerde
  if (!face) {   // raftaki sırtın aynısı, büyük boyda
    const s = document.createElement('span');
    s.className = 'spine pal'; s.style.cssText = el.style.cssText; s.innerHTML = el.innerHTML; s.style.zoom = 1 / k0;
    $('.pspine').append(s);
  }
  document.body.append(root);

  const x0 = from.left + from.width / 2 - vw / 2, y0 = from.top + from.height / 2 - vh / 2;
  const at = (x, y, k) => `translate(${x}px, ${y}px) scale(${k})`;
  const near = LIFT + TURN, end = near + OPEN, all = end + FADE;
  const play = (e, frames, o) => e.animate(frames, { fill: 'both', easing: EASE, ...o });
  // Kitap önce rafın üstüne yükselir, sonra ortaya gelir; kapak açılırken sayfaya doğru yaklaşılır
  play(move, [
    { transform: at(x0, y0, k0), offset: 0, easing: 'cubic-bezier(.2, .7, .3, 1)' },
    { transform: at(x0, y0 - from.height * 0.22, k0 * 1.1), offset: LIFT / all, easing: EASE },
    { transform: at(0, 0, 1), offset: near / all, easing: 'cubic-bezier(.45, 0, .7, .6)' },
    { transform: at(w * 0.1, 0, 1.3), offset: end / all, easing: 'linear' },
    { transform: at(0, 0, 1.62), offset: 1 }
  ], { duration: all, easing: 'linear' });
  const flat = `translateZ(${-d / 2}px) rotateY(0deg)`;
  if (face) box.style.transform = flat;
  else play(box, [{ transform: `translateZ(${-w / 2}px) rotateY(90deg)` }, { transform: flat }], { delay: LIFT * 0.7, duration: TURN + LIFT * 0.3 });
  play($('.pdim'), [{ opacity: 0 }, { opacity: 1 }], { duration: near });
  play($('.pcover'), [{ transform: 'rotateY(0deg)' }, { transform: 'rotateY(-168deg)' }], { delay: near - 40, duration: OPEN });
  root.querySelectorAll('.pleaf').forEach((e, i) => play(e, [{ transform: 'rotateY(0deg)' }, { transform: `rotateY(${-150 - i * -6}deg)` }], { delay: near + 60 + (2 - i) * 70, duration: OPEN - 60 }));
  el.style.opacity = '0';   // rafta yeri boş kalır

  let timer;
  const stop = () => { clearTimeout(timer); active = null; el.style.opacity = ''; };
  const finish = () => {
    if (!active) return;
    stop(); open();
    root.classList.add('out');   // artık dokunuşu tutmaz, kitap sayfasının üstünde söner
    play(move, [{ opacity: getComputedStyle(move).opacity }, { opacity: 0 }], { duration: FADE });
    setTimeout(() => root.remove(), FADE);
  };
  active = { finish, cancel() { stop(); root.remove(); } };
  root.addEventListener('click', finish);   // beklemek istemeyen dokunur, sayfa hemen açılır
  timer = setTimeout(finish, end);
}
