import { Capacitor } from '@capacitor/core';
import {
  AdMob,
  BannerAdPosition,
  BannerAdSize,
  InterstitialAdPluginEvents,
  RewardAdPluginEvents,
} from '@capacitor-community/admob';

/**
 * Official Google AdMob test unit IDs (safe for development & testing).
 * Replace via VITE_ADMOB_* env vars when publishing to Play Store.
 */
const DEFAULT_BANNER_ID = 'ca-app-pub-5858092197427578/8002621127';
const DEFAULT_INTERSTITIAL_ID = 'ca-app-pub-5858092197427578/1986364341';
const DEFAULT_REWARDED_ID = 'ca-app-pub-5858092197427578/5350894284';

const BANNER_ID = import.meta.env.VITE_ADMOB_BANNER_ID || DEFAULT_BANNER_ID;
const INTERSTITIAL_ID = import.meta.env.VITE_ADMOB_INTERSTITIAL_ID || DEFAULT_INTERSTITIAL_ID;
const REWARDED_ID = import.meta.env.VITE_ADMOB_REWARDED_ID || DEFAULT_REWARDED_ID;
const IS_TESTING = import.meta.env.VITE_ADMOB_TESTING !== 'false';

const INTERSTITIAL_EVERY_N_GAMES = 2;

let initialized = false;
let bannerVisible = false;
let interstitialLoaded = false;
let interstitialLoading = false;
let runsSinceInterstitial = 0;

let onFullscreenAdOpen: (() => void) | null = null;
let onFullscreenAdClose: (() => void) | null = null;

export function isNativeAdMobAvailable(): boolean {
  return Capacitor.isNativePlatform();
}

export async function initAdMob(callbacks?: {
  onAdOpen?: () => void;
  onAdClose?: () => void;
}): Promise<void> {
  if (callbacks?.onAdOpen) onFullscreenAdOpen = callbacks.onAdOpen;
  if (callbacks?.onAdClose) onFullscreenAdClose = callbacks.onAdClose;
  if (!isNativeAdMobAvailable() || initialized) return;
  initialized = true;

  try {
    await AdMob.initialize({
      initializeForTesting: IS_TESTING,
    });

    await AdMob.addListener(InterstitialAdPluginEvents.Loaded, () => {
      interstitialLoaded = true;
      interstitialLoading = false;
    });
    await AdMob.addListener(InterstitialAdPluginEvents.FailedToLoad, () => {
      interstitialLoaded = false;
      interstitialLoading = false;
    });
    await AdMob.addListener(InterstitialAdPluginEvents.Showed, () => {
      onFullscreenAdOpen?.();
    });
    await AdMob.addListener(InterstitialAdPluginEvents.FailedToShow, () => {
      interstitialLoaded = false;
      onFullscreenAdClose?.();
      void prepareInterstitial();
    });
    await AdMob.addListener(InterstitialAdPluginEvents.Dismissed, () => {
      interstitialLoaded = false;
      onFullscreenAdClose?.();
      void prepareInterstitial();
    });

    void prepareInterstitial();
  } catch {
    initialized = false;
  }
}

export async function showMenuBanner(): Promise<void> {
  if (!isNativeAdMobAvailable() || bannerVisible) return;
  try {
    await initAdMob();
    await AdMob.showBanner({
      adId: BANNER_ID,
      adSize: BannerAdSize.ADAPTIVE_BANNER,
      position: BannerAdPosition.TOP_CENTER,
      margin: 0,
      isTesting: IS_TESTING,
    });
    bannerVisible = true;
  } catch {
    bannerVisible = false;
  }
}

export async function hideMenuBanner(): Promise<void> {
  if (!isNativeAdMobAvailable() || !bannerVisible) return;
  try {
    await AdMob.hideBanner();
    bannerVisible = false;
  } catch {
    // Ignore hide failures on web or uninitialized banner
  }
}

export async function prepareInterstitial(): Promise<void> {
  if (!isNativeAdMobAvailable() || interstitialLoaded || interstitialLoading) return;
  interstitialLoading = true;
  try {
    await initAdMob();
    await AdMob.prepareInterstitial({
      adId: INTERSTITIAL_ID,
      isTesting: IS_TESTING,
      immersiveMode: true,
    });
  } catch {
    interstitialLoading = false;
    interstitialLoaded = false;
  }
}

/**
 * Shows an interstitial every N game overs when loaded.
 * Returns true if an ad was displayed.
 */
export async function maybeShowInterstitialOnGameOver(): Promise<boolean> {
  if (!isNativeAdMobAvailable()) return false;
  runsSinceInterstitial += 1;

  if (runsSinceInterstitial < INTERSTITIAL_EVERY_N_GAMES) {
    void prepareInterstitial();
    return false;
  }

  if (!interstitialLoaded) {
    void prepareInterstitial();
    return false;
  }

  runsSinceInterstitial = 0;
  try {
    await AdMob.showInterstitial();
    return true;
  } catch {
    interstitialLoaded = false;
    void prepareInterstitial();
    return false;
  }
}

/**
 * Loads and shows a Rewarded video ad.
 * Resolves to true ONLY if the user earned the reward.
 */
export async function showRewardedBonusAd(): Promise<boolean> {
  if (!isNativeAdMobAvailable()) return false;

  await initAdMob();
  let earned = false;
  const handles: Array<{ remove: () => Promise<void> }> = [];

  try {
    await AdMob.prepareRewardVideoAd({
      adId: REWARDED_ID,
      isTesting: IS_TESTING,
      immersiveMode: true,
    });

    const result = await new Promise<boolean>((resolve) => {
      let settled = false;
      const finish = (ok: boolean) => {
        if (settled) return;
        settled = true;
        resolve(ok);
      };

      void AdMob.addListener(RewardAdPluginEvents.Rewarded, () => {
        earned = true;
      }).then((h) => handles.push(h));

      void AdMob.addListener(RewardAdPluginEvents.Dismissed, () => {
        finish(earned);
      }).then((h) => handles.push(h));

      void AdMob.addListener(RewardAdPluginEvents.FailedToShow, () => {
        finish(false);
      }).then((h) => handles.push(h));

      void AdMob.showRewardVideoAd().catch(() => finish(false));
    });

    return result;
  } catch {
    return false;
  } finally {
    await Promise.allSettled(handles.map((h) => h.remove()));
  }
}
