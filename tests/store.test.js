import { describe, it, expect, beforeEach } from 'vitest';
import { S, reset, migrate, pickStored } from '../src/store.js';
import { devPremium, isPremium } from '../src/premium.js';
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

describe('eski kayıtların taşınması', () => {
  it('eski sürüm (v1) kaydı açılır, eksik alanlar dolar, NaN yok', () => {
    const s = migrate({
      goalMin: 15,
      books: [{ id: 'a', title: 'Saatleri Ayarlama Enstitüsü', author: 'A. H. Tanpınar', pages: '384', page: '50', status: 'reading' },
        { title: 'Kimliksiz kitap' }],
      sessions: [{ bookId: 'a', start: day(16), min: 20 }, { bookId: 'a', start: day(15), min: '15' }]
    });
    expect([s.v, s.onboarded, s.goalMin, s.books.length]).toEqual([2, true, 15, 2]);
    expect(s.books[0]).toMatchObject({ pages: 384, page: 50, quotes: [], rating: 0, finished: null });
    expect(s.books[1]).toMatchObject({ status: 'tbr', author: '', pages: 0 });
    expect(s.books[1].id).toBeTruthy();
    expect(s.sessions.every((x) => x.id && Number.isFinite(x.from) && Number.isFinite(x.to))).toBe(true);
    expect(s.sessions[1].min).toBe(15);
    expect(etaDays(s.books[0], s.sessions, day(16))).toBeNull();
    expect(streak(byDay(s.sessions), s.freezes, new Date(day(16)))).toBe(2);
    expect(s.timer.running).toBe(false);
    expect(s.offers.shown).toEqual({});
  });
  it('bilinmeyen alanlar korunur', () => {
    const s = migrate({ v: 3, books: [{ id: 'x', title: 'Y', tags: ['a'] }], clubs: [1] });
    expect([s.books[0].tags, s.clubs]).toEqual([['a'], [1]]);
  });
});

it('telefonu temizlemek satın alınmış Sayfa+ üyeliğini silmez', () => {
  devPremium(true); fill();
  reset();
  expect(S.books).toEqual([]);
  expect(isPremium()).toBe(true);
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
