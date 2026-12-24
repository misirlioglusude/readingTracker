// İnternetteki küçük site: gizlilik, koşullar ve AdMob'un app-ads.txt dosyası. Metin uygulamadakiyle AYNI kaynaktan (src/legal-text.js).
// Kullanım: npm run site → server/deploy/site/ ; sunucuya koyma: server/README.md "İnternet sayfaları".
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'vite';
import { loadEnv } from '../server/env.mjs';

const vite = await createServer({ server: { middlewareMode: true }, appType: 'custom', logLevel: 'error' });
const { PUBLISHER } = await vite.ssrLoadModule('/src/config.js');
const { LEGAL, UPDATED } = await vite.ssrLoadModule('/src/legal-text.js');
await vite.close();

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const [y, m, d] = UPDATED.split('-');
const L = {
  tr: { other: 'en', updated: `Son güncelleme: ${d}.${m}.${y}`, support: 'Destek', help: ['destek', 'Destek'], privacy: ['gizlilik', 'Gizlilik'], terms: ['kosullar', 'Kullanım koşulları'], lang: 'Türkçe' },
  en: { other: 'tr', updated: `Last updated: ${y}-${m}-${d}`, support: 'Support', help: ['support', 'Support'], privacy: ['privacy', 'Privacy'], terms: ['terms', 'Terms of use'], lang: 'English' }
};
const CSS = `:root{--bg:#f4ede1;--ink:#2a211b;--mute:#75655a;--accent:#c2412f;--line:#e5d8c4;color-scheme:light dark}
@media(prefers-color-scheme:dark){:root{--bg:#17130f;--ink:#f4ede1;--mute:#b3a596;--accent:#f08a76;--line:#3a3028}}
body{margin:0;background:var(--bg);color:var(--ink);font:17px/1.6 system-ui,sans-serif}
main{max-width:660px;margin:auto;padding:40px 20px 64px}h1,h2,.b{font-family:Georgia,serif;line-height:1.25}h1{margin:24px 0 4px}h2{font-size:21px;margin:32px 0 8px}
.b{font-size:22px;font-weight:700;border-left:8px solid var(--accent);padding-left:10px}.m{color:var(--mute)}a{color:var(--accent)}
nav{margin-top:40px;padding-top:16px;border-top:1px solid var(--line);display:flex;gap:20px;flex-wrap:wrap}nav a{padding:8px 0}`;
const page = (lang, title, body) => `<!doctype html><html lang="${lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)} · Sayfa</title><style>${CSS}</style></head><body><main><div class="b">Sayfa</div>${body}</main></body></html>\n`;
const who = [PUBLISHER.name, PUBLISHER.email].filter(Boolean).join(' · ');
const mail = PUBLISHER.email ? `<a href="mailto:${esc(PUBLISHER.email)}?subject=Sayfa">${esc(PUBLISHER.email)}</a>` : '';
const contact = [esc(PUBLISHER.name), mail].filter(Boolean).join(' · ');
// Destek sayfası: App Store "Support URL" ve Google Play "hesap silme" adresi.
const HELP = {
  tr: [['Bize yaz', [`Sorun, öneri ya da veri isteğin için: ${contact}`]],
    ['Hesabını silmek', ['Uygulamada Ayarlar → Hesabı sil. Hesabın ve sunucudaki defterin kalıcı olarak silinir, geri alınamaz. Telefonundaki defter kalır.', `Uygulamayı açamıyorsan hesabının e-posta adresinden bize yaz, biz sileriz.`, 'Hesabı silmek Sayfa+ aboneliğini iptal etmez; onu telefonunun abonelik ayarlarından iptal et.']],
    ['Abonelik ve iade', ['Sayfa+ aboneliğini telefonunun abonelik ayarlarından yönetir ya da iptal edersin. İadeleri App Store ve Google Play yapar.']]],
  en: [['Write to us', [`For a problem, an idea or a data request: ${contact}`]],
    ['Deleting your account', ['In the app, go to Settings → Delete account. Your account and the notebook on our server are permanently deleted; this cannot be undone. The notebook on your phone stays.', 'If you cannot open the app, write to us from your account’s email address and we will delete it.', 'Deleting your account does not cancel a Sayfa+ subscription; cancel it in your phone’s subscription settings.']],
    ['Subscriptions and refunds', ['You manage or cancel Sayfa+ in your phone’s subscription settings. Refunds are handled by the App Store and Google Play.']]]
};

const out = new URL('../server/deploy/site/', import.meta.url);
rmSync(out, { recursive: true, force: true }); mkdirSync(out);
const write = (name, text) => writeFileSync(new URL(name, out), text);
for (const lang of ['tr', 'en']) for (const k of ['privacy', 'terms']) {
  const t = L[lang], o = L[t.other], sib = t[k === 'privacy' ? 'terms' : 'privacy'];
  write(`${t[k][0]}.html`, page(lang, t[k][1], `<h1>${esc(t[k][1])}</h1><p class="m">${t.updated}</p>
${LEGAL[lang][k].map(([h, ps]) => `<h2>${esc(h)}</h2>${ps.map((p) => `<p>${esc(p)}</p>`).join('')}`).join('\n')}
${contact ? `<h2>${t.support}</h2><p>${contact}</p>` : ''}
<nav><a href="/${sib[0]}">${esc(sib[1])}</a><a href="/${t.help[0]}">${t.help[1]}</a><a href="/${o[k][0]}" lang="${t.other}">${o.lang}</a></nav>`));
}
for (const lang of ['tr', 'en']) {
  const t = L[lang], o = L[t.other];
  write(`${t.help[0]}.html`, page(lang, t.help[1], `<h1>${t.help[1]}</h1>
${HELP[lang].map(([h, ps]) => `<h2>${esc(h)}</h2>${ps.map((p) => `<p>${p}</p>`).join('')}`).join('\n')}
<nav>${[t.privacy, t.terms].map(([u, n]) => `<a href="/${u}">${esc(n)}</a>`).join('')}<a href="/${o.help[0]}" lang="${t.other}">${o.lang}</a></nav>`));
}
write('index.html', page('tr', 'Okuma defterin', `<h1>Senin okuma defterin</h1><p>Okuma süreni tutan, alıntılarını saklayan sakin bir defter.</p>
<p class="m" lang="en">A calm notebook for your reading time and quotes.</p>
<nav>${['tr', 'en'].flatMap((l) => [L[l].privacy, L[l].terms, L[l].help].map(([u, n]) => `<a href="/${u}" lang="${l}">${esc(n)}</a>`)).join('')}</nav>`));
const pub = (loadEnv().VITE_ADMOB_IOS_APP_ID || '').match(/pub-\d{16}/)?.[0];
if (pub) write('app-ads.txt', `google.com, ${pub}, DIRECT, f08c47fec0942fa0\n`);
if (!who) console.warn('UYARI: config.js PUBLISHER boş; gizlilik sayfasında iletişim bilgisi yok. Mağaza sürümünden önce doldur.');
console.log('Hazır: server/deploy/site/');
