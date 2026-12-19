// Uygulama durumu ve kalıcılık. Tek bir JSON belge: telefonda Capacitor Preferences, tarayıcıda localStorage.
// Telefondaki kopya asıldır. Hesap varsa (S.sync) değişiklikler işaretlenir ve src/sync.js arka planda eşitler.
import { Preferences } from './native.js';
import { SORTS } from './lib/library.js';
import { noteChanges } from './lib/sync.js';

const KEY = 'sayfa.v2';
const OLD_KEY = 'sayfa.v1';

export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

export function fresh() {
  const tr = (navigator.language || 'tr').toLowerCase().startsWith('tr');
  return {
    v: 2,
    lang: tr ? 'tr' : 'en',
    goalMin: 20,
    yearGoal: 24,
    remind: { on: false, time: '21:30' },
    theme: 'auto',            // auto | paper | night | premium temalar (bkz. themes.js)
    cardDesign: 'defter',
    cardSignature: true,      // kart altındaki imza şeridi (logo + QR). Kapatmak Sayfa+ (bkz. premium.js signatureShown)
    libSort: 'recent',        // Kitaplık sıralaması (lib/library.js SORTS). Tur 3'te eklendi; eski kayıtlarda yok → varsayılan
    books: [],
    sessions: [],
    timer: { bookId: null, startedAt: 0, accum: 0, running: false, firstStartedAt: 0 },
    current: null,
    onboarded: false,
    onbStep: 1,               // karşılamada kalınan adım (1 hedef · 2 kitap · 3 hatırlatma); onboarded olunca kullanılmaz
    installedAt: Date.now(),
    premium: { active: false, plan: null, until: null, dev: false },
    freezes: [],              // seri koruyucunun kurtardığı günler (YYYY-MM-DD)
    freezeUse: {},            // ay → kullanılan koruyucu sayısı
    scans: {},                // ay → sayfa tarama sayısı
    offers: { lastShownAt: 0, shown: {}, dismissed: {} },
    events: [],
    sync: null                // hesap ve eşitleme durumu (lib/sync.js newSync). Yedeğe yazılmaz, yedekten alınmaz
  };
}

export let S = fresh();

const isObj = (x) => !!x && typeof x === 'object' && !Array.isArray(x);
const num = (x, d = 0) => (Number.isFinite(+x) && x !== '' && x !== null ? +x : d);
const STATUSES = ['reading', 'tbr', 'done', 'dnf'];

/**
 * Eski sürüm verisini / yedeği şemaya taşır. Var olan geçerli alanlara DOKUNMAZ (dışa aktar → geri yükle birebir
 * aynı kalsın); yalnız eksik ya da bozuk alanları doldurur. Bilinmeyen alanlar korunur (yeni sürümün yedeği de açılır).
 */
export function migrate(o) {
  const f = fresh();
  const s = Object.assign(f, o);
  s.v = 2;
  for (const k of ['remind', 'timer', 'premium', 'offers']) s[k] = Object.assign(fresh()[k], isObj(o[k]) ? o[k] : {});
  for (const k of ['shown', 'dismissed']) if (!isObj(s.offers[k])) s.offers[k] = {};
  for (const k of ['books', 'sessions', 'freezes', 'events']) if (!Array.isArray(s[k])) s[k] = [];
  for (const k of ['freezeUse', 'scans']) if (!isObj(s[k])) s[k] = {};
  if (!isObj(s.sync) || !s.sync.userId || !['rows', 'dirty', 'del', 'parked'].every((k) => isObj(s.sync[k]))) s.sync = null;
  if (o.onboarded === undefined) s.onboarded = s.books.length > 0;
  if (![1, 2, 3].includes(s.onbStep)) s.onbStep = 1;
  s.goalMin = Math.max(1, num(s.goalMin, 20));
  if (!SORTS.includes(s.libSort)) s.libSort = 'recent';
  s.yearGoal = Math.max(1, num(s.yearGoal, 24));
  s.books = s.books.filter((b) => isObj(b) && String(b.title || '').trim());
  for (const b of s.books) {
    if (!b.id) b.id = uid();
    if (typeof b.title !== 'string') b.title = String(b.title);
    if (b.author == null) b.author = '';
    if (!STATUSES.includes(b.status)) b.status = 'tbr';
    if (!Number.isFinite(b.pages)) b.pages = Math.max(0, num(b.pages));
    if (!Number.isFinite(b.page)) b.page = Math.max(0, num(b.page));
    if (!Number.isFinite(b.rating)) b.rating = Math.min(5, Math.max(0, num(b.rating)));
    if (!Number.isFinite(b.added)) b.added = num(b.added, s.installedAt);
    if (b.finished === undefined) b.finished = null;
    b.quotes = (Array.isArray(b.quotes) ? b.quotes : []).filter((q) => isObj(q) && String(q.text || '').trim());
    for (const q of b.quotes) { if (!q.id) q.id = uid(); if (q.page == null) q.page = ''; }
  }
  s.sessions = s.sessions.filter((x) => isObj(x) && Number.isFinite(+x.start));
  for (const x of s.sessions) {
    if (!x.id) x.id = uid();
    if (!Number.isFinite(x.min)) x.min = Math.max(0, num(x.min));
    if (!Number.isFinite(x.from)) x.from = num(x.from);
    if (!Number.isFinite(x.to)) x.to = num(x.to, x.from);
  }
  return s;
}

