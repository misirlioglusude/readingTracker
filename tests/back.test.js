import { describe, it, expect } from 'vitest';
import { backStep, swipeable, swipeDone } from '../src/lib/back.js';

const b = (o) => backStep({ stage: 'app', onboarded: true, guest: false, accounts: true, ...o });
describe('Android geri tuşu', () => {
  it('açık pencere her ekranda önce kapanır', () => {
    for (const stage of ['intro', 'auth', 'setup', 'app']) expect(b({ stage, sheet: true, tab: 'stats', onbStep: 2 })).toBe('sheet');
  });
  it('kitap raftan çekilirken geri: sayfa açılmaz, sekme değişmez', () => {
    expect(b({ pull: true, tab: 'library' })).toBe('pull');
    expect(swipeable('pull')).toBe(false);
  });
  it('sekmeden Bugün’e, Bugün’den arka plana', () => {
    expect(b({ tab: 'stats' })).toBe('today');
    expect(b({ tab: 'today' })).toBe('minimize');
  });
  it('tanıtımda önceki sayfa, ilk sayfada arka plan', () => {
    expect(b({ stage: 'intro', introPage: 3 })).toBe('introPrev');
    expect(b({ stage: 'intro', introPage: 0 })).toBe('minimize');
  });
  it('giriş sayfası: şifre ekranından girişe, yeni kullanıcıda tanıtıma; çıkış yapmış kullanıcıda arka plana', () => {
    expect(b({ stage: 'auth', authMode: 'forgot', onboarded: false })).toBe('authLogin');
    expect(b({ stage: 'auth', authMode: 'signup', onboarded: false })).toBe('toIntro');
    expect(b({ stage: 'auth', authMode: 'login', onboarded: true })).toBe('minimize');
  });
  it('kurulum: önceki adım; ilk adımda hesapsız kullanıcı giriş sayfasına döner', () => {
    expect(b({ stage: 'setup', onbStep: 3 })).toBe('setupPrev');
    expect(b({ stage: 'setup', onbStep: 1, guest: true })).toBe('toAuth');
    expect(b({ stage: 'setup', onbStep: 1, guest: true, accounts: false })).toBe('minimize');
    expect(b({ stage: 'setup', onbStep: 1 })).toBe('minimize');
  });
});

describe('iPhone: sol kenardan kaydırma', () => {
  it('pencere ve akışta çalışır; sekmede, ana sayfada ve tanıtımda çalışmaz', () => {
    for (const s of ['sheet', 'reader', 'reading', 'authLogin', 'toIntro', 'toAuth', 'setupPrev']) expect(swipeable(s)).toBe(true);
    for (const s of ['today', 'minimize', 'introPrev']) expect(swipeable(s)).toBe(false);
  });
  it('uzun ya da kısa ama hızlı çekiş geri döner, yarım kalan dönmez', () => {
    expect(swipeDone(140, 900, 390)).toBe(true);
    expect(swipeDone(60, 80, 390)).toBe(true);
    expect(swipeDone(100, 900, 390)).toBe(false);
    expect(swipeDone(30, 10, 390)).toBe(false);
  });
});
