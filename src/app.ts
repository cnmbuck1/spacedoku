// Crystalien (repo: spacedoku) app shell: one screen, opens straight onto the first board.

import { drawName, nameWidth } from './ui/title';
import { BoardGestures } from './game/gesture';
import { clearPlaytestLog, logEvent, playtestLog, summarize } from './game/playtest';
import { alienHint, eliminateHint, trickyMarks, type HintKind } from './game/hints';
import { PraisePolicy, idleNudgeMs } from './game/praise';
import { lessonStep } from './game/lesson';
import { AFTER_FOUND_MS, FREE_NUDGE_MS, GREEN_ALIEN, GREEN_PAUSE_MS, GUIDE_KEY, GUIDE_LEVEL_ID, GUIDE_TEXT, RED_ALIEN, SHOW_ME_TEXT, STEP_PAUSE_MS, TAP_TWICE, colCells, guideStage, rowCells, stageTodo, type GuideStage } from './game/guide';
import { ADS_ENABLED, HINTS_PER_AD, HintWallet, StubRewardedAds, type AdPlacement, type InterstitialAds, type RewardedAds } from './game/wallet';
import { Streak, isMilestone } from './game/streak';
import { PuzzleState, type Group } from './game/state';
import { haptic, setHapticsEnabled } from './platform/haptics';
import { PlanetSky } from './render/planetSky';
import { setMusicEnabled, setMusicTheme, setSoundEnabled, sfx, unlockAudio } from './platform/audio';
import { LEADERBOARDS, gameCenterError, gameCenterSignIn, hasGameCenter, showLeaderboards, submitScore } from './platform/gameCenter';
import { AdMobInterstitial, AdMobRewarded, hasAds, privacyOptionsRequired, showPrivacyOptions } from './platform/ads';
import { ReviewPolicy } from './game/review';
import { isTestFlight, requestReview, buy, hasStore, loadProducts, productsProblem, onTransaction, ownedProducts, restorePurchases, type StoreProduct } from './platform/store';
import { Purchases, REMOVE_ADS, SHOP as ALL_SHOP, shopItem } from './game/shop';

/** What the Shop sells: Remove Ads only once there are ads to remove. */
const SHOP = ALL_SHOP.filter((p) => ADS_ENABLED || p.id !== REMOVE_ADS);
import { HomeHero } from './ui/homeHero';
import { drawCrystal } from './render/crystal';
import { setAnalyticsLevel } from './platform/analytics';
import { COLLECTION_KEY, Collection, SHINY_CHANCE, SPECIES, VISITORS, shinyLook, speciesForLevel, nextUnlock, unlockedBy, unlockedCount } from './game/collection';
import { LEVELS_PER_PLANET, PLANETS, calmTheme, PLANETS_KEY, PlanetLog, planetForLevel, planetRange } from './game/planets';
import { STARS_KEY, StarBook, parMs, starSlots } from './game/stars';
import type { StarResult } from './game/stars';
import { WEEKEND_KEY, weekendSlots, WeekendProgress, daysToWeekend, visitorFor, weekendLevel, weekendOf, type WeekendLevel } from './game/weekend';
import { GOALS_KEY, Goals, weekStart, type GoalReward, type GoalView } from './game/goals';
import { visit } from './game/retention';
import { planReminders } from './game/reminders';
import { notifyPermission, onReminderTap, requestNotify, setReminders } from './platform/notify';
import { CAMPAIGN as LEVELS, EXPANSE_FIRST, type CampaignLevel } from './puzzle/campaign';
import { CHALLENGES } from './puzzle/twists';
import { CHALLENGES_KEY, CHALLENGE_HINT, ChallengeRewards, PLANET_REVEAL, type ChallengePay, missedNote, winsChallenge } from './game/challenges';
import { DAILY_EPOCH, dailyLevel, dayDate, dayNumber, dayOf, monthName, shortDate, weekdayName, type DailyLevel } from './puzzle/daily';
import { DailyProgress, giftFor, nextBigGift } from './game/dailyProgress';
import { formatTime, shareResult } from './game/dailyShare';
import { shareText } from './platform/share';
import type { HintCounts } from './game/wallet';
import { COLORS, SHAPE_NAMES, colorsOf, shapeOf } from './puzzle/rules';
import { BoardView, FINISH_MS, FOUND_MS, MISS_MS } from './render/boardView';
import { drawAlien, type AlienLook } from './render/crystal';
import { preloadGems } from './render/gems';
import { BoardInput } from './ui/input';
import { cellAtPoint } from './ui/path';
import { Swatches } from './ui/swatches';

/** Smallest type for the line under the board before it may wrap. */
const STATUS_MIN_PX = 10;

/** After the final light sweep, a moment to take in the solved grid before the results panel slides up. */
const RESULTS_DELAY_MS = FINISH_MS + 700;

type PraiseStyle = 'glass' | 'spark' | 'alien';
/** The look of an affirmation (see showPraise). */
const PRAISE_STYLE: PraiseStyle = 'alien';

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;

/** The level the player was last on, so the game picks up there on the next launch. */
const SAVE_KEY = 'spacedoku.level';
const SAVE_NUM_KEY = 'spacedoku.levelNumber';
/** Haptics on or off (the main menu toggle). On unless the player turned it off. */
const HAPTICS_KEY = 'crystalien.haptics';
/** Sound effects (on unless turned off) and music (off unless turned on). */
const SOUND_KEY = 'crystalien.sound';
/** Shapes the player has met (for the "New shape" banner). */
const SHAPES_KEY = 'crystalien.shapes.v1';
/** Board frame color on challenge-twist boards. */
const TWIST_ACCENT = '#FFB547';
const MUSIC_KEY = 'crystalien.music';
/** Highest campaign level number cleared (the Levels leaderboard and the menu's stats). */
/** Levels between ads between levels (for players without Remove Ads). */
const INTERSTITIAL_EVERY = 3;
const MAX_LEVEL_KEY = 'crystalien.maxLevel';
function maxLevel(): number { try { return Number(localStorage.getItem(MAX_LEVEL_KEY)) || 0; } catch { return 0; } }
type Setting = 'haptics' | 'sound' | 'music' | 'reminders';
const SETTING_KEYS: Record<Setting, string> = { haptics: HAPTICS_KEY, sound: SOUND_KEY, music: MUSIC_KEY, reminders: 'crystalien.reminders' };
/** Reminders are opt-in: off until the player says yes. */
const SETTING_DEFAULTS: Record<Setting, boolean> = { haptics: true, sound: true, music: false, reminders: false };
function setting(k: Setting): boolean {
  try { const v = localStorage.getItem(SETTING_KEYS[k]); return v === null ? SETTING_DEFAULTS[k] : v === 'on'; } catch { return SETTING_DEFAULTS[k]; }
}
/** How long the "lose your streak?" card ignores its lose button, so a double tap can't answer it. */
const STREAK_ASK_MS = 500;
/** Player progress cleared by Reset progress. Hints, purchases and settings are kept. */
const PROGRESS_KEYS = [SAVE_KEY, SAVE_NUM_KEY, MAX_LEVEL_KEY, 'crystalien.streak.v1', 'crystalien.daily.v1', 'crystalien.dailyPrompt', GUIDE_KEY, COLLECTION_KEY, GOALS_KEY, 'crystalien.remindAsked', STARS_KEY, PLANETS_KEY, WEEKEND_KEY, CHALLENGES_KEY];
/** The level 1 guide has been finished or skipped (or the player was already past level 1 before it existed). */
function guideDone(): boolean {
  try { return localStorage.getItem(GUIDE_KEY) === 'done' || maxLevel() >= 1; } catch { return true; }
}
function setGuideDone() { try { localStorage.setItem(GUIDE_KEY, 'done'); } catch { /* private mode */ } }
function savedLevel(): number {
  try {
    // The level number wins, so a level list update (new boards at 101–200) keeps the player at the same level.
    const num = Number(localStorage.getItem(SAVE_NUM_KEY));
    if (num >= 1 && num <= LEVELS.length) return num - 1;
    // Older saves only kept the board id.
    const id = localStorage.getItem(SAVE_KEY);
    const i = id ? LEVELS.findIndex((l) => l.id === id) : -1;
    return i >= 0 ? i : 0;
  } catch { return 0; }
}

/** "+1 Hint", "+1 Reveal and 2 Hints". */
/** "+1 Hint", "+2 Hints + 1 Reveal": goal rewards in short form. */
function rewardText(g: HintCounts) {
  const parts: string[] = [];
  if (g.eliminate) parts.push(`+${g.eliminate} Hint${g.eliminate > 1 ? 's' : ''}`);
  if (g.alien) parts.push(`+${g.alien} Reveal${g.alien > 1 ? 's' : ''}`);
  return parts.join(' ');
}

function giftText(g: HintCounts) {
  const parts: string[] = [];
  if (g.alien) parts.push(`${g.alien} Reveal${g.alien > 1 ? 's' : ''}`);
  if (g.eliminate) parts.push(`${g.eliminate} Hint${g.eliminate > 1 ? 's' : ''}`);
  return parts.length === 2 ? `${parts[0]} and ${parts[1]}` : `a free ${parts[0].replace(/^1 /, '')}`;
}

/** Gift chips: "+1 Hint", "+1 Reveal" in the crystal style. */
function giftChips(g: HintCounts, big = false): HTMLElement[] {
  const out: HTMLElement[] = [];
  for (const [k, name] of [['alien', 'Reveal'], ['eliminate', 'Hint']] as const) {
    if (!g[k]) continue;
    const c = document.createElement('span');
    c.className = `gift-chip ${k}${big ? ' big' : ''}`;
    c.textContent = `+${g[k]} ${name}${g[k] > 1 ? 's' : ''}`;
    out.push(c);
  }
  return out;
}

export class App {
  index = 0;
  state: PuzzleState;
  readonly view: BoardView;
  readonly gestures: BoardGestures;
  private raf = 0;
  private undos = 0;
  private finishShownAt = 0;
  private endTimer = 0;
  private wordTaps: number[] = [];
  private readonly swatches: Swatches;
  /** Color whose swatch is selected, or -1. */
  private selected = -1;
  /** Lesson step on show (only moves forward during an attempt). */
  private step = 0;
  private warnKey = '';
  private idleTimer = 0;
  /** The one rewarded-ad hook (hints and continues): AdMob on iPhone, a placeholder video in a browser. */
  readonly ads: RewardedAds = !ADS_ENABLED ? { ready: () => false, show: () => Promise.resolve(false) }
    : hasAds() ? new AdMobRewarded() : new StubRewardedAds((placement) => this.playAdPlaceholder(placement));
  /** In-app purchases: Remove Ads and hint packs. */
  readonly purchases = new Purchases();
  private storePrices = new Map<string, StoreProduct>();
  /** Ads between levels: AdMob on iPhone (never once Remove Ads is owned); none in a browser. */
  readonly interstitial: InterstitialAds = ADS_ENABLED && hasAds() ? new AdMobInterstitial(() => !this.purchases.adFree)
    : { ready: () => false, show: () => Promise.resolve() };
  private levelsSinceAd = 0;
  private hero!: HomeHero;
  /** Hint inventory, earned through the same ads. */
  readonly wallet = new HintWallet(this.ads);
  /** Levels cleared in a row. */
  readonly streak = new Streak();
  /** X's the player placed in the drag under way (judged for an affirmation when it ends). */
  private strokeMarks: number[] = [];
  private readonly praise = new PraisePolicy();
  /** Daily Puzzle results, streak and gifts. */
  readonly daily = new DailyProgress();
  /** The Daily being played, or null in the campaign (this.index stays on the campaign level meanwhile). */
  private dailyLvl: DailyLevel | null = null;
  /** This attempt, in order, for the Daily's share line: f found, x miss, h Hint, r Reveal. */
  private tl = '';
  /** Month on show in the Daily calendar. */
  private calMonth = { y: 0, m: 0 };
  /** When the main menu opened, so time spent there isn't counted on the board's clock. */
  private homeOpenedAt = 0;

  /** The weekend set board being played, or null. */
  private wkndLvl: WeekendLevel | null = null;
  /** A Daily or weekend board: off the campaign (this.index stays on the campaign level meanwhile). */
  private get onEvent() { return !!(this.dailyLvl || this.wkndLvl); }
  /** Replaying a level already cleared (from the planet map): progress stays where it was. */
  private replaying = false;
  /** The player chose "Play it normally" on this challenge level (until they move to another level). */
  private challengeOff = false;
  /** Hints and Reveals paid for won challenge levels. */
  private readonly challenges = new ChallengeRewards();
  /** Replay stars and best times, which planets' arrival cards were seen, and this weekend's set. */
  readonly stars = new StarBook();
  readonly planets = new PlanetLog();
  readonly weekend = new WeekendProgress();
  /** The constructor has finished (the first board loads under the main menu, so no arrival card then). */
  private booted = false;
  /** TestFlight (or dev) copy: the map opens every planet so testers can jump ahead without moving their save, and
   *  five taps on the wordmark open the Playtest sheet. Always false on App Store installs. */
  private tester = !!import.meta.env.DEV;
  /** Planet on show (its sky, accent and music). */
  private planetIdx = -1;
  private readonly review = new ReviewPolicy();
  /** The planet's sky behind everything: horizon, suns and drifting motes. */
  private readonly sky = new PlanetSky($<HTMLCanvasElement>('sky'));
  /** What Next does after a replay or a weekend board, when it isn't "the next campaign level". */
  private nextAction: (() => void) | null = null;

  /** The board on screen: the Daily, a weekend board, or the campaign level. */
  get level(): CampaignLevel | DailyLevel | WeekendLevel { return this.dailyLvl ?? this.wkndLvl ?? LEVELS[this.index]; }
  /** Idle nudge toward Hint: timer, and whether the player has moved this attempt. */
  private idleNudgeTimer = 0;
  private nudgedThisAttempt = false;
  private movedThisAttempt = false;

  /** Aliens found per species, and today's and this week's goals. */
  readonly collection = new Collection();
  readonly goals = new Goals();
  /** Species of alien on the board in play. */
  private speciesIdx = 0;

  /** Level 1 first-time guide: on for this attempt, the stage on show, and its timers. */
  private guideOn = false;
  private guideStage: GuideStage = 'red';
  private guideTimers: number[] = [];
  private guideIdleTimer = 0;
  /** The attempt on the board hasn't been logged as started yet (it loaded under the main menu). */
  private startPending = false;
  private servicesOn = false;
  private guideTouched = false;
  /** Show guide was pressed: the next start of level 1 runs the guide even though it's done. */
  private guideForced = false;

