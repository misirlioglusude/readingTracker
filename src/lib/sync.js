// Eşitlemenin saf kısmı: telefondaki defter (S) ↔ satırlar, üçlü birleştirme. Ağ yok; testleri tests/sync.test.js
//
// S.sync.rows = sunucuyla son anlaşılan hâl ("ortak nokta"). Bir satır ondan farklıysa burada değişmiş demektir (dirty).
// Sunucudan değişiklik gelince ortak nokta + buradaki + oradaki karşılaştırılır: farklı alanlar değiştiyse ikisi de kalır,
// aynı alan değiştiyse son değişen geçer.
// Satırın telefonda OLMAMASI silindi demek DEĞİLDİR: silme yalnız markDeleted ile bildirilir. Açıklanamayan eksik satır
// (bozulan kayıt, eski yedek) ortak noktadan geri konur; böylece bir telefondaki kaza hesabı boşaltamaz.
import { fold, removeBook } from './library.js';
import { normKey, isbnKey } from './goodreads.js';
import { timerBusy } from './timer.js';

const str = (v) => String(v == null ? '' : v).replace(/\0/g, '');
const int = (v, max = 2147483647) => Math.min(max, Math.max(0, Math.round(+v) || 0));
const ms = (v) => (v === null || v === undefined || v === '' || !Number.isFinite(+v) ? null : Math.min(2.5e14, Math.max(-6e13, Math.round(+v))));
/** Anahtar sırası sabit (veritabanı iç içe nesnelerin sırasını değiştirebilir). */
const stable = (v) => (Array.isArray(v) ? v.map(stable) : v && typeof v === 'object'
  ? Object.fromEntries(Object.keys(v).sort().filter((k) => v[k] !== undefined).map((k) => [k, stable(v[k])])) : typeof v === 'string' ? str(v) : v);
const extraOf = (o, known) => stable(Object.fromEntries(Object.entries(o).filter(([k]) => !known.includes(k))));

const BOOK = ['id', 'title', 'author', 'pages', 'page', 'status', 'rating', 'isbn', 'cover', 'reflection', 'added', 'finished', 'quotes'];
const SESSION = ['id', 'bookId', 'bookTitle', 'start', 'end', 'min', 'from', 'to'];
const QUOTE = ['id', 'bookId', 'text', 'page', 'at'];

/** Uygulama nesnesi ya da sunucu satırı → her iki tarafta birebir aynı yazılan biçim. */
const CANON = {
  book: (b, extra = extraOf(b, BOOK)) => ({ title: str(b.title), author: str(b.author), pages: int(b.pages), page: int(b.page), status: b.status, rating: int(b.rating, 5),
    isbn: str(b.isbn), cover: str(b.cover), reflection: Array.isArray(b.reflection) ? b.reflection.map(str) : null, added: ms(b.added) || 0, finished: ms(b.finished), extra }),
  session: (s, extra = extraOf(s, SESSION)) => ({ bookId: s.bookId == null ? null : str(s.bookId), bookTitle: s.bookTitle ? str(s.bookTitle) : null, start: ms(s.start) || 0, end: ms(s.end),
    min: int(s.min), from: int(s.from), to: int(s.to), extra }),
  quote: (q, extra = extraOf(q, QUOTE)) => ({ bookId: str(q.bookId), text: str(q.text), page: str(q.page), at: ms(q.at), extra }),
  freeze: () => ({}),
  // Hatırlatmanın açık/kapalı olması gönderilmez: bildirim izni her telefonda ayrı.
  profile: (p) => ({ lang: p.lang, goalMin: int(p.goalMin), yearGoal: int(p.yearGoal), remindTime: str(p.remindTime), theme: str(p.theme) })
};
const ORDER = ['book', 'quote', 'session', 'freeze', 'profile'];
const split = (key) => { const i = key.indexOf(':'); return [key.slice(0, i), key.slice(i + 1)]; };
const fromWire = (kind, data) => JSON.stringify(CANON[kind](data, stable(data.extra || {})));

/** Defterdeki bütün satırlar: "tür:id" → JSON. */
export function rowsOf(S) {
  const m = new Map();
  const put = (kind, id, o) => m.set(`${kind}:${id}`, JSON.stringify(CANON[kind](o)));
  for (const b of S.books) { put('book', b.id, b); for (const q of b.quotes) put('quote', q.id, { ...q, bookId: b.id }); }
  for (const s of S.sessions) put('session', s.id, s);
  for (const d of S.freezes) put('freeze', d, {});
  put('profile', 'me', { ...S, remindTime: S.remind.time });
  return m;
}

