// Akıcılık ölçümü: her sahnede çizilen kareler, atlanan kareler, en uzun ara ve dokunuşun kendi işi.
//   npm run fps                              # tarayıcı: 1×, 4×, 6× yavaşlatılmış işlemci, 27 ve 600 kitap
//   npm run fps -- --cpu 6 --books 600 --only sekme,arama
//   npm run fps -- --serve --books 600       # dist/'i ölçümle sunar: adresi telefonda ya da simülatörde Safari'de aç, sonuç buraya yazılır
//   npm run fps -- --cdp http://localhost:9333  # Android'deki uygulamanın kendisi; ÖNCE: adb forward tcp:9333 localabstract:webview_devtools_remote_<pid>
//                                            # telefondaki defterin yerine örnek kitaplar yazılır: yalnız geçici sanal telefonda kullan
// iPhone'da kodla kaydırma gerçek parmaktan yavaş görünür (parmak kaydırması ayrı iş parçacığında): "kaydırma" satırını orada ekran kaydıyla doğrula.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname } from 'node:path';
import { startServer, launch, openApp, seed } from './lib.mjs';

const has = (k) => process.argv.includes('--' + k), arg = (k, d) => (has(k) ? process.argv[process.argv.indexOf('--' + k) + 1] : d);
const cpus = arg('cpu', '1,4,6').split(',').map(Number), sizes = arg('books', '27,600').split(',').map(Number), only = arg('only', '').split(',').filter(Boolean);
const DAY = 864e5, script = await readFile(new URL('fps-page.js', import.meta.url), 'utf8');

function library(n) {
  const s = seed();
  for (let i = s.books.length; i < n; i++) s.books.push({ id: 'x' + i, title: ['Kısa', 'Orta Uzunlukta Bir Kitap', 'Çok Uzun Adı Olan Bir Kitabın Üçüncü Baskısı'][i % 3] + ' ' + i, author: 'Yazar ' + (i % 90), pages: 90 + (i * 37) % 700, page: 0,
    status: i % 4 ? 'done' : 'tbr', isbn: '', cover: '', rating: i % 6, added: Date.now() - i * DAY, finished: i % 4 ? Date.now() - i * DAY : null, quotes: [] });
  return s;
}
function table(title, rows) {
  console.log(`\n${title}\nsahne           süre     fps  atlanan  en uzun ara  >34 ms  dokunuş işi`);
  for (const r of rows) console.log(`${r.name.padEnd(14)}${(r.ms + ' ms').padStart(8)}${String(r.fps).padStart(6)}${('%' + r.drop).padStart(8)}${(r.gap + ' ms').padStart(12)}${String(r.slow).padStart(8)}${(r.job === null ? '' : r.job + ' ms').padStart(12)}${r.gap > 100 || r.fps < 50 ? '  ←' : ''}`);
}

if (has('serve')) {
  const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.json': 'application/json', '.svg': 'image/svg+xml' };
  const css = arg('css', '');   // denenecek ek stil (nedeni bulmak için)
  const boot = (n) => `${css ? `addEventListener('DOMContentLoaded',()=>{const c=document.createElement('style');c.textContent=${JSON.stringify(css)};document.head.append(c);});` : ''}localStorage.clear();localStorage.setItem('sayfa.v2',${JSON.stringify(JSON.stringify(library(n)))});localStorage.setItem('sayfa.v2.at',String(Date.now()+1e9));${script}
    addEventListener('load',()=>{const s=performance.now();(function w(){if(document.querySelector('.herobox,.spread')&&!document.querySelector('#boot')){const open=Math.round(performance.now());__fps(${JSON.stringify(only)}).then((rows)=>fetch('/__result',{method:'POST',body:JSON.stringify({open,ua:navigator.userAgent,rows})}));}else if(performance.now()-s<30000)setTimeout(w,20);})();});`;
  let n = sizes[0];
  const srv = createServer(async (q, r) => {
    const u = new URL(q.url, 'http://x');
    if (u.pathname === '/__result') { let b = ''; for await (const c of q) b += c; const d = JSON.parse(b); r.end('ok'); table(`${n} kitap, açılış ${d.open} ms, ${d.ua}`, d.rows); process.exit(0); }
    if (u.pathname === '/__fps.js') { r.setHeader('content-type', 'text/javascript'); r.end(boot(n)); return; }
    const f = u.pathname === '/' ? '/index.html' : u.pathname;
    if (u.searchParams.get('n')) n = +u.searchParams.get('n');
    try {
      let b = await readFile(new URL('../dist' + f.replace(/\.\./g, ''), import.meta.url));
      if (f === '/index.html') b = String(b).replace(/<meta[^>]*Content-Security-Policy[^>]*>/, '').replace('<head>', '<head><script src="/__fps.js"></script>');
      r.setHeader('content-type', TYPES[extname(f)] || 'application/octet-stream'); r.end(b);
    } catch (e) { r.statusCode = 404; r.end(); }
  }).listen(+arg('port', 5199), '127.0.0.1');
  console.log('http://localhost:' + arg('port', 5199));
} else if (has('cdp')) {
  // Uygulama içi web görünümü Playwright'ın bağlantısını desteklemez; tek komut yeter
  const [target] = (await (await fetch(arg('cdp') + '/json')).json()).filter((x) => x.type === 'page');
  const run = async (expression) => {
    const ws = new WebSocket(target.webSocketDebuggerUrl);
    await new Promise((ok, no) => { ws.onopen = ok; ws.onerror = no; });
    const out = await new Promise((ok) => { ws.onmessage = (m) => ok(JSON.parse(m.data)); ws.send(JSON.stringify({ id: 1, method: 'Runtime.evaluate', params: { expression, awaitPromise: true, returnByValue: true } })); });
    ws.close();
    if (out.error || out.result.exceptionDetails) throw new Error(JSON.stringify(out.error || out.result.exceptionDetails));
    return out.result.result.value;
  };
  for (const n of sizes) {
    // Uygulama kapanırken eski defteri yazar; örnek kitapları ezmesin diye yazma o sayfada kapatılır (yeni sayfada açık)
    await run(`localStorage.setItem('sayfa.v2', ${JSON.stringify(JSON.stringify(library(n)))}); localStorage.setItem('sayfa.v2.at', String(Date.now() + 1e9));
      Storage.prototype.setItem = () => {}; setTimeout(() => location.reload(), 50); 0`);
    await new Promise((r) => setTimeout(r, 3000));
    await run(script + ';0');
    table(`${n} kitap, ${await run('navigator.userAgent')}`, await run(`window.__fps(${JSON.stringify(only)})`));
  }
} else {
  const server = await startServer(), browser = await launch();
  for (const cpu of cpus) for (const n of sizes) {
    const { page, ctx } = await openApp(browser, server.url, { width: 390, height: 844, state: library(n) });
    await (await ctx.newCDPSession(page)).send('Emulation.setCPUThrottlingRate', { rate: cpu });
    await page.evaluate(script);
    table(`işlemci ${cpu}× yavaş, ${n} kitap`, await page.evaluate((o) => window.__fps(o), only));
    await ctx.close();
  }
  await browser.close(); await server.close();
}
