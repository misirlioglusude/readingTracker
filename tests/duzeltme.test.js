import { describe, it, expect } from 'vitest';
import { markFinished, changeStatus, editBook } from '../src/lib/library.js';
import { editSession } from '../src/lib/sessions.js';
import { findSame } from '../src/lib/duplicate.js';
import { reminderTimes, REMIND_DAYS } from '../src/lib/remind.js';
import { checkCount, checkRange } from '../src/lib/validate.js';
import { dkey } from '../src/lib/dates.js';

const NOW = new Date(2026, 11, 20, 21).getTime(), DAY = 864e5;
const bk = (o = {}) => ({ id: 'b', title: 'A', author: 'Y', pages: 412, page: 131, status: 'reading', finished: null, ...o });

describe('"Bitti"ye yanlışlıkla dokunmak', () => {
  it('geri alınca okunan sayfa geri gelir', () => {
    const b = markFinished(bk(), [], NOW);
    expect([b.status, b.page, b.finished]).toEqual(['done', 412, NOW]);
    changeStatus(b, 'reading', NOW + 5000);
    expect([b.status, b.page, b.finished]).toEqual(['reading', 131, null]);
  });
  it('bitmiş kitapta yanlış dokunuş: eski bitiş tarihi geri gelir', () => {
    const b = bk({ status: 'done', page: 412, finished: NOW - 20 * DAY });
    changeStatus(b, 'reading', NOW);
    expect(b.page).toBe(0);
    markFinished(b, [], NOW + 5000);
    expect([b.finished, b.page]).toEqual([NOW - 20 * DAY, 412]);
  });
  it('arada okunduysa yeniden okumadır: yeni tarih', () => {
    const b = bk({ status: 'done', page: 412, finished: NOW - 20 * DAY });
    changeStatus(b, 'reading', NOW);
    markFinished(b, [{ bookId: 'b', start: NOW + DAY }], NOW + 2 * DAY);
    expect(b.finished).toBe(NOW + 2 * DAY);
  });
  it('ileri geri dokunmalar hiçbir şeyi bozmaz', () => {
    const b = markFinished(bk(), [], NOW);
    for (let i = 1; i < 4; i++) { changeStatus(b, 'reading', NOW + i * 2000); expect(b.page).toBe(131); markFinished(b, [], NOW + i * 2000 + 1000); expect(b.finished).toBe(NOW); }
  });
  it('sayfa sayısı bilinmeyen kitap', () => {
    const b = markFinished(bk({ pages: 0 }), [], NOW);
    changeStatus(b, 'reading', NOW + 1);
    expect(b.page).toBe(131);
  });
});

describe('kitap bilgisini düzeltme', () => {
  it('ad ve sayfa değişir; okunan sayfadan az olamaz; ad boş olamaz', () => {
    const b = bk();
    expect(editBook(b, { title: 'B', author: '', pages: 100 })).toBe('errPagesLow');
    expect(editBook(b, { title: '', author: '', pages: 500 })).toBe('errTitle');
    expect(b.title).toBe('A');
    expect(editBook(b, { title: 'B', author: 'Z', pages: 500 })).toBeNull();
    expect([b.title, b.author, b.pages, b.page]).toEqual(['B', 'Z', 500, 131]);
  });
  it('bitmiş kitapta okunan sayfa yeni sayıya uyar', () => {
    const b = bk({ status: 'done', page: 412 });
    expect(editBook(b, { title: 'A', author: 'Y', pages: 300 })).toBeNull();
    expect(b.page).toBe(300);
  });
});

describe('oturumu düzeltme', () => {
  it('dakika ve gün değişir, saat aynı kalır', () => {
    const s = { id: 's', start: new Date(2026, 11, 18, 22, 15).getTime(), min: 300, from: 1, to: 9 };
    editSession(s, { min: 30, dateKey: '2026-12-17', from: 1, to: 5 }, NOW);
    expect(new Date(s.start).getHours()).toBe(22);
    expect([dkey(s.start), s.min, s.to, s.end - s.start]).toEqual(['2026-12-17', 30, 5, 30 * 6e4]);
  });
  it('bugüne alınca geleceğe taşmaz', () => {
    const s = { id: 's', start: new Date(2026, 11, 18, 23, 30).getTime(), min: 30 };
    editSession(s, { min: 30, dateKey: '2026-12-20', from: 0, to: 0 }, NOW);
    expect(s.start).toBeLessThanOrEqual(NOW);
    expect(dkey(s.start)).toBe('2026-12-20');
  });
});

describe('aynı kitap', () => {
  const lib = [bk({ title: 'İnce Memed', author: 'Yaşar Kemal', isbn: '9789750807121' })];
  it('ad + yazar, harf farkı önemsiz; yazar boşsa da', () => {
    expect(findSame(lib, { title: 'ince memed ', author: 'YAŞAR KEMAL' })).toBe(lib[0]);
    expect(findSame(lib, { title: 'İnce Memed' })).toBe(lib[0]);
    expect(findSame(lib, { title: 'X', isbn: '9789750807121' })).toBe(lib[0]);
  });
  it('başka yazar ya da boş bilgi eşleşmez', () => {
    expect(findSame(lib, { title: 'İnce Memed', author: 'Başkası' })).toBeNull();
    expect(findSame(lib, { title: '', isbn: '' })).toBeNull();
  });
});

describe('hatırlatma günleri', () => {
  const now = new Date(2026, 11, 20, 20, 0);
  it('bugünden başlar; hedef tamamsa yarından', () => {
    const a = reminderTimes('21:30', { now }), b = reminderTimes('21:30', { now, skipToday: true });
    expect([dkey(a[0]), a.length, dkey(b[0]), b.length]).toEqual(['2026-12-20', REMIND_DAYS, '2026-12-21', REMIND_DAYS]);
    expect([a[12].getHours(), a[12].getMinutes()]).toEqual([21, 30]);
  });
  it('saat geçtiyse yarın; bozuk saat 21:30', () => {
    expect(dkey(reminderTimes('08:00', { now })[0])).toBe('2026-12-21');
    expect(reminderTimes('', { now })[0].getHours()).toBe(21);
  });
});

describe('sayı denetimi', () => {
  it('hedef sınırları', () => {
    expect(checkCount('30', 600)).toEqual({ value: 30 });
    for (const v of ['', '0', '-3', '5000', '2.5', 'x']) expect(checkCount(v, 600).error, v).toBe('errCount');
    expect(checkCount('', 10000, { allowEmpty: true })).toEqual({ value: 0 });
  });
  it('sayfa aralığı', () => { expect(checkRange(10, 5).error).toBe('errRange'); expect(checkRange(5, 5).value).toBe(5); });
});
