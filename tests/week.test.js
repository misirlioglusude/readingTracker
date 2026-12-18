import { describe, it, expect } from 'vitest';
import { weekDays } from '../src/lib/stats.js';
import { DICT } from '../src/i18n.js';

const at = (m, d, h) => new Date(2026, m, d, h).getTime();
const state = {
  books: [{ id: 'a', title: 'Kürk Mantolu Madonna' }, { id: 'b', title: 'İnce Memed' }],
  sessions: [
    { id: '1', bookId: 'a', start: at(11, 14, 9), min: 10, from: 0, to: 5 },
    { id: '2', bookId: 'b', start: at(11, 14, 21), min: 20, from: 0, to: 9 },
    { id: '3', bookId: 'a', start: at(11, 14, 22), min: 5, from: 5, to: 7 },    // aynı kitap ikinci kez: tek görünür
    { id: '4', bookId: 'x', bookTitle: 'Tutunamayanlar', start: at(11, 16, 20), min: 15, from: 0, to: 0 },
    { id: '5', bookId: 'a', start: at(11, 12, 23), min: 30, from: 0, to: 0 },  // Cumartesi: önceki hafta
    { id: '6', bookId: 'a', start: at(11, 13, 0), min: 8, from: 0, to: 0 }     // Pazar 00:00: bu hafta
  ],
  freezes: []
};
const now = new Date(2026, 11, 17, 15);   // Perşembe

describe('takvimde dokunulan hafta', () => {
  it('Pazar–Cumartesi, 7 gün; takvim sütunuyla aynı (hangi güne dokunulursa dokunulsun)', () => {
    for (const k of ['2026-12-13', '2026-12-16', '2026-12-19']) {
      const w = weekDays(state, k, now);
      expect(w.map((d) => d.key), k).toEqual(['2026-12-13', '2026-12-14', '2026-12-15', '2026-12-16', '2026-12-17', '2026-12-18', '2026-12-19']);
    }
  });
  it('gün, dakika, kitaplar (tekrarsız, okuma sırasıyla); silinen kitap işaretli', () => {
    const w = weekDays(state, '2026-12-15', now);
    expect(w[0]).toMatchObject({ min: 8, books: [{ title: 'Kürk Mantolu Madonna', deleted: false }] });
    expect(w[1].min).toBe(35);
    expect(w[1].books.map((b) => b.title)).toEqual(['Kürk Mantolu Madonna', 'İnce Memed']);
    expect(w[2]).toMatchObject({ min: 0, books: [] });
    expect(w[3].books).toEqual([{ title: 'Tutunamayanlar', deleted: true }]);
  });
  it('gelecekteki günler işaretli; bugün değil', () => {
    const w = weekDays(state, '2026-12-17', now);
    expect(w.map((d) => d.future)).toEqual([false, false, false, false, false, true, true]);
  });
  it('ay ve yıl sınırını aşan hafta', () => {
    const w = weekDays({ books: [], sessions: [], freezes: [] }, '2027-01-01', new Date(2027, 0, 5));
    expect(w[0].key).toBe('2026-12-27');
    expect(w[6].key).toBe('2027-01-02');
  });
  it('erişilebilirlik ve liste metinleri iki dilde', () => {
    for (const k of ['weekT', 'nMinutes', 'goalMet', 'frozenShort', 'openWeek', 'openDay', 'noReadingShort', 'futureDay', 'backToWeek', 'heatKeys'])
      for (const l of ['tr', 'en']) expect(DICT[l][k], l + ':' + k).toBeTruthy();
  });
});

import { dayLabel } from '../src/screens/stats.js';
import { S, reset } from '../src/store.js';
describe('takvim günü erişilebilir etiketi', () => {
  const now = new Date(2026, 11, 18, 12);
  it('örnek biçim: "17 Aralık Perşembe, 22 dakika, hedef tamam"', () => {
    reset(); S.lang = 'tr'; S.goalMin = 20;
    expect(dayLabel('2026-12-17', 22, false, now)).toBe('17 Aralık Perşembe, 22 dakika, hedef tamam');
    expect(dayLabel('2026-12-16', 12, false, now)).toBe('16 Aralık Çarşamba, 12 dakika');
    expect(dayLabel('2026-12-15', 0, false, now)).toBe('15 Aralık Salı, okuma yok');
    expect(dayLabel('2026-12-14', 0, true, now)).toBe('14 Aralık Pazartesi, okuma yok, seri koruyucu');
  });
  it('başka yılın günü yılıyla; İngilizce', () => {
    reset(); S.lang = 'tr';
    expect(dayLabel('2025-12-31', 30, false, now)).toBe('31 Aralık 2025 Çarşamba, 30 dakika, hedef tamam');
    S.lang = 'en';
    expect(dayLabel('2026-12-17', 22, false, now)).toBe('Thursday December 17, 22 minutes, goal met');
  });
});
