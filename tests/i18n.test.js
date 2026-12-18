import { describe, it, expect, beforeEach } from 'vitest';
import { S, reset } from '../src/store.js';
import { t, fmtDate, DICT } from '../src/i18n.js';
import { esc } from '../src/ui.js';
import { dkey, fromKey } from '../src/lib/dates.js';
import { parseCSV, toCSV } from '../src/lib/csv.js';

beforeEach(() => reset());

describe('tarih biçimi', () => {
  it('TR: 17.12.2026 (gün ve ay iki haneli)', () => {
    S.lang = 'tr';
    expect(fmtDate(new Date(2026, 11, 17, 9))).toBe('17.12.2026');
    expect(fmtDate(new Date(2027, 0, 5, 9).getTime())).toBe('05.01.2027');
  });
  it('EN: Dec 17, 2026', () => {
    S.lang = 'en';
    expect(fmtDate(new Date(2026, 11, 17, 9))).toBe('Dec 17, 2026');
  });
  it('gece yarısına yakın saatler yerel güne göre (UTC kayması yok)', () => {
    S.lang = 'tr';
    const late = new Date(2026, 11, 31, 23, 59);
    expect(fmtDate(late)).toBe('31.12.2026');
    expect(dkey(late)).toBe('2026-12-31');
    expect(fmtDate(fromKey('2026-12-31'))).toBe('31.12.2026');
  });
});

describe('Türkçe metin', () => {
  it('iki dilde aynı anahtarlar, boş metin yok', () => {
    expect(Object.keys(DICT.en).sort()).toEqual(Object.keys(DICT.tr).sort());
    for (const v of [...Object.values(DICT.tr), ...Object.values(DICT.en)]) expect(String(v).trim()).not.toBe('');
  });
  it('yer tutucular Türkçe değerlerle dolar', () => {
    S.lang = 'tr';
    expect(t('grAdded', { n: 3 })).toBe('3 kitap eklendi');
    expect(t('restoreFewer', { a: 1, b: 12 })).toContain('12');
  });
  it('kaçışlama Türkçe harflere dokunmaz', () => {
    expect(esc('İğneli Şişe <ı>')).toBe('İğneli Şişe &lt;ı&gt;');
  });
  it('CSV gidiş-dönüş Türkçe karakterleri korur', () => {
    const rows = [['Çalıkuşu', 'Reşat Nuri Güntekin'], ['İnce Memed, 1', '"Yaşar" Kemal']];
    expect(parseCSV('\uFEFF' + toCSV(['Kitap', 'Yazar'], rows)).slice(1)).toEqual(rows);
  });
});

describe('ekranlarda gömülü dil metni yok', () => {
  it("screens/*.js içinde S.lang === 'tr' ? 'metin' : 'text' kalıbı yok (yalnız tarih/gün kısaltması istisna)", async () => {
    const { readFileSync, readdirSync } = await import('node:fs');
    const dir = new URL('../src/screens/', import.meta.url);
    const bad = [];
    for (const f of readdirSync(dir)) {
      readFileSync(new URL(f, dir), 'utf8').split('\n').forEach((line, i) => {
        if (/S\.lang === 'tr' \?/.test(line) && !/tr-TR|\['Pz'/.test(line)) bad.push(`${f}:${i + 1}`);
      });
    }
    expect(bad).toEqual([]);
  });
  it('tema ve kart tasarımı adları iki dilde', () => {
    for (const k of ['theme_auto', 'theme_paper', 'theme_night', 'theme_sage', 'theme_ink', 'theme_rose', 'design_defter', 'design_gece', 'design_fosfor', 'design_adacayi'])
      for (const l of ['tr', 'en']) expect(DICT[l][k], l + ':' + k).toBeTruthy();
    expect(DICT.tr.design_adacayi).toBe('Adaçayı');
  });
});

describe('İngilizce tekil/çoğul', () => {
  it('{n:book|books} biçimi', () => {
    S.lang = 'en';
    expect(t('undoNow', { b: 1, s: 0 })).toBe('Now: 1 book, 0 sessions');
    expect(t('undoNow', { b: 2, s: 1 })).toBe('Now: 2 books, 1 session');
    expect(t('streakDays', { n: 1 })).toBe('1 day');
    expect(t('grExisting', { n: 1 })).toBe('1 was already in your library');
    expect(t('delBookKeepSub', { n: 1 })).toBe('Its 1 session still counts toward your streak, calendar and stats.');
  });
  it('Türkçe metinler etkilenmez; değişken verilmezse biçim olduğu gibi kalır', () => {
    S.lang = 'tr';
    expect(t('undoNow', { b: 1, s: 0 })).toBe('Şu an: 1 kitap, 0 oturum');
    S.lang = 'en';
    expect(t('nBooks')).toBe('{n} {n:book|books}');
  });
  it('İngilizcede "1 books" gibi bir kalıp kalmadı: sayı + çoğul isim yalnız çoğul biçimle', () => {
    const bad = Object.entries(DICT.en).filter(([, v]) => /\{\w+\} (books|sessions|days|pages|quotes|scans|minutes)\b/.test(v));
    expect(bad.map(([k]) => k)).toEqual([]);
  });
});