export const newSync = ({ token, user }) => ({ userId: user.id, email: user.email, methods: user.methods || ['password'], token, epoch: null, cursor: 0, rows: {}, dirty: {}, del: {}, parked: {}, lastAt: 0 });

/** Her kayıtta çağrılır: ortak noktadan farklı satırları, ilk fark edildikleri / son değiştikleri zamanla işaretler. */
export function noteChanges(S, now = Date.now()) {
  const y = S.sync, cur = rowsOf(S);
  for (const [key, j] of cur) {
    if (y.del[key]) delete y.del[key];   // geri geldi (ör. geri yükleme)
    if (y.rows[key] === j) delete y.dirty[key];
    else if (!y.dirty[key] || y.dirty[key].j !== j) y.dirty[key] = { at: now, j };
  }
  for (const key in y.dirty) if (!cur.has(key)) delete y.dirty[key];
  return cur;
}

/** Kullanıcı bir kitabı ya da alıntıyı sildi. (Kitabın alıntıları ayrıca bildirilmez.) */
export function markDeleted(S, kind, id, now = Date.now()) {
  if (S.sync) S.sync.del[`${kind}:${id}`] = now;
}

/* ---------- satırı deftere yazma ---------- */
function assign(o, data, skip = []) {
  const { extra, ...rest } = data;
  for (const [k, v] of Object.entries({ ...extra, ...rest })) {
    if (skip.includes(k)) continue;
    if (v !== null) o[k] = v; else if (k === 'finished') o[k] = null; else delete o[k];
  }
  return o;
}
function write(S, kind, id, data) {
  if (kind === 'book') {
    const b = S.books.find((x) => x.id === id);
    if (b) assign(b, data); else S.books.push(assign({ id, quotes: [] }, data));
  } else if (kind === 'session') {
    const s = S.sessions.find((x) => x.id === id);
    if (s) assign(s, data); else S.sessions.push(assign({ id }, data));
  } else if (kind === 'quote') {
    const b = S.books.find((x) => x.id === data.bookId);
    if (!b) return false;
    const q = b.quotes.find((x) => x.id === id);
    if (q) assign(q, data, ['bookId']); else b.quotes.push(assign({ id }, data, ['bookId']));
  } else if (kind === 'freeze') {
    if (!S.freezes.includes(id)) { S.freezes.push(id); S.freezes.sort(); }
    const m = id.slice(0, 7);
    S.freezeUse[m] = Math.max(S.freezeUse[m] || 0, S.freezes.filter((d) => d.startsWith(m)).length);   // aylık hak iki telefonda iki kez kullanılmasın
  } else {
    S.lang = data.lang; S.goalMin = data.goalMin; S.yearGoal = data.yearGoal; S.theme = data.theme; S.remind.time = data.remindTime;
  }
  return true;
}
function drop(S, kind, id) {
  if (kind === 'book') { removeBook(S, id); if (S.current === id) S.current = null; }
  else if (kind === 'quote') for (const b of S.books) b.quotes = b.quotes.filter((q) => q.id !== id);
  else if (kind === 'session') S.sessions = S.sessions.filter((s) => s.id !== id);
}

/**
 * Ortak noktada olup telefonda açıklamasız eksik olanları geri koyar (yeni gelen satırlar da bu yolla eklenir).
 * @returns bir şey eklendiyse true
 */
export function restoreMissing(S) {
  const y = S.sync, cur = rowsOf(S);
  const miss = Object.keys(y.rows).filter((k) => !cur.has(k) && !y.del[k]);
  if (!miss.length) return false;
  // Defter bomboş ama hesapta veri var: kayıt bozulmuş. Ayarlar da varsayılana dönmüştür; onları da geri al.
  if (!S.books.length && !S.sessions.length && y.rows['profile:me']) { write(S, 'profile', 'me', JSON.parse(y.rows['profile:me'])); delete y.dirty['profile:me']; }
  let did = false;
  for (const kind of ORDER) for (const key of miss) {
    const [k, id] = split(key);
    if (k !== kind) continue;
    const data = JSON.parse(y.rows[key]);
    if (k === 'quote' && y.del['book:' + data.bookId]) continue;
    did = write(S, k, id, data) || did;
  }
  return did;
}

/* ---------- birleştirme ---------- */
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const RANK = { tbr: 0, dnf: 1, reading: 2, done: 3 };
// Birlikte anlamlı alanlar tek parça seçilir (bir telefonun "bitti"si ötekinin eski sayfasıyla karışmasın).
const GROUPS = { book: [['status', 'page', 'finished']], session: [['start', 'end', 'min'], ['from', 'to'], ['bookId', 'bookTitle']] };

