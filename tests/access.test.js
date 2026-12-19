import { describe, it, expect } from 'vitest';
import { stageOf, isLimited } from '../src/lib/access.js';
import { fresh } from '../src/store.js';

const st = (o) => ({ ...fresh(), ...o });
const IN = { sync: { token: 'x' } }, OUT = { sync: { token: null } };

describe('açılış sırası', () => {
  it('tanıtım → giriş/kayıt → kurulum → uygulama', () => {
    expect(stageOf(st({}), true)).toBe('intro');
    expect(stageOf(st({ introSeen: true }), true)).toBe('auth');
    expect(stageOf(st({ introSeen: true, guest: true }), true)).toBe('setup');
    expect(stageOf(st({ introSeen: true, ...IN }), true)).toBe('setup');
    expect(stageOf(st({ introSeen: true, guest: true, onboarded: true }), true)).toBe('app');
  });
  it('hesap olmayan derlemede giriş ekranı hiç çıkmaz', () => {
    expect(stageOf(st({ introSeen: true }), false)).toBe('setup');
    expect(stageOf(st({ onboarded: true }), false)).toBe('app');
  });
  it('eski kullanıcı tanıtımı değil, bir kez giriş ekranını görür; çıkış yapan da', () => {
    expect(stageOf(st({ onboarded: true }), true)).toBe('auth');
    expect(stageOf(st({ onboarded: true, ...OUT }), true)).toBe('auth');
  });
});

describe('hesapsız sınır', () => {
  it('yalnız hesap varken, hesapsız ve Sayfa+ olmayana', () => {
    expect(isLimited(st({}), true, false)).toBe(true);
    expect(isLimited(st(OUT), true, false)).toBe(true);
    expect(isLimited(st(IN), true, false)).toBe(false);
    expect(isLimited(st({}), true, true)).toBe(false);
    expect(isLimited(st({}), false, false)).toBe(false);
  });
});
