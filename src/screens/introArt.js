// Tanıtım sayfalarının çizimleri (S1–S5). Aynı tuval (300×230), yalnız tema renkleri: her temada doğru görünür
// (koyu parça --sel: koyu temada açık renge döner).
const svg = (body) => `<svg viewBox="0 0 300 230" aria-hidden="true"><ellipse cx="150" cy="212" rx="128" ry="12" fill="var(--line)"/>${body}</svg>`;
const paper = 'fill="var(--card)" stroke="var(--line2)" stroke-width="2"';
const line = (d, w = 4) => `<path d="${d}" stroke="var(--line)" stroke-width="${w}" stroke-linecap="round" fill="none"/>`;
const ribbon = (x, y, w, h) => `<path d="M${x} ${y}h${w}v${h}l-${w / 2}-${w / 2}-${w / 2} ${w / 2}z" fill="var(--accent)"/>`;

const book = svg(`<path d="M150 52C112 36 62 34 22 44v152c40-10 90-8 128 8z" fill="var(--card)" stroke="var(--line2)" stroke-width="2"/>
  <path d="M150 52c38-16 88-18 128-8v152c-40-10-90-8-128 8z" fill="var(--card)" stroke="var(--line2)" stroke-width="2"/>
  <path d="M150 52v152" stroke="var(--line2)" stroke-width="2"/>
  <g stroke="var(--line)" stroke-width="3" stroke-linecap="round" fill="none">
    <path d="M42 72c30-6 62-6 90 2M42 92c30-6 62-6 90 2M42 112c30-6 62-6 90 2M42 132c30-6 62-6 90 2M42 152c30-6 54-6 74 0"/>
    <path d="M168 74c28-8 60-8 90-2M168 114c28-8 60-8 90-2M168 134c28-8 60-8 90-2M168 154c28-8 60-8 90-2"/></g>
  <path d="M166 86c30-6 62-6 94 0v14c-32-6-64-6-94 0z" fill="var(--hl)"/>
  <path d="M168 93c28-7 60-7 90-1" stroke="var(--mute)" stroke-width="3" stroke-linecap="round" fill="none" opacity=".6"/>
  <path d="M200 40h22v188l-11-10-11 10z" fill="var(--accent)"/>`);

// Sayaç: dolmakta olan halka, altında okunan günler
const timer = svg(`<circle cx="150" cy="92" r="76" ${paper}/><rect x="138" y="2" width="24" height="11" rx="4" fill="var(--sel)"/>
  <circle cx="150" cy="92" r="60" fill="none" stroke="var(--track)" stroke-width="10"/>
  <circle cx="150" cy="92" r="60" fill="none" stroke="var(--accent)" stroke-width="10" stroke-linecap="round" stroke-dasharray="264 400" transform="rotate(-90 150 92)"/>
  <path d="M150 92V54M150 92l22 14" stroke="var(--ink)" stroke-width="6" stroke-linecap="round" fill="none"/><circle cx="150" cy="92" r="6" fill="var(--ink)"/>
  ${[0, 1, 2, 3, 4, 5, 6].map((i) => `<circle cx="${60 + i * 30}" cy="198" r="11" ${i < 5 ? 'fill="var(--accent)"' : i === 5 ? 'fill="var(--bg)" stroke="var(--accent)" stroke-width="2.5" stroke-dasharray="5 4"' : 'fill="var(--bg)" stroke="var(--line2)" stroke-width="2"'}/>`).join('')}`);

// Kitaplık: rafta sırtlar, öne dönük bir kapak
const shelf = svg(`${[[34, 26, 118, 'sel'], [63, 20, 100, 'hl'], [86, 30, 130, 'accent'], [119, 22, 108, 'shelf']].map(([x, w, h, c]) =>
    `<rect x="${x}" y="${186 - h}" width="${w}" height="${h}" rx="3" fill="var(--${c})"/><path d="M${x + 5} ${200 - h}h${w - 10}" stroke="var(--bg)" stroke-width="3" opacity=".55"/>`).join('')}
  <rect x="150" y="62" width="84" height="124" rx="5" ${paper}/><path d="M162 62v124" stroke="var(--line2)" stroke-width="2"/>
  ${line('M174 92h46M174 106h34', 5)}${ribbon(206, 58, 14, 42)}
  <rect x="244" y="76" width="22" height="114" rx="3" fill="var(--sel)" transform="rotate(9 255 190)"/>
  <rect x="18" y="186" width="264" height="12" rx="3" fill="var(--shelf)"/>`);

// Alıntı: kâğıt kart, fosforlu satır, tırnak
const quote = svg(`<rect x="66" y="26" width="178" height="166" rx="12" fill="var(--track)" transform="rotate(7 155 110)"/>
  <rect x="58" y="22" width="178" height="172" rx="12" ${paper}/>
  <path d="M78 74c0-18 8-28 22-32v10c-6 3-9 8-9 13h9v19H78zM108 74c0-18 8-28 22-32v10c-6 3-9 8-9 13h9v19h-22z" fill="var(--accent)"/>
  <rect x="76" y="104" width="142" height="16" rx="3" fill="var(--hl)"/><rect x="76" y="124" width="104" height="16" rx="3" fill="var(--hl)"/>
  <path d="M82 112h130M82 132h92" stroke="var(--hl-ink)" stroke-width="3.5" stroke-linecap="round" opacity=".6"/>
  ${line('M78 160h60M78 174h40')}${ribbon(196, 18, 20, 54)}`);

// İstatistik: okuma takvimi ve yükselen çubuklar
const HEAT = [0, 1, 2, 1, 3, 1, 3, 0, 2, 4, 2, 4, 3, 1, 4, 3, 4, 4];
const FILL = ['var(--track)', 'color-mix(in srgb, var(--hl) 55%, var(--card))', 'var(--hl)', 'color-mix(in srgb, var(--hl) 50%, var(--accent))', 'var(--accent)'];
const stats = svg(`<rect x="44" y="14" width="212" height="182" rx="14" ${paper}/>
  ${HEAT.map((v, i) => `<rect x="${64 + (i % 6) * 30}" y="${32 + Math.floor(i / 6) * 22}" width="22" height="16" rx="4" style="fill:${FILL[v]}"/>`).join('')}
  <path d="M62 180h176" stroke="var(--line2)" stroke-width="2"/>
  ${[18, 30, 24, 42, 52, 66].map((h, i) => `<rect x="${66 + i * 30}" y="${180 - h}" width="18" height="${h}" rx="3" fill="var(--${i === 5 ? 'accent' : 'sel'})"/>`).join('')}`);

export const INTRO_ART = [book, timer, shelf, quote, stats];