  constructor() {
    this.view = new BoardView($<HTMLCanvasElement>('board'));
    this.state = new PuzzleState(LEVELS[0]);
    this.swatches = new Swatches($('swatches'), (color) => this.tapSwatch(color));
    this.gestures = new BoardGestures(() => this.state, {
      mark: (cell, on) => {
        this.view.play(on ? 'mark' : 'unmark', cell); haptic('select'); sfx(on ? 'mark' : 'unmark'); this.movedThisAttempt = true;
        if (this.guideOn) this.view.stopGhost();
        this.hintProgress(cell, on);
        if (on) { if (this.gestures.dragging) this.strokeMarks.push(cell); else { this.affirm([cell]); this.checkCrossesDone(); } }
        this.syncHud(); this.wake();
      },
      doubleClear: (cell) => {
        this.view.play('unmark', cell); haptic('select'); sfx('unmark');
        logEvent({ type: 'clear-by-double-tap', board: this.state.board.id, cell });
        this.syncHud(); this.wake();
      },
      reveal: (cell, result) => this.onReveal(cell, result),
      strokeEnd: () => { this.affirm(this.strokeMarks); this.strokeMarks = []; this.checkCrossesDone(); this.syncHud(); },
      refused: (cell) => this.onRefused(cell),
      tapTwice: () => {
        logEvent({ type: 'guide-tap-twice', stage: this.guideStage });
        haptic('select'); sfx('select');
        this.showTip(TAP_TWICE.kicker, TAP_TWICE.text);
        this.wake();
      },
      marksOff: () => {
        // No crosses: the first single tap of an attempt says why nothing happened.
        if (this.toldMarksOff) return;
        this.toldMarksOff = true;
        this.toast('X marks are off. Double-tap to reveal.');
      },
      pending: (cell) => { this.view.pendingCell = cell; this.wake(); },
      schedule: (fn, ms) => window.setTimeout(fn, ms),
      cancel: (h) => window.clearTimeout(h as number),
      now: () => performance.now(),
    });
    new BoardInput(this.view.canvas, this.gestures, () => this.view.geom, () => !this.state.over);
    this.view.canvas.addEventListener('pointerdown', (e) => this.guideTouch(e), { capture: true });

    $('btnUndo').addEventListener('click', () => {
      this.gestures.flush();
      const changed = this.state.undo();
      if (changed.length) this.hideTip();
      if (changed.length) { this.undos++; for (const c of changed) this.view.play(this.state.marks[c] ? 'mark' : 'unmark', c); haptic('select'); sfx('unmark'); }
      this.syncHud(); this.wake();
    });
    $('btnClear').addEventListener('click', () => {
      this.gestures.flush();
      const st = this.state;
      const changed = st.clearMarks();
      if (!changed.length) return;
      this.hideTip();
      // A quick sweep from the top-left, so it reads as one action (Undo puts them all back).
      changed.forEach((c, i) => setTimeout(() => { if (!this.state.marks[c]) this.view.play('unmark', c); this.wake(); }, Math.min(i * 12, 360)));
      haptic('select'); sfx('unmark');
      logEvent({ type: 'clear', board: st.board.id, marks: changed.length, found: st.foundCount });
      this.syncHud(); this.wake();
    });
    $('btnRetry').addEventListener('click', () => {
      this.guardStreak('retry', () => {
        logEvent({ type: 'retry', board: this.state.board.id, streakLost: this.streak.atRisk });
        this.reload();
      });
    });
    $('twistSkip').addEventListener('click', () => {
      // A challenge level played as a normal board: no twist, no bonus star, a fresh clock.
      $('twistSheet').hidden = true; this.twistOpenedAt = 0;
      this.challengeOff = true;
      logEvent({ type: 'challenge-skip', board: this.state.board.id });
      this.start();
    });
    $('btnNext').addEventListener('click', () => {
      logEvent({ type: 'next', board: this.state.board.id, afterMs: Math.round(performance.now() - this.finishShownAt) });
      // After a replay or a weekend board: wherever that finish card said.
      const then = this.nextAction;
      if (then) { this.nextAction = null; then(); return; }
      // After the Daily, back to the campaign level the player was on.
      const fromDaily = this.onEvent;
      this.load(fromDaily ? this.index : (this.index + 1) % LEVELS.length);
      if (!fromDaily) this.betweenLevels();
    });
    $('btnFinishMenu').addEventListener('click', () => {
      logEvent({ type: 'menu', from: 'finish', board: this.state.board.id, afterMs: Math.round(performance.now() - this.finishShownAt) });
      // The menu's Play button starts the next level: after the Daily, the campaign level the player was on.
      if (this.replaying || this.wkndLvl) this.load(this.frontier());
      else this.load(this.dailyLvl ? this.index : Math.min(this.index + 1, LEVELS.length - 1));
      this.nextAction = null;
      this.openHome();
    });
    $('btnFailMenu').addEventListener('click', () => {
      // Play from the menu starts a fresh attempt, so leaving this way gives the streak up too.
      this.guardStreak('leave', () => {
        logEvent({ type: 'menu', from: 'fail', board: this.state.board.id });
        this.reload();
        this.openHome();
      });
    });
    $('streakKeep').addEventListener('click', () => this.keepStreak());
    $('streakLose').addEventListener('click', () => this.loseStreak());
    $('menuBtn').addEventListener('click', () => { logEvent({ type: 'menu', from: 'game', board: this.state.board.id }); this.openHome(); });
    $('homePlay').addEventListener('click', () => this.closeHome());
    $('homeDaily').addEventListener('click', () => this.openDaily());
    for (const k of ['haptics', 'sound', 'music'] as const) $(`home${k[0].toUpperCase()}${k.slice(1)}`).addEventListener('click', () => this.toggleSetting(k));
    setSoundEnabled(setting('sound'));
    setMusicEnabled(setting('music'));
    // iOS lets audio start only inside a touch: wake it on the first one (and every one after, cheaply).
    // iOS only starts Web Audio inside certain gestures (touchend and click count; pointerdown alone may not), and an
    // app coming back from the background needs it resumed again, so every one of these tries.
    for (const ev of ['pointerdown', 'pointerup', 'touchend', 'click'] as const) window.addEventListener(ev, () => unlockAudio(), { capture: true, passive: true });
    $('homeTitle').addEventListener('click', () => this.wordmarkTap());
    this.hero = new HomeHero($<HTMLCanvasElement>('homeHero'));
    $('homeHero').addEventListener('click', () => { this.hero.poke(); sfx('found', 2); haptic('select'); });
    $('homeBoards').addEventListener('click', () => this.openLeaderboards());
    $('homeShop').addEventListener('click', () => this.openShop());
    $('homeSettings').addEventListener('click', () => this.openSheet('settingsSheet'));
    $('setShop').addEventListener('click', () => { $('settingsSheet').hidden = true; this.openShop(); });
    $('setRestore').addEventListener('click', () => this.restore());
    $('setPrivacy').addEventListener('click', () => showPrivacyOptions());
    $('shopRestore').addEventListener('click', () => this.restore());
    $('setHowto').addEventListener('click', () => { $('settingsSheet').hidden = true; this.openSheet('howtoSheet'); });
    $('adShop').addEventListener('click', () => { $('adCancel').click(); this.openShop(); });
    $('homeWeekend').addEventListener('click', () => this.openWeekend());
    $('homeMap').addEventListener('click', () => this.openMap());
    for (const id of ['settingsSheet', 'shopSheet', 'howtoSheet', 'resetSheet', 'goalsSheet', 'gallerySheet', 'arriveSheet', 'weekendSheet', 'mapSheet', 'twistSheet', 'streakSheet']) {
      const sheet = $(id);
      sheet.addEventListener('click', (e) => {
        const t = e.target as Element;
        if (t === sheet || t.closest('[data-close]')) {
          sheet.hidden = true;
          // Landing on a planet whose first board is shaped: its banner waits for the arrival card.
          if (id === 'arriveSheet') this.showShapeIntro();
          if (id === 'twistSheet') this.twistIntroClosed();
        }
      });
    }
    $('setVersion').textContent = `Crystalien · ${LEVELS.length} levels`;
    // Purchases that finish later (Ask to Buy, interrupted) and what the App Store says the player owns.
    onTransaction((t) => this.credit(t.id, t.transactionId));
    ownedProducts().then((ids) => { this.purchases.setOwned(ids); });
    setHapticsEnabled(setting('haptics'));
    $('btnReplay').addEventListener('click', () => {
      logEvent({ type: 'replay', board: this.state.board.id, afterMs: Math.round(performance.now() - this.finishShownAt) });
      this.reload();
    });
    $('tipCard').addEventListener('click', () => this.hideTip());
    $('dailyClose').addEventListener('click', () => { $('dailySheet').hidden = true; });
    $('dailySheet').addEventListener('click', (e) => { if (e.target === $('dailySheet')) $('dailySheet').hidden = true; });
    $('dailyPlay').addEventListener('click', () => this.guardStreak('leave', () => this.playDaily()));
    $('dailyAgain').addEventListener('click', () => this.guardStreak('leave', () => this.playDaily()));
    $('calPrev').addEventListener('click', () => this.shiftMonth(-1));
    $('calNext').addEventListener('click', () => this.shiftMonth(1));
    $('btnShare').addEventListener('click', () => this.shareDaily());
    this.paintAlien($<HTMLCanvasElement>('dailyAlien'), 30, { smile: 1 });
    // A new day while the app sat in the background: refresh the Daily button.
    document.addEventListener('visibilitychange', () => { if (!document.hidden) this.syncDailyBtn(); });
    $('btnContinue').addEventListener('click', () => this.continueWithAd());
    $('btnEliminate').addEventListener('click', () => this.hint('eliminate'));
    $('btnAlien').addEventListener('click', () => this.hint('alien'));
    this.paintAlienIcon();
    // Any touch anywhere is activity: it hides the nudge and restarts the idle clock.
    $('app').addEventListener('pointerdown', (e) => { if (!(e.target as Element).closest?.('#nudge')) this.activity(); }, { capture: true });
    $('nudge').addEventListener('click', () => { this.hideNudge(); if (this.guideOn) this.showMe(); else this.hint('eliminate'); });
    $('btnShowMe').addEventListener('click', () => this.showMe());
    $('guideSkip').addEventListener('click', () => this.skipGuide());
    $('guideOpen').addEventListener('click', () => this.reopenGuide());
    $('setReset').addEventListener('click', () => { $('settingsSheet').hidden = true; this.openSheet('resetSheet'); });
    $('resetYes').addEventListener('click', () => this.resetProgress());
    $('homeGoals').addEventListener('click', () => this.openGoals());
    $('goalsClaim').addEventListener('click', () => this.claimGoals());
    $('finishGoalBtn').addEventListener('click', () => { if (this.goals.unclaimed.length) this.claimOnCard(); else this.openGoals(); });
    $('homeAliens').addEventListener('click', () => this.openGallery());
    $('homeReminders').addEventListener('click', () => this.toggleReminders('settings'));
    $('remindYes').addEventListener('click', () => { $('remindSheet').hidden = true; this.toggleReminders('ask', true); });
    $('remindNo').addEventListener('click', () => { $('remindSheet').hidden = true; logEvent({ type: 'reminders', on: false, from: 'ask' }); });
    onReminderTap(() => { this.closeHome(); this.openDaily(); });
    // Quit points: leaving the app with a board unfinished. And each new day the app opens, for D1/D7/D30.
    document.addEventListener('visibilitychange', () => {
      const st = this.state;
      if (document.hidden) {
        if (!st.over && !st.complete && this.movedThisAttempt) logEvent({ type: 'leave', screen: !$('home').hidden ? 'home' : 'board', board: st.board.id, found: st.foundCount, misses: st.missCount, ms: Math.round(performance.now() - st.startedAt) });
      } else { this.newDay(); this.scheduleReminders(); }
    });
    document.addEventListener('visibilitychange', () => this.activity());
    $('wordmark').addEventListener('click', () => this.wordmarkTap());
    $('ptClose').addEventListener('click', () => { $('playtest').hidden = true; });
    $('ptCopy').addEventListener('click', () => {
      const text = JSON.stringify(playtestLog(), null, 1);
      navigator.clipboard?.writeText(text).then(() => this.toast('Playtest log copied'), () => this.toast('Copy failed'));
    });
    $('ptClear').addEventListener('click', () => { clearPlaytestLog(); $('ptLog').textContent = summarize(); });

    window.addEventListener('resize', () => this.layout());
    // The board takes whatever height the lesson line leaves; re-fit it whenever that changes.
    if (typeof ResizeObserver !== 'undefined') {
      let last = '';
      new ResizeObserver(([e]) => {
        const key = `${Math.round(e.contentRect.width)}x${Math.round(e.contentRect.height)}`;
        if (key === last) return;
        last = key;
        this.view.resize();
        // Resizing clears the canvas, and this runs after the frame's animation callbacks: draw now, or the board
        // blinks out for a frame.
        this.view.draw(this.state, performance.now());
        this.syncHorizon();
        this.wake();
      }).observe($('boardWrap'));
    }
    document.fonts?.ready.then(() => { this.fitStatus(); this.drawWordmark(); if (!$('home').hidden) this.drawHomeTitle(); });
    // The wordmark shares the header with the pills, so it narrows when a pill appears: redraw it at its new size.
    if (typeof ResizeObserver !== 'undefined') new ResizeObserver(() => this.drawWordmark()).observe($('wordmark'));
    preloadGems().then(() => { this.layout(); this.swatches.paint(); });
    this.load(savedLevel());
    this.layout();
    this.syncDailyBtn();
    this.newDay();
    this.scheduleReminders();
    // The game opens on the main menu; the once-a-day Daily prompt sits on top of it. A new player, until level 1's
    // guide is finished or skipped, lands straight on the board instead (Chris, 2026-12-26).
    if (!this.guideOn) this.openHome();
    this.booted = true;
    this.announceStart();
    void isTestFlight().then((t) => { if (t) this.tester = true; });
    this.promptDaily();
  }

  /** Starts a fresh attempt on campaign board i: board, marks and both counters reset. */
  load(i: number, replay = false) {
    // "Play it normally" on a challenge level holds for that level's retries, not the next level.
    if (i !== this.index || this.onEvent) this.challengeOff = false;
    this.dailyLvl = null;
    this.wkndLvl = null;
    this.index = i;
    this.replaying = replay;
    this.nextAction = null;
    this.start();
    const b = LEVELS[i];
    // A replay never moves the saved level: the next launch picks up at the frontier.
    if (replay) return;
    try { localStorage.setItem(SAVE_KEY, b.id); localStorage.setItem(SAVE_NUM_KEY, String(b.number)); } catch { /* private mode: start from level 1 next time */ }
  }

  /** The campaign level to play next: the one after the highest cleared (or the saved level, if further). */
  private frontier(): number {
    return Math.min(LEVELS.length - 1, Math.max(savedLevel(), maxLevel()));
  }

  /** A fresh attempt on the board on screen (campaign level or Daily). */
  private reload() {
    if (this.onEvent) this.start(); else this.load(this.index, this.replaying);
  }

  private start() {
    const b = this.level;
    window.clearTimeout(this.endTimer);
    this.gestures.reset();
    this.streak.settle();
    this.tl = '';
    // A challenge card from the board before (opened as the menu closed) never stays over a new one.
    $('twistSheet').hidden = true; this.twistOpenedAt = 0;
    // Challenge levels (601+) play their twist unless the player chose to play the board normally.
    const challenge = this.onEvent ? undefined : LEVELS[this.index].challenge;
    const twist = this.dailyLvl?.daily.twist ?? this.wkndLvl?.weekend.twist ?? (challenge && !this.challengeOff ? challenge : 'none');
    this.state = new PuzzleState(b, undefined, twist, 'lamps' in b ? b.lamps : undefined);
    this.toldMarksOff = false;
    // A board started under the open menu (map, Daily, weekend) starts its clock when the menu closes.
    if (!$('home').hidden) this.homeOpenedAt = performance.now();
    this.undos = 0;
    this.selected = -1;
    this.step = 0;
    this.warnKey = '';
    $('boardHint').textContent = '';
    this.hideTip();
    this.strokeMarks = [];
    this.praise.reset();
    this.movedThisAttempt = false;
    this.nudgedThisAttempt = false;
    this.view.resetFx();
    this.stopGuideTimers();
    this.guideOn = !this.onEvent && b.id === GUIDE_LEVEL_ID && (this.guideForced || !guideDone());
    this.guideForced = false;
    this.guideStage = 'red';
    this.guardGuide();
    this.activity();
    this.view.setSize(b.n);
    // Each block of ten levels hides its own species; the Daily hides the newest one discovered.
    this.speciesIdx = this.onEvent ? unlockedCount(maxLevel()) - 1 : speciesForLevel(b.number);
    this.view.species = SPECIES[this.speciesIdx].look;
    this.view.shinyLook = shinyLook(SPECIES[this.speciesIdx].look);
    // The planet's sky, board accent and music: the campaign level's planet (events use the player's current one).
    this.applyPlanet(planetForLevel(this.onEvent ? LEVELS[this.index].number : b.number));
    this.swatches.setSpecies(SPECIES[this.speciesIdx].look);
    this.swatches.setColors(colorsOf(b.colors));
    this.showResults(false);
    $('failed').hidden = true;
    $('controls').hidden = false;
    const daily = this.dailyLvl?.daily;
    const wk = this.wkndLvl?.weekend;
    $('boardName').textContent = daily ? `${b.name} · ${shortDate(daily.day)}` : wk ? `Weekend · ${b.name}` : `${b.number} · ${b.name}`;
    $('boardSize').textContent = `${b.n}×${b.n}`;
    const tag = $('boardTag');
    const shape = shapeOf(b.colors);
    const shapeName = shape === 'square' ? null : SHAPE_NAMES[shape];
    const chTag = !!challenge && twist !== 'none';
    tag.hidden = !b.boss && !daily && !wk && !this.replaying && !shapeName && !chTag;
    const expert = b.grade >= 5;
    const shapeTag = shapeName ? `${shapeName.mark} ${shapeName.name.toUpperCase()}` : '';
    tag.textContent = daily ? `DAILY · ${daily.label.toUpperCase()}` : wk ? `WEEKEND ${wk.slot + 1}/3` : b.boss ? (expert ? 'BOSS · EXPERT' : 'BOSS · HARDER')
      : this.replaying ? (shapeTag ? `REPLAY · ${shapeTag}` : 'REPLAY') : chTag ? 'CHALLENGE · BONUS ★' : shapeTag;
    tag.classList.toggle('shape', !!shapeName && !b.boss && !daily && !wk);
    document.querySelector('#bossIntro .boss-intro-text')!.textContent = expert
      ? 'Expert board: the toughest kind. Follow the chains.'
      : 'A little harder than the rest of this set.';
    tag.classList.toggle('daily', !!daily || !!wk || (chTag && !b.boss && !this.replaying));
    tag.classList.toggle('replay', this.replaying && !b.boss);
    // Twist boards: the how-to line becomes an amber challenge strip for the whole attempt (Chris, 2026-12-16).
    const howto = $('howto');
    howto.classList.toggle('twist', twist !== 'none');
    howto.innerHTML = twist !== 'none'
      ? `<span class="twist-flag">${CHALLENGES[twist].name}</span><span>${CHALLENGES[twist].strip}</span>`
      : '<span><b>Tap</b> or <b>drag</b> to mark</span><span class="dot" aria-hidden="true">·</span><span><b>Double-tap</b> to reveal</span>';
    this.view.setBoss(b.boss);
    // A twist board's frame glows amber, so the challenge is visible on the board itself.
    this.view.setAccent(twist !== 'none' ? TWIST_ACCENT : PLANETS[Math.max(0, this.planetIdx)].accent);
    // The boss banner waits for the board to be on screen (not under the main menu).
    this.showBossIntro(!!b.boss && $('home').hidden === true);
    // First time on a new planet (or the one a player was already on when planets arrived): its arrival card.
    if (!this.onEvent && this.booted && $('home').hidden === true) this.maybeArrive();
    if (!b.boss && this.booted && $('home').hidden === true) this.showShapeIntro();
    if (this.booted && $('home').hidden === true) this.showTwistIntro();
    setAnalyticsLevel(b);
    this.startPending = true;
    if (this.booted) this.announceStart();
    // Apple's and Google's own sheets wait until the guide is out of the way.
    if (!this.guideOn) this.connectServices();
    this.syncHud();
    this.wake();
  }

  /** Logs the attempt on screen as started, once, and only when the player can see it (not under the main menu). */
  private announceStart() {
    if (!this.startPending || !$('home').hidden) return;
    this.startPending = false;
    logEvent({ type: 'start', board: this.state.board.id });
    if (this.guideOn) logEvent({ type: 'guide', stage: 'red', found: 0, misses: 0 });
  }

  /** Game Center sign-in and the ad SDK (with its consent form where the law needs one). Once per launch. */
  private connectServices() {
    if (this.servicesOn) return;
    this.servicesOn = true;
    // Post the bests the player already has once signed in.
    gameCenterSignIn().then((ok) => { if (ok) this.postScores(); });
    if (ADS_ENABLED && hasAds()) {
      window.setTimeout(() => {
        this.ads.ready(); this.interstitial.ready();
        privacyOptionsRequired().then((on) => { $('setPrivacy').hidden = !on; });
      }, 1500);
    }
  }

