import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
// themes.js (settings.js üzerinden) yüklenirken window'a bakıyor
vi.hoisted(() => { globalThis.window = globalThis.window || {}; });
import { S, reset, migrate, fresh } from '../src/store.js';
import { app, actions } from '../src/app.js';
import { devPremium } from '../src/premium.js';
import * as welcome from '../src/screens/welcome.js';
import { runGoodreadsImport } from '../src/screens/goodreads.js';

/* Küçük sahte belge: alttan açılan sayfa, bildirim ve odak için yeterli kadar. */
const el = () => {
  const cls = new Set();
  return { innerHTML: '', textContent: '', scrollTop: 0, style: {}, isConnected: true, setAttribute() {}, removeAttribute() {}, focus() {},
    contains: () => true, querySelector: () => null, querySelectorAll: () => [],
    classList: { add: (...c) => c.forEach((x) => cls.add(x)), remove: (...c) => c.forEach((x) => cls.delete(x)), contains: (c) => cls.has(c),
      toggle: (c, on) => (on ? cls.add(c) : cls.delete(c)) } };
};
let LN, now = 1e12;
const tap = (name, data = {}) => { now += 1000; return actions[name]({ dataset: data, value: data.value }); };
const book = (o = {}) => ({ id: 'k1', title: 'İnce <Memed>', author: 'Yaşar Kemal', status: 'reading', pages: 436, page: 0, quotes: [], ...o });

beforeEach(() => {
  vi.useFakeTimers();
  const els = {};
  vi.stubGlobal('document', { activeElement: null, addEventListener() {}, getElementById: () => null,
    querySelector: (s) => (s.startsWith('#') ? (els[s] = els[s] || el()) : null), querySelectorAll: () => [] });
  LN = { cancel: vi.fn(async () => {}), requestPermissions: vi.fn(async () => ({ display: 'granted' })), schedule: vi.fn(async () => {}) };
  vi.stubGlobal('window', { Capacitor: { Plugins: { LocalNotifications: LN } }, scrollTo() {} });
  now += 1e6;   // testler arasında da zaman ilerler (çift dokunma koruması modülde tutuluyor)
  vi.spyOn(Date, 'now').mockImplementation(() => now);
  reset(); devPremium(false);
  S.lang = 'tr';
  app.render = vi.fn(); app.go = vi.fn((tab) => { app.tab = tab; }); app.openAdd = vi.fn(); app.offer = vi.fn();
});
afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks(); vi.unstubAllGlobals(); });

describe('karşılama adımı kaydı', () => {
  it('yeni kurulum 1. adımdan başlar; geçersiz değer 1 olur, geçerliye dokunulmaz', () => {
    expect(fresh().onbStep).toBe(1);
    for (const bad of [0, 4, 'x', null, 1.5]) expect(migrate({ onbStep: bad }).onbStep).toBe(1);
    for (const ok of [1, 2, 3]) expect(migrate({ onbStep: ok }).onbStep).toBe(ok);
  });
  it('mevcut kullanıcı (adım alanı yok) karşılamaya düşmez', () => {
    expect(migrate({ onboarded: true, books: [] }).onboarded).toBe(true);
  });
});

describe('adımlar', () => {
  it('hedef seçilir, ileri ve geri gidilir, seçim korunur', () => {
    tap('pickGoal', { v: '30' }); tap('onbNext');
    expect([S.goalMin, S.onbStep, S.onboarded]).toEqual([30, 2, false]);
    tap('onbBack');
    expect([S.goalMin, S.onbStep]).toEqual([30, 1]);
  });
  it('"Devam"a çift dokunma yalnız bir adım ilerletir', () => {
    S.books.push(book());
    tap('onbNext'); actions.onbNext({ dataset: {} });
    expect(S.onbStep).toBe(2);
  });
  it('2. adım: kitap yokken atla, varken devam; kitap adı kaçışlanır', () => {
    S.onbStep = 2;
    expect(welcome.view()).toContain('onbSkip');
    expect(welcome.view()).not.toContain('onbNext');
    S.books.push(book()); S.current = 'k1';
    expect(welcome.view()).toContain('onbNext');
    expect(welcome.view()).not.toContain('onbSkip');
    expect(welcome.view()).toContain('İnce &lt;Memed&gt;');
  });
  it('3. adım: bildirim örneği seçilen hedefle', () => {
    S.onbStep = 3; S.goalMin = 45;
    expect(welcome.view()).toContain('Bugünkü 45 dakikanı okudun mu?');
  });
  it('saat seçici değişince ekran yeniden çizilmez (açık seçici kapanmasın); boş değer saati bozmaz', () => {
    S.onbStep = 3;
    tap('onbTimeInput', { value: '07:45' });
    expect(S.remind.time).toBe('07:45');
    tap('onbTimeInput', { value: '' });
    expect(S.remind.time).toBe('07:45');
    expect(app.render).not.toHaveBeenCalled();
  });
});

