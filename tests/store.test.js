import { describe, it, expect, beforeEach } from 'vitest';
import { S, reset, replace, migrate, validateBackup, pickStored } from '../src/store.js';
import { devPremium, isPremium } from '../src/premium.js';
import { detectImportFile } from '../src/lib/goodreads.js';
import { etaDays, byDay, streak } from '../src/lib/stats.js';

const day = (d, h = 21) => new Date(2026, 11, d, h).getTime();

function fill() {
  S.lang = 'tr'; S.goalMin = 25; S.yearGoal = 30; S.onboarded = true; S.theme = 'night';
  S.remind = { on: true, time: '22:15' };
  S.books.push(
    { id: 'k1', title: 'Kürk Mantolu Madonna', author: 'Sabahattin Ali', pages: 160, page: 160, status: 'done', isbn: '', cover: '',
      rating: 5, added: day(1), finished: day(10), quotes: [{ id: 'q1', text: 'İnsan ığdır şğüöç İIıi “tırnak” \\ \n satır', page: '42', at: day(5) }],
      reflection: ['Bir', 'İki', ''] },
    { id: 'k2', title: 'İnce Memed', author: 'Yaşar Kemal', pages: 436, page: 120, status: 'reading', isbn: '9789750807', cover: 'https://x/y.jpg',
      rating: 0, added: day(2), finished: null, quotes: [], source: 'goodreads' }
  );
  S.sessions.push({ id: 's1', bookId: 'k1', start: day(9), end: day(9) + 18e5, min: 30, from: 100, to: 160 },
    { id: 's2', bookId: 'k2', start: day(11, 23), end: day(12, 0) + 6e5, min: 40, from: 0, to: 120 });
  S.freezes.push('2026-12-08'); S.freezeUse['2026-12'] = 1; S.scans['2026-12'] = 3;
  S.offers.shown.week_one = day(8); S.offers.dismissed.theme = 2;
  S.events.push({ n: 'onboarded', t: day(1), goal: 25 });
}

beforeEach(() => { reset(); devPremium(false); });

describe('JSON yedek', () => {
  it('dışa aktar → tüm verileri sil → geri yükle: birebir aynı', () => {
    fill();
    const file = JSON.stringify(S, null, 1);      // Ayarlar > "Yedeği dışa aktar" ile aynı
    const before = JSON.parse(file);
    reset();
    expect(S.books).toEqual([]);
    expect(detectImportFile(file)).toBe('backup');
    replace(JSON.parse(file));
    expect(JSON.parse(JSON.stringify(S))).toEqual(before);
  });
  it('Türkçe karakterler yedekte bozulmaz', () => {
    fill();
    const back = JSON.parse(JSON.stringify(S));
    expect(back.books[0].quotes[0].text).toBe('İnsan ığdır şğüöç İIıi “tırnak” \\ \n satır');
  });
  it('eski sürüm (v1) yedeği açılır, eksik alanlar dolar, NaN yok', () => {
    const v1 = {
      goalMin: 15,
      books: [{ id: 'a', title: 'Saatleri Ayarlama Enstitüsü', author: 'A. H. Tanpınar', pages: '384', page: '50', status: 'reading' },
        { title: 'Kimliksiz kitap' }],
      sessions: [{ bookId: 'a', start: day(16), min: 20 }, { bookId: 'a', start: day(15), min: '15' }]
    };
    expect(validateBackup(v1)).toBeNull();
    replace(v1);
    expect(S.v).toBe(2);
    expect(S.onboarded).toBe(true);
    expect(S.goalMin).toBe(15);
    expect(S.books).toHaveLength(2);
    expect(S.books[0]).toMatchObject({ pages: 384, page: 50, quotes: [], rating: 0, finished: null });
    expect(S.books[1]).toMatchObject({ status: 'tbr', author: '', pages: 0 });
    expect(S.books[1].id).toBeTruthy();
    expect(S.sessions.every((s) => s.id && Number.isFinite(s.from) && Number.isFinite(s.to))).toBe(true);
    expect(S.sessions[1].min).toBe(15);
    expect(etaDays(S.books[0], S.sessions, day(16))).toBeNull();
    expect(streak(byDay(S.sessions), S.freezes, new Date(day(16)))).toBe(2);
    expect(S.timer.running).toBe(false);
    expect(S.offers.shown).toEqual({});
  });
  it('yeni sürüm yedeğindeki bilinmeyen alanlar korunur', () => {
    replace({ v: 3, books: [{ id: 'x', title: 'Y', tags: ['a'] }], clubs: [1] });
    expect(S.books[0].tags).toEqual(['a']);
    expect(S.clubs).toEqual([1]);
  });
});

