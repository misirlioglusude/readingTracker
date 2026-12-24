// `npx cap sync` bitince kendiliğinden çalışır. AdMob uygulama kimliğini .env'den iOS ve Android projesine yazar.
// Kimlik projede hiç yoksa uygulama AÇILIRKEN ÇÖKER; bu yüzden .env boşsa Google'ın deneme kimliği yazılır (reklam yine kapalıdır).
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { loadEnv } from '../server/env.mjs';

const env = loadEnv();
const FILES = [
  ['VITE_ADMOB_IOS_APP_ID', 'ca-app-pub-3940256099942544~1458002511', '../ios/App/App/Info.plist', /(<key>GADApplicationIdentifier<\/key>\s*<string>)[^<]*/],
  ['VITE_ADMOB_ANDROID_APP_ID', 'ca-app-pub-3940256099942544~3347511713', '../android/app/src/main/res/values/strings.xml', /(<string name="admob_app_id">)[^<]*/]
];
for (const [key, sample, path, re] of FILES) {
  const id = (env[key] || '').trim() || sample;
  if (!/^ca-app-pub-\d{16}~\d{10}$/.test(id)) { console.error(`${key} beklenen biçimde değil: ca-app-pub-…~… (~ ile; / olan reklam birimidir)`); process.exit(1); }
  const file = new URL(path, import.meta.url);
  if (!existsSync(file)) continue;
  const old = readFileSync(file, 'utf8');
  if (!re.test(old)) { console.error(`AdMob kimliğinin yeri bulunamadı: ${path}`); process.exit(1); }
  const text = old.replace(re, (_, head) => head + id);
  if (text !== old) { writeFileSync(file, text); console.log(`AdMob uygulama kimliği yazıldı: ${path}`); }
}
if (env.VITE_ADS_TEST === '1') console.warn('UYARI: VITE_ADS_TEST=1, deneme reklamları açık. Mağazaya göndermeden önce .env\'den sil.');
