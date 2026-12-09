// Google AdMob on iPhone, through @capacitor-community/admob: rewarded videos (Hint, Reveal, keep a streak) and the
// ad between levels. In a browser there is no AdMob: hasAds() is false and the app keeps its placeholder video.
//
// Consent: Google's User Messaging Platform asks players in the EEA, UK and Switzerland (GDPR) before any ad loads.
// No App Tracking Transparency prompt (Chris's call pending; see docs): ads run without the IDFA.

import { Capacitor } from '@capacitor/core';
import { AdMob, AdmobConsentStatus, InterstitialAdPluginEvents, RewardAdPluginEvents } from '@capacitor-community/admob';
import type { AdPlacement, InterstitialAds, RewardedAds } from '../game/wallet';
import { isTestFlight } from './store';

/**
 * Crystalien's own AdMob ad units (Chris, 2026-12-09). The App ID they belong to is GADApplicationIdentifier in
 * ios/App/App/Info.plist. App Store installs use these; TestFlight installs use Google's test units below.
 */
const REAL_UNITS = {
  rewarded: 'ca-app-pub-8965676427575286/2291626888',
  interstitial: 'ca-app-pub-8965676427575286/9303757790',
};
/** Google's always-filling test units. TestFlight copies use these so testers never tap real ads (AdMob suspends
 *  accounts for that), and so ads can be checked before AdMob approves the app. */
const TEST_UNITS = {
  rewarded: 'ca-app-pub-3940256099942544/1712485313',
  interstitial: 'ca-app-pub-3940256099942544/4411468910',
};
export let AD_UNITS = REAL_UNITS;
export let TEST_ADS = false;

const native = Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'ios';
export const hasAds = () => native;

let started: Promise<boolean> | null = null;

/** Starts AdMob once: consent form where the law needs one, then the SDK. Resolves true when ads may be requested. */
export function startAds(): Promise<boolean> {
  if (!native) return Promise.resolve(false);
  return (started ??= (async () => {
    try {
      if (await isTestFlight()) { AD_UNITS = TEST_UNITS; TEST_ADS = true; }
      let info = await AdMob.requestConsentInfo();
      if (info.isConsentFormAvailable && info.status === AdmobConsentStatus.REQUIRED) info = await AdMob.showConsentForm();
      if (!info.canRequestAds) return false;
      await AdMob.initialize({ initializeForTesting: TEST_ADS });
      return true;
    } catch {
      return false;
    }
  })());
}

/** Players in consent regions can change their choice later (Settings > Privacy choices). */
export async function privacyOptionsRequired(): Promise<boolean> {
  if (!native) return false;
  try { return (await AdMob.requestConsentInfo()).privacyOptionsRequirementStatus === 'REQUIRED'; } catch { return false; }
}
export async function showPrivacyOptions(): Promise<void> {
  if (native) { try { await AdMob.showPrivacyOptionsForm(); } catch { /* no form */ } }
}

const RETRY_MS = [5_000, 15_000, 60_000, 180_000];

/** A full-screen ad that keeps one ad loaded in the background and loads the next after each show. */
abstract class Preloader {
  protected loaded = false;
  private loading = false;
  private fails = 0;
  protected abstract prepare(): Promise<unknown>;

  load() {
    if (this.loaded || this.loading) return;
    this.loading = true;
    startAds().then((ok) => (ok ? this.prepare() : Promise.reject(new Error('ads unavailable')))).then(
      () => { this.loading = false; this.loaded = true; this.fails = 0; },
      () => {
        this.loading = false;
        const wait = RETRY_MS[Math.min(this.fails++, RETRY_MS.length - 1)];
        window.setTimeout(() => this.load(), wait);
      },
    );
  }
}

/** Rewarded videos. show() resolves true only after the player earned the reward AND closed the ad. */
export class AdMobRewarded extends Preloader implements RewardedAds {
  protected prepare() { return AdMob.prepareRewardVideoAd({ adId: AD_UNITS.rewarded }); }
  ready() { if (!this.loaded) this.load(); return this.loaded; }

  async show(_placement: AdPlacement): Promise<boolean> {
    if (!this.loaded) { this.load(); return false; }
    this.loaded = false;
    const dismissed = new Promise<void>((resolve) => {
      const hs: Promise<{ remove(): Promise<void> }>[] = [];
      const done = () => { for (const h of hs) h.then((x) => x.remove()); resolve(); };
      hs.push(AdMob.addListener(RewardAdPluginEvents.Dismissed, done));
      hs.push(AdMob.addListener(RewardAdPluginEvents.FailedToShow, done));
    });
    let earned = false;
    try {
      await AdMob.showRewardVideoAd(); // resolves at the reward, while the ad is still on screen
      earned = true;
      await dismissed;
    } catch {
      earned = false;
    }
    this.load();
    return earned;
  }
}

/** The ad between levels. */
export class AdMobInterstitial extends Preloader implements InterstitialAds {
  constructor(private enabled: () => boolean) { super(); }
  protected prepare() { return AdMob.prepareInterstitial({ adId: AD_UNITS.interstitial }); }
  ready() {
    if (!this.enabled()) return false;
    if (!this.loaded) this.load();
    return this.loaded;
  }
  async show(): Promise<void> {
    if (!this.loaded) return;
    this.loaded = false;
    const closed = new Promise<void>((resolve) => {
      const hs: Promise<{ remove(): Promise<void> }>[] = [];
      const done = () => { for (const h of hs) h.then((x) => x.remove()); resolve(); };
      hs.push(AdMob.addListener(InterstitialAdPluginEvents.Dismissed, done));
      hs.push(AdMob.addListener(InterstitialAdPluginEvents.FailedToShow, done));
    });
    try { await AdMob.showInterstitial(); await closed; } catch { /* failed to show: carry on */ }
    this.load();
  }
}