/**
 * Geri yüklenecek yedek geçerli mi? Geçersizse neden (metin), geçerliyse null.
 * Bozuk dosya mevcut veriye ASLA dokunmamalı: replace() önce bunu sorar.
 */
export function validateBackup(j) {
  if (!isObj(j)) return 'not an object';
  if (!Array.isArray(j.books)) return 'no books';
  if (j.books.some((b) => !isObj(b) || typeof b.title !== 'string' || !b.title.trim())) return 'bad book';
  if (j.sessions !== undefined && (!Array.isArray(j.sessions) || j.sessions.some((x) => !isObj(x) || !Number.isFinite(+x.start)))) return 'bad session';
  return null;
}

/* ---------- kalıcılık ----------
 * Telefonda iki depo var: Preferences (asıl; iOS localStorage'ı yer darlığında silebilir) ve localStorage (eşzamanlı).
 * Her kayıtla birlikte ayrı anahtarda zaman damgası tutulur; açılışta hangisi daha yeniyse o okunur.
 * Okunamayan (bozuk) kayıt silinmez: CORRUPT_KEY'e kopyalanır, kurtarılabilir.
 */
const STAMP = KEY + '.at';
const CORRUPT_KEY = KEY + '.corrupt';
export const BEFORE_RESTORE_KEY = KEY + '.before-restore';

function lsGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
function lsSet(k, v) { try { localStorage.setItem(k, v); return true; } catch (e) { return false; } }
function lsDel(k) { try { localStorage.removeItem(k); } catch (e) { /* yoksay */ } }

/* ---------- son geri yüklemeyi geri alma ----------
 * Geri yüklemeden hemen önceki veri { at, state } olarak saklanır (bellekte + iki depoda). Yalnız SON geri yükleme
 * geri alınabilir: yeni geri yükleme kopyanın üzerine yazar, "Tüm verileri sil" ve geri alma kopyayı siler.
 * Eski sürümün kopyası (yalnız state, tarihsiz) da okunur.
 */
let beforeRestore = null;   // { at:number|null, state:object }

export function parseBeforeRestore(raw) {
  if (!raw) return null;
  try {
    const o = JSON.parse(raw);
    const w = isObj(o) && isObj(o.state) ? o : { at: null, state: o };
    return validateBackup(w.state) ? null : { at: Number.isFinite(w.at) ? w.at : null, state: w.state };
  } catch (e) { return null; }
}

function storeBeforeRestore(v) {
  beforeRestore = v;
  const P = Preferences();
  if (v) {
    const j = JSON.stringify(v);
    lsSet(BEFORE_RESTORE_KEY, j);
    if (P) P.set({ key: BEFORE_RESTORE_KEY, value: j }).catch(() => {});
  } else {
    lsDel(BEFORE_RESTORE_KEY);
    if (P) P.remove({ key: BEFORE_RESTORE_KEY }).catch(() => {});
  }
}

/** Geri alınabilecek geri yükleme var mı? Varsa onay penceresi için özet; veriye dokunmaz. */
export function restoreUndoInfo() {
  if (!beforeRestore) return null;
  const st = beforeRestore.state;
  return { at: beforeRestore.at, books: st.books.length, sessions: (st.sessions || []).length, curBooks: S.books.length, curSessions: S.sessions.length };
}

/**
 * Son geri yüklemeyi geri alır: veri, geri yüklemeden hemen önceki hâline döner (birebir). Sayfa+ durumu ve
 * çalışan sayaç cihazdakinden gelir (replace ile aynı kural). Tek kullanımlık. Yalnız kullanıcı onayından sonra çağır.
 * @returns geri alındıysa true
 */
export function undoRestore() {
  if (!beforeRestore || validateBackup(beforeRestore.state)) return false;
  const s = migrate(JSON.parse(JSON.stringify(beforeRestore.state)));
  s.premium = S.premium;
  s.timer = S.timer;
  s.sync = S.sync;
  if (s.timer.bookId && !s.books.some((b) => b.id === s.timer.bookId)) s.timer = fresh().timer;
  S = s;
  save();
  storeBeforeRestore(null);
  return true;
}