/** Ortak nokta biliniyor: alan alan; ikisi de değiştirdiyse yeni olan. */
export function merge3(kind, base, local, remote, localNewer) {
  const out = { ...remote };
  const groups = [...(GROUPS[kind] || [])];
  for (const k of Object.keys(remote)) if (!groups.some((g) => g.includes(k))) groups.push([k]);
  for (const g of groups) {
    const pick = (o) => g.map((k) => o[k]);
    const l = !same(pick(local), pick(base)), r = !same(pick(remote), pick(base));
    if (l && (!r || localNewer)) for (const k of g) out[k] = local[k];
  }
  return out;
}

/** Ortak nokta yok (ilk giriş, aynı kitap iki telefonda ayrı eklenmiş): hiçbir bilgi kaybolmasın. */
export function mergeFirst(kind, local, remote) {
  if (kind !== 'book') return remote;
  const out = { ...remote };
  for (const k of ['author', 'pages', 'rating', 'isbn', 'cover', 'reflection']) if (!out[k] && local[k]) out[k] = local[k];
  out.extra = stable({ ...local.extra, ...remote.extra });
  out.added = Math.min(local.added, remote.added);
  const d = RANK[local.status] - RANK[remote.status];
  if (d > 0) { out.status = local.status; out.page = local.page; out.finished = local.finished; }
  else if (d === 0) { out.page = Math.max(local.page, remote.page); out.finished = remote.finished || local.finished; }
  return out;
}

/** Telefonda henüz gönderilmemiş bir kitap/alıntı, hesaptan gelenle aynıysa hesaptakinin kimliğini alır (çift kayıt olmasın). */
function adoptIds(S, incoming) {
  const y = S.sync;
  const ids = new Set(incoming.map((r) => `${r.k}:${r.id}`));
  const byIsbn = new Map(), byTitle = new Map();
  const add = (m, k, b) => { if (k) m.set(k, [...(m.get(k) || []), b]); };
  for (const b of S.books) if (!y.rows['book:' + b.id] && !ids.has('book:' + b.id)) { add(byIsbn, isbnKey(b.isbn), b); add(byTitle, normKey(b.title), b); }
  const mine = new Set(S.books.map((b) => b.id)), taken = new Set();
  for (const r of incoming) {
    if (r.k !== 'book' || r.del || mine.has(r.id) || y.rows['book:' + r.id] || y.del['book:' + r.id]) continue;
    const a = normKey(r.data.author);
    const b = [...(byIsbn.get(isbnKey(r.data.isbn)) || []), ...(byTitle.get(normKey(r.data.title)) || []).filter((x) => !a || !normKey(x.author) || normKey(x.author) === a)].find((x) => !taken.has(x));
    if (!b) continue;
    taken.add(b);
    const old = b.id; b.id = r.id;
    for (const s of S.sessions) if (s.bookId === old) s.bookId = r.id;
    if (S.timer.bookId === old) S.timer.bookId = r.id;
    if (S.current === old) S.current = r.id;
  }
  const books = new Map(S.books.map((b) => [b.id, b]));
  for (const r of incoming) {
    const b = r.k === 'quote' && !r.del && !y.rows['quote:' + r.id] && books.get(r.data.bookId);
    if (!b || b.quotes.some((q) => q.id === r.id)) continue;
    const q = b.quotes.find((x) => !y.rows['quote:' + x.id] && !ids.has('quote:' + x.id) && fold(x.text) === fold(r.data.text));
    if (q) q.id = r.id;
  }
}

/**
 * Sunucudan gelen satırları deftere işler.
 * @param {{k:string, id:string, at:number, del?:boolean, data?:object}[]} incoming at: bu telefonun saatine çevrilmiş
 * @returns defter değiştiyse true
 */
