import { describe, it, expect } from 'vitest';
import { backStep } from '../src/lib/back.js';

const b = (o) => backStep({ stage: 'app', onboarded: true, guest: false, accounts: true, ...o });
describe('Android geri tuşu', () => {
  it('açık pencere her ekranda önce kapanır', () => {
    for (const stage of ['intro', 'auth', 'setup', 'app']) expect(b({ stage, sheet: true, tab: 'stats', onbStep: 2 })).toBe('sheet');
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
