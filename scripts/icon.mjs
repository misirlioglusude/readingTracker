// Uygulama ikonu: yeşil duvarda raf. Tek çizimden iPhone PNG'si ve Android vektörleri üretilir (ikisi birlikte değişsin).
//   node scripts/icon.mjs
import { writeFileSync } from 'node:fs';
import { chromium } from 'playwright';

const WALL = '#1E7553', SHELF = '#063D28', LIP = '#0F5A3E', RIBBON = '#F97316', Y0 = 800;   // Y0: rafın üst çizgisi (1024'lük çizimde)
// [x, genişlik, boy, renk, şerit rengi, eğim]
const BOOKS = [[120, 176, 560, '#E2402D', '#3B0604', 0], [308, 146, 460, '#E9B434', '#4A2600', 0], [466, 190, 650, '#EFDCC2', '#A3461F', 0], [768, 146, 520, '#12263B', '#FF5A3C', -12]];
const box = (x, y, w, h, r = 0) => (r ? `M${x + r},${y}h${w - 2 * r}a${r},${r} 0 0 1 ${r},${r}v${h - 2 * r}a${r},${r} 0 0 1 ${-r},${r}h${2 * r - w}a${r},${r} 0 0 1 ${-r},${-r}v${2 * r - h}a${r},${r} 0 0 1 ${r},${-r}z` : `M${x},${y}h${w}v${h}h${-w}z`);
const ribbon = 'M524,124a14,14 0 0 1 14,-14h46a14,14 0 0 1 14,14V490l-37,-34l-37,34z';   // krem kitaptan sarkan ayraç
const bands = ([x, w, h]) => [box(x, Y0 - h + 64, w, 30), box(x, Y0 - 94, w, 30)];

const shapes = BOOKS.map((b) => ({ rot: b[5], x: b[0], paths: [[box(b[0], Y0 - b[2], b[1], b[2], 22), b[3]], ...bands(b).map((d) => [d, b[4]])] }));
const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024" width="1024" height="1024" style="display:block"><rect width="1024" height="1024" fill="${WALL}"/>
${shapes.map((s) => `<g transform="rotate(${s.rot} ${s.x} ${Y0})">${s.paths.map(([d, c]) => `<path d="${d}" fill="${c}"/>`).join('')}</g>`).join('\n')}
<path d="${ribbon}" fill="${RIBBON}"/><rect y="${Y0}" width="1024" height="224" fill="${SHELF}"/><rect y="${Y0}" width="1024" height="30" fill="${LIP}"/></svg>`;

const browser = await chromium.launch(), page = await browser.newPage({ viewport: { width: 1024, height: 1024 } });
await page.setContent(`<style>*{margin:0}</style>${svg}`);
await page.screenshot({ path: 'ios/App/App/Assets.xcassets/AppIcon.appiconset/AppIcon-512@2x.png' });
await browser.close();

// Android: kitaplar her maske biçiminde (daire dahil) görünen alana sığsın diye küçülür; raf kenardan kenara.
const K = 0.066, SHELF_Y = 75, TX = 54 - 516.5 * K, TY = SHELF_Y - Y0 * K;
const p = (d, c, extra = '') => `<path android:pathData="${d}" android:fillColor="${c}"${extra}/>`;
const group = (rot, x, body) => `        <group android:rotation="${rot}" android:pivotX="${x}" android:pivotY="${Y0}">${body}</group>`;
const vector = (body, after) => `<?xml version="1.0" encoding="utf-8"?>
<!-- scripts/icon.mjs üretir; elle değiştirme. -->
<vector xmlns:android="http://schemas.android.com/apk/res/android" android:width="108dp" android:height="108dp" android:viewportWidth="108" android:viewportHeight="108">
    <group android:scaleX="${K}" android:scaleY="${K}" android:translateX="${TX.toFixed(3)}" android:translateY="${TY.toFixed(3)}">
${body}
    </group>
    ${after}
</vector>
`;
const RES = 'android/app/src/main/res/drawable/';
writeFileSync(RES + 'ic_launcher_foreground.xml', vector([...shapes.map((s) => group(s.rot, s.x, s.paths.map(([d, c]) => p(d, c)).join(''))), '        ' + p(ribbon, RIBBON)].join('\n'),
  p(box(0, SHELF_Y, 108, 33), SHELF) + p(box(0, SHELF_Y, 108, 2), LIP)));
// Tek renkli (temalı) ikon: şeritler ve ayraç boşluk olarak kesilir.
const hole = ' android:fillType="evenOdd"';
writeFileSync(RES + 'ic_launcher_mono.xml', vector(BOOKS.map((b, i) => group(b[5], b[0], p(box(b[0], Y0 - b[2], b[1], b[2], 22) + (i === 2 ? bands(b)[1] + ribbon : bands(b).join('')), '#FFFFFF', hole))).join('\n'),
  p(box(20, SHELF_Y + 1, 68, 3.5), '#FFFFFF')));
