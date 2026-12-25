// Uygulama durumu ve kalıcılık. Tek bir JSON belge: telefonda Capacitor Preferences, tarayıcıda localStorage.
// Telefondaki kopya asıldır. Hesap varsa (S.sync) değişiklikler işaretlenir ve src/sync.js arka planda eşitler.
import { Preferences } from './native.js';
import { SORTS } from './lib/library.js';
import { noteChanges } from './lib/sync.js';
import { newAds } from './lib/ads.js';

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
    readFont: 1,              // okuyucu yazı boyutu (lib/reader.js FONT_SIZES sırası)
    readArabic: true,         // Kur'an mealinde Arapça metin görünsün
    libSort: 'recent',        // Kitaplık sıralaması (lib/library.js SORTS). Tur 3'te eklendi; eski kayıtlarda yok → varsayılan
    books: [],
    sessions: [],
    timer: { bookId: null, startedAt: 0, accum: 0, running: false, firstStartedAt: 0 },
    current: null,
    introSeen: false,         // tanıtım geçildi mi (açılış sırası: lib/access.js)
    guest: false,             // giriş ekranında "Hesapsız devam et" seçildi
    onboarded: false,
    onbStep: 1,               // karşılamada kalınan adım (1 hedef · 2 kitap · 3 hatırlatma); onboarded olunca kullanılmaz
    installedAt: Date.now(),
    premium: { active: false, plan: null, until: null, dev: false },
    freezes: [],              // seri koruyucunun kurtardığı günler (YYYY-MM-DD)
    freezeUse: {},            // ay → kullanılan koruyucu sayısı
    scans: {},                // ay → sayfa tarama sayısı
    offers: { lastShownAt: 0, shown: {}, dismissed: {} },
    ads: newAds(),            // reklam: son izlemeler, kazanılan taramalar, 24 saatlik tasarım/tema (lib/ads.js)
    events: [],
    sync: null                // hesap ve eşitleme durumu (lib/sync.js newSync)
  };
}

export let S = fresh();

const isObj = (x) => !!x && typeof x === 'object' && !Array.isArray(x);
const num = (x, d = 0) => (Number.isFinite(+x) && x !== '' && x !== null ? +x : d);
const STATUSES = ['reading', 'tbr', 'done', 'dnf'];

/**
 * Eski sürüm verisini şemaya taşır. Var olan geçerli alanlara DOKUNMAZ; yalnız eksik ya da bozuk alanları doldurur.
 * Bilinmeyen alanlar korunur.
 */
export function migrate(o) {
  const f = fresh();
  const s = Object.assign(f, o);
  s.v = 2;
  for (const k of ['remind', 'timer', 'premium', 'offers']) s[k] = Object.assign(fresh()[k], isObj(o[k]) ? o[k] : {});
  for (const k of ['shown', 'dismissed']) if (!isObj(s.offers[k])) s.offers[k] = {};
  s.ads = Object.assign(newAds(), isObj(o.ads) ? o.ads : {});
  for (const k of ['last', 'scans']) if (!isObj(s.ads[k])) s.ads[k] = {};
  for (const k of ['design', 'theme']) if (!isObj(s.ads[k])) s.ads[k] = null;
  for (const k of ['books', 'sessions', 'freezes', 'events']) if (!Array.isArray(s[k])) s[k] = [];
  for (const k of ['freezeUse', 'scans']) if (!isObj(s[k])) s[k] = {};
  if (!isObj(s.sync) || !s.sync.userId || !['rows', 'dirty', 'del', 'parked'].every((k) => isObj(s.sync[k]))) s.sync = null;
  if (o.onboarded === undefined) s.onboarded = s.books.length > 0;
  if (![1, 2, 3].includes(s.onbStep)) s.onbStep = 1;
  s.goalMin = Math.max(1, num(s.goalMin, 20));
  if (!SORTS.includes(s.libSort)) s.libSort = 'recent';
  if (![0, 1, 2, 3, 4].includes(s.readFont)) s.readFont = 1;
  if (typeof s.readArabic !== 'boolean') s.readArabic = true;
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

/* ---------- kalıcılık ----------
 * Telefonda iki depo var: Preferences (asıl; iOS localStorage'ı yer darlığında silebilir) ve localStorage (eşzamanlı).
 * Her kayıtla birlikte ayrı anahtarda zaman damgası tutulur; açılışta hangisi daha yeniyse o okunur.
 * Okunamayan (bozuk) kayıt silinmez: CORRUPT_KEY'e kopyalanır, kurtarılabilir.
 */
const STAMP = KEY + '.at';
const CORRUPT_KEY = KEY + '.corrupt';
const OLD_COPY_KEY = KEY + '.before-restore';   // eski sürümün geri yükleme kopyası; yalnız reset() temizler

function lsGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
function lsSet(k, v) { try { localStorage.setItem(k, v); return true; } catch (e) { return false; } }
function lsDel(k) { try { localStorage.removeItem(k); } catch (e) { /* yoksay */ } }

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
  if (corrupt.length) {
    lsSet(CORRUPT_KEY, corrupt[0]);
    if (P) P.set({ key: CORRUPT_KEY, value: corrupt[0] }).catch(() => {});
  }
  if (data) { try { S = migrate(data); } catch (e) { S = fresh(); } }
  return S;
}

/** Kayıttan sonra haber verilecekler (sync.js ve widget.js bağlanır; store ağ bilmez). */
export const hooks = { saved: null, widget: null };

export function save() {
  if (S.sync) noteChanges(S);
  const j = JSON.stringify(S);
  const at = String(Date.now());
  if (lsSet(KEY, j)) lsSet(STAMP, at);
  const P = Preferences();
  if (P) P.set({ key: KEY, value: j }).then(() => P.set({ key: STAMP, value: at })).catch(() => {});
  if (hooks.saved) hooks.saved();
  if (hooks.widget) hooks.widget();
}

/** Bu telefondaki tüm verileri siler; hesap bağlıysa telefon hesaptan ayrılır, hesaptaki defter SİLİNMEZ. Dil ve satın alınmış Sayfa+ korunur (satın alım kullanıcı verisi değil, mağazanın kaydı). */
export function reset(keepLang = true) {
  const l = S.lang, p = S.premium;
  S = fresh();
  if (keepLang) S.lang = l;
  S.premium = p;
  save();
  lsDel(OLD_COPY_KEY);
  lsDel(CORRUPT_KEY);   // kenara alınmış okunamayan kayıt da kişinin defteri
  lsDel('sayfa.plant');    // raftaki bitkinin boyu (plant.js)
  lsDel('sayfa.drafts');   // yarım kalan yazılar (ui.js)
  const P = Preferences();
  if (P) for (const key of [OLD_COPY_KEY, CORRUPT_KEY]) P.remove({ key }).catch(() => {});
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
