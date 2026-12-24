// Raf ve okuma kartı: kitabın sırtı, rafa dizilişi, damgalı sayfa notları. Saf: tests/shelf.test.js
const hash = (s) => { let h = 7; for (const c of String(s || '')) h = (h * 31 + c.codePointAt(0)) >>> 0; return h; };
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

/** Uzun başlığı ortaya en yakın boşluktan ikiye böler. */
export function splitTitle(title, max = 16) {
  const s = String(title || '').trim();
  if (s.length <= max) return [s];
  let at = -1;
  for (let i = s.indexOf(' '); i >= 0; i = s.indexOf(' ', i + 1)) if (at < 0 || Math.abs(i - s.length / 2) < Math.abs(at - s.length / 2)) at = i;
  return at < 0 ? [s] : [s.slice(0, at), s.slice(at + 1)];
}

/** Kitabın sırtı: kalınlık sayfa sayısından (dokunma alanı 46'dan dar olmaz), boy kitaba özgü ve kalıcı. */
export function spineOf(b) {
  const lines = splitTitle(b.title), h = 172 + (hash(b.id + b.title) % 5) * 11;
  const longest = Math.max(...lines.map((l) => l.length), 1);
  return { w: Math.round(clamp(38 + (b.pages || 200) / 18, 46, 78)), h, lines, fs: clamp(Math.floor((h - 58) / (longest * 0.6)), 11, lines.length > 1 ? 15 : 19) };
}

/** Yatık kitabın kalınlığı (okunacaklar yığını). */
export const slabHeight = (b) => Math.round(clamp(40 + (b.pages || 200) / 28, 46, 66));

/** Öğeleri sırayı bozmadan, toplam genişliği aşmayan raflara böler. */
export function packRows(items, width, widthOf, gap = 3) {
  const rows = [];
  let used = 0;
  for (const it of items) {
    const w = widthOf(it);
    if (!rows.length || used + gap + w > width) { rows.push([it]); used = w; } else { rows[rows.length - 1].push(it); used += gap + w; }
  }
  return rows;
}

const MAX_LOG = 60;
const day = (ms) => new Date(ms).toDateString();
/** Kitabın sayfa notları, eskiden yeniye. Kart yokken yazılmış tek not (pageAt) da kartta görünür; bozuk kayıt atlanır. */
export function noteLog(b) {
  const log = (Array.isArray(b.log) ? b.log : []).filter((x) => x && Number.isFinite(x.p) && Number.isFinite(x.at)).map(({ p, at }) => ({ p, at }));
  return !log.length && b.pageAt && Number.isFinite(b.page) ? [{ p: b.page, at: b.pageAt }] : log;
}
/** Not ekler (yeni dizi). Aynı günün notları tek satırdır: günün sonunda kalınan sayfa. */
export function addNote(log, p, at) {
  const last = log[log.length - 1];
  return [...(last && day(last.at) === day(at) ? log.slice(0, -1) : log), { p, at }].slice(-MAX_LOG);
}
/** Kart satırları, yeni not üstte; read: bir önceki nota göre okunan sayfa (ilk notta ve geri gidişte 0). */
export const cardRows = (log) => log.map((x, i) => ({ ...x, read: i ? Math.max(0, x.p - log[i - 1].p) : 0 })).reverse();
