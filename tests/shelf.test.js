import { describe, it, expect } from 'vitest';
import { splitTitle, spineOf, packRows, noteLog, addNote, cardRows, slabHeight } from '../src/lib/shelf.js';
const D = (d, h = 12) => new Date(2026, 11, d, h).getTime();

describe('raf', () => {
  it('başlık en çok iki satıra, kelime bölünmeden ayrılır', () => {
    expect(splitTitle('Huzur')).toEqual(['Huzur']);
    expect(splitTitle('Beyaz Zambaklar Ülkesinde')).toEqual(['Beyaz Zambaklar', 'Ülkesinde']);
    expect(splitTitle('Muvaffakiyetsizleştirici')).toHaveLength(1);
  });
  it('kalın kitabın sırtı daha geniş, en dar sırt dokunulabilir, boy kalıcı', () => {
    const a = { id: 'a', title: 'A', pages: 60 }, b = { id: 'b', title: 'B', pages: 700 };
    expect(spineOf(a).w).toBeGreaterThanOrEqual(46); expect(spineOf(b).w).toBeGreaterThan(spineOf(a).w);
    expect(spineOf(a)).toEqual(spineOf({ ...a })); expect(spineOf({ id: 'x', title: '', pages: 0 }).fs).toBeGreaterThan(0);
    expect(slabHeight(b)).toBeGreaterThan(slabHeight(a));
  });
  it('raflar genişliği aşmaz, sıra ve kitap kaybolmaz', () => {
    const it = [50, 60, 70, 46, 78, 300];
    const rows = packRows(it, 180, (x) => x);
    expect(rows.flat()).toEqual(it);
    for (const r of rows) if (r.length > 1) expect(r.reduce((s, x) => s + x + 3, -3)).toBeLessThanOrEqual(180);
    expect(packRows([], 100, (x) => x)).toEqual([]);
  });
});

describe('okuma kartı', () => {
  it('aynı gün tek satır, başka gün yeni satır; okunan sayfa farktan', () => {
    let log = addNote([], 20, D(1)); log = addNote(log, 35, D(2)); log = addNote(log, 41, D(2, 22));
    expect(log.map((x) => x.p)).toEqual([20, 41]);
    expect(cardRows(log).map((x) => [x.p, x.read])).toEqual([[41, 21], [20, 0]]);
    expect(cardRows(addNote(log, 30, D(3)))[0].read).toBe(0);
  });
  it('eski tek not görünür, bozuk kayıt atlanır, en çok 60 satır', () => {
    expect(noteLog({ page: 9, pageAt: D(1) })).toEqual([{ p: 9, at: D(1) }]);
    expect(noteLog({ page: 9, log: [{ p: '<img>', at: 1 }, null, { p: 3, at: 5 }] })).toEqual([{ p: 3, at: 5 }]);
    expect(noteLog({ page: 0, log: 'x' })).toEqual([]);
    let log = []; for (let i = 0; i < 80; i++) log = addNote(log, i, D(1) + i * 864e5);
    expect(log).toHaveLength(60); expect(log[59].p).toBe(79);
  });
});
