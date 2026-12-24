// Kitap HTML'ini (Gutenberg, Vikikaynak) düz bloklara çevirir: başlık ve paragraf. Yalnız derlemede çalışır;
// uygulamaya HTML gitmez, düz metin gider (okuyucu her paragrafı esc() ile basar). Testi: tests/catalog.test.js
//
// Bilerek küçük ve hoşgörülü bir ayrıştırıcı: etiketleri sırayla gezer, atlanacak sınıfların içini yok sayar.

const NAMED = {
  amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', shy: '', mdash: '—', ndash: '–', hellip: '…',
  lsquo: '‘', rsquo: '’', ldquo: '“', rdquo: '”', laquo: '«', raquo: '»', copy: '©', sect: '§', deg: '°',
  middot: '·', times: '×', eacute: 'é', egrave: 'è', agrave: 'à', acirc: 'â', icirc: 'î', ucirc: 'û', ccedil: 'ç',
  ouml: 'ö', uuml: 'ü', auml: 'ä', aelig: 'æ', oelig: 'œ', thinsp: ' ', ensp: ' ', emsp: ' ', zwj: '', zwnj: ''
};

export function decode(s) {
  return s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e) => {
    if (e[0] === '#') {
      const n = e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
      return Number.isFinite(n) && n > 0 && n < 0x110000 ? String.fromCodePoint(n) : '';
    }
    const v = NAMED[e.toLowerCase()];
    return v === undefined ? m : v;
  });
}

const BLOCK = new Set(['p', 'div', 'li', 'blockquote', 'pre', 'tr', 'dd', 'dt', 'section', 'article', 'center', 'td', 'figure']);
const HEAD = /^h([1-6])$/;
// İçeriği hiç alınmayan etiketler
const DROP_TAG = new Set(['script', 'style', 'head', 'table', 'img', 'figcaption', 'sup', 'math', 'svg', 'noscript', 'nav', 'title']);
const VOID = new Set(['br', 'img', 'hr', 'meta', 'link', 'input', 'wbr', 'col', 'area', 'base', 'source']);

/**
 * @param {string} html
 * @param {{ skipClass?: RegExp, skipId?: RegExp }} opt  bu sınıf/kimlikteki öğelerin içi atlanır (sayfa numarası, gezinti…)
 * @returns {{ h?: number, text: string }[]}  h varsa başlık (1-6), yoksa paragraf; şiir satırları '\n' ile
 */