  private onReveal(cell: number, result: 'found' | 'empty' | 'ignored') {
    const st = this.state;
    if (result !== 'ignored') { this.hideTip(); this.movedThisAttempt = true; }
    if (result === 'found') {
      this.tl += 'f';
      this.view.lightFrom = cell;
      this.view.clearGlow(cell);
      this.view.play('found', cell);
      this.view.play('point', cell);
      this.swatches.flash(st.board.colors[cell]);
      haptic('record'); sfx('found', st.foundCount);
      logEvent({ type: 'found', board: st.board.id, cell, at: Math.round(performance.now() - st.startedAt) });
      this.alienFound(cell);
      if (st.complete) this.endTimer = window.setTimeout(() => this.finish(), Math.min(FOUND_MS, 700));
    } else if (result === 'empty') {
      this.tl += 'x';
      this.view.play('miss', cell);
      this.float(cell, st.failed ? 'Empty · out of misses' : 'Empty', 'miss');
      haptic('invalid'); sfx('miss');
      this.bump('misses');
      if (this.guideOn && !st.failed) this.guideHelpNow();
      const m = st.missLog[st.missLog.length - 1];
      logEvent({ type: 'miss', board: st.board.id, cell, at: m.at, gap: m.gap, found: m.found, misses: st.missCount });
      if (st.failed) {
        logEvent({ type: 'fail', board: st.board.id, ms: m.at, found: st.foundCount });
        if (this.dailyLvl) this.daily.addTry(this.dailyLvl.daily.day); else if (!this.wkndLvl) this.streak.lose();
        // Let the final miss flash and settle into its red X before the Retry card covers the lower board.
        this.endTimer = window.setTimeout(() => this.fail(), MISS_MS + 450);
      }
      // Crosses first: an opened empty counts as crossed, so it can be the last one.
      else this.checkCrossesDone();
    }
    this.syncHud();
    this.wake();
  }

  /** Swatch tap: outline that color, clear it, or switch to another. Never changes the board. */
  private tapSwatch(color: number) {
    this.gestures.flush();
    this.selected = this.selected === color ? -1 : color;
    this.view.selected = this.selected;
    haptic('select'); sfx('select');
    this.syncHud(); this.wake();
  }

  private bump(id: 'misses') {
    const el = $(id); el.classList.add('bump'); window.setTimeout(() => el.classList.remove('bump'), 600);
  }

  private finish() {
    const st = this.state;
    this.view.playFinish();
    haptic('levelup'); sfx('clear');
    this.wake();
    const ms = Math.round((st.finishedAt ?? performance.now()) - st.startedAt);
    if (this.guideOn) {
      setGuideDone();
      this.guideOn = false;
      this.stopGuideTimers();
      this.view.clearGuide();
      logEvent({ type: 'guide-done', ms, misses: st.missCount });
    }
    if (this.dailyLvl) { this.finishDaily(ms); return; }
    if (this.wkndLvl) { this.finishWeekend(ms); return; }
    $('finishGift').hidden = true; $('finishDailyNote').hidden = true; $('btnShare').hidden = true;
    $('btnNext').className = 'btn btn-primary'; $('btnReplay').hidden = false;
    $('finishTitle').textContent = 'Board cleared';
    const won = this.streak.win();
    const prevMax = maxLevel();
    // A tester jumping ahead from the map replays: no unlock and no new max level.
    const ahead = this.replaying && st.board.number > prevMax;
    const unlock = ahead ? null : unlockedBy(st.board.number, prevMax);
    const { challenge } = LEVELS[this.index];
    const challengeWon = winsChallenge(challenge, st.twist, st.missCount);
    const hadStar = !!this.stars.get(st.board.number)?.challenge;
    const gained = this.stars.record(st.board.number, st.n, st.board.grade, { ms, misses: st.missCount }, challengeWon);
    const paid = challengeWon ? this.payChallenge(hadStar) : null;
    // Challenge taken, but with misses: say what a clean replay still earns.
    const missed = challenge && st.twist !== 'none' && !challengeWon ? missedNote(this.challenges.owed(st.board.number, challenge, hadStar), hadStar) : '';
    // The last level of a planet, cleared for the first time: its badge goes up on the Map.
    const planetDone = !ahead && st.board.number > prevMax && st.board.number % LEVELS_PER_PLANET === 0;
    const rewards = this.goals.record({ type: 'clear', misses: st.missCount, hints: st.hintsUsed, n: st.n });
    if (!ahead && st.board.number > maxLevel()) { try { localStorage.setItem(MAX_LEVEL_KEY, String(st.board.number)); } catch { /* private mode */ } }
    this.postScores();
    logEvent({ type: 'finish', board: st.board.id, ms, misses: st.missCount, undos: this.undos, hints: st.hintsUsed, streak: won.count, continues: st.continues });
    this.endTimer = window.setTimeout(() => {
      const secs = Math.round(ms / 1000);
      const time = secs >= 60 ? `${Math.floor(secs / 60)}m ${secs % 60}s` : `${secs}s`;
      const miss = st.missCount === 0 ? 'no misses' : st.missCount === 1 ? '1 miss' : `${st.missCount} misses`;
      const hints = st.hintsUsed === 0 ? '' : st.hintsUsed === 1 ? ' · 1 hint' : ` · ${st.hintsUsed} hints`;
      $('finishStats').textContent = `${st.board.name} · ${time} · ${miss}${hints}`;
      $('finishKicker').textContent = `All ${st.n} found`;
      this.showStars(st.board.number, gained, { ms, misses: st.missCount }, challengeWon);
      this.showChallengePay(paid);
      $('finishDailyNote').textContent = missed;
      $('finishDailyNote').hidden = !missed;
      const next = LEVELS[this.index + 1];
      $('finishNext').textContent = '★ Next up: a boss level, a little harder.';
      if (this.replaying) {
        // A replay goes back to where the player was, not on from the old level.
        const f = this.frontier();
        $('btnNext').textContent = `BACK TO LEVEL ${LEVELS[f].number}`;
        this.nextAction = () => this.load(f);
        $('finishNext').hidden = true;
      } else {
        $('btnNext').textContent = !next ? 'OPEN THE MAP' : next.boss ? 'NEXT: BOSS LEVEL' : 'NEXT PUZZLE';
        $('finishNext').hidden = !next?.boss;
        if (!next) {
          // The end of the map (Chris, 2026-12-19): no more wrapping back to level 1.
          $('finishTitle').textContent = `All ${LEVELS.length} levels cleared!`;
          $('finishNext').textContent = 'You found every alien on the map. New planets are on the way. Until then, replay any level for stars.';
          $('finishNext').hidden = false;
          this.nextAction = () => { this.openHome(); this.openMap(); };
          logEvent({ type: 'campaign-complete', level: st.board.number });
        } else if (st.board.number === EXPANSE_FIRST - 1) {
          // Level 1000 used to be the end; since 2026-12-26 it opens the gate to a new galaxy.
          $('finishTitle').textContent = '1000 levels cleared!';
          $('finishNext').textContent = `The gate behind the homeworld is open. A new galaxy starts on ${PLANETS[planetForLevel(EXPANSE_FIRST)].name}.`;
          $('finishNext').hidden = false;
          $('btnNext').textContent = 'THROUGH THE GATE';
        }
      }
      if (planetDone) {
        const p = planetForLevel(st.board.number);
        window.setTimeout(() => this.toast(`${PLANETS[p].name} complete! Its badge is on the Map.`), 900);
        logEvent({ type: 'planet-complete', planet: p });
      }
      $('finish').classList.toggle('long-title', $('finishTitle').textContent!.length > 16);
      this.showStreak(won.count, won.newBest);
      this.showUnlock(unlock);
      this.showGoalRewards(rewards);
      this.syncHud();
      this.showResults(true);
      // A happy moment (a boss or a streak milestone, with no misses) after a few days of play: Apple's rating sheet.
      if (!this.replaying && this.review.shouldAsk(this.today(), maxLevel(), { boss: !!this.level.boss, streak: won.count, misses: st.missCount, hints: st.hintsUsed, planetDone })) {
        window.setTimeout(() => { void requestReview(); logEvent({ type: 'review-ask', level: st.board.number }); }, 1600);
      }
    }, RESULTS_DELAY_MS);
  }

  /**
   * The results panel takes the place of the controls below the grid, so the solved board stays in view
   * (Chris, 2026-12-07). Next Puzzle is the big button; Replay and Main menu sit under it.
   */
  private showResults(on: boolean) {
    $('finish').hidden = !on;
    $('howto').hidden = on;
    $('status').hidden = on;
    $('controls').hidden = on;
    $('boardHint').classList.toggle('done', on); // the lesson line has done its job; the board gets the room
    if (!on) return;
    this.hideNudge();
    this.finishShownAt = performance.now();
    $('btnNext').focus({ preventScroll: true });
  }

  private fail() {
    const st = this.state;
    // The board stays fully visible (with every red X); the Retry bar takes the controls' place.
    $('failStats').textContent = `${st.board.name} · found ${st.foundCount} of ${st.n}`;
    // A streak on the line (and no continue used yet this attempt): offer a video to keep it and play on.
    const risk = this.onEvent ? 0 : this.streak.atRisk;
    const offer = risk > 0 && st.continues === 0 && this.ads.ready();
    $('streakSave').hidden = !offer;
    if (offer) {
      $('saveCount').textContent = String(risk);
      $('saveText').textContent = `Watch a video to keep your ${risk}-level streak and play on with 1 more miss`;
      $('failStats').textContent = `Retry ends your streak`;
      logEvent({ type: 'streak-offer', board: st.board.id, streak: risk });
    }
    $('controls').hidden = true;
    $('failed').hidden = false;
    sfx('fail');
  }

  /** Out of misses, and a video can still save the streak: moving on now would lose it for good. */
  private canSaveStreak(): boolean {
    const offered = !$('failed').hidden && !$('streakSave').hidden;
    return !this.onEvent && this.state.failed && this.state.continues === 0 && this.streak.atRisk > 0 && (offered || this.ads.ready());
  }

  /** Runs `go`, asking first when it would throw away a streak that a video can still save. */
  private guardStreak(how: 'retry' | 'leave', go: () => void) {
    if (!this.canSaveStreak()) { go(); return; }
    const n = this.streak.atRisk;
    this.askStreak(n, `${how === 'retry' ? 'Retrying' : 'Leaving this level'} ends it for good. Watch a video to keep it and play on with 1 more miss.`,
      how === 'retry' ? 'Retry and lose streak' : 'Leave and lose streak', true, go);
  }

  /** The "are you sure" card before a streak ends. Its main button always keeps the streak. */
  private askStreak(n: number, note: string, lose: string, video: boolean, go: () => void) {
    $('streakAskTitle').textContent = `Lose your ${n}-level streak?`;
    $('streakAskNote').textContent = note;
    $('streakLose').textContent = lose;
    $('streakKeep').querySelector<HTMLElement>('.play')!.hidden = !video;
    this.streakAsk = { video, go, at: performance.now() };
    this.openSheet('streakSheet');
    logEvent({ type: 'streak-ask', board: this.state.board.id, streak: n });
  }

  private streakAsk: { video: boolean; go: () => void; at: number } | null = null;

  private keepStreak() {
    const ask = this.streakAsk;
    this.streakAsk = null;
    $('streakSheet').hidden = true;
    if (!ask?.video) return;
    // Asked from the menu, the map or another set: back to the board the video continues.
    for (const id of ['mapSheet', 'weekendSheet', 'dailySheet']) $(id).hidden = true;
    this.closeHome();
    void this.continueWithAd();
  }

  private loseStreak() {
    const ask = this.streakAsk;
    // A quick second tap on Retry must not land here and answer the question.
    if (!ask || performance.now() - ask.at < STREAK_ASK_MS) return;
    this.streakAsk = null;
    $('streakSheet').hidden = true;
    ask.go();
  }

  /** Out of misses with a streak on the line: play a rewarded video, then restore the streak and continue this attempt. */
  private async continueWithAd() {
    const st = this.state;
    if (!st.failed || this.streak.atRisk <= 0) return;
    const risk = this.streak.atRisk;
    const earned = await this.playAd('continue', { kicker: `${risk}-level streak`, note: 'Your streak is saved when the video ends.' });
    logEvent({ type: 'streak-ad', board: st.board.id, streak: risk, earned });
    if (!earned || this.state !== st || !st.continueAfterFail()) return;
    this.streak.restore();
    $('failed').hidden = true;
    $('controls').hidden = false;
    this.syncHud();
    this.wake();
    this.toast(`Streak saved: ${risk}`);
  }

  /** The finish card's streak line: the number, shimmering at milestones, with New best when it's a record. */
  private showStreak(count: number, newBest: boolean) {
    const row = $('finishStreak');
    row.hidden = count < 2;
    if (count < 2) return;
    const big = isMilestone(count);
    row.classList.toggle('milestone', big);
    $('streakText').textContent = big ? `${count} in a row!` : `Win streak ${count}`;
    $('streakBest').hidden = !newBest;
    if (big) { haptic('levelup'); sfx('streak'); }
  }

  private syncHud() {
    const st = this.state;
    const m = $('misses');
    // Misses as pips: one per miss allowed (a continue adds one), red once used. Compact so the header never clips.
    const pips = Array.from({ length: st.maxMisses }, (_, k) => `<i class="pip${k < st.missCount ? ' used' : ''}"></i>`).join('');
    if (m.dataset.k !== `${st.missCount}/${st.maxMisses}`) { m.dataset.k = `${st.missCount}/${st.maxMisses}`; m.innerHTML = pips; }
    m.setAttribute('aria-label', `Misses: ${st.missCount} of ${st.maxMisses}`);
    this.swatches.update(st.foundColors, this.selected);
    $('foundLive').textContent = `Found ${st.foundCount} of ${st.n}`;

    $('guideSkip').hidden = !this.guideOn || st.over;
    // While the guide is on, help is the free Show me button; Hint and Reveal come back after it.
    $('btnShowMe').hidden = !this.guideOn;
    $('btnEliminate').hidden = this.guideOn;
    $('btnAlien').hidden = this.guideOn;
    $('guideOpen').hidden = this.guideOn || this.onEvent || st.board.id !== GUIDE_LEVEL_ID || st.complete;
    if (this.guideOn) this.syncGuide();
    else this.syncLesson();
    this.syncRest();
  }

  /** Inline lesson: one step at a time, moving on when the player does what it asks. */
  private syncLesson() {
    const st = this.state;
    const lesson = st.board.lesson;
    const next = lessonStep(st.board, st, this.selected, this.step);
    const hint = $('boardHint');
    if (next !== this.step || !hint.textContent) {
      if (next !== this.step) logEvent({ type: 'lesson', board: st.board.id, step: next, found: st.foundCount, misses: st.missCount });
      this.step = next;
      // A challenge's own tip: the board's normal one can ask for X marks that No crosses doesn't have.
      hint.textContent = st.twist !== 'none' ? CHALLENGES[st.twist].note : lesson[next].text;
      hint.classList.remove('flash'); void hint.offsetWidth; hint.classList.add('flash');
    }
    hint.classList.toggle('after', !lesson[this.step].until && st.foundCount > 0);
    const hl = lesson[this.step].highlight;
    this.view.setFocus(st.over || !hl ? [] : [
      ...(hl.rows ?? []).map((r) => ({ type: 'row' as const, index: r - 1 })),
      ...(hl.cols ?? []).map((c) => ({ type: 'col' as const, index: c - 1 })),
    ]);
    hint.classList.toggle('boss', this.level.boss && this.step === 0);
    hint.classList.remove('guide');
  }

  /** This challenge doesn't use that button, so it's grayed out. */
  private isOff(id: 'btnUndo' | 'btnClear' | 'btnEliminate') {
    const { twist } = this.state;
    return twist !== 'none' && CHALLENGES[twist].off.includes(id);
  }

  private syncRest() {
    const st = this.state;

    // Gentle cue for a group with no possible alien left (from the visible board only).
    const groups = st.over ? [] : st.emptyGroups();
    this.view.setWarn(groups);
    const key = groups.map((g) => `${g.type}${g.index}`).join();
    if (key !== this.warnKey) {
      this.warnKey = key;
      const status = $('status');
      status.textContent = groups.length ? this.warnText(groups) : 'One alien per row, column and color. Aliens never touch.';
      status.classList.toggle('warn', groups.length > 0);
      this.fitStatus();
      if (groups.length) logEvent({ type: 'empty-group', board: st.board.id, groups: key });
    }
    $<HTMLButtonElement>('btnUndo').disabled = !st.canUndo || this.isOff('btnUndo');
    $<HTMLButtonElement>('btnClear').disabled = st.over || st.complete || !st.clearable.length || this.isOff('btnClear');
    for (const kind of ['eliminate', 'alien'] as const) {
      const id = kind === 'eliminate' ? 'Eliminate' : 'Alien';
      const label = kind === 'eliminate' ? 'Hint' : 'Reveal';
      const n = this.wallet.count(kind);
      const badge = $(`cnt${id}`);
      // Out, with a goal reward waiting: the button collects and uses it.
      const free = n <= 0 && this.goalGift()[kind] > 0;
      badge.textContent = n > 0 ? String(n) : free ? 'FREE' : this.ads.ready() ? 'AD' : '+';
      badge.classList.toggle('free', free);
      badge.classList.toggle('ad', n <= 0 && !free);
      const btn = $<HTMLButtonElement>(`btn${id}`);
      const off = kind === 'eliminate' && this.isOff('btnEliminate');
      btn.disabled = st.over || off;
      btn.setAttribute('aria-label', off ? `${label}, not used in this challenge` : `${label}, ${n > 0 ? `${n} left` : free ? 'free, from your goal reward' : this.ads.ready() ? 'watch a video to earn one' : 'none left, get more in the Shop'}`);
    }
  }