describe('bitiş', () => {
  const ev = () => S.events.find((e) => e.n === 'onboarded');
  it('izin verilir: seçilen saate kurulur, Bugün açılır', async () => {
    S.onbStep = 3; tap('onbTime', { v: '08:00' });
    await tap('onbRemind');
    const ns = LN.schedule.mock.calls[0][0].notifications;
    expect([ns.length, ns[0].schedule.at.getHours(), ns[0].schedule.at.getMinutes()]).toEqual([30, 8, 0]);
    expect(new Set(ns.map((n) => n.id)).size).toBe(30);
    expect([S.onboarded, S.remind.on, app.tab]).toEqual([true, true, 'today']);
    expect(ev()).toMatchObject({ goal: 20, book: false, reminder: true });
  });
  it('izin verilmez: hatırlatma kapalı, uygulama yine açılır', async () => {
    LN.requestPermissions.mockResolvedValue({ display: 'denied' });
    S.onbStep = 3; await tap('onbRemind');
    expect(LN.schedule).not.toHaveBeenCalled();
    expect([S.onboarded, S.remind.on]).toEqual([true, false]);
    expect(ev()).toMatchObject({ reminder: false });
  });
  it('izin penceresi açıkken ikinci dokunuş tek hatırlatma kurar', async () => {
    S.onbStep = 3;
    const a = tap('onbRemind'), b = tap('onbRemind');
    await Promise.all([a, b]);
    expect(LN.requestPermissions).toHaveBeenCalledTimes(1);
    expect(S.events.filter((e) => e.n === 'onboarded')).toHaveLength(1);
  });
  it('"Hatırlatma istemiyorum" izin sormaz', async () => {
    S.onbStep = 3; await tap('onbNoRemind');
    expect(LN.requestPermissions).not.toHaveBeenCalled();
    expect([S.onboarded, S.remind.on]).toEqual([true, false]);
    expect(app.openAdd).not.toHaveBeenCalled();
  });
});

describe('Goodreads ile gelenler', () => {
  const CSV = 'Book Id,Title,Author,ISBN,ISBN13,My Rating,Number of Pages,Date Read,Date Added,Exclusive Shelf\n'
    + '1,Bir,Yazar,,,5,200,2024/03/01,2024/01/01,read\n2,İki,Yazar,,,5,200,2025/03/01,2025/01/01,read\n';
  it('aktarım karşılamayı bitirmez; özet kapanınca 3. adım, yolculuk teklifi en sonda', async () => {
    S.onbStep = 2;
    expect(runGoodreadsImport(CSV)).toBe(null);
    expect([S.onboarded, S.onbStep, S.books.length]).toEqual([false, 2, 2]);
    tap('goodreadsDone'); vi.runAllTimers();
    expect([S.onboarded, S.onbStep]).toEqual([false, 3]);
    expect(app.go).not.toHaveBeenCalled();
    expect(app.offer).not.toHaveBeenCalled();
    await tap('onbNoRemind'); vi.runAllTimers();
    expect(app.offer).toHaveBeenCalledWith('journey');
  });
  it('özet düğmesiz (dışarı dokunma/Esc) kapanırsa da 3. adıma geçer', async () => {
    const { closeSheet } = await import('../src/ui.js');
    S.onbStep = 2; runGoodreadsImport(CSV); closeSheet();
    expect(S.onbStep).toBe(3);
  });
  it("Ayarlar'dan aktarım eskisi gibi: Kitaplık ve teklif", () => {
    S.onboarded = true; runGoodreadsImport(CSV);
    tap('goodreadsDone'); vi.runAllTimers();
    expect(app.tab).toBe('library');
    expect(app.offer).toHaveBeenCalledWith('journey');
  });
});