export function htmlToBlocks(html, { skipClass = /^$/, skipId = /^$/ } = {}) {
  const out = [];
  let buf = '';
  let head = 0;           // açık başlık düzeyi
  const stack = [];       // [tag, skipping?]
  let skip = 0;           // atlanan öğe derinliği
  const flush = () => {
    const raw = buf.replace(/(\p{L})\u00ad[ \t]*/gu, '$1').replace(/\u00ad/g, '');
    buf = '';
    const clean = (s) => s.replace(/[ \t\r\f\v\u00a0\u2002\u2003\u2009]+/g, ' ').replace(/ *\n */g, '\n').replace(/\n{2,}/g, '\n').trim();
    if (head) { const h = clean(raw).replace(/\n/g, ' '); if (h) out.push({ h: head, text: h }); return; }
    // Vikikaynak düzyazısı: paragraflar tek <p> içinde "<br>&emsp;&emsp;" ile ayrılır → ayrı paragraf.
    // Şiirde satırlar kısa kalır; o zaman satırlar korunur.
    const parts = raw.split(/\n[ \t]*[\u2002\u2003]+/).map(clean).filter(Boolean);
    const prose = parts.length > 1 && parts.reduce((a, x) => a + x.length, 0) / parts.length > 120;
    for (const t of prose ? parts : [clean(raw)]) if (t) out.push({ text: t });
  };
  const re = /<!--[\s\S]*?-->|<!\[CDATA\[[\s\S]*?\]\]>|<(\/?)([a-zA-Z][a-zA-Z0-9]*)((?:[^>"']|"[^"]*"|'[^']*')*)>|([^<]+)|</g;
  let m;
  while ((m = re.exec(html))) {
    if (m[4] !== undefined || m[0] === '<') { if (!skip) buf += decode(m[4] !== undefined ? m[4] : '<').replace(/[^\S\u2002\u2003]+/g, ' '); continue; }
    if (!m[2]) continue;   // yorum
    const close = m[1] === '/', tag = m[2].toLowerCase(), attrs = m[3] || '';
    if (!close) {
      if (tag === 'br') { if (!skip) buf += '\n'; continue; }
      // Bölüm başındaki süslü harf resim olarak gelir (alt="M"): harfi metne kat.
      if (tag === 'img' && !skip) { const alt = (/\balt\s*=\s*["']([^"']*)["']/i.exec(attrs) || [])[1] || ''; if (/^\p{Lu}{1,2}$/u.test(alt)) buf += alt; continue; }
      const cls = (/\bclass\s*=\s*["']([^"']*)["']/i.exec(attrs) || [])[1] || '';
      const id = (/\bid\s*=\s*["']([^"']*)["']/i.exec(attrs) || [])[1] || '';
      const selfClose = /\/\s*$/.test(attrs) || VOID.has(tag);
      const drops = DROP_TAG.has(tag) || cls.split(/\s+/).some((c) => c && skipClass.test(c)) || (id && skipId.test(id))
        || /display\s*:\s*none/i.test(attrs);
      if (selfClose) continue;
      if (skip || drops) { stack.push([tag, true]); skip++; continue; }
      const h = HEAD.exec(tag);
      if (h || BLOCK.has(tag)) { flush(); if (h) head = +h[1]; }
      stack.push([tag, false]);
    } else {
      // Kapanmamış iç etiketleri de kapat (hoşgörülü)
      let i = stack.length - 1;
      while (i >= 0 && stack[i][0] !== tag) i--;
      if (i < 0) continue;
      while (stack.length > i) {
        const [t, s] = stack.pop();
        if (s) { skip--; continue; }
        if (HEAD.test(t)) { flush(); head = 0; } else if (BLOCK.has(t)) flush();
      }
    }
  }
  flush();
  return out;
}

/**
 * Blokları bölümlere ayırır. Başlık düzeyi <= splitAt olan her başlık yeni bölüm açar; metni çok kısa bölüm
 * (ör. "BİRİNCİ KISIM" ardından "I") sonrakine başlık olarak katılır.
 * @returns {{ t: string, p: string[] }[]}
 */
export function toChapters(blocks, { splitAt = 2, title = '', minChars = 400, dropTitle = /^$/ } = {}) {
  const ch = [];
  let cur = { t: title, p: [] };
  for (const b of blocks) {
    if (b.h && b.h <= splitAt) {
      if (cur.p.length || cur.t !== title || ch.length) ch.push(cur);
      cur = { t: b.text, p: [] };
    } else if (b.h) cur.p.push(b.text);   // alt başlık paragraf olarak kalır
    else cur.p.push(b.text);
  }
  ch.push(cur);
  const kept = ch.filter((c) => !dropTitle.test(c.t) && (c.p.length || c.t));
  // Kısa bölümleri birleştir
  const merged = [];
  for (let i = 0; i < kept.length; i++) {
    const c = kept[i];
    const size = c.p.join('').length;
    if (size < minChars && i < kept.length - 1) {
      const n = kept[i + 1];
      // Kitabın başındaki boş başlıklar (kitap adı, "by …") kapak sayfasıdır: bölüm adına katılmaz.
      const front = !merged.length && size < 300;
      kept[i + 1] = { t: front ? n.t : [c.t, n.t].filter(Boolean).join(' · '), p: [...c.p, ...n.p] };
      continue;
    }
    merged.push(c);
  }
  return merged.filter((c) => c.p.length);
}

/**
 * Bölüm başlığı düzeyini kendisi seçer: metni kaybetmeden (içindekiler sanılıp atılan dev bölüm yok) en az 3 bölüm veren
 * en üst düzey. Örnek: Vanity Fair'de h2 yalnız yazar adı ve "CONTENTS", bölümler h3. Hiçbiri uymazsa en çok metni tutan.
 */
export function bestChapters(blocks, opts = {}) {
  const total = blocks.reduce((a, b) => a + (b.h ? 0 : b.text.length), 0);
  let best = null;
  for (const splitAt of [1, 2, 3, 4]) {
    const ch = toChapters(blocks, { ...opts, splitAt });
    const kept = ch.reduce((a, c) => a + c.p.join('').length, 0);
    const biggest = Math.max(0, ...ch.map((c) => c.p.join('').length));
    const ok = kept >= total * 0.9 && (ch.length >= 3 || splitAt === 4) && !(ch.length > 1 && biggest > total * 0.8);
    if (ok) return ch;
    if (!best || kept > best.kept) best = Object.assign(ch, { kept });
  }
  return best;
}

/** Bölümlerdeki toplam harf sayısı (sayfa hesabı için). */
export const charCount = (chapters) => chapters.reduce((a, c) => a + c.p.reduce((x, p) => x + (typeof p === 'string' ? p.length : (p.t || '').length + (p.a || '').length), 0), 0);
