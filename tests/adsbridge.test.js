// AdMob köprüsü, sahte eklentiyle.
import { describe, it, expect, beforeEach, vi } from 'vitest';

let L, A, ads, S, reset, devPremium;
const fire = (n, d) => [...(L[n] || [])].forEach((f) => f(d));
const listeners = () => Object.values(L).reduce((a, s) => a + s.size, 0);
const tickAll = async () => { for (let i = 0; i < 30; i++) await Promise.resolve(); };

beforeEach(async () => {
  vi.resetModules(); vi.useRealTimers();
  vi.stubEnv('VITE_ADMOB_IOS_REWARDED', 'R'); vi.stubEnv('VITE_ADMOB_IOS_INTERSTITIAL', 'I'); vi.stubEnv('VITE_ADS_TEST', '');
  L = {};
  A = {
    requestConsentInfo: vi.fn(async () => ({ status: 'NOT_REQUIRED', canRequestAds: true, privacyOptionsRequirementStatus: 'NOT_REQUIRED' })),
    showConsentForm: vi.fn(async () => ({ status: 'OBTAINED', canRequestAds: true, privacyOptionsRequirementStatus: 'REQUIRED' })),
    initialize: vi.fn(async () => {}),
    prepareRewardVideoAd: vi.fn(async () => {}), prepareInterstitial: vi.fn(async () => {}),
    showRewardVideoAd: vi.fn(async () => { setTimeout(() => fire('onRewardedVideoAdDismissed'), 5); return { type: 'x', amount: 1 }; }),
    showInterstitial: vi.fn(async () => { fire('interstitialAdShowed'); setTimeout(() => fire('interstitialAdDismissed'), 5); }),
    addListener: vi.fn(async (n, f) => { (L[n] ||= new Set()).add(f); return { remove: () => L[n].delete(f) }; })
  };
  vi.stubGlobal('window', { Capacitor: { Plugins: { AdMob: A }, getPlatform: () => 'ios' } });
  const st = await import('../src/store.js');
  st.reset(); S = st.S; S.installedAt = Date.now() - 30 * 864e5;
  ({ devPremium } = await import('../src/premium.js'));
  ads = await import('../src/ads.js');
});
const opt = (o = {}) => ({ still: () => true, grant: vi.fn(), ...o });

describe('ödüllü reklam', () => {
  it('sonuna kadar izlenince karşılık bir kez verilir, kota işlenir', async () => {
    const o = opt();
    expect(await ads.watchAd('scan', o)).toBe('ok');
    expect(o.grant).toHaveBeenCalledTimes(1);
    expect(A.prepareRewardVideoAd).toHaveBeenCalledWith({ adId: 'R', npa: true });
    expect(ads.rewardOpen('scan')).toBe(false);
    expect(ads.rewardOpen('design')).toBe(true);
    expect(listeners()).toBe(0);
  });
  it('yarıda kapatılırsa ya da reklam yoksa hak verilmez, kota yanmaz', async () => {
    const o = opt();
    A.showRewardVideoAd.mockRejectedValueOnce(Object.assign(new Error('x'), { code: 'REWARDED_AD_CANCELLED' }));
    expect(await ads.watchAd('scan', o)).toBe('cancel');
    A.prepareRewardVideoAd.mockRejectedValueOnce(new Error('no fill'));
    expect(await ads.watchAd('scan', o)).toBe('none');
    expect(o.grant).not.toHaveBeenCalled();
    expect(ads.rewardOpen('scan')).toBe(true);
  });
  it('yüklenirken pencere kapatıldıysa ya da sayaç başladıysa açılmaz', async () => {
    expect(await ads.watchAd('scan', opt({ still: () => false }))).toBe('cancel');
    A.prepareRewardVideoAd.mockImplementationOnce(async () => { S.timer.running = true; });
    expect(await ads.watchAd('scan', opt())).toBe('cancel');
    expect(A.showRewardVideoAd).not.toHaveBeenCalled();
  });
  it('yüklenmeyen reklam 10 saniyeden uzun bekletmez', async () => {
    vi.useFakeTimers();
    A.prepareRewardVideoAd.mockReturnValueOnce(new Promise(() => {}));
    const p = ads.watchAd('scan', opt());
    await vi.advanceTimersByTimeAsync(10001);
    expect(await p).toBe('none');
  });
});

