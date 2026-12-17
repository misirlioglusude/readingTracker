// Uygulama durumu ve kalıcılık. Tek bir JSON belge: telefonda Capacitor Preferences, tarayıcıda localStorage.
// Hesap yok, sunucu yok: veri cihazda kalır. (Premium'da otomatik bulut yedeği: bkz. CLAUDE.md)
import { Preferences } from './native.js';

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
    books: [],
    sessions: [],
    timer: { bookId: null, startedAt: 0, accum: 0, running: false, firstStartedAt: 0 },
    current: null,
    onboarded: false,
    installedAt: Date.now(),
    premium: { active: false, plan: null, until: null, dev: false },
    freezes: [],              // seri koruyucunun kurtardığı günler (YYYY-MM-DD)
    freezeUse: {},            // ay → kullanılan koruyucu sayısı
    scans: {},                // ay → sayfa tarama sayısı
    offers: { lastShownAt: 0, shown: {}, dismissed: {} },
    events: []
  };
}

export let S = fresh();

/** Eski sürüm verisini yeni şemaya taşır. */
function migrate(o) {
  const s = Object.assign(fresh(), o);
  s.v = 2;
  s.premium = Object.assign(fresh().premium, o.premium || {});
  s.offers = Object.assign(fresh().offers, o.offers || {});
  if (o.onboarded === undefined) s.onboarded = (o.books || []).length > 0;
  for (const b of s.books) { b.quotes = b.quotes || []; b.rating = b.rating || 0; }
  return s;
}

export async function load() {
  let j = null;
  const P = Preferences();
  if (P) {
    try { j = (await P.get({ key: KEY })).value || (await P.get({ key: OLD_KEY })).value; } catch (e) { /* yoksay */ }
  }
  if (!j) { try { j = localStorage.getItem(KEY) || localStorage.getItem(OLD_KEY); } catch (e) { /* yoksay */ } }
  if (j) { try { S = migrate(JSON.parse(j)); } catch (e) { S = fresh(); } }
  return S;
}

export function save() {
  const j = JSON.stringify(S);
  try { localStorage.setItem(KEY, j); } catch (e) { /* yoksay */ }
  const P = Preferences();
  if (P) P.set({ key: KEY, value: j }).catch(() => {});
}

export function replace(next) { S = migrate(next); save(); }
export function reset(keepLang = true) { const l = S.lang; S = fresh(); if (keepLang) S.lang = l; save(); }

/**
 * Ürün olayları. Şimdilik cihazda son 300 olay tutulur; analitik servisi eklenince buradan gönderilir.
 * Takip edilecek ana sayılar: 7./30. gün geri dönüş, seri uzunluğu, teklif görülme, satın alma.
 */
export function track(name, props = {}) {
  S.events.push({ n: name, t: Date.now(), ...props });
  if (S.events.length > 300) S.events.splice(0, S.events.length - 300);
}

export const book = (id) => S.books.find((b) => b.id === id);