  // ---- hints ----

  /** A hint button: use one if the player has it, otherwise offer a rewarded video, then use the hint it earned. */
  private async hint(kind: HintKind) {
    this.gestures.flush();
    const st = this.state;
    if (st.over) return;
    // A Hint already on the board and not yet acted on: show it again rather than charge for the same step.
    if (kind === 'eliminate' && this.view.targets.size && !$('tipCard').hidden) { this.showTip('Hint', $('tipText').textContent ?? ''); return; }
    if (kind === 'eliminate' && this.view.targets.size && this.lastHintText) { this.showTip('Hint', this.lastHintText); return; }
    // Lights out: the same step again is free until the player acts on it, since a Hint there may ring no tiles at all.
    if (kind === 'eliminate' && st.lit && this.darkPaid && this.darkPaid === this.darkKey()) { this.useEliminate(true, 'Hint'); this.syncHud(); this.wake(); return; }
    if (!this.hasWork(kind)) { this.toast(kind === 'eliminate' ? 'Nothing left to cross out. Reveal an alien!' : 'Every alien is found.'); return; }
    // Out, but a goal reward is waiting: collect it and use it, no trip to Goals and no video.
    if (this.wallet.count(kind) <= 0 && this.goalGift()[kind] > 0) this.toast(`🎯 Goal reward collected: ${rewardText(this.collectGoals())}`);
    // Out, and no video to offer (ads off, or none loaded yet): point to the Shop and the Daily instead.
    if (this.wallet.count(kind) <= 0 && !this.ads.ready()) { this.offerShop(kind); return; }
    if (this.wallet.count(kind) <= 0) {
      logEvent({ type: 'hint-ad-offer', board: st.board.id, kind });
      const earned = await this.offerAd(kind);
      logEvent({ type: 'hint-ad', board: st.board.id, kind, earned });
      if (!earned || this.state !== st || st.over) { this.syncHud(); return; }
    }
    if (!this.wallet.spend(kind)) return;
    if (kind === 'eliminate') this.useEliminate(); else this.useAlien();
    logEvent({ type: 'hint', board: st.board.id, kind, found: st.foundCount, left: this.wallet.count(kind) });
    this.syncHud(); this.wake();
  }

  /** The hint would do something on this board right now (so the player never pays for nothing). */
  private hasWork(kind: HintKind) {
    return kind === 'eliminate' ? eliminateHint(this.state) !== null : alienHint(this.state) !== null;
  }

  /** Names the Lights out step the player is on, by its reason and not its tiles. */
  private darkKey() {
    const h = eliminateHint(this.state);
    return h && `${this.state.board.id} ${this.state.foundCount} ${h.kind} ${[...h.why, ...(h.where ?? [])].map((g) => g.type + g.index)}`;
  }
  /** The Lights out step already paid for. */
  private darkPaid: string | null = null;

  /**
   * Hint (Chris, 2026-12-07): explains the next deduction and lets the player make it. The reasoning group lights up,
   * the tiles it rules out get a white ring until the player crosses them out, and a forced alien gets a glow for the
   * player to reveal. Nothing is marked for them.
   */
  private useEliminate(free = false, title = free ? 'Show me' : 'Hint') {
    const st = this.state;
    const h = eliminateHint(st);
    if (!h) { if (!free) this.wallet.refund('eliminate'); return; }
    if (!free) { st.hintPointed(); this.tl += 'h'; this.darkPaid = st.lit ? this.darkKey() : null; }
    const now = performance.now();
    this.view.setTargets(h.cells, now);
    this.hintFocus = h.focus ?? -1;
    if (h.focus !== undefined) this.view.play('point', h.focus, now);
    this.view.setReason(h.why, h.where ?? []);
    sfx('hint');
    const n = h.cells.length;
    const todo = h.focus !== undefined
      ? (n ? ` Cross out the ringed tile${n > 1 ? 's' : ''}, then double-tap the glowing one.` : ' Double-tap it to reveal.')
      : n ? ` Cross out the ${n > 1 ? `${n} ringed tiles` : 'ringed tile'}.` : '';
    this.lastHintText = h.text + todo;
    this.showTip(title, this.lastHintText);
  }
  private lastHintText = '';

  /** A forced alien a Hint pointed at (-1 when none), so its glow can stay until it's revealed. */
  private hintFocus = -1;

  /** The player marked or cleared a tile while a Hint is up: tick off its rings; the card closes once all are done. */
  private hintProgress(cell: number, on: boolean) {
    if (!this.view.targets.size) { this.hideTip(); return; }
    if (on && this.view.targets.has(cell)) {
      this.view.targets.delete(cell);
      if (!this.view.targets.size && this.hintFocus < 0) window.setTimeout(() => { if (!this.view.targets.size) this.hideTip(); }, 600);
    }
  }

  private useAlien() {
    const st = this.state;
    const cell = alienHint(st);
    if (cell === null || !st.hintReveal(cell)) { this.wallet.refund('alien'); return; }
    this.tl += 'r';
    this.view.lightFrom = cell;
    this.view.clearGlow(cell);
    this.view.play('found', cell);
    this.view.play('point', cell);
    this.swatches.flash(st.board.colors[cell]);
    haptic('record'); sfx('found', st.foundCount);
    logEvent({ type: 'found', board: st.board.id, cell, at: Math.round(performance.now() - st.startedAt) });
    this.alienFound(cell);
    this.showTip('Reveal', this.isOff('btnEliminate') ? 'Found one!' : 'Found one! Tap Hint to clear around it.');
    if (st.complete) this.endTimer = window.setTimeout(() => this.finish(), Math.min(FOUND_MS, 700));
  }

  /** Shows a hint's explanation in the card over the how-to lines, until the player's next move or a tap on it. */
  private showTip(kicker: string, text: string) {
    $('tipKicker').textContent = kicker;
    $('tipText').textContent = text;
    const card = $('tipCard');
    card.hidden = true; void card.offsetWidth; card.hidden = false;
  }

  private hideTip() {
    $('tipCard').hidden = true;
    this.hintFocus = -1;
    if (this.view.targets.size) { this.view.setTargets([]); this.wake(); }
    if (this.view.reason.length || this.view.reasonWhere.length) { this.view.setReason([]); this.wake(); }
  }

  /** A short cheer when the player's own X's needed real logic. Never for cleanup or lucky guesses. */
  private affirm(cells: number[]) {
    // Lights out: praise would confirm things the player can't see yet.
    if (this.state.lit) return;
    const skill = trickyMarks(this.state, cells);
    const text = this.praise.pick(skill, performance.now());
    if (!text || !skill) return;
    this.showPraise(cells[cells.length - 1], text);
    haptic('select'); sfx('praise');
    logEvent({ type: 'praise', board: this.state.board.id, skill, cells: cells.length });
  }

  /**
   * Shows an affirmation in one of three looks (PRAISE_STYLE, or 'crystalien.praiseStyle' in localStorage for
   * comparing): 'glass' a dark glass chip with an ice-blue rim, 'spark' sparkles from the tile with glowing text,
   * 'alien' a tiny alien in a speech bubble.
   */
  private showPraise(cell: number, text: string) {
    let style: PraiseStyle = PRAISE_STYLE;
    try { const s = localStorage.getItem('crystalien.praiseStyle'); if (s === 'glass' || s === 'spark' || s === 'alien') style = s; } catch { /* default */ }
    // Above the grid, never over the tiles around the move it praises.
    const el = document.createElement('div');
    el.className = `float praise ${style}`;
    const span = document.createElement('span'); span.textContent = text; el.append(span);
    const slot = document.createElement('div'); slot.className = 'praise-slot'; slot.append(el);
    const title = document.querySelector('.board-title')!;
    title.querySelectorAll('.praise-slot').forEach((x) => x.remove());
    title.append(slot); title.classList.add('praising');
    window.setTimeout(() => { slot.remove(); if (!title.querySelector('.praise-slot')) title.classList.remove('praising'); }, 1750);
    if (style === 'spark') { this.view.play('sparkle', cell); this.wake(); }
    if (style === 'alien') {
      const c = document.createElement('canvas');
      const dpr = Math.min(3, window.devicePixelRatio || 1), size = 24;
      c.width = size * dpr; c.height = size * dpr; c.className = 'praise-alien';
      const g = c.getContext('2d')!;
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      drawAlien(g, size / 2, size * 0.95, size * 0.8, 1, 0, { smile: 1 });
      el.prepend(c);
    }
  }

  // ---- collection, goals, reminders ----

  /** An alien was found (by the player or a Reveal): counts toward its species and the goals. */
  private alienFound(cell: number, quiet = false) {
    // Now and then the alien is a rare shiny one: it keeps its sheen on the board and counts in the gallery.
    const shiny = Math.random() < SHINY_CHANCE;
    if (shiny) {
      this.view.shiny.add(cell);
      if (!quiet) { this.float(cell, `Shiny ${SPECIES[this.speciesIdx].name}!`, 'praise', 'shiny'); sfx('streak'); haptic('levelup'); }
      logEvent({ type: 'shiny', species: this.speciesIdx, board: this.state.board.id });
    }
    this.collection.add(this.speciesIdx, shiny);
    this.showGoalRewards(this.goals.record({ type: 'found' }), true);
  }

  // ---- challenge twists ----

  /** Crosses first: an X landed on an alien. It's refused, and it costs a miss. */
  private onRefused(cell: number) {
    const st = this.state;
    this.tl += 'x';
    this.view.play('miss', cell);
    this.float(cell, st.failed ? 'Alien here · out of misses' : 'Alien here!', 'miss');
    // The first refused X of an attempt says why, so it never reads as a bug.
    if (!st.failed && st.wrongMarks.size === 1) {
      this.showTip(CHALLENGES.crosses.name, 'That crystal hides an alien, so it can\'t take an X. Cross out the empty crystals around it; the aliens pop out at the end. Sure of one? Double-tap it.');
    }
    haptic('invalid'); sfx('miss');
    this.bump('misses');
    logEvent({ type: 'wrong-mark', board: st.board.id, cell, misses: st.missCount, twist: st.twist });
    if (st.failed) {
      logEvent({ type: 'fail', board: st.board.id, ms: Math.round(performance.now() - st.startedAt), found: st.foundCount });
      if (this.dailyLvl) this.daily.addTry(this.dailyLvl.daily.day); else if (!this.wkndLvl) this.streak.lose();
      this.endTimer = window.setTimeout(() => this.fail(), MISS_MS + 450);
    }
    this.syncHud(); this.wake();
  }

  /** Crosses first: once every empty crystal has its X, the aliens pop out one after another, then the finish. */
  private checkCrossesDone() {
    const st = this.state;
    if (!st.allCrossed) return;
    const cells = st.revealAll();
    this.hideTip();
    cells.forEach((cell, i) => window.setTimeout(() => {
      if (this.state !== st) return;
      this.tl += 'f';
      this.view.play('found', cell);
      this.swatches.flash(st.board.colors[cell]);
      haptic('record'); sfx('found', i + 1);
      this.alienFound(cell);
      this.syncHud(); this.wake();
    }, 180 * i));
    logEvent({ type: 'crosses-done', board: st.board.id, ms: Math.round(performance.now() - st.startedAt) });
    this.endTimer = window.setTimeout(() => this.finish(), 180 * cells.length + Math.min(FOUND_MS, 700));
  }

  // ---- planets ----

  /** The planet's sky behind the board, its board accent and its music. */
  private applyPlanet(p: number) {
    if (p === this.planetIdx) return;
    this.planetIdx = p;
    const pl = PLANETS[p];
    const app = $('app');
    app.style.setProperty('--sky', pl.sky);
    app.style.setProperty('--planet', pl.accent);
    this.view.setAccent(pl.accent);
    this.sky.set(pl);
    setMusicTheme(calmTheme(pl.music));
  }

  /** The arrival card for the planet of the level on screen, the first time the player lands there. */
  private maybeArrive() {
    // A replay of a level already reached has nothing new; a tester jumping ahead from the map still lands.
    if (this.onEvent || this.guideOn || (this.replaying && this.level.number <= maxLevel())) return;
    const p = this.planets.arrival(this.level.number);
    if (p === null) return;
    this.planets.markSeen(p);
    const pl = PLANETS[p];
    const { first, last } = planetRange(p);
    $('arriveKicker').textContent = `Planet ${p + 1} of ${PLANETS.length} · levels ${first}–${last}`;
    $('arriveName').textContent = pl.name;
    $('arriveText').textContent = pl.tagline;
    const card = $('arriveCard');
    card.style.setProperty('--planet', pl.accent);
    card.style.setProperty('--sky', pl.sky);
    // The five species who live here, as silhouettes until each is discovered.
    const have = unlockedCount(maxLevel());
    const firstSpecies = p * (LEVELS_PER_PLANET / 10);
    $('arriveAliens').replaceChildren(...Array.from({ length: LEVELS_PER_PLANET / 10 }, (_, i) => {
      const c = document.createElement('canvas');
      c.className = 'arrive-alien';
      this.paintAlien(c, 40, { smile: 1 }, 0.94, 0.8, firstSpecies + i, firstSpecies + i >= have ? '#3A4C63' : false);
      return c;
    }));
    this.paintPlanet($<HTMLCanvasElement>('arrivePlanet'), 120, p);
    $('arriveSheet').hidden = false;
    sfx('streak'); haptic('levelup');
    logEvent({ type: 'planet-arrive', planet: p, level: this.level.number });
  }