export function applyPull(S, incoming, now = Date.now()) {
  const y = S.sync;
  const before = JSON.stringify([...noteChanges(S, now)]);
  adoptIds(S, incoming);
  const cur = noteChanges(S, now);
  const kept = new Set();   // öteki telefonda silinen ama burada yaşamaya devam eden kitaplar
  // Silinen kitapta burada sonradan eklenen/düzeltilen alıntı varsa kitap da kalır.
  const quoteAt = {};
  for (const key in y.dirty) if (key.startsWith('quote:')) { const { bookId } = JSON.parse(y.dirty[key].j); quoteAt[bookId] = Math.max(quoteAt[bookId] || 0, y.dirty[key].at); }

  for (const kind of ORDER) for (const r of incoming) {
    if (r.k !== kind) continue;
    const key = `${r.k}:${r.id}`, j = cur.get(key), base = y.rows[key], dirty = y.dirty[key];
    if (r.del) {
      const busy = kind === 'book' && timerBusy(S.timer) && S.timer.bookId === r.id;
      const keep = j && (!base || busy || (dirty && dirty.at > r.at) || (kind === 'book' && quoteAt[r.id] > r.at) || (kind === 'quote' && kept.has(JSON.parse(j).bookId)));
      delete y.rows[key];
      if (keep) { if (kind === 'book') kept.add(r.id); if (!dirty) y.dirty[key] = { at: now, j }; }
      else { delete y.dirty[key]; delete y.del[key]; if (j) drop(S, kind, r.id); }
      continue;
    }
    const remote = fromWire(kind, r.data);
    y.rows[key] = remote;
    delete y.parked[key];
    // Burada silinmişti: öteki telefondaki değişiklik silmeden yeniyse silme geri alınır (restoreMissing geri koyar).
    const parent = kind === 'quote' ? 'book:' + r.data.bookId : null;
    if (parent && y.del[parent] && r.at > y.del[parent]) delete y.del[parent];
    if (y.del[key]) { if (r.at > y.del[key]) delete y.del[key]; continue; }
    if (!j || j === remote) { delete y.dirty[key]; continue; }
    const L = JSON.parse(j), R = JSON.parse(remote);
    const out = !dirty ? R : base ? merge3(kind, JSON.parse(base), L, R, dirty.at > r.at) : mergeFirst(kind, L, R);
    write(S, kind, r.id, out);
    if (JSON.stringify(out) === remote) delete y.dirty[key];
    else y.dirty[key] = { at: Math.max(dirty.at, r.at), j: JSON.stringify(out) };
  }
  restoreMissing(S);
  const alive = new Set(S.books.map((b) => b.id));
  for (const s of S.sessions) if (s.bookTitle && alive.has(s.bookId)) delete s.bookTitle;   // silmesi geri alınan kitap
  return JSON.stringify([...noteChanges(S, now)]) !== before;
}

/* ---------- gönderme ---------- */
/** Gönderilecek sıradaki değişiklikler (kitaplar alıntılardan, silmeler en sonda). noteChanges'ten sonra çağır. */
export function nextBatch(S, max = 400, maxChars = 8e5) {
  const y = S.sync, out = [];
  for (const kind of ORDER) for (const key in y.dirty) {
    const [k, id] = split(key);
    if (k === kind && y.parked[key] !== y.dirty[key].j) out.push({ k, id, at: y.dirty[key].at, data: JSON.parse(y.dirty[key].j) });
  }
  const del = { ...y.del };
  if (Object.keys(del).some((k) => k.startsWith('book:'))) for (const key in y.rows) {
    const at = key.startsWith('quote:') && del['book:' + JSON.parse(y.rows[key]).bookId];
    if (at && !del[key]) del[key] = at;
  }
  const gone = Object.keys(del).sort((a, b) => ORDER.indexOf(split(b)[0]) - ORDER.indexOf(split(a)[0]));   // önce alıntı, sonra kitap
  for (const key of gone) {
    const [k, id] = split(key);
    if (y.rows[key]) out.push({ k, id, at: del[key], del: true }); else delete y.del[key];   // sunucu hiç görmedi
  }
  let n = 0, size = 0;
  while (n < out.length && n < max && (n === 0 || size < maxChars)) size += JSON.stringify(out[n++]).length;
  return out.slice(0, n);
}

export const pending = (S) => (S.sync ? Object.keys(S.sync.dirty).filter((k) => S.sync.parked[k] !== S.sync.dirty[k].j).length + Object.keys(S.sync.del).length : 0);

/** Sunucu gönderilenleri kabul etti. rejected: sunucunun yazamadığı satırlar; değişene kadar yeniden denenmez, telefonda durur. */
export function ack(S, sent, rejected = [], now = Date.now()) {
  const y = S.sync, bad = new Set(rejected.map((r) => `${r.k}:${r.id}`));
  for (const c of sent) {
    const key = `${c.k}:${c.id}`;
    if (c.del) { delete y.rows[key]; if (y.del[key] === c.at) delete y.del[key]; }
    else if (bad.has(key)) y.parked[key] = JSON.stringify(c.data);
    else { y.rows[key] = JSON.stringify(c.data); delete y.parked[key]; }
  }
  noteChanges(S, now);
}

/** Sunucu yedekten dönmüş: ortak nokta geçersiz; baştan birleştir (hiçbir şey silinmez). */
export function rejoin(S, epoch) { Object.assign(S.sync, { epoch, cursor: 0, rows: {}, dirty: {}, del: {}, parked: {} }); }
