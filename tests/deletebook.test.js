import { describe, it, expect, beforeEach } from 'vitest';
import { S, reset, replace, migrate } from '../src/store.js';
import { removeBook, deleteBookNotes } from '../src/lib/library.js';
import { byDay, streak, monthSummary, daySessions } from '../src/lib/stats.js';
import { DICT } from '../src/i18n.js';

const now = new Date(2026, 11, 18, 22);
const at = (daysAgo, bookId) => { const d = new Date(now); d.setDate(d.getDate() - daysAgo); d.setHours(20, 0, 0, 0); return { id: 's' + daysAgo + bookId, bookId, start: d.getTime(), min: 25, from: 10, to: 20 }; };

beforeEach(() => {
  reset();
  S.books = [{ id: 'a', title: 'Kürk Mantolu Madonna', author: 'Sabahattin Ali', quotes: [{ id: 'q', text: 'x', page: '' }] },
    { id: 'b', title: 'İnce Memed', author: 'Yaşar Kemal', quotes: [] }];
  S.sessions = [at(0, 'a'), at(1, 'a'), at(2, 'b'), at(3, 'a')];
});

describe('kitap silme: okuma geçmişi korunur', () => {
  it('oturumlar silinmez; seri, takvim ve istatistik aynı kalır', () => {
    const before = { day: byDay(S.sessions), st: streak(byDay(S.sessions), [], now), mon: monthSummary(S, 2026, 11) };
    removeBook(S, 'a');
    expect(S.books.map((b) => b.id)).toEqual(['b']);
    expect(S.sessions).toHaveLength(4);
    expect(byDay(S.sessions)).toEqual(before.day);
    expect(streak(byDay(S.sessions), [], now)).toBe(4);
    const mon = monthSummary(S, 2026, 11);
    expect([mon.minutes, mon.pages, mon.days]).toEqual([before.mon.minutes, before.mon.pages, before.mon.days]);
  });
  it('silinen kitabın adı oturum kaydında saklanır; diğer kitapların oturumlarına dokunulmaz', () => {
    removeBook(S, 'a');
    expect(S.sessions.filter((s) => s.bookId === 'a').every((s) => s.bookTitle === 'Kürk Mantolu Madonna')).toBe(true);
    expect(S.sessions.find((s) => s.bookId === 'b').bookTitle).toBeUndefined();
  });
  it('takvimde "(silinmiş kitap)" olarak görünür', () => {
    removeBook(S, 'a');
    const key = (d) => { const x = new Date(now); x.setDate(x.getDate() - d); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; };
    const it = daySessions(S, key(1)).items[0];
    expect(it).toMatchObject({ deleted: true, title: 'Kürk Mantolu Madonna', min: 25 });
    expect(`${it.title} ${DICT.tr.deletedTag}`).toBe('Kürk Mantolu Madonna (silinmiş kitap)');
    expect(daySessions(S, key(2)).items[0]).toMatchObject({ deleted: false, title: 'İnce Memed' });
  });
  it('eski kayıt (ad saklanmamış, kitap yok): "Silinmiş kitap"', () => {
    S.sessions.push({ id: 'old', bookId: 'yok', start: now.getTime() - 50 * 864e5, min: 10, from: 0, to: 0 });
    const d = new Date(now.getTime() - 50 * 864e5);
    const k = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    expect(daySessions(S, k).items[0]).toMatchObject({ deleted: true, title: null });
    expect(DICT.tr.deletedBook).toBe('Silinmiş kitap');
  });
  it('kitap aynı adla sonradan yeniden adlandırılmaz: ilk silinen ad korunur; olmayan kitap → null', () => {
    removeBook(S, 'a');
    expect(removeBook(S, 'a')).toBeNull();
    expect(S.sessions[0].bookTitle).toBe('Kürk Mantolu Madonna');
  });
  it('saklanan ad yedekte ve eski sürüm taşımasında korunur', () => {
    removeBook(S, 'a');
    const file = JSON.parse(JSON.stringify(S));
    reset(); replace(file);
    expect(S.sessions.filter((s) => s.bookTitle === 'Kürk Mantolu Madonna')).toHaveLength(3);
    expect(migrate(file).sessions[0].bookTitle).toBe('Kürk Mantolu Madonna');
  });
  it('onay penceresi "Okuma geçmişin korunur" der (iki dilde)', () => {
    expect(DICT.tr.delBookKeep).toBe('Okuma geçmişin korunur.');
    for (const k of ['delBookT', 'delBookLead', 'delBookKeep', 'delBookKeepSub', 'delBookDone', 'deletedTag']) expect(DICT.en[k], k).toBeTruthy();
  });
});

describe('kitap silme onayı: bitirilmiş kitap notu', () => {
  const render = (b, n, lang = 'tr') => {
    const tt = (k, v = {}) => Object.entries(v).reduce((s, [a, x]) => s.split('{' + a + '}').join(x), DICT[lang][k]);
    const notes = deleteBookNotes(b, n);
    return [...notes.lead, ...notes.keep].map(([k, v]) => tt(k, v)).join(' ');
  };
  it('bitirilmiş kitapta raf ve sayılardan çıkacağı yazar', () => {
    const txt = render({ title: 'Kürk Mantolu Madonna', status: 'done' }, 12);
    expect(txt).toBe('“Kürk Mantolu Madonna” kitaplığından silinecek; alıntıların ve özetin de silinir. '
      + 'Bitirilen kitap sayılarından ve yıllık rafından da çıkar. '
      + 'Okuma geçmişin korunur. 12 oturumun seri, takvim ve istatistiklerde sayılmaya devam eder.');
  });
  it('bitmemiş kitaplarda bu cümle görünmez', () => {
    for (const status of ['reading', 'tbr', 'dnf']) {
      const txt = render({ title: 'İnce Memed', status }, 3);
      expect(txt, status).not.toContain('yıllık raf');
      expect(txt).toContain('Okuma geçmişin korunur.');
    }
  });
  it('İngilizcede de aynı kural', () => {
    expect(render({ title: 'X', status: 'done' }, 1, 'en')).toContain('finished-book counts and yearly shelf');
    expect(render({ title: 'X', status: 'reading' }, 1, 'en')).not.toContain('yearly shelf');
  });
  it('mevcut davranış: bitirilmiş kitap silinince bitirilen sayısından ve raftan düşer (bitiş bilgisi saklanmaz)', () => {
    S.books[0].status = 'done'; S.books[0].finished = new Date(2026, 11, 10).getTime();
    expect(monthSummary(S, 2026, 11).books).toHaveLength(1);
    removeBook(S, 'a');
    expect(monthSummary(S, 2026, 11).books).toHaveLength(0);
    expect(S.sessions.some((s) => 'finished' in s)).toBe(false);
  });
});
