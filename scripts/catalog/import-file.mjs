// İzinli kitap dosyasını önizler (hiçbir şey yazmaz): bölüm adları, boyları, ilk satırlar, şüpheli yerler.
//   node scripts/catalog/import-file.mjs books-in/kitap.pdf [--chapter "^\d+\. BÖLÜM$"] [--drop "Yayınları$"] [--full]
// Uygunsa sources.mjs'e `license: 'izin'` + `permit` + `src: { file }` ile ekle ve build.mjs ile derle.
import { fileChapters } from './file.mjs';
import { charCount } from './html.mjs';

const args = process.argv.slice(2);
const file = args.find((a) => !a.startsWith('--') && !/^(--chapter|--drop)$/.test(args[args.indexOf(a) - 1]));
if (!file) { console.log('kullanım: node scripts/catalog/import-file.mjs <dosya.pdf|epub> [--chapter kalıp] [--drop kalıp] [--full]'); process.exit(1); }
const opt = (k) => { const i = args.indexOf(k); return i >= 0 ? new RegExp(args[i + 1], 'u') : null; };

const ch = await fileChapters(file, { chapterRe: opt('--chapter'), dropRe: opt('--drop') });
const chars = charCount(ch);
console.log(`${ch.length} bölüm, ${Math.round(chars / 1000)}k harf (~${Math.max(1, Math.round(chars / 1800))} sayfa)\n`);
for (const [i, c] of ch.entries()) {
  const size = c.p.join('').length;
  console.log(`${String(i + 1).padStart(3)}. ${c.t || '(adsız)'}  · ${c.p.length} paragraf, ${Math.round(size / 1000)}k`);
  if (args.includes('--full') || i < 3) console.log('     ' + (c.p[0] || '').slice(0, 160));
}
// Dönüşümün bozulduğunu gösteren izler
const paras = ch.flatMap((c) => c.p);
const hy = paras.filter((p) => /\p{L}- \p{Ll}/u.test(p)).length;
const giant = paras.filter((p) => p.length > 6000).length;
const tiny = paras.filter((p) => p.length < 25).length;
console.log(`\nkontrol: satır sonu tiresi kalmış ${hy} · çok uzun paragraf ${giant} · çok kısa satır ${tiny}`);
if (giant > paras.length * 0.05) console.log('  ! paragraflar birleşmiş olabilir (girinti/boşluk yok); --chapter ile bölüm kalıbı ver');
if (tiny > paras.length * 0.3) console.log('  ! çok sayıda kısa satır: şiir olabilir ya da paragraflar bölünmüş');
