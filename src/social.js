// Google / Apple giriş penceresi (telefonun kendi penceresi). Buradan yalnız imzalı kimlik çıkar; doğrulamayı sunucu yapar.
import { API_URL, APPLE_SIGN_IN, GOOGLE_IOS_CLIENT_ID, GOOGLE_WEB_CLIENT_ID } from './config.js';
import { plugin, isNative } from './native.js';
import { socialProviders, socialCancelled } from './lib/social.js';

/** Betikler giriş penceresini taklit edebilsin diye (yalnız geliştirme sunucusunda; derlemeye girmez). */
const fake = () => (import.meta.env.DEV && typeof window !== 'undefined' && window.__social) || null;

export const providers = () => (fake() ? fake().providers : !isNative() || !plugin('SocialLogin') ? []
  : socialProviders(window.Capacitor.getPlatform(), { accounts: !!API_URL, googleWeb: GOOGLE_WEB_CLIENT_ID, googleIos: GOOGLE_IOS_CLIENT_ID, apple: APPLE_SIGN_IN }));

let ready = null;
const init = (P) => (ready ||= P.initialize({
  ...(providers().includes('google') ? { google: { webClientId: GOOGLE_WEB_CLIENT_ID, iOSClientId: GOOGLE_IOS_CLIENT_ID, iOSServerClientId: GOOGLE_WEB_CLIENT_ID, mode: 'online',
    skipAuthOnlyAuthorizationAfterSignIn: true } } : {}),   // yalnız kimlik: Google verilerine erişim istenmez
  ...(providers().includes('apple') ? { apple: { useProperTokenExchange: true } } : {})
}).catch((e) => { ready = null; throw e; }));

/** @param nonce sunucunun tek kullanımlık değeri. @returns { token, code } ya da kullanıcı vazgeçtiyse null */
export async function askIdentity(provider, nonce) {
  if (fake()) return fake().ask(provider, nonce);
  const P = plugin('SocialLogin');
  try {
    await init(P);
    const { result } = await P.login({ provider, options: provider === 'google' ? { nonce, style: 'standard' } : { nonce } });
    P.logout({ provider }).catch(() => {});   // eklenti kimliği telefonda saklamasın; sonraki girişte hesap yine seçilebilsin
    if (!result || !result.idToken) throw new Error('kimlik gelmedi');
    return { token: result.idToken, code: result.authorizationCode || undefined };
  } catch (e) {
    if (socialCancelled(e)) return null;
    throw e;
  }
}
