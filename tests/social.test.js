import { describe, it, expect } from 'vitest';
import { socialProviders, socialCancelled } from '../src/lib/social.js';

const all = { accounts: true, googleWeb: 'w', googleIos: 'i', apple: true };
describe('Google / Apple düğmeleri', () => {
  it('iPhone: Google, Apple kapalıyken asla görünmez (App Store 4.8)', () => {
    expect(socialProviders('ios', all)).toEqual(['apple', 'google']);
    expect(socialProviders('ios', { ...all, apple: false })).toEqual([]);
    expect(socialProviders('ios', { ...all, googleIos: '' })).toEqual(['apple']);
  });
  it('Android: yalnız Google; kimlik yoksa, hesap kapalıysa ya da tarayıcıda hiçbiri', () => {
    expect(socialProviders('android', all)).toEqual(['google']);
    expect(socialProviders('android', { ...all, googleWeb: '' })).toEqual([]);
    expect(socialProviders('android', { ...all, accounts: false })).toEqual([]);
    expect(socialProviders('web', all)).toEqual([]);
  });
  it('vazgeçme hata sayılmaz, gerçek hata sayılır', () => {
    expect(socialCancelled(new Error('The user canceled the sign-in flow.'))).toBe(true);
    expect(socialCancelled(new Error('Google Sign-In cancelled by user'))).toBe(true);
    expect(socialCancelled(new Error('İşlem tamamlanamadı. (com.apple.AuthenticationServices.AuthorizationError hatası 1001.)'))).toBe(true);
    expect(socialCancelled(new Error('com.apple.AuthenticationServices.AuthorizationError error 1000.'))).toBe(false);
    expect(socialCancelled(new Error('[28444] Developer console is not set up correctly.'))).toBe(false);
  });
});