  /** A planet drawn in code: a lit sphere in its accent color with bands and a ring for some. */
  private paintPlanet(c: HTMLCanvasElement, size: number, p: number) {
    const dpr = Math.min(3, window.devicePixelRatio || 1);
    c.width = size * dpr; c.height = size * dpr;
    const g = c.getContext('2d')!;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, size, size);
    const pl = PLANETS[p], r = size * 0.3, cx = size / 2, cy = size / 2;
    const ring = p % 3 === 1;
    const drawRing = (front: boolean) => {
      g.save(); g.translate(cx, cy); g.rotate(-0.35);
      g.strokeStyle = pl.accent; g.globalAlpha = 0.75; g.lineWidth = size * 0.035;
      g.beginPath(); g.ellipse(0, 0, r * 1.65, r * 0.42, 0, front ? 0 : Math.PI, front ? Math.PI : Math.PI * 2); g.stroke();
      g.restore();
    };
    if (ring) drawRing(false);
    const body = g.createRadialGradient(cx - r * 0.4, cy - r * 0.45, r * 0.1, cx, cy, r * 1.05);
    body.addColorStop(0, '#FFFFFF'); body.addColorStop(0.25, pl.accent); body.addColorStop(1, pl.sky);
    g.fillStyle = body; g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.fill();
    g.save(); g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.clip();
    g.strokeStyle = 'rgba(255,255,255,0.18)'; g.lineWidth = r * 0.12;
    for (const k of [-0.45, 0.05, 0.5]) { g.beginPath(); g.ellipse(cx, cy + k * r, r * 1.2, r * 0.18, 0, 0, Math.PI * 2); g.stroke(); }
    g.restore();
    if (ring) drawRing(true);
    g.shadowColor = pl.accent; g.shadowBlur = size * 0.12;
  }

  /** A new day (or week): today's goals, and the D1/D7/D30 retention event. */
  private newDay() {
    const today = this.today();
    this.review.open(today);
    this.goals.roll(today, weekStart(today, dayDate(today).weekday), maxLevel());
    const n = visit(today);
    if (n !== null) logEvent({ type: 'app-day', day: n });
  }

  /** The finish panel's "new alien discovered" row, after clearing a boss for the first time. */
  private showUnlock(k: number | null) {
    $('finishUnlock').hidden = k === null;
    if (k === null) return;
    const sp = SPECIES[k];
    $('unlockKicker').textContent = 'New alien discovered';
    $('unlockName').textContent = sp.name;
    $('unlockNote').textContent = sp.blurb;
    this.paintAlien($<HTMLCanvasElement>('unlockAlien'), 52, { smile: 0 }, 0.92, 0.8, k);
    sfx('streak'); haptic('levelup');
    logEvent({ type: 'unlock', species: k, name: sp.name });
  }

  /** Everything waiting in Goals, added up. */
  private goalGift(): HintCounts {
    return this.goals.unclaimed.reduce((a, r) => ({ eliminate: a.eliminate + r.gift.eliminate, alien: a.alien + r.gift.alien }), { eliminate: 0, alien: 0 });
  }

  /** How many of today's goals were done when the results card last said so, so it only speaks up for a new one. */
  private goalsShown = { day: -1, done: 0 };

  /**
   * Goal rewards just earned. Mid-board a toast says so; the results card gets a Claim button right there, for any
   * reward still waiting (Chris, 2026-12-29: a player never found Goals, so her free Hints went unclaimed). A goal
   * finished on the way to the reward shows how close it is, with a way into Goals.
   */
  private showGoalRewards(rewards: GoalReward[], toast = false) {
    for (const r of rewards) logEvent({ type: 'goal', kind: r.kind });
    const said = rewards.map((r) => (r.kind === 'daily' ? "Today's goals done" : 'Weekly goal done')).join(' · ');
    if (toast) {
      if (rewards.length) { this.toast(`🎯 ${said}! ${rewardText(this.goalGift())} to claim`); this.syncHud(); }
      return;
    }
    const day = this.today(), done = this.goals.dailyDone;
    const fresh = done > (this.goalsShown.day === day ? this.goalsShown.done : 0);
    this.goalsShown = { day, done };
    const waiting = this.goals.unclaimed;
    const row = $('finishGoal'), btn = $('finishGoalBtn');
    row.hidden = !waiting.length && (!fresh || done >= 3);
    row.classList.toggle('ready', waiting.length > 0);
    btn.hidden = false;
    if (waiting.length) {
      const text = waiting.length > 1 ? rewardText(this.goalGift()) : waiting[0].kind === 'daily' ? 'Daily goals done!' : 'Weekly goal done!';
      $('finishGoalText').textContent = `🎯 ${text}`;
      btn.textContent = waiting.length > 1 ? 'CLAIM BOTH' : `CLAIM ${rewardText(this.goalGift()).toUpperCase()}`;
    } else {
      $('finishGoalText').textContent = `🎯 Goals ${done}/3 · free Hint`;
      btn.textContent = 'GOALS';
    }
    if (rewards.length) this.syncHud();
  }

  /** Claims from the results card, in place. */
  private claimOnCard() {
    const gift = this.collectGoals();
    $('finishGoalText').textContent = `✓ ${rewardText(gift)} added`;
    $('finishGoal').classList.remove('ready');
    $('finishGoalBtn').hidden = true;
    $('btnNext').focus({ preventScroll: true });
  }

  private syncHomeMeta() {
    const today = this.today();
    this.goals.roll(today, weekStart(today, dayDate(today).weekday), maxLevel());
    const done = this.goals.dailyDone;
    // The tile turns amber and says Claim only while a reward waits (Chris, 2026-12-08); until then it says what the goals are for.
    const ready = this.goals.unclaimed.length > 0;
    $('homeGoals').classList.toggle('ready', ready);
    $('homeGoalsCount').textContent = ready ? (this.goals.unclaimed.length > 1 ? 'Claim gifts' : `Claim ${rewardText(this.goalGift())}`) : done >= 3 ? '✓ 3/3' : `${done}/3 · free Hint`;
    $('homeGoals').setAttribute('aria-label', `Goals: ${done} of 3 done today${ready ? `. ${rewardText(this.goalGift())} ready to claim` : done >= 3 ? '' : '. All three give a free Hint'}`);
    $('homeAliensCount').textContent = `${unlockedCount(maxLevel())}/${SPECIES.length}`;
    $('homeMapStars').textContent = `★ ${this.stars.total()}`;
    this.paintAlien($<HTMLCanvasElement>('homeAliensIco'), 26, undefined, 0.92, 0.78, unlockedCount(maxLevel()) - 1);
  }

  private openGoals() {
    const today = this.today();
    this.goals.roll(today, weekStart(today, dayDate(today).weekday), maxLevel());
    const row = (g: GoalView) => {
      const el = document.createElement('div');
      el.className = `goal${g.done ? ' done' : ''}`;
      el.innerHTML = '<span class="goal-check" aria-hidden="true"></span><span class="goal-text"><b></b><span class="goal-bar"><i></i></span></span><small></small>';
      el.querySelector('b')!.textContent = g.def.text;
      (el.querySelector('.goal-bar i') as HTMLElement).style.width = `${Math.round((100 * g.progress) / g.def.target)}%`;
      el.querySelector('small')!.textContent = g.done ? 'Done' : `${g.progress}/${g.def.target}`;
      el.setAttribute('aria-label', `${g.def.text}: ${g.done ? 'done' : `${g.progress} of ${g.def.target}`}`);
      return el;
    };
    $('goalsToday').replaceChildren(...this.goals.today.map(row));
    $('goalsWeek').replaceChildren(row(this.goals.week));
    const done = this.goals.dailyDone;
    const label = (id: string, done: boolean, kind: 'daily' | 'weekly', gift: string) => {
      const el = $(id);
      const ready = this.goals.waiting(kind);
      el.classList.toggle('got', done && !ready);
      el.classList.toggle('ready', ready);
      el.textContent = ready ? `${gift} ready` : done ? `${gift} collected` : (kind === 'daily' ? `All 3: ${gift}` : gift);
    };
    label('goalsDayReward', done >= 3, 'daily', '+1 Hint');
    label('goalsWeekReward', this.goals.week.done, 'weekly', '+1 Reveal');
    const waiting = this.goals.unclaimed;
    $('goalsClaim').hidden = waiting.length === 0;
    $('goalsClaim').textContent = `CLAIM ${rewardText(this.goalGift()).toUpperCase()}`;
    logEvent({ type: 'goals-open', done });
    this.openSheet('goalsSheet');
  }

  /** Collects every waiting goal reward into the wallet and returns what it added up to. */
  private collectGoals(): HintCounts {
    const gift = this.goalGift();
    for (const r of this.goals.claim()) { this.wallet.grant(r.gift); logEvent({ type: 'goal-claim', kind: r.kind }); }
    sfx('streak'); haptic('levelup');
    this.syncHud();
    this.syncHomeMeta();
    return gift;
  }

  /** The Goals sheet's Claim button: collects, then refreshes the sheet. */
  private claimGoals() {
    if (!this.goals.unclaimed.length) return;
    this.collectGoals();
    this.openGoals();
  }

  private openGallery() {
    const have = unlockedCount(maxLevel());
    const cards = SPECIES.map((sp, k) => {
      const open = k < have;
      const el = document.createElement('div');
      el.className = `gal${open ? '' : ' locked'}`;
      el.innerHTML = '<canvas aria-hidden="true"></canvas><b></b><small></small>';
      el.querySelector('b')!.textContent = open ? sp.name : '???';
      const shiny = this.collection.shinyCount(k);
      el.querySelector('small')!.textContent = open ? `Found ${this.collection.count(k)}${shiny ? ` · ✦${shiny}` : ''}` : `Clear level ${k * 10}`;
      if (shiny && open) el.classList.add('shiny');
      el.setAttribute('aria-label', open ? `${sp.name}. ${sp.blurb} Found ${this.collection.count(k)}.` : `Undiscovered. Clear level ${k * 10} to discover it.`);
      if (open) el.title = sp.blurb;
      const c = el.querySelector('canvas')!;
      // A species with a shiny found shows off its shiny look.
      if (open && shiny) this.paintLook(c, 54, shinyLook(sp.look), { smile: 1 });
      else this.paintAlien(c, 54, k % 3 === 0 ? { smile: 1 } : undefined, 0.94, 0.8, k, !open);
      return el;
    });
    $('galleryGrid').replaceChildren(...cards);
    const vis = VISITORS.map((sp, v) => {
      const n = this.collection.visitorCount(v);
      const el = document.createElement('div');
      el.className = `gal visitor${n ? '' : ' locked'}`;
      el.innerHTML = '<canvas aria-hidden="true"></canvas><b></b><small></small>';
      el.querySelector('b')!.textContent = n ? sp.name : '???';
      el.querySelector('small')!.textContent = n ? 'Visitor' : 'A weekend';
      el.setAttribute('aria-label', n ? `${sp.name}, weekend visitor. ${sp.blurb}` : 'Weekend visitor not met yet.');
      if (n) el.title = sp.blurb;
      this.paintLook(el.querySelector('canvas')!, 54, sp.look, { smile: 1 }, !n);
      return el;
    });
    $('galleryVisitors').replaceChildren(...vis);
    $('galleryVisitorsCount').textContent = `${VISITORS.filter((_, v) => this.collection.visitorCount(v)).length}/${VISITORS.length}`;
    // The next discovery, using the existing rule: clearing each boss (every 10th level) discovers the next species.
    const next = nextUnlock(maxLevel());
    if (next) {
      const left = next.of - next.done;
      $('galleryNextText').textContent = `Clear boss level ${next.level}`;
      $('galleryNextSub').textContent = left === 0 ? 'Ready to discover' : `${next.done} of ${next.of} levels cleared · ${left} to go`;
      $('galleryNextBar').style.width = `${Math.round((100 * next.done) / next.of)}%`;
      this.paintAlien($<HTMLCanvasElement>('galleryNextIco'), 40, undefined, 0.94, 0.8, next.species, true);
      $('galleryNext').setAttribute('aria-label', `Next alien: clear boss level ${next.level}. ${next.done} of ${next.of} levels cleared.`);
    } else {
      $('galleryNextText').textContent = 'Every species discovered';
      $('galleryNextSub').textContent = 'You found them all!';
      $('galleryNextBar').style.width = '100%';
      this.paintAlien($<HTMLCanvasElement>('galleryNextIco'), 40, { smile: 1 }, 0.94, 0.8, SPECIES.length - 1);
    }
    const shinies = this.collection.shinyTotal;
    $('galleryNote').textContent = `${this.collection.total} aliens found · ${have} of ${SPECIES.length} species discovered${shinies ? ` · ✦ ${shinies} shiny` : ''}. Clear a boss to discover the next one. Now and then an alien comes out shiny.`;
    logEvent({ type: 'gallery-open', found: this.collection.total });
    this.openSheet('gallerySheet');
  }

  /** After the first Daily solve, offer the daily reminder once (never on launch). */
  private askReminders() {
    let asked = false;
    try { asked = localStorage.getItem('crystalien.remindAsked') === '1'; } catch { /* ignore */ }
    if (asked || setting('reminders') || $('finish').hidden) return;
    notifyPermission().then((p) => {
      if (p === 'unavailable' || p === 'denied') return;
      try { localStorage.setItem('crystalien.remindAsked', '1'); } catch { /* ignore */ }
      this.paintAlien($<HTMLCanvasElement>('remindAlien'), 64, { smile: 1 }, 0.92, 0.8);
      $('remindSheet').hidden = false;
    });
  }

  /** Turns the daily reminder on (asking iOS for permission if needed) or off. */
  private async toggleReminders(from: 'settings' | 'ask', want = !setting('reminders')) {
    let granted: boolean | undefined;
    if (want) {
      const p = await notifyPermission();
      granted = p === 'granted' || (p === 'prompt' && await requestNotify());
      if (!granted) {
        this.toast(p === 'unavailable' ? 'Reminders work in the iPhone app' : 'Allow notifications for Crystalien in iPhone Settings');
        logEvent({ type: 'reminders', on: false, granted: false, from });
        return;
      }
    }
    try { localStorage.setItem(SETTING_KEYS.reminders, want ? 'on' : 'off'); } catch { /* private mode */ }
    logEvent({ type: 'reminders', on: want, granted, from });
    if (want) this.toast("Reminder on. We'll nudge you once a day.");
    this.syncSettings();
    this.scheduleReminders();
  }

  /** Rebuilds the notification plan for today (opt-in only). */
  private scheduleReminders() {
    if (!setting('reminders')) { setReminders([]); return; }
    const today = this.today();
    setReminders(planReminders({
      now: new Date(), today, solvedToday: this.daily.solved(today), streak: this.daily.streak(today),
      endsTonight: this.daily.endsTonight(today), dailyNumber: (d) => dailyLevel(d).number,
    }));
  }

  // ---- level 1 guide ----

  /** While the guide is on, its two aliens can't be crossed out, so a stray tap or swipe never blocks a step. */
  private guardGuide() {
    this.state.guarded.clear();
    if (this.guideOn) for (const c of [RED_ALIEN, GREEN_ALIEN]) this.state.guarded.add(c);
  }

  /** The first touch on the board in the guide, once per launch: was it on the crystal the guide points at? */
  private guideTouch(e: PointerEvent) {
    if (!this.guideOn || this.guideTouched) return;
    this.guideTouched = true;
    const r = this.view.canvas.getBoundingClientRect();
    logEvent({ type: 'guide-touch', target: cellAtPoint(this.view.geom, e.clientX - r.left, e.clientY - r.top) === RED_ALIEN });
  }

  /** Moves the guide on when the player has done what the stage asks, and keeps the stage's highlights current. */
  private syncGuide() {
    const st = this.state;
    const hint = $('boardHint');
    hint.classList.remove('after', 'boss');
    hint.classList.add('guide');
    if (st.over) { this.view.clearGuide(); this.view.setFocus([]); return; }
    const next = guideStage(st, this.guideStage);
    if (next !== this.guideStage || hint.textContent !== GUIDE_TEXT[next]) this.enterGuide(next);
    // Rings stay on only the squares still to cross out.
    if (['row', 'col', 'touch', 'greenClear'].includes(this.guideStage)) this.view.setGuideCells(stageTodo(this.guideStage, st));
  }

  private enterGuide(stage: GuideStage) {
    const st = this.state, v = this.view;
    const changed = stage !== this.guideStage;
    this.guideStage = stage;
    this.stopGuideTimers();
    this.hideTip();
    this.hideNudge();
    $('btnShowMe').classList.remove('nudged');
    const hint = $('boardHint');
    hint.textContent = GUIDE_TEXT[stage];
    hint.classList.remove('flash'); void hint.offsetWidth; hint.classList.add('flash');
    if (changed) logEvent({ type: 'guide', stage, found: st.foundCount, misses: st.missCount });
    v.clearGuide();
    v.setFocus([]);
    // Every marking step rings exactly the squares its line talks about, and nothing else.
    const rings = (fromMs = 0) => {
      const show = () => { if (this.guideStage === stage) { v.setGuideCells(stageTodo(stage, this.state)); if (stage === 'touch') v.setGuideSpokes(RED_ALIEN, stageTodo('touch', this.state)); this.wake(); } };
      if (fromMs) this.guideTimers.push(window.setTimeout(show, fromMs)); else show();
    };
    switch (stage) {
      case 'red':
        v.setGuidePulse(RED_ALIEN);
        break;
      case 'row':
        // Let Red's alien pop out first, then ring the row and show the swipe once with a ghost finger.
        rings(st.found.has(RED_ALIEN) && st.marks.every((m) => !m) ? AFTER_FOUND_MS : 0);
        this.guideTimers.push(window.setTimeout(() => this.ghostFor('row'), AFTER_FOUND_MS + 250));
        break;
      case 'col': case 'touch': case 'greenClear':
        rings();
        break;
      case 'green':
        // Give the player a chance to spot it: the green swatch winks, and the crystal pulses only if they pause.
        this.swatches.flash(st.board.colors[GREEN_ALIEN]);
        break;
      case 'free':
        break;
    }
    this.guideIdle();
    this.wake();
  }

  /** The ghost finger demonstrating a row or column swipe. */
  private ghostFor(stage: 'row' | 'col') {
    if (this.guideStage !== stage) return;
    const n = this.state.n;
    const cells = [...(stage === 'row' ? rowCells(RED_ALIEN, n) : colCells(RED_ALIEN, n)), RED_ALIEN].sort((a, b) => a - b);
    this.view.playGhostSwipe(cells);
    this.wake();
  }

  /** Restarts the guide's pause clock: a nudge toward Show me, or Green's pulse, after the player pauses. */
  private guideIdle() {
    window.clearTimeout(this.guideIdleTimer);
    if (!this.guideOn) return;
    if (this.guideStage === 'free') this.hideNudge();
    const ms = this.guideStage === 'green' ? GREEN_PAUSE_MS : this.guideStage === 'free' ? FREE_NUDGE_MS : STEP_PAUSE_MS;
    this.guideIdleTimer = window.setTimeout(() => this.guideHelpNow(), ms);
  }

  /** The player paused or missed: point at Green, or nudge toward the free Show me. */
  private guideHelpNow() {
    const st = this.state;
    if (!this.guideOn || st.over || document.hidden || !$('home').hidden || !$('tipCard').hidden) return;
    if (this.guideStage === 'green') { this.view.setGuidePulse(GREEN_ALIEN); this.wake(); return; }
    $('btnShowMe').classList.add('nudged');
    if (this.guideStage !== 'free' || eliminateHint(st) === null) return;
    $('nudgeText').textContent = 'Stuck? Show me points out what to look at next. It\'s free.';
    const act = $('nudgeAct');
    act.textContent = 'Show me';
    act.classList.remove('ad');
    $('nudge').setAttribute('aria-label', 'Stuck? Tap Show me, free, to see what to look at next.');
    $('howto').hidden = true;
    $('nudge').hidden = false;
  }

  /** Show me (free while the guide is on): points out the next action for the step on show. */
  private showMe() {
    const st = this.state;
    if (!this.guideOn || st.over) return;
    this.gestures.flush();
    this.hideNudge();
    $('btnShowMe').classList.remove('nudged');
    const stage = this.guideStage, v = this.view, now = performance.now();
    logEvent({ type: 'guide-tip', found: st.foundCount });
    if (stage === 'free') { this.useEliminate(true); this.syncHud(); this.wake(); return; }
    switch (stage) {
      case 'red': v.guidePulse = -1; v.setGuidePulse(RED_ALIEN, now); break;
      case 'row': case 'col': this.ghostFor(stage); break;
      case 'touch': v.setGuideCells([], now); v.setGuideCells(stageTodo('touch', st), now); v.guideSpokes = -1; v.setGuideSpokes(RED_ALIEN, stageTodo('touch', st), now); break;
      case 'green': v.setGuidePulse(GREEN_ALIEN, now); break;
      case 'greenClear': v.setGuideCells([], now); v.setGuideCells(stageTodo('greenClear', st), now); break;
    }
    sfx('hint');
    this.showTip('Show me', SHOW_ME_TEXT[stage]);
    this.wake();
  }

  private stopGuideTimers() {
    for (const t of this.guideTimers) window.clearTimeout(t);
    this.guideTimers = [];
    window.clearTimeout(this.guideIdleTimer);
  }

  /** Skip guide: the regular board from here on, now and on every replay. */
  private skipGuide() {
    logEvent({ type: 'guide-skip', stage: this.guideStage });
    setGuideDone();
    this.guideOn = false;
    this.guardGuide();
    this.hideTip();
    this.stopGuideTimers();
    this.hideNudge();
    this.view.clearGuide();
    this.view.setFocus([]);
    this.step = 0;
    $('boardHint').textContent = '';
    this.syncHud(); this.wake();
  }

  /** Show guide (level 1 replays): the walkthrough again, on a fresh board if this one is under way. */
  private reopenGuide() {
    const st = this.state;
    const fresh = !this.movedThisAttempt && st.foundCount === 0 && st.missCount === 0 && !st.over;
    logEvent({ type: 'guide-open', restarted: !fresh });
    if (fresh) {
      this.guideOn = true;
      this.guardGuide();
      this.guideStage = 'red';
        $('boardHint').textContent = '';
      this.syncHud(); this.wake();
      return;
    }
    // Same rules as a restart (after a miss it ends the streak), then the guide on the new board.
    const restart = () => { this.guideForced = true; this.restartBoard(); };
    if (this.canSaveStreak()) this.guardStreak('leave', restart);
    else if (st.missCount > 0 && !st.over && !st.complete && this.streak.count > 0) {
      this.askStreak(this.streak.count, 'You already have a miss, so starting this level over with the guide ends your streak.', 'Start over and lose streak', false, restart);
    } else restart();
  }

  /** A fresh attempt on this board (the guide's Show guide). A restart after a miss ends the streak, as a loss would. */
  private restartBoard() {
    const st = this.state;
    if (this.onEvent) {
      // A restart after a miss counts as a try on the Daily's result.
      if (this.dailyLvl && st.missCount > 0 && !st.complete) this.daily.addTry(this.dailyLvl.daily.day);
      logEvent({ type: 'restart', board: st.board.id, found: st.foundCount });
      this.reload();
      return;
    }
    // A restart after a miss counts as a loss (so it can't dodge one); before any miss it's free.
    const lost = st.missCount > 0 && !st.complete && this.streak.count > 0 ? this.streak.count : 0;
    logEvent({ type: 'restart', board: st.board.id, found: st.foundCount, streakLost: lost });
    if (st.missCount > 0 && !st.complete) { this.streak.lose(); this.streak.settle(); }
    this.load(this.index, this.replaying);
    if (lost) this.toast(`Streak of ${lost} ended`);
  }

  /** Settings > Reset progress: back to level 1 as a new player. Hints, purchases and settings stay. */
  private resetProgress() {
    for (const k of PROGRESS_KEYS) { try { localStorage.removeItem(k); } catch { /* blocked */ } }
    logEvent({ type: 'setting', key: 'progress', on: false });
    location.reload();
  }

  // ---- idle nudge ----

  /** The player did something: hide any nudge and start the idle clock again. */
  private activity() {
    this.hideNudge();
    window.clearTimeout(this.idleNudgeTimer);
    this.idleNudgeTimer = window.setTimeout(() => this.nudge(), idleNudgeMs(this.state.n));
    if (this.guideOn) this.guideIdle();
  }

  /**
   * After a stretch with no touches, a small alien above the Hint button suggests it. Once per idle stretch, and
   * never before the first move of an attempt, while a hint card, sheet or end card is up, or in the background.
   */
  private nudge() {
    if (this.guideOn) return; // the guide offers its own free nudge instead
    if (this.isOff('btnEliminate')) return; // No crosses has no Hint
    const st = this.state;
    const blocked = st.over || !this.movedThisAttempt || this.nudgedThisAttempt || document.hidden || !$('tipCard').hidden
      || !$('adSheet').hidden || !$('dailySheet').hidden || !$('playtest').hidden || !$('finish').hidden || !$('home').hidden || $('controls').hidden
      || eliminateHint(st) === null;
    if (blocked) return;
    // Once per attempt (Chris, 2026-12-07). It takes the tip line's place below the grid and says up front whether a
    // tap spends a Hint or plays a video.
    const n = this.wallet.count('eliminate');
    const free = n <= 0 && this.goalGift().eliminate > 0; // a goal reward is waiting
    if (n <= 0 && !free && !this.ads.ready()) return; // nothing to offer but the Shop, and the reminder isn't a sales pitch
    this.nudgedThisAttempt = true;
    const act = $('nudgeAct');
    act.textContent = n > 0 ? `Use a Hint · ${n} left` : free ? 'Use a free Hint' : '▶ Video for a Hint';
    act.classList.toggle('ad', n <= 0 && !free);
    $('nudgeText').textContent = 'Stuck? A hint can show you what to look for next.';
    $('nudge').setAttribute('aria-label', `Stuck? A hint can show you what to look for next. ${n > 0 ? `Tap to use a Hint, ${n} left.` : free ? 'Tap to use the free Hint from your goals.' : 'Tap to watch a short video for a Hint.'}`);
    $('howto').hidden = true;
    $('nudge').hidden = false;
    $('btnEliminate').classList.add('nudged');
    logEvent({ type: 'hint-nudge', board: st.board.id, found: st.foundCount });
  }

  /** Dismiss the Stuck reminder and bring back the controls line under the grid. */
  private hideNudge() {
    if ($('nudge').hidden) return;
    $('nudge').hidden = true;
    if ($('finish').hidden) $('howto').hidden = false;
    $('btnEliminate').classList.remove('nudged');
  }

  /** Out of a hint type with no ads: point to the Shop and the Daily's free Hint. */
  private offerShop(kind: HintKind) {
    const name = kind === 'eliminate' ? 'Hint' : 'Reveal';
    logEvent({ type: 'hint-shop-offer', board: this.state.board.id, kind });
    $('adKicker').textContent = `Out of ${name}s`;
    $('adTitle').textContent = ADS_ENABLED && hasAds() ? `No video right now. Get more ${name}s?` : `Get more ${name}s?`;
    $('adNote').textContent = kind === 'eliminate'
      ? 'A Hint shows the next logical step and explains why. Get more in the Shop, or solve the Daily Puzzle for a free one.'
      : 'A Reveal uncovers one alien for you, with no risk of a miss. Get more in the Shop, or from Daily Puzzle gifts.';
    $('adPlay').hidden = true;
    $('adWatch').hidden = true;
    $('adCancel').hidden = false;
    $('adShop').hidden = !hasStore();
    $('adShop').className = 'btn btn-primary';
    $('adSheet').hidden = false;
    $('adCancel').onclick = () => { $('adCancel').onclick = null; $('adSheet').hidden = true; };
  }

  /** Asks whether to watch a rewarded video for this hint type. Resolves true once the reward is earned. */
  private offerAd(kind: HintKind): Promise<boolean> {
    const name = kind === 'eliminate' ? 'Hint' : 'Reveal';
    $('adKicker').textContent = `Out of ${name}s`;
    const got = HINTS_PER_AD[kind];
    $('adTitle').textContent = `Watch a short video for ${got} ${name}?`;
    $('adNote').textContent = kind === 'eliminate'
      ? 'A Hint shows the next logical step and explains why. You make the move. It\'s used as soon as the video ends.'
      : 'A Reveal uncovers one alien for you, with no risk of a miss. It\'s used as soon as the video ends.';
    $('adPlay').hidden = true;
    $('adWatch').hidden = false; $('adCancel').hidden = false;
    $('adShop').hidden = !hasStore();
    $('adShop').className = 'btn btn-secondary btn-small';
    $('adSheet').hidden = false;
    return new Promise((resolve) => {
      const done = (v: boolean) => { $('adWatch').onclick = null; $('adCancel').onclick = null; $('adSheet').hidden = true; resolve(v); };
      $('adCancel').onclick = () => done(false);
      $('adWatch').onclick = () => { this.wallet.earn(kind).then(done, () => done(false)); };
    });
  }

  /** Plays a rewarded video straight away (the player already chose to watch). Resolves true once it's earned. */
  private playAd(placement: AdPlacement, text: { kicker: string; note: string }): Promise<boolean> {
    $('adKicker').textContent = text.kicker;
    $('adNote').textContent = text.note;
    $('adSheet').hidden = false;
    const done = (v: boolean) => { $('adSheet').hidden = true; return v; };
    return this.ads.show(placement).then(done, () => done(false));
  }

  /** Stub "ad": a two-second placeholder with a progress bar, standing in for a rewarded video. */
  private playAdPlaceholder(_placement: AdPlacement): Promise<boolean> {
    $('adShop').hidden = true;
    $('adWatch').hidden = true; $('adCancel').hidden = true;
    $('adPlay').hidden = false;
    $('adTitle').textContent = 'Video playing';
    const bar = $('adBar');
    bar.style.transition = 'none'; bar.style.width = '0';
    void bar.offsetWidth;
    bar.style.transition = 'width 2000ms linear'; bar.style.width = '100%';
    return new Promise((resolve) => window.setTimeout(() => resolve(true), 2050));
  }

  private paintAlienIcon() {
    this.paintAlien($<HTMLCanvasElement>('nudgeAlien'), 28, { smile: 1 }, 0.95, 0.8);
    this.paintAlien($<HTMLCanvasElement>('icoAlien'), 26);
  }

  private paintAlien(c: HTMLCanvasElement, size: number, mood?: { smile: number }, base = 0.92, scale = 0.78, species = 0, silhouette: boolean | string = false) {
    const dpr = Math.min(3, window.devicePixelRatio || 1);
    c.width = size * dpr; c.height = size * dpr;
    const g = c.getContext('2d')!;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    drawAlien(g, size / 2, size * base, size * scale, 1, 0, { ...mood, species: SPECIES[species]?.look });
    if (silhouette) {
      // Undiscovered: a dark shape with a faint rim, so the gallery hints at what's coming.
      g.globalCompositeOperation = 'source-atop';
      g.fillStyle = typeof silhouette === 'string' ? silhouette : '#1B2233'; g.fillRect(0, 0, size, size);
      g.globalCompositeOperation = 'source-over';
    }
  }

  // ---- Daily Puzzle ----

  private today() { return dayNumber(new Date()); }

  /** The Daily Puzzle button on the main menu: a dot and "Today's puzzle is ready" until today's Daily is solved,
   *  then "Completed today" with the daily streak. (The header has no Daily button any more: Chris, 2026-12-08.) */
  private syncDailyBtn() {
    const today = this.today();
    this.daily.check(today);
    const n = this.daily.streak(today);
    const done = this.daily.solved(today);
    $('dailyDot').hidden = done;
    $('homeDailyNote').innerHTML = done
      ? `<span class="done">✓ Completed today</span>${n >= 1 ? ` · <span class="streak">${n}-day streak</span>` : ''}`
      : '<span class="ready">Today\'s puzzle is ready</span>';
    $('homeDaily').setAttribute('aria-label', `Daily puzzle${done ? `, completed today${n ? `. ${n}-day streak` : ''}` : ", today's puzzle is ready"}`);
  }

  /** Once a day, on launch, past the first lessons: open the Daily sheet if today's puzzle is waiting. */
  private promptDaily() {
    const today = this.today();
    let last = NaN;
    try { last = Number(localStorage.getItem('crystalien.dailyPrompt')); } catch { /* ignore */ }
    if (last === today || this.daily.solved(today) || this.index < 3) return;
    try { localStorage.setItem('crystalien.dailyPrompt', String(today)); } catch { /* ignore */ }
    this.openDaily();
  }

  private openDaily() {
    this.gestures.flush();
    const today = this.today();
    const t = dayDate(today);
    this.calMonth = { y: t.y, m: t.m };
    this.renderDaily();
    $('dailySheet').hidden = false;
    logEvent({ type: 'daily-open', day: today, solved: this.daily.solved(today) });
  }

  private renderDaily() {
    const today = this.today();
    const clockOk = this.daily.check(today);
    const lvl = dailyLevel(today);
    const res = this.daily.result(today);
    const streak = this.daily.streak(today);
    $('dailyTitle').textContent = `Daily #${lvl.number}`;
    $('dailySub').textContent = `${weekdayName(today)}, ${shortDate(today)} · ${lvl.n}×${lvl.n} ${lvl.daily.label}`;
    $('dailyResult').hidden = !res;
    $('dailyAgain').hidden = !res;
    const play = $<HTMLButtonElement>('dailyPlay');
    if (res) {
      $('dailyTl').textContent = [...res.tl].map((c) => ({ f: '👽', x: '❌', h: '💡', r: '🔮' } as Record<string, string>)[c] ?? '').join('');
      $('dailyStats').textContent = `Solved in ${formatTime(res.ms)} · ${res.misses ? `${res.misses} miss${res.misses > 1 ? 'es' : ''}` : 'no misses'}`;
      play.textContent = 'SHARE RESULT';
      play.onclick = () => this.shareDaily(today);
    } else {
      play.textContent = this.dailyLvl?.daily.day === today && !this.state.over ? 'BACK TO TODAY\'S PUZZLE' : 'PLAY TODAY\'S PUZZLE';
      play.onclick = null;
    }
    const nextGift = giftFor(streak + 1);
    const now = new Date();
    const mins = Math.max(1, Math.round((new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1).getTime() - now.getTime()) / 60000));
    const left = mins >= 60 ? `${Math.floor(mins / 60)}h ${mins % 60}m` : `${mins}m`;
    $('dailySay').textContent = !clockOk
      ? 'Your device date looks earlier than your last visit, so today won\'t count toward your streak.'
      : res ? `Nice solve! A new puzzle lands in ${left}. Come back to keep your streak.`
      : streak && this.daily.frozenDays(today)[0] === today - 1 ? `Your streak freeze saved your ${streak}-day streak yesterday! Solve today to keep it going.`
      : streak ? `Keep your ${streak}-day streak going! Solve today's puzzle for ${giftText(nextGift)}.`
      : `A new puzzle every day, the same for every player. Solve it for ${giftText(nextGift)}.`;
    $('dailyStreakNum').textContent = String(streak);
    const fz = $('dailyFreeze');
    fz.hidden = streak === 0;
    const ready = this.daily.freezeReady(today);
    fz.textContent = ready ? '❄ Freeze ready' : '❄ Freeze used';
    fz.classList.toggle('used', !ready);
    fz.title = ready ? 'Miss a day and your streak is safe. One freeze a week.' : 'Your streak freeze covered a missed day. A new one is ready a week later.';
    $('dailyBest').textContent = `Best ${Math.max(this.daily.best, streak)}`;
    $('dailyStreakNum').parentElement!.classList.toggle('on', streak > 0);
    this.renderCalendar(today);
    this.renderGifts(streak, !!res);
  }

  private shiftMonth(d: number) {
    let { y, m } = this.calMonth;
    m += d; if (m < 1) { m = 12; y--; } if (m > 12) { m = 1; y++; }
    const t = dayDate(this.today());
    if (y * 12 + m > t.y * 12 + t.m || y * 12 + m < DAILY_EPOCH.y * 12 + DAILY_EPOCH.m) return;
    this.calMonth = { y, m };
    this.renderCalendar(this.today());
  }

  /** A month of days: solved days hold a crystal, today has a ring, days before Daily #1 and future days are faint. */
  private renderCalendar(today: number) {
    const { y, m } = this.calMonth;
    $('calMonth').textContent = `${monthName(m)} ${y}`;
    const first = dayOf(y, m, 1);
    const days = new Date(Date.UTC(y, m, 0)).getUTCDate();
    const lead = dayDate(first).weekday;
    const frozen = new Set(this.daily.frozenDays(today));
    const cells: HTMLElement[] = [];
    for (let i = 0; i < lead; i++) cells.push(document.createElement('span'));
    for (let d = 1; d <= days; d++) {
      const day = first + d - 1;
      const el = document.createElement('span');
      el.className = 'cal-day';
      el.textContent = String(d);
      const solved = this.daily.solved(day);
      if (solved) el.classList.add('solved');
      if (frozen.has(day)) el.classList.add('frozen');
      if (day === today) el.classList.add('today');
      if (day > today || day < 0) el.classList.add('off');
      else if (!solved && day < today) el.classList.add('missed');
      // Streak links: a solved day next to another solved day.
      if (solved && this.daily.solved(day - 1) && dayDate(day).weekday !== 0) el.classList.add('link');
      el.setAttribute('aria-label', `${shortDate(day)}${solved ? ', solved' : ''}${day === today ? ', today' : ''}`);
      cells.push(el);
    }
    $('calDays').replaceChildren(...cells);
    const t = dayDate(today);
    $<HTMLButtonElement>('calNext').disabled = y * 12 + m >= t.y * 12 + t.m;
    $<HTMLButtonElement>('calPrev').disabled = y * 12 + m <= DAILY_EPOCH.y * 12 + DAILY_EPOCH.m;
  }

  /** The gift ladder: today's gift, then the next two bigger ones, with how many solves away each is. */
  private renderGifts(streak: number, solvedToday: boolean) {
    // The streak day today's solve makes (or made), then the next two days with a bigger gift.
    const todayDay = solvedToday ? streak : streak + 1;
    const big1 = nextBigGift(todayDay);
    const big2 = nextBigGift(big1);
    const away = (d: number) => { const n = d - todayDay; return n === 1 ? 'Tomorrow' : `In ${n} days`; };
    const rows: [string, HintCounts, string, boolean][] = [
      ['Today', giftFor(todayDay), solvedToday ? 'Collected' : 'Solve to collect', solvedToday],
      [`Day ${big1}`, giftFor(big1), away(big1), false],
      [`Day ${big2}`, giftFor(big2), away(big2), false],
    ];
    $('giftLadder').replaceChildren(...rows.map(([when, g, note, got]) => {
      const el = document.createElement('div');
      el.className = `gift${got ? ' got' : ''}${g.alien ? ' big' : ''}`;
      el.innerHTML = '<span class="gift-when"></span><span class="gift-what"></span><small></small>';
      el.children[0].textContent = when;
      el.children[1].replaceChildren(...giftChips(g));
      el.children[2].textContent = note;
      return el;
    }));
  }

  private playDaily() {
    const today = this.today();
    $('dailySheet').hidden = true;
    this.closeHome();
    // Already on today's Daily and still playing it: just close the sheet.
    if (this.dailyLvl?.daily.day === today && !this.state.over && !this.state.complete) return;
    this.dailyLvl = dailyLevel(today);
    this.start();
    logEvent({ type: 'daily-start', day: today, board: this.dailyLvl.id });
  }

  private finishDaily(ms: number) {
    const st = this.state;
    const lvl = this.dailyLvl!;
    const day = lvl.daily.day;
    const fresh = this.daily.solve(day, {
      ms, misses: st.missCount, tl: this.tl,
      hints: [...this.tl].filter((c) => c === 'h').length, reveals: [...this.tl].filter((c) => c === 'r').length,
    });
    if (fresh) this.wallet.grant(fresh.gift);
    const rewards = [...this.goals.record({ type: 'clear', misses: st.missCount, hints: st.hintsUsed, n: st.n }), ...(fresh ? this.goals.record({ type: 'daily' }) : [])];
    this.scheduleReminders();
    const res = this.daily.result(day);
    logEvent({ type: 'daily-solve', day, ms, misses: st.missCount, counted: !!fresh, streak: res?.streak ?? 0 });
    this.endTimer = window.setTimeout(() => {
      $('finishKicker').textContent = `Daily #${lvl.number} · all ${st.n} found`;
      $('finishTitle').textContent = 'Daily solved!';
      const miss = st.missCount === 0 ? 'no misses' : st.missCount === 1 ? '1 miss' : `${st.missCount} misses`;
      $('finishStats').textContent = `${st.n}×${st.n} ${lvl.daily.label} · ${formatTime(ms)} · ${miss}`;
      $('finishStreak').hidden = true;
      $('finishNext').hidden = true;
      $('finishGift').hidden = !fresh;
      $('finishDailyNote').hidden = !!fresh;
      if (fresh) {
        submitScore(LEADERBOARDS.dailyStreak, fresh.streak);
        $('finishDailyStreak').textContent = fresh.streak > 1 ? `${fresh.streak}-day streak!` : 'Day 1 of your streak';
        $('finishGiftChips').replaceChildren(...giftChips(fresh.gift, true));
        if (fresh.gift.alien) haptic('levelup');
      } else {
        $('finishDailyNote').textContent = res ? 'Already solved today. Your first solve is the one that counts.' : 'Your device date looks changed, so this solve doesn\'t count.';
      }
      $('btnShare').hidden = !res;
      $('finishStars').hidden = true;
      this.showUnlock(null);
      this.showGoalRewards(rewards);
      // After the first Daily solve: the moment to offer a daily reminder (once).
      if (fresh) window.setTimeout(() => this.askReminders(), 1600);
      $('btnNext').textContent = `BACK TO LEVEL ${LEVELS[this.index].number}`;
      $('btnNext').className = 'btn btn-secondary';
      $('btnReplay').hidden = true;
      this.syncHud();
      this.syncDailyBtn();
      this.showResults(true);
    }, RESULTS_DELAY_MS);
  }

  /**
   * The finish card's stars: ★ cleared, ★ no misses, ★ under par. They show THIS run (Chris, 2026-12-16: a run with
   * 2 misses lit "No misses" because the card showed the level's best). A star kept from an earlier run shows faded,
   * marked "earlier"; newly earned ones pop.
   */
  private showStars(level: number, gained: string[], run: StarResult, challengeWon = false) {
    const s = this.stars.get(level);
    const row = $('finishStars');
    row.hidden = !s;
    if (!s) return;
    const lvl = LEVELS[level - 1];
    const parAt = parMs(lvl.n, lvl.grade);
    const par = formatTime(parAt);
    const now = { clear: true, clean: run.misses === 0, fast: run.ms <= parAt };
    const items: [boolean, boolean, string, string][] = [
      [now.clear, s.clear, 'clear', 'Cleared'], [now.clean, s.clean, 'clean', 'No misses'], [now.fast, s.fast, 'fast', `Under ${par}`],
    ];
    // Challenge levels (601+): a fourth, bonus star for taking the challenge.
    if (lvl.challenge) items.push([challengeWon, !!s.challenge, 'challenge', 'Challenge']);
    row.replaceChildren(...items.map(([on, best, k, label]) => {
      const el = document.createElement('span');
      el.className = `star${on ? ' on' : best ? ' kept' : ''}${gained.includes(k) ? ' new' : ''}${k === 'challenge' ? ' bonus' : ''}`;
      el.innerHTML = '<i aria-hidden="true">★</i><small></small>';
      el.querySelector('small')!.textContent = label;
      if (!on && best) { const e = document.createElement('em'); e.textContent = 'earlier'; el.append(e); }
      return el;
    }));
    const said = (on: boolean, best: boolean) => (on ? 'earned' : best ? 'not this time, earned earlier' : 'not yet');
    row.setAttribute('aria-label', `${items.filter(([, best]) => best).length} of ${items.length} stars: ${items.map(([on, best, , l]) => `${l} ${said(on, best)}`).join(', ')}`);
  }

  /** A challenge level was won: adds what it pays (first win: a Hint; the planet's last one: a Reveal too). */
  private payChallenge(hadStar: boolean): ChallengePay {
    const { id, number, challenge } = LEVELS[this.index];
    const planet = planetForLevel(number);
    const { first, last } = planetRange(planet);
    const planetDone = this.stars.bonus(first, last) >= LEVELS.slice(first - 1, last).filter((l) => l.challenge).length;
    const pay = this.challenges.win({ level: number, twist: challenge!, planet, hadStar, planetDone });
    if (pay.hint) this.wallet.grant(CHALLENGE_HINT);
    if (pay.reveal) this.wallet.grant(PLANET_REVEAL);
    if (pay.hint || pay.reveal) logEvent({ type: 'challenge-pay', board: id, ...pay });
    return pay;
  }

  /** The finish card's reward row for a challenge that paid. */
  private showChallengePay(pay: ChallengePay | null) {
    $('finishGift').hidden = !pay?.hint && !pay?.reveal;
    if (!pay || $('finishGift').hidden) return;
    $('finishDailyStreak').textContent = pay.reveal ? `Every ${PLANETS[planetForLevel(LEVELS[this.index].number)].name} challenge won!` : 'Challenge won!';
    $('finishGiftChips').replaceChildren(...giftChips({ eliminate: pay.hint ? CHALLENGE_HINT.eliminate : 0, alien: pay.reveal ? PLANET_REVEAL.alien : 0 }, true));
    if (pay.reveal) haptic('levelup');
  }

  private finishWeekend(ms: number) {
    const st = this.state;
    const lvl = this.wkndLvl!;
    const { sat, slot } = lvl.weekend;
    const arrives = this.weekend.clear(sat, slot);
    const v = visitorFor(sat);
    if (arrives) this.collection.addVisitor(v);
    const rewards = this.goals.record({ type: 'clear', misses: st.missCount, hints: st.hintsUsed, n: st.n });
    logEvent({ type: 'weekend-clear', sat, slot, ms, misses: st.missCount, set: this.weekend.count(sat), visitor: arrives ? v : -1 });
    this.endTimer = window.setTimeout(() => {
      $('finishKicker').textContent = `Weekend set · ${this.weekend.count(sat)} of 3 cleared`;
      $('finishTitle').textContent = arrives ? 'Weekend set cleared!' : 'Weekend board cleared';
      const miss = st.missCount === 0 ? 'no misses' : st.missCount === 1 ? '1 miss' : `${st.missCount} misses`;
      $('finishStats').textContent = `${lvl.name} · ${st.n}×${st.n} · ${formatTime(ms)} · ${miss}`;
      $('finishStreak').hidden = true; $('finishNext').hidden = true; $('finishGift').hidden = true;
      $('finishDailyNote').hidden = true; $('btnShare').hidden = true; $('finishStars').hidden = true;
      $('btnReplay').hidden = true;
      if (arrives) {
        // The visitor arrives: the discovery row, in the visitor's look.
        const sp = VISITORS[v];
        $('finishUnlock').hidden = false;
        $('unlockKicker').textContent = 'A visitor came to stay';
        $('unlockName').textContent = sp.name;
        $('unlockNote').textContent = sp.blurb;
        this.paintLook($<HTMLCanvasElement>('unlockAlien'), 52, sp.look, { smile: 0 });
        sfx('streak'); haptic('levelup');
      } else this.showUnlock(null);
      this.showGoalRewards(rewards);
      const left = [0, 1, 2].find((k) => !this.weekend.cleared(sat, k));
      if (left !== undefined) {
        $('btnNext').textContent = `NEXT: ${weekendSlots(sat)[left].title.toUpperCase()}`;
        $('btnNext').className = 'btn btn-primary';
        this.nextAction = () => this.playWeekend(left);
      } else {
        $('btnNext').textContent = `BACK TO LEVEL ${LEVELS[this.index].number}`;
        $('btnNext').className = 'btn btn-secondary';
        this.nextAction = () => this.load(this.frontier());
      }
      this.syncHud();
      this.showResults(true);
    }, RESULTS_DELAY_MS);
  }

  // ---- weekend set ----

  /** The weekend button on the main menu: only on Saturdays and Sundays, with how many boards are cleared. */
  private syncWeekendBtn() {
    const sat = weekendOf(this.today());
    const on = sat !== null && maxLevel() >= 10;
    $('homeWeekend').hidden = !on;
    $('homeWeekendNote').hidden = !on;
    if (sat === null || !on) return;
    const n = this.weekend.count(sat);
    const came = this.weekend.visitorCame(sat);
    $('homeWeekendNote').hidden = false;
    $('homeWeekendNote').textContent = came ? `✓ ${VISITORS[visitorFor(sat)].name} came to stay` : `${n} of 3 cleared · a visitor is waiting`;
    $('homeWeekendDot').hidden = n > 0;
  }

  private openWeekend() {
    this.gestures.flush();
    const today = this.today();
    const sat = weekendOf(today);
    if (sat === null) { this.toast(`The weekend set is back in ${daysToWeekend(today)} day${daysToWeekend(today) > 1 ? 's' : ''}`); return; }
    const v = visitorFor(sat);
    const came = this.weekend.visitorCame(sat);
    $('wkSub').textContent = came ? `${VISITORS[v].name} joined your gallery. A new visitor comes next weekend.` : 'Clear all three this weekend and a visitor alien joins your gallery. It only comes this once.';
    this.paintLook($<HTMLCanvasElement>('wkVisitor'), 64, VISITORS[v].look, { smile: came ? 1 : 0 }, !came);
    $('wkVisitorName').textContent = came ? VISITORS[v].name : '???';
    $('wkList').replaceChildren(...weekendSlots(sat).map((slot, k) => {
      const done = this.weekend.cleared(sat, k);
      const lvl = weekendLevel(sat, k);
      const b = document.createElement('button');
      b.className = `wk-board${done ? ' done' : ''}`;
      b.innerHTML = '<span class="wk-check" aria-hidden="true"></span><span class="wk-text"><b></b><small></small></span><span class="wk-size"></span>';
      b.querySelector('b')!.textContent = slot.title;
      b.querySelector('small')!.textContent = slot.note;
      b.querySelector('.wk-size')!.textContent = `${lvl.n}×${lvl.n}`;
      b.setAttribute('aria-label', `${slot.title}, ${lvl.n} by ${lvl.n}. ${slot.note}${done ? ' Cleared.' : ''}`);
      b.addEventListener('click', () => this.guardStreak('leave', () => this.playWeekend(k)));
      return b;
    }));
    logEvent({ type: 'weekend-open', sat, done: this.weekend.count(sat) });
    this.openSheet('weekendSheet');
  }

  private playWeekend(slot: number) {
    const sat = weekendOf(this.today());
    if (sat === null) return;
    $('weekendSheet').hidden = true;
    this.closeHome();
    this.dailyLvl = null;
    this.replaying = false;
    this.nextAction = null;
    this.wkndLvl = weekendLevel(sat, slot);
    this.start();
    logEvent({ type: 'weekend-start', sat, slot, board: this.wkndLvl.id });
  }

  // ---- planet map ----

  /** The planet map: every planet so far, with its stars; tap one to see its fifty levels. */
  private openMap(p = planetForLevel(LEVELS[this.frontier()].number)) {
    this.gestures.flush();
    const reach = planetForLevel(LEVELS[this.frontier()].number);
    $('mapPlanets').replaceChildren(...PLANETS.map((pl, k) => {
      const { first, last } = planetRange(k);
      const open = k <= reach || this.tester;
      const b = document.createElement('button');
      // A finished planet wears a badge; a gold one when every level on it has all three stars (Chris, 2026-12-19).
      const done = maxLevel() >= last;
      const gold = done && this.stars.total(first, last) === 3 * LEVELS_PER_PLANET;
      b.className = `map-planet${k === p ? ' on' : ''}${open ? '' : ' locked'}${done ? ' done' : ''}${gold ? ' gold' : ''}`;
      b.style.setProperty('--planet', pl.accent);
      b.innerHTML = `<canvas aria-hidden="true"></canvas><b></b>${done ? `<i class="planet-badge" aria-hidden="true">${gold ? '★' : '✓'}</i>` : ''}`;
      b.querySelector('b')!.textContent = open ? pl.name : '???';
      b.setAttribute('aria-label', open ? `${pl.name}, levels ${first} to ${last}, ${this.stars.total(first, last)} stars${gold ? ', gold badge' : done ? ', complete' : ''}` : `Locked planet, levels ${first} to ${last}`);
      this.paintPlanet(b.querySelector('canvas')!, 56, k);
      if (open) b.addEventListener('click', () => this.openMap(k)); else b.disabled = true;
      return b;
    }));
    const pl = PLANETS[p];
    const { first, last } = planetRange(p);
    $('mapName').textContent = pl.name;
    const challenges = LEVELS.slice(first - 1, last).filter((l) => l.challenge).length;
    $('mapSub').textContent = `Levels ${first}–${last} · ★ ${this.stars.total(first, last)} of ${3 * LEVELS_PER_PLANET}`
      + (challenges ? ` · Challenge ★ ${this.stars.bonus(first, last)} of ${challenges}` : '')
      + (maxLevel() >= last ? ' · Complete' : '');
    $('mapCard').style.setProperty('--planet', pl.accent);
    const front = LEVELS[this.frontier()].number;
    $('mapLevels').replaceChildren(...LEVELS.slice(first - 1, last).map((l) => {
      const st = this.stars.get(l.number);
      const slots = starSlots(st, !!l.challenge);
      const open = l.number <= front || this.tester;
      const b = document.createElement('button');
      const sh = shapeOf(l.colors);
      b.className = `map-level${l.boss ? ' boss' : ''}${sh !== 'square' ? ' shaped' : ''}${l.challenge ? ' challenge' : ''}${l.number === front ? ' here' : ''}${open ? '' : ' locked'}`;
      if (sh !== 'square') b.dataset.mark = SHAPE_NAMES[sh].mark;
      else if (l.challenge && !open) b.dataset.mark = '✧'; // no stars on a locked tile yet, so mark the challenge
      b.innerHTML = '<b></b><small></small>';
      b.querySelector('b')!.textContent = String(l.number);
      b.querySelector('small')!.replaceChildren(...(open ? slots : []).map(({ key, on }) => {
        const i = document.createElement('i');
        i.className = `${on ? 'on' : ''}${key === 'challenge' ? ' bonus' : ''}`;
        i.textContent = on ? '★' : '☆';
        return i;
      }));
      const got = slots.filter((x) => x.on).map((x) => x.label);
      b.setAttribute('aria-label', `Level ${l.number}, ${l.name}${l.boss ? ', boss' : ''}${l.challenge ? ', challenge level' : ''}. ${open ? `${got.length} of ${slots.length} stars${got.length ? `: ${got.join(', ')}` : ''}` : 'Locked'}`);
      if (open) b.addEventListener('click', () => this.guardStreak('leave', () => this.playFromMap(l.number - 1))); else b.disabled = true;
      return b;
    }));
    $('mapNote').textContent = this.tester
      ? 'Test build: every level is open. Playing ahead of your level is a replay and keeps your save.'
      : `Tap a level to replay it. Stars, left to right: cleared, no misses, under par time${challenges ? ', challenge' : ''}.`;
    logEvent({ type: 'map-open', planet: p });
    this.openSheet('mapSheet');
    // The planet strip scrolls to the planet on show.
    const on = $('mapPlanets').querySelector<HTMLElement>('.on');
    if (on) $('mapPlanets').scrollLeft = on.offsetLeft - ($('mapPlanets').clientWidth - on.offsetWidth) / 2;
  }

  private playFromMap(i: number) {
    $('mapSheet').hidden = true;
    const front = this.frontier();
    // The frontier level itself is a normal play; anything else (a tester can jump ahead) is a replay.
    this.load(i, i !== front);
    this.closeHome();
    logEvent({ type: 'map-play', level: i + 1, replay: i !== front });
  }

  /** An alien look (a species, a visitor or a shiny) on a small canvas. */
  private paintLook(c: HTMLCanvasElement, size: number, look: AlienLook | undefined, mood?: { smile: number }, silhouette = false) {
    const dpr = Math.min(3, window.devicePixelRatio || 1);
    c.width = size * dpr; c.height = size * dpr;
    const g = c.getContext('2d')!;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    drawAlien(g, size / 2, size * 0.92, size * 0.78, 1, 0, { ...mood, species: look });
    if (silhouette) {
      g.globalCompositeOperation = 'source-atop';
      g.fillStyle = '#1B2233'; g.fillRect(0, 0, size, size);
      g.globalCompositeOperation = 'source-over';
    }
  }

  private async shareDaily(day = this.dailyLvl?.daily.day ?? this.today()) {
    const res = this.daily.result(day);
    if (!res) return;
    const lvl = dailyLevel(day);
    const how = await shareText(shareResult(lvl.number, lvl.n, lvl.daily.label, res));
    logEvent({ type: 'daily-share', day, how });
    if (how === 'copied') this.toast('Result copied. Paste it anywhere!');
  }

  private warnText(groups: Group[]) {
    const g = groups[0];
    const where = g.type === 'row' ? `in row ${g.index + 1}` : g.type === 'col' ? `in column ${g.index + 1}` : `for ${COLORS[g.index].name}`;
    const more = groups.length > 1 ? ` (and ${groups.length - 1} more)` : '';
    return `No candidates left ${where}${more}. Check your marks.`;
  }

  private float(cell: number, text: string, kind: 'miss' | 'hint' | 'praise', variant = ''): HTMLElement {
    const p = this.view.cellCenter(cell);
    const el = document.createElement('div');
    el.className = `float ${kind} ${variant}`.trim();
    const span = document.createElement('span'); span.textContent = text; el.append(span);
    const layer = $('floatLayer');
    const w = layer.clientWidth;
    el.style.left = `${Math.min(w - 80, Math.max(80, p.x))}px`;
    el.style.top = `${p.y - this.view.geom.pitch * 0.75}px`;
    layer.append(el);
    window.setTimeout(() => el.remove(), kind === 'praise' ? 1750 : 950);
    return el;
  }

  /**
   * Challenge twists get a card before the board (Chris, 2026-12-16: he and a friend both played a Crosses first Daily
   * as a normal board). Shown at the start of every fresh attempt on a twist board; the clock waits for START.
   */
  private showTwistIntro() {
    const st = this.state;
    if (st.twist === 'none' || this.movedThisAttempt || st.over || !$('home').hidden || !$('twistSheet').hidden) return;
    const campaign = !this.onEvent;
    $('twistKicker').textContent = this.dailyLvl ? `Daily #${this.dailyLvl.number} · Today's challenge` : this.wkndLvl ? 'Weekend challenge' : `Level ${st.board.number} · Challenge`;
    $('twistName').textContent = CHALLENGES[st.twist].name;
    $('twistSub').textContent = campaign ? this.challengeOffer() : "This isn't a normal board.";
    $('twistSkip').hidden = !campaign;
    $('twistGo').textContent = campaign ? 'TAKE THE CHALLENGE' : 'START';
    const rules = CHALLENGES[st.twist].rules;
    $('twistRules').innerHTML = rules.map((r) => `<li><span>${r}</span></li>`).join('');
    $('twistSheet').hidden = false;
    this.twistOpenedAt = performance.now();
    logEvent({ type: 'twist-intro', board: st.board.id, twist: st.twist });
  }
  private twistOpenedAt = 0;
  /** No crosses: the first single tap of this attempt has been answered. */
  private toldMarksOff = false;

  /** What the challenge card says a win is worth on this campaign level. */
  private challengeOffer(): string {
    const { number, challenge } = LEVELS[this.index];
    const star = !!this.stars.get(number)?.challenge;
    if (!this.challenges.owed(number, challenge!, star)) return 'You already won this one. Take it again, or play it as a normal board.';
    return star
      ? 'A new challenge on this level. Win with no misses for a free Hint.'
      : 'Win with no misses for a bonus star and a free Hint.';
  }

  /** START on the challenge card: the clock starts now, not while the player was reading. */
  private twistIntroClosed() {
    const st = this.state;
    if (this.twistOpenedAt && !this.movedThisAttempt && !st.over) st.startedAt += performance.now() - this.twistOpenedAt;
    this.twistOpenedAt = 0;
  }

  /**
   * Shaped boards are the game's signature (Chris, 2026-12-13): a banner names the shape as the board opens. The first
   * time a player meets each shape it also says the rules are the same.
   */
  private showShapeIntro() {
    const shape = shapeOf(this.state.board.colors);
    const el = $('shapeIntro');
    window.clearTimeout(this.shapeTimer);
    el.hidden = true;
    // Never over the arrival card (it shows the banner once it closes) or the menu.
    if (shape === 'square' || !$('arriveSheet').hidden || !$('home').hidden || this.movedThisAttempt) return;
    let seen: string[] = [];
    try { seen = JSON.parse(localStorage.getItem(SHAPES_KEY) ?? '[]'); } catch { /* fresh */ }
    const first = !seen.includes(shape);
    if (first) { try { localStorage.setItem(SHAPES_KEY, JSON.stringify([...seen, shape])); } catch { /* private mode */ } }
    const nm = SHAPE_NAMES[shape];
    $('shapeIntroKicker').textContent = `${nm.mark} ${first ? 'New shape' : nm.name} ${nm.mark}`;
    $('shapeIntroText').textContent = first ? `A ${nm.name.toLowerCase()} board! Same rules, new outline.` : 'Same rules, new outline.';
    void el.offsetWidth;
    el.hidden = false;
    this.shapeTimer = window.setTimeout(() => { el.hidden = true; }, 2700);
    if (first) logEvent({ type: 'shape-first', shape });
  }
  private shapeTimer = 0;

  /** The "Boss level" banner over the board as a boss opens. It fades by itself and never blocks a tap. */
  private bossTimer = 0;
  private showBossIntro(on: boolean) {
    const el = $('bossIntro');
    window.clearTimeout(this.bossTimer);
    el.hidden = true;
    if (!on) return;
    void el.offsetWidth;
    el.hidden = false;
    this.bossTimer = window.setTimeout(() => { el.hidden = true; }, 2700);
  }

  private toastTimer = 0;
  toast(text: string) {
    const t = $('toast');
    t.textContent = text; t.classList.add('show');
    window.clearTimeout(this.toastTimer);
    this.toastTimer = window.setTimeout(() => t.classList.remove('show'), 1400);
  }

  /** Testers only. A level picked in the Playtest sheet counts as reached, so on an App Store copy it would let any
   *  player skip ahead, unlock aliens and post a false Highest Level to Game Center. */
  private wordmarkTap() {
    if (!this.tester) return;
    const now = performance.now();
    this.wordTaps = [...this.wordTaps.filter((t) => now - t < 2500), now];
    if (this.wordTaps.length >= 5) {
      this.wordTaps = [];
      this.fillPlaytestLevels();
      $('ptLog').textContent = summarize();
      $('playtest').hidden = false;
    }
  }

  /** The Playtest level picker, built the first time a tester opens it. */
  private fillPlaytestLevels() {
    const boards = $('ptBoards');
    if (boards.childElementCount) return;
    LEVELS.forEach((b, i) => {
      const btn = document.createElement('button');
      btn.className = 'btn btn-secondary'; btn.innerHTML = `${b.number}${b.boss ? '★' : ''}<small>${b.n}×${b.n}</small>`; btn.setAttribute('aria-label', `Play level ${b.number}, ${b.name}, ${b.n} by ${b.n}`);
      btn.addEventListener('click', () => { $('playtest').hidden = true; this.load(i); this.closeHome(); });
      boards.append(btn);
    });
  }

  /** Main menu: over the board, which keeps its attempt; Play picks up right where the player left it. */
  private openHome() {
    this.gestures.flush();
    window.clearTimeout(this.bossTimer); $('bossIntro').hidden = true;
    this.hideNudge();
    window.clearTimeout(this.idleNudgeTimer);
    const st = this.state, b = this.level;
    const mid = !st.over && !st.complete && this.movedThisAttempt;
    $('homeLevel').textContent = this.dailyLvl ? `Daily #${this.dailyLvl.number} · ${b.n}×${b.n}` : this.wkndLvl ? `Weekend set · ${b.name}`
      : `Level ${b.number} · ${b.name}${this.replaying ? ' (replay)' : ''} · ${PLANETS[planetForLevel(b.number)].name}`;
    $('homePlay').textContent = mid || st.failed ? 'CONTINUE' : (this.dailyLvl ? 'PLAY DAILY' : this.wkndLvl ? 'PLAY WEEKEND BOARD' : `PLAY LEVEL ${b.number}`);
    this.syncWeekendBtn();
    this.syncDailyBtn();
    this.syncSettings();
    // Streak.best counts levels cleared in a row without running out of misses.
    const best = this.streak.best;
    $('homeBest').hidden = best < 2;
    $('homeBest').innerHTML = `Best level streak <b>${best}</b>`;
    this.syncHomeMeta();
    if ($('home').hidden) this.homeOpenedAt = performance.now();
    $('home').hidden = false;
    this.drawHomeTitle();
    this.hero.start();
  }

  private closeHome() {
    if ($('home').hidden) return;
    $('home').hidden = true;
    this.hero.stop();
    // Time on the menu doesn't count toward the board's finish time.
    const st = this.state;
    if (!st.over && !st.complete && this.homeOpenedAt) st.startedAt += performance.now() - this.homeOpenedAt;
    this.homeOpenedAt = 0;
    if (!!this.level.boss && !this.movedThisAttempt && !st.over) this.showBossIntro(true);
    if (!this.movedThisAttempt && !st.over) this.maybeArrive();
    if (!this.level.boss && !st.over) this.showShapeIntro();
    if (!this.movedThisAttempt && !st.over) this.showTwistIntro();
    this.activity();
    this.wake();
    // Next tick: the menu also closes on the way to another board (Daily, weekend), which then starts in its place.
    window.setTimeout(() => this.announceStart(), 0);
  }

  /**
   * The ad between levels (Chris, 2026-12-07): the only ad Remove Ads takes away. Rewarded videos for hints stay.
   * Shown on Next Puzzle from level 11 on, every INTERSTITIAL_EVERY levels. The SDK plugs in at this.interstitial.
   */
  private betweenLevels() {
    if (this.purchases.adFree || LEVELS[this.index].number <= 10) return;
    this.levelsSinceAd++;
    if (this.levelsSinceAd < INTERSTITIAL_EVERY || !this.interstitial.ready()) return;
    this.levelsSinceAd = 0;
    logEvent({ type: 'interstitial', board: LEVELS[this.index].id });
    this.interstitial.show();
  }

  private openSheet(id: string) { this.gestures.flush(); $(id).hidden = false; }

  private async openLeaderboards() {
    logEvent({ type: 'menu', from: 'game', board: 'leaderboards' });
    if (!hasGameCenter()) { this.toast('Leaderboards open in the iPhone app'); return; }
    this.postScores();
    if (!(await showLeaderboards())) {
      // Say what GameKit said, so a setup problem isn't mistaken for being signed out.
      const why = gameCenterError();
      this.toast(why && !/not (signed in|authenticated)/i.test(why) ? `Game Center: ${why}` : 'Sign in to Game Center in iPhone Settings to see leaderboards');
    }
  }

  /** The bests Game Center keeps: longest level streak, highest level cleared, longest Daily streak. */
  private postScores() {
    submitScore(LEADERBOARDS.bestStreak, this.streak.best);
    submitScore(LEADERBOARDS.levels, maxLevel());
    submitScore(LEADERBOARDS.dailyStreak, this.daily.best);
  }

  // ---- Shop ----

  private openShop() {
    this.renderShop();
    this.openSheet('shopSheet');
    if (hasStore() && this.storePrices.size < SHOP.length) this.loadPrices();
  }

  private loadPrices() {
    return loadProducts(SHOP.map((p) => p.id)).then((ps) => { for (const p of ps) this.storePrices.set(p.id, p); this.renderShop(); });
  }

  private renderShop() {
    const h = (t: string) => t.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));
    $('shopNote').textContent = hasStore()
      ? `You have ${this.wallet.count('eliminate')} Hints and ${this.wallet.count('alien')} Reveals. Bought hints never expire.`
      : 'Purchases work in the iPhone app.';
    const rows = SHOP.map((item) => {
      const p = this.storePrices.get(item.id);
      const owned = item.kind === 'nonconsumable' && this.purchases.owns(item.id);
      const row = document.createElement('div');
      row.className = `shop-item${owned ? ' owned' : ''}`;
      row.innerHTML = `<canvas class="shop-ico" aria-hidden="true"></canvas><span class="shop-text"><b>${h(item.title)}${item.tag ? ` <em class="shop-tag">${h(item.tag)}</em>` : ''}</b><small>${h(item.blurb)}</small></span>`
        + `<button class="btn ${owned ? 'btn-secondary' : 'btn-primary'} shop-buy">${owned ? 'OWNED' : h(p?.price ?? item.fallbackPrice)}</button>`;
      const btn = row.querySelector('button')!;
      // Not loaded from the App Store yet: still tappable, so the tap retries and says what's wrong instead of nothing.
      btn.disabled = owned || !hasStore();
      btn.setAttribute('aria-label', owned ? `${item.title}, owned` : `Buy ${item.title} for ${p?.price ?? item.fallbackPrice}`);
      btn.addEventListener('click', () => this.purchase(item.id, btn));
      const c = row.querySelector('canvas')!;
      const dpr = Math.min(3, window.devicePixelRatio || 1);
      c.width = 38 * dpr; c.height = 38 * dpr;
      const g = c.getContext('2d')!; g.scale(dpr, dpr);
      drawCrystal(g, item.icon, 1, 1, 36, false);
      return row;
    });
    $('shopList').replaceChildren(...rows);
  }

  private async purchase(id: string, btn: HTMLButtonElement) {
    btn.disabled = true;
    if (!this.storePrices.has(id)) {
      await this.loadPrices();
      if (!this.storePrices.has(id)) {
        logEvent({ type: 'purchase', id, state: 'unavailable' });
        this.toast(`The App Store couldn't load this item. Try again in a moment.${productsProblem ? ` (${productsProblem})` : ''}`);
        this.renderShop();
        return;
      }
    }
    const r = await buy(id);
    logEvent({ type: 'purchase', id, state: r.state });
    if (r.state === 'purchased') this.credit(r.id, r.transactionId);
    else if (r.state === 'pending') this.toast('Waiting for approval. It will arrive by itself.');
    else if (r.state === 'failed') this.toast(r.message ?? 'Purchase failed');
    this.renderShop();
  }

  /** A verified purchase: add its hints once, and remember owned items. */
  private credit(productId: string, transactionId: string) {
    const gift = this.purchases.credit(productId, transactionId);
    const item = shopItem(productId);
    if (gift) { this.wallet.grant(gift); this.syncHud(); }
    if (item) { sfx('clear'); haptic('levelup'); this.toast(item.kind === 'nonconsumable' ? `${item.title}: thank you!` : `${item.title} added`); }
    if (!$('shopSheet').hidden) this.renderShop();
  }

  private async restore() {
    const ids = await restorePurchases();
    if (ids === null) { this.toast(hasStore() ? 'Could not reach the App Store' : 'Purchases work in the iPhone app'); return; }
    this.purchases.setOwned(ids);
    const names = ids.map((id) => shopItem(id)?.title).filter(Boolean);
    this.toast(names.length ? `Restored: ${names.join(', ')}` : 'Nothing to restore');
    logEvent({ type: 'restore', count: names.length });
    if (!$('shopSheet').hidden) this.renderShop();
  }

  private toggleSetting(k: Setting) {
    const on = !setting(k);
    try { localStorage.setItem(SETTING_KEYS[k], on ? 'on' : 'off'); } catch { /* private mode: this session only */ }
    if (k === 'haptics') { setHapticsEnabled(on); if (on) haptic('select'); }
    if (k === 'sound') { setSoundEnabled(on); if (on) sfx('select'); }
    if (k === 'music') setMusicEnabled(on);
    logEvent({ type: 'setting', key: k, on });
    this.syncSettings();
  }

  private syncSettings() {
    for (const k of ['haptics', 'sound', 'music', 'reminders'] as const) {
      const el = $(`home${k[0].toUpperCase()}${k.slice(1)}`), on = setting(k);
      el.setAttribute('aria-pressed', String(on));
      el.querySelector('b')!.textContent = on ? 'On' : 'Off';
    }
  }

  private drawHomeTitle() {
    const c = $<HTMLCanvasElement>('homeTitle');
    const r = c.getBoundingClientRect();
    if (!r.width) return;
    const dpr = Math.min(3, window.devicePixelRatio || 1);
    c.width = Math.round(r.width * dpr); c.height = Math.round(r.height * dpr);
    const g = c.getContext('2d')!;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    let fs = r.height * 0.62;
    const w = nameWidth(g, fs);
    if (w > r.width - 8) fs *= (r.width - 8) / w;
    drawName(g, r.width / 2, r.height / 2, fs);
  }

  private drawWordmark() {
    const c = $<HTMLCanvasElement>('wordmark');
    const r = c.getBoundingClientRect();
    const dpr = Math.min(3, window.devicePixelRatio || 1);
    c.width = Math.round(r.width * dpr); c.height = Math.round(r.height * dpr);
    const g = c.getContext('2d')!;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, r.width, r.height);
    let fs = r.height * 0.5;
    const w = nameWidth(g, fs);
    if (w > r.width - 12) fs *= (r.width - 12) / w;
    drawName(g, r.width / 2, r.height / 2, fs);
  }

  layout() {
    this.fitStatus();
    this.view.resize();
    this.syncHorizon();
    this.drawWordmark();
    this.wake();
  }

  /** The horizon sits at the top of the controls, clear of the lines under the board. */
  private syncHorizon() {
    const c = $('controls');
    if (!c.hidden) this.sky.setHorizon(c.getBoundingClientRect().top);
  }

  /** Keeps the line under the board on one line, shrinking it a little when needed, so the board never moves for it. */
  private fitStatus() {
    const el = $('status');
    el.style.fontSize = '';
    el.style.whiteSpace = 'nowrap';
    const room = el.clientWidth, need = el.scrollWidth;
    if (!room || need <= room) return;
    const size = parseFloat(getComputedStyle(el).fontSize) * (room / need) * 0.99;
    el.style.fontSize = `${Math.max(STATUS_MIN_PX, size)}px`;
    // Only the longest warnings on the smallest phones: two lines beat type too small to read.
    if (size < STATUS_MIN_PX) el.style.whiteSpace = '';
  }

  wake() {
    if (this.raf) return;
    const tick = () => {
      const now = performance.now();
      this.view.draw(this.state, now);
      this.raf = this.view.busy(now) ? requestAnimationFrame(tick) : 0;
      // Found aliens idle (blink, wiggle, look around, wave) every few seconds: wake for the next one.
      if (!this.raf) {
        window.clearTimeout(this.idleTimer);
        const wait = this.view.nextIdle(this.state, now);
        if (wait < Infinity) this.idleTimer = window.setTimeout(() => this.wake(), Math.max(16, wait));
      }
    };
    this.raf = requestAnimationFrame(tick);
  }
}
