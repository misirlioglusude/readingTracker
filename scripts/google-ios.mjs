// `npx cap sync` bitince kendiliğinden çalışır (package.json capacitor:sync:after).
// Google girişi iPhone'da uygulamaya "ters çevrilmiş istemci kimliği" adresiyle döner; adres Info.plist'te yoksa giriş uygulamayı çökertir.
// Kimlik .env'den okunur; boşsa kayıt kaldırılır. Uygulamanın kendi adresi (ana ekran widget'ı, src/lib/widget.js) her zaman yazılır.
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { loadEnv } from '../server/env.mjs';

const FILE = new URL('../ios/App/App/Info.plist', import.meta.url);
const id = (loadEnv().VITE_GOOGLE_IOS_CLIENT_ID || '').trim();
if (id && !/^[\w-]+\.apps\.googleusercontent\.com$/.test(id)) { console.error('VITE_GOOGLE_IOS_CLIENT_ID beklenen biçimde değil: …apps.googleusercontent.com'); process.exit(1); }
if (existsSync(FILE)) {
  const old = readFileSync(FILE, 'utf8');
  const clean = old.replace(/\t<key>CFBundleURLTypes<\/key>\n\t<array>[\s\S]*?\n\t<\/array>\n/, '');
  const schemes = ['com.sayfadefteri.app', ...(id ? [id.split('.').reverse().join('.')] : [])];
  const part = `\t<key>CFBundleURLTypes</key>\n\t<array>\n${schemes.map((s) => `\t\t<dict>\n\t\t\t<key>CFBundleURLSchemes</key>\n\t\t\t<array>\n\t\t\t\t<string>${s}</string>\n\t\t\t</array>\n\t\t</dict>\n`).join('')}\t</array>\n`;
  const text = clean.replace('\t<key>CFBundleVersion</key>', () => part + '\t<key>CFBundleVersion</key>');
  if (text !== old) { writeFileSync(FILE, text); if (process.platform === 'darwin') execFileSync('plutil', ['-lint', '-s', FILE.pathname]); console.log('Info.plist: uygulama ve Google dönüş adresleri güncellendi'); }
}