describe('bozuk yedek mevcut veriyi asla silmez', () => {
  const bad = [
    null, 'metin', [], {}, { books: 'x' }, { books: [null] }, { books: [{ author: 'başlıksız' }] }, { books: [{ title: '   ' }] },
    { books: [{ title: 'A' }], sessions: 'x' }, { books: [{ title: 'A' }], sessions: [{ min: 5 }] }
  ];
  for (const b of bad) {
    it('reddedilir: ' + JSON.stringify(b), () => {
      fill();
      const before = JSON.stringify(S);
      expect(validateBackup(b)).not.toBeNull();
      expect(() => replace(b)).toThrow();
      expect(JSON.stringify(S)).toBe(before);
    });
  }
  it('yarım kalmış JSON dosyası yedek sayılmaz', () => {
    fill();
    const cut = JSON.stringify(S).slice(0, 500);
    expect(detectImportFile(cut)).toBe('other');
  });
});

describe('yedek güvenliği', () => {
  it('yedekteki Sayfa+ alanı yetki vermez; cihazdaki durum korunur', () => {
    replace({ books: [{ title: 'A' }], premium: { active: true, plan: 'sayfa_plus_lifetime', until: null, dev: true } });
    expect(isPremium()).toBe(false);
  });
  it('Sayfa+ üyesi yedeği geri yükleyince üyelik kaybolmaz', () => {
    devPremium(true);
    replace({ books: [{ title: 'A' }], premium: { active: false } });
    expect(isPremium()).toBe(true);
  });
  it('yedekteki çalışan eski sayaç açılmaz', () => {
    replace({ books: [{ id: 'a', title: 'A' }], timer: { bookId: 'a', startedAt: day(1), accum: 0, running: true } });
    expect(S.timer.running).toBe(false);
  });
  it('"Tüm verileri sil" satın alınmış Sayfa+ üyeliğini silmez', () => {
    devPremium(true); fill();
    reset();
    expect(S.books).toEqual([]);
    expect(isPremium()).toBe(true);
  });
});

describe('açılışta okuma', () => {
  it('iki depodan daha yeni olan seçilir', () => {
    const r = pickStored([{ raw: '{"goalMin":10}', at: '100' }, { raw: '{"goalMin":30}', at: '200' }]);
    expect(r.data.goalMin).toBe(30);
  });
  it('damgasız eski kayıt: ilk (Preferences) seçilir', () => {
    expect(pickStored([{ raw: '{"goalMin":10}' }, { raw: '{"goalMin":30}' }]).data.goalMin).toBe(10);
  });
  it('bozuk kayıt atlanır ve kurtarmak için ayrılır; sağlam olan okunur', () => {
    const r = pickStored([{ raw: '{"goalMin":1', at: '300' }, { raw: '{"goalMin":30}', at: '200' }]);
    expect(r.data.goalMin).toBe(30);
    expect(r.corrupt).toEqual(['{"goalMin":1']);
  });
  it('hiç kayıt yoksa boş', () => { expect(pickStored([{ raw: null }]).data).toBeNull(); });
  it('migrate var olan geçerli veriyi değiştirmez', () => {
    fill();
    const snap = JSON.parse(JSON.stringify(S));
    expect(JSON.parse(JSON.stringify(migrate(JSON.parse(JSON.stringify(S)))))).toEqual(snap);
  });
});

