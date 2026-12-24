import { defineConfig } from 'vite';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';

const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url)));

/**
 * İçerik güvenliği (CSP), yalnız derlemede: bir gün kaçışlanmamış bir metin sızsa bile içindeki betik çalışmaz ve veri
 * yalnız aşağıdaki adreslere gidebilir. Yeni bir servis eklenince connect-src'ye eklenmeli. Satır içi olay (onclick=…) YAZMA: çalışmaz.
 */
function csp() {
  let api = '';
  return {
    name: 'sayfa-csp', apply: 'build',
    configResolved(c) { const u = c.env.VITE_API_URL; api = u ? ' ' + new URL(u).origin : ''; },
    transformIndexHtml: { order: 'post', handler(html) {
      const inline = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => `'sha256-${createHash('sha256').update(m[1]).digest('base64')}'`).join(' ');
      const rule = ["default-src 'self'", `script-src 'self' ${inline}`, "style-src 'self' 'unsafe-inline'", "img-src 'self' https: data: blob:", "font-src 'self' data:",
        `connect-src 'self' https://www.googleapis.com https://openlibrary.org${api}`, "object-src 'none'", "base-uri 'none'", "form-action 'none'", "frame-src 'none'"].join('; ');
      return html.replace('<meta charset="utf-8">', `<meta charset="utf-8">\n  <meta http-equiv="Content-Security-Policy" content="${rule}">`);
    } }
  };
}

export default defineConfig({
  base: './',
  plugins: [csp()],
  define: { __APP_VERSION__: JSON.stringify(pkg.version) },
  build: { outDir: 'dist', target: 'es2020' },
  // Var olan denemeler gizli bölümleri de kapsar; sade sürümünkiler tests/simple.test.js (VITE_FULL'ü kendisi kapatır).
  test: { environment: 'node', env: { VITE_FULL: '1' } }
});