describe('reklam ve istek olmayan durumlar', () => {
  it('Sayfa+ ve çalışan sayaç: AdMob\'a hiç istek gitmez', async () => {
    for (const set of [() => devPremium(true), () => { devPremium(false); S.timer.running = true; }]) {
      set();
      expect(ads.rewardOpen('scan')).toBe(false);
      expect(await ads.watchAd('scan', opt())).toBe('none');
      await ads.prepareBreak(); ads.askConsent(); await tickAll();
    }
    expect(A.requestConsentInfo).not.toHaveBeenCalled();
    expect(A.initialize).not.toHaveBeenCalled();
  });
  it('kimlik boşsa kapalı', async () => {
    vi.resetModules(); vi.stubEnv('VITE_ADMOB_IOS_REWARDED', ''); vi.stubEnv('VITE_ADMOB_IOS_INTERSTITIAL', ''); vi.stubEnv('VITE_ADMOB_ANDROID_REWARDED', ''); vi.stubEnv('VITE_ADMOB_ANDROID_INTERSTITIAL', ''); vi.stubEnv('VITE_ADMOB_IOS_INTERSTITIAL', '');
    const off = await import('../src/ads.js');
    expect([off.adsConfigured(), off.rewardOpen('scan'), off.breakReady()]).toEqual([false, false, false]);
  });
  it('onay verilmediyse reklam istenmez', async () => {
    A.requestConsentInfo.mockResolvedValue({ status: 'REQUIRED', isConsentFormAvailable: true, canRequestAds: false });
    await ads.prepareBreak();
    expect(A.showConsentForm).not.toHaveBeenCalled();   // "Bitir" anında onay penceresi açılmaz
    expect(A.initialize).not.toHaveBeenCalled();
    expect(await ads.watchAd('scan', opt())).toBe('ok');   // kullanıcı başlattı: önce onay sorulur
    expect(A.showConsentForm).toHaveBeenCalledTimes(1);
    expect(ads.adPrivacyNeeded()).toBe(true);
  });
});

describe('kaydettikten sonra kısa reklam', () => {
  it('hazırsa gösterilir, kapanınca biter; aynı gün ikincisi yok', async () => {
    expect(ads.breakReady()).toBe(false);
    await ads.prepareBreak();
    expect(ads.breakReady()).toBe(true);
    await ads.showBreak();
    expect(A.showInterstitial).toHaveBeenCalledTimes(1);
    expect(ads.adShowing()).toBe(true);   // az önce kapandı: teklif açılmasın
    expect(listeners()).toBe(0);
    await ads.prepareBreak(); await ads.showBreak();
    expect(A.showInterstitial).toHaveBeenCalledTimes(1);
  });
  it('açılamazsa ya da hiç haber gelmezse kutlama yine gelir, günün hakkı yanmaz', async () => {
    await ads.prepareBreak();
    A.showInterstitial.mockRejectedValueOnce(new Error('x'));
    await ads.showBreak();
    expect(S.ads.last.break).toBeUndefined();
    await ads.prepareBreak();
    vi.useFakeTimers({ now: Date.now() });
    A.showInterstitial.mockResolvedValueOnce();
    const p = ads.showBreak();
    await vi.advanceTimersByTimeAsync(3001);
    await p;
  });
  it('yüklenemeyen reklam hata fırlatmaz', async () => {
    A.prepareInterstitial.mockRejectedValueOnce(new Error('no fill'));
    await ads.prepareBreak();
    expect(ads.breakReady()).toBe(false);
  });
});

describe('RevenueCat', () => {
  it('aynı anda iki çağrı bir kez kurar; mağazadan gelen değişiklik uygulanır', async () => {
    vi.resetModules(); vi.stubEnv('VITE_RC_IOS_KEY', 'appl_x');
    let notify;
    const none = { entitlements: { active: {} }, managementURL: null };
    const P = {
      configure: vi.fn(async () => {}), addCustomerInfoUpdateListener: vi.fn(async (f) => { notify = f; return 'id'; }),
      getCustomerInfo: vi.fn(async () => ({ customerInfo: none })), getOfferings: vi.fn(async () => ({ current: null }))
    };
    window.Capacitor.Plugins.Purchases = P;
    const m = await import('../src/premium.js');
    const changed = vi.fn(); m.watchEntitlement(changed);
    await Promise.all([m.refreshEntitlement(), m.loadPrices()]);
    expect(P.configure).toHaveBeenCalledTimes(1);
    notify({ entitlements: { active: { plus: { productIdentifier: 'sayfa_plus_yearly', expirationDate: null } } } });
    expect([m.isPremium(), changed.mock.calls.length]).toEqual([true, 1]);
    notify(none);
    expect([m.isPremium(), changed.mock.calls.length]).toEqual([false, 2]);
  });
  it('Google Play aboneliği "ürün:temelPlan" kimliğiyle de tanınır', async () => {
    vi.resetModules(); vi.stubEnv('VITE_RC_IOS_KEY', 'appl_x');
    const pkg = (identifier) => ({ product: { identifier, priceString: '1', price: 1, currencyCode: 'TRY' } });
    window.Capacitor.Plugins.Purchases = {
      configure: vi.fn(async () => {}), addCustomerInfoUpdateListener: vi.fn(async () => 'i'),
      getOfferings: vi.fn(async () => ({ current: { availablePackages: [pkg('sayfa_plus_monthly:aylik'), pkg('sayfa_plus_yearly'), pkg('baska')] } }))
    };
    const m = await import('../src/premium.js');
    expect(Object.keys(await m.loadPrices())).toEqual(['monthly', 'yearly']);
  });
  it('kurulum başarısızsa ekran çökmez, sonra yeniden dener', async () => {
    vi.resetModules(); vi.stubEnv('VITE_RC_IOS_KEY', 'appl_x');
    const P = { configure: vi.fn().mockRejectedValueOnce(new Error('x')).mockResolvedValue(), addCustomerInfoUpdateListener: vi.fn(async () => 'i'), restorePurchases: vi.fn(async () => ({ customerInfo: {} })) };
    window.Capacitor.Plugins.Purchases = P;
    const m = await import('../src/premium.js');
    expect(await m.restore()).toBe(false);
    await m.restore();
    expect(P.configure).toHaveBeenCalledTimes(2);
  });
});
