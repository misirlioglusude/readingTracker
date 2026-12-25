// Çizimler: havada, tek dizi hâlinde duran kitaplar (TASARIM-REHBERI.md 8). Düz renkli zeminin üstünde durur; çerçevesi yoktur.
const PAPER = '#fff6e8', EDGE = '#e0cbae';

/** Yatık kitap: sırtı solda, sayfa kenarı sağda. */
const slab = (x, y, w, h, rot, c, band) => `<g transform="translate(${x} ${y}) rotate(${rot} ${w / 2} ${h / 2})">
  <rect width="${w}" height="${h}" rx="${h * 0.2}" fill="${c}"/><rect x="${h * 0.42}" y="${h * 0.17}" width="${w - h * 0.42 + 1}" height="${h * 0.66}" rx="3" fill="${PAPER}"/>
  <path d="M${h * 0.5} ${h * 0.38}H${w - 6}M${h * 0.5} ${h * 0.6}H${w - 12}" stroke="${EDGE}" stroke-width="2" stroke-linecap="round"/>
  <path d="M${h * 0.42} ${h * 0.17}V${h * 0.83}" stroke="#000" stroke-opacity=".18" stroke-width="4"/>
  ${band ? `<rect x="${w * 0.7}" y="${h * 0.17}" width="13" height="${h * 1.05}" fill="${band}"/>` : ''}</g>`;
/** Ayakta duran kitap (ön kapak). */
const front = (x, y, w, h, rot, c, ink) => `<g transform="translate(${x} ${y}) rotate(${rot} ${w / 2} ${h / 2})">
  <rect x="7" y="6" width="${w}" height="${h - 4}" rx="7" fill="${PAPER}"/><rect width="${w}" height="${h}" rx="8" fill="${c}"/>
  <path d="M12 0V${h}" stroke="#000" stroke-opacity=".16" stroke-width="5"/>
  <path d="M28 ${h * 0.2}H${w - 18}M28 ${h * 0.3}H${w - 38}" stroke="${ink}" stroke-width="9" stroke-linecap="round"/>
  <circle cx="${w * 0.58}" cy="${h * 0.66}" r="${w * 0.2}" fill="${ink}" opacity=".9"/></g>`;
const bits = (c) => [[34, 96, 20], [262, 52, -30], [22, 236, 40], [280, 214, 12], [58, 330, -18]].map(([x, y, r]) => `<rect x="${x}" y="${y}" width="13" height="9" rx="2" fill="${c}" opacity=".85" transform="rotate(${r} ${x} ${y})"/>`).join('');
const svg = (body) => `<svg viewBox="0 0 300 360" aria-hidden="true">${body}</svg>`;

/** Havada üst üste kitaplar. @param c beş kapak rengi */
export const stackArt = (c, bit = PAPER) => svg(`${bits(bit)}${slab(78, 16, 152, 40, -9, c[0])}${slab(52, 84, 196, 46, 5, c[1], c[3])}${slab(72, 156, 164, 38, -4, c[2])}
  ${slab(44, 220, 212, 50, 3, c[3], c[0])}${slab(66, 300, 178, 42, -2, c[4])}`);
/** Ayracı sayfa numarasını gösteren tek kitap. */
export const markArt = (c, bit = PAPER) => svg(`${bits(bit)}${front(66, 26, 170, 244, 7, c[0], c[1])}
  <g transform="rotate(7 150 150)"><path d="M184 18h34v112l-17-15-17 15z" fill="${c[2]}"/></g>
  <g transform="rotate(-5 150 310)"><rect x="70" y="284" width="168" height="58" rx="29" fill="${PAPER}"/>
  <path d="M104 313h46" stroke="${EDGE}" stroke-width="9" stroke-linecap="round"/><circle cx="208" cy="313" r="20" fill="${c[2]}"/><path d="M208 322v-18m-8 8l8-8 8 8" stroke="${PAPER}" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" fill="none"/></g>`);
/** Yan yana, farklı yükseklikte süzülen kitaplar. */
export const rowArt = (c, bit = PAPER) => svg(`${bits(bit)}${front(16, 96, 112, 164, -10, c[0], c[3])}${front(172, 40, 108, 158, 9, c[1], c[4])}${front(94, 156, 124, 182, 2, c[2], c[0])}`);

/** Raftaki eşyalar: rafın boş kalan ucunda durur (kitap paletinin renkleriyle). */
/** Bitki iki parça: dipteki yapraklar ve saksı; uzayan dallar (src/plant.js) yaprakların arkasında, saksının üstünde durur. */
export const plantArt = `<g fill="#1e7553"><path d="M38 84C36 52 22 34 6 30c-2 26 10 46 32 54z"/><path d="M40 84c0-34 14-54 32-60 4 28-8 50-32 60z"/></g><path d="M39 88C28 58 30 28 40 4c12 24 12 56-1 84z" fill="#2f7075"/><path d="M39 86C36 60 37 40 40 22" stroke="#fff6de" stroke-opacity=".35" stroke-width="2.5" fill="none" stroke-linecap="round"/>`;
export const plantPot = `<path d="M15 82h48l-6 46H21z" fill="#e2402d"/><rect x="11" y="78" width="56" height="13" rx="4" fill="#3b0604"/>`;
/** Parçaları src/mug.js oynatır: duman (s1, s2), akış, damlalar, fincan (mbody), cezve. */
export const mugArt = `<svg width="78" height="92" viewBox="0 0 78 92" aria-hidden="true"><g fill="none" stroke="#b5a598" stroke-width="4" stroke-linecap="round" stroke-opacity=".7"><path class="s1" d="M22 28c-6-8 6-12 0-21"/><path class="s2" d="M39 28c-6-8 6-12 0-21"/></g>
  <rect class="pour" x="28" y="8" width="5" height="34" rx="2.5" fill="#5a2f1a"/><circle class="d1" cx="25" cy="37" r="3" fill="#5a2f1a"/><circle class="d2" cx="37" cy="37" r="2.5" fill="#5a2f1a"/>
  <g class="mbody"><path d="M54 50h7a10 10 0 010 21h-8" fill="none" stroke="#2f7075" stroke-width="7"/><path d="M6 38h50v38a16 16 0 01-16 16H22A16 16 0 016 76z" fill="#2f7075"/><path d="M6 52h50v9H6z" fill="#ffb23e"/></g>
  <g class="cezve"><path d="M-12-9l-32-9" stroke="#5a2f1a" stroke-width="5" stroke-linecap="round"/><path d="M-12-12h24l4 19a7 7 0 01-7 8H-9a7 7 0 01-7-8z" fill="#c0692f"/><path d="M-13-16h30l-5 6h-24z" fill="#8f4620"/></g></svg>`;