/** Depolardan okunan adaylar arasından en yeni geçerli kaydı seçer. Saf: tests/store.test.js */
export function pickStored(cands) {
  let best = null;
  const corrupt = [];
  for (const c of cands) {
    if (!c || !c.raw) continue;
    let o;
    try { o = JSON.parse(c.raw); } catch (e) { corrupt.push(c.raw); continue; }
    if (!isObj(o)) { corrupt.push(c.raw); continue; }
    if (!best || (+c.at || 0) > (+best.at || 0)) best = { ...c, o };
  }
  return { data: best ? best.o : null, corrupt };
}

export async function load() {
  const cands = [];
  const P = Preferences();
  if (P) {
    try {
      const raw = (await P.get({ key: KEY })).value || (await P.get({ key: OLD_KEY })).value;
      cands.push({ raw, at: (await P.get({ key: STAMP })).value });
    } catch (e) { /* yoksay */ }
  }
  cands.push({ raw: lsGet(KEY) || lsGet(OLD_KEY), at: lsGet(STAMP) });
  const { data, corrupt } = pickStored(cands);
  let br = null;
  if (P) { try { br = (await P.get({ key: BEFORE_RESTORE_KEY })).value; } catch (e) { /* yoksay */ } }
  beforeRestore = parseBeforeRestore(br || lsGet(BEFORE_RESTORE_KEY));
  if (corrupt.length) {
    lsSet(CORRUPT_KEY, corrupt[0]);
    if (P) P.set({ key: CORRUPT_KEY, value: corrupt[0] }).catch(() => {});
  }
  if (data) { try { S = migrate(data); } catch (e) { S = fresh(); } }
  return S;
}

/** Kayıttan sonra haber verilecekler (sync.js bağlanır; store ağ bilmez). */
export const hooks = { saved: null };

/** Dışa aktarılacak yedek: oturum anahtarı ve eşitleme kaydı dosyaya girmez. */
export const backupJson = () => { const { sync, ...rest } = S; return JSON.stringify(rest, null, 1); };

export function save() {
  if (S.sync) noteChanges(S);
  const j = JSON.stringify(S);
  const at = String(Date.now());
  if (lsSet(KEY, j)) lsSet(STAMP, at);
  const P = Preferences();
  if (P) P.set({ key: KEY, value: j }).then(() => P.set({ key: STAMP, value: at })).catch(() => {});
  if (hooks.saved) hooks.saved();
}

/**
 * Yedeği geri yükler. Geçersiz yedekte hata atar ve mevcut veriye dokunmaz.
 * Sayfa+ durumu ve çalışan sayaç cihazdakinden gelir (yedekteki "premium" alanına güvenilmez; eski sayaç saatler sonra açılmaz).
 * Mevcut veri önce BEFORE_RESTORE_KEY'e kopyalanır (undoRestore ile geri alınabilir).
 */
export function replace(next) {
  const why = validateBackup(next);
  if (why) throw new Error('invalid backup: ' + why);
  const s = migrate(JSON.parse(JSON.stringify(next)));
  s.premium = S.premium;
  s.timer = S.timer;
  s.sync = S.sync;
  if (s.timer.bookId && !s.books.some((b) => b.id === s.timer.bookId)) s.timer = fresh().timer;
  // Geri yükleme kurulumu geri almaz: dosyada 'onboarded' yoksa (eski/elle yapılmış yedek) cihazdaki durum geçerli
  // (yoksa kitapsız yedek kullanıcıyı Ayarlar'dan karşılama ekranına atıyordu).
  if (next.onboarded === undefined) s.onboarded = S.onboarded || s.books.length > 0;
  storeBeforeRestore({ at: Date.now(), state: JSON.parse(backupJson()) });   // yalnız son geri yükleme geri alınabilir
  S = s;
  save();
}

/** Bu telefondaki tüm verileri siler; hesap bağlıysa telefon hesaptan ayrılır, hesaptaki defter SİLİNMEZ. Dil ve satın alınmış Sayfa+ korunur (satın alım kullanıcı verisi değil, mağazanın kaydı). */
export function reset(keepLang = true) {
  const l = S.lang, p = S.premium;
  S = fresh();
  if (keepLang) S.lang = l;
  S.premium = p;
  save();
  storeBeforeRestore(null);   // silinen verinin geri yükleme kopyası da kalmaz (geri al seçeneği kalkar)
}

/**
 * Ürün olayları. Şimdilik cihazda son 300 olay tutulur; analitik servisi eklenince buradan gönderilir.
 * Takip edilecek ana sayılar: 7./30. gün geri dönüş, seri uzunluğu, teklif görülme, satın alma.
 */
export function track(name, props = {}) {
  S.events.push({ n: name, t: Date.now(), ...props });
  if (S.events.length > 300) S.events.splice(0, S.events.length - 300);
}

export const book = (id) => S.books.find((b) => b.id === id);