import { restoreUndoInfo, undoRestore } from '../src/store.js';
describe('son geri yüklemeyi geri al', () => {
  const backupA = { books: [{ id: 'y1', title: 'Yedek A' }], sessions: [{ id: 'ys', bookId: 'y1', start: day(3), min: 10, from: 0, to: 4 }] };
  const backupB = { books: [], sessions: [] };
  it('geri yükleme yoksa seçenek yok; bilgi sorgusu veriye dokunmaz', () => {
    fill();
    const snap = JSON.stringify(S);
    expect(restoreUndoInfo()).toBeNull();
    expect(undoRestore()).toBe(false);
    expect(JSON.stringify(S)).toBe(snap);
  });
  it('geri al sonrası veri, geri yükleme öncesiyle birebir aynı', () => {
    fill();
    const before = JSON.parse(JSON.stringify(S));
    replace(backupA);
    expect(S.books.map((b) => b.title)).toEqual(['Yedek A']);
    const info = restoreUndoInfo();
    expect(info).toMatchObject({ books: 2, sessions: 2, curBooks: 1, curSessions: 1 });
    expect(Number.isFinite(info.at)).toBe(true);
    expect(JSON.parse(JSON.stringify(S))).not.toEqual(before);   // bilgi sorgusu hiçbir şeyi geri almadı
    expect(undoRestore()).toBe(true);
    expect(JSON.parse(JSON.stringify(S))).toEqual(before);
  });
  it('tek kullanımlık: geri aldıktan sonra seçenek kalkar', () => {
    fill(); replace(backupA); undoRestore();
    expect(restoreUndoInfo()).toBeNull();
    expect(undoRestore()).toBe(false);
  });
  it('yalnız SON geri yükleme geri alınır', () => {
    fill();
    replace(backupA);
    const afterA = JSON.parse(JSON.stringify(S));
    replace(backupB);
    expect(restoreUndoInfo().books).toBe(1);
    undoRestore();
    expect(JSON.parse(JSON.stringify(S))).toEqual(afterA);   // A'ya döner, A'dan önceki hâle değil
    expect(restoreUndoInfo()).toBeNull();
  });
  it('"Tüm verileri sil" geri al seçeneğini kaldırır', () => {
    fill(); replace(backupA);
    reset();
    expect(restoreUndoInfo()).toBeNull();
    expect(undoRestore()).toBe(false);
    expect(S.books).toEqual([]);
  });
  it('Sayfa+ ve çalışan sayaç cihazdakinden gelir', () => {
    fill(); replace(backupA);
    devPremium(true);
    undoRestore();
    expect(isPremium()).toBe(true);
    expect(S.timer.running).toBe(false);
  });
  it('geçersiz yedek geri yüklenmezse kopya değişmez (önceki geri alma korunur)', () => {
    fill(); replace(backupA);
    const info = restoreUndoInfo();
    expect(() => replace({ books: [null] })).toThrow();
    expect(restoreUndoInfo()).toEqual(info);
  });
});

import { parseBeforeRestore } from '../src/store.js';
describe('geri alma kopyası açılışta okunur', () => {
  it('yeni biçim {at, state}', () => {
    const v = parseBeforeRestore(JSON.stringify({ at: 123, state: { books: [{ title: 'A' }], sessions: [] } }));
    expect(v).toMatchObject({ at: 123, state: { books: [{ title: 'A' }] } });
  });
  it('eski biçim (yalnız veri, tarihsiz) de okunur', () => {
    expect(parseBeforeRestore(JSON.stringify({ books: [{ title: 'A' }] }))).toMatchObject({ at: null });
  });
  it('bozuk ya da geçersiz kopya: seçenek sunulmaz', () => {
    expect(parseBeforeRestore('{bozuk')).toBeNull();
    expect(parseBeforeRestore(JSON.stringify({ books: [null] }))).toBeNull();
    expect(parseBeforeRestore(null)).toBeNull();
  });
});

describe('geri yükleme kurulumu geri almaz', () => {
  it("'onboarded' alanı olmayan kitapsız yedek karşılama ekranına atmaz", () => {
    fill();
    replace({ books: [], sessions: [] });
    expect(S.onboarded).toBe(true);
  });
  it('dosyada açıkça yazıyorsa ona uyulur', () => {
    fill();
    replace({ books: [], onboarded: false });
    expect(S.onboarded).toBe(false);
  });
});
