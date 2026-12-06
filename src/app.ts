// Crystalien (repo: spacedoku) app shell: one screen, opens straight onto the first board.

import { drawName, nameWidth } from './ui/title';
import { BoardGestures } from './game/gesture';
import { clearPlaytestLog, logEvent, playtestLog, summarize } from './game/playtest';
import { alienHint, eliminateHint, trickyMarks, type HintKind } from './game/hints';
import { PraisePolicy, idleNudgeMs } from './game/praise';
import { lessonStep } from './game/lesson';
import { HINTS_PER_AD, HintWallet, StubRewardedAds, type AdPlacement } from './game/wallet';
import { Streak, isMilestone } from './game/streak';
import { MAX_MISSES, PuzzleState, type Group } from './game/state';
import { haptic } from './platform/haptics';
import { CAMPAIGN as LEVELS } from './puzzle/campaign';
import { COLORS, colorsOf } from './puzzle/rules';
import { BoardView, FINISH_MS, FOUND_MS, MISS_MS } from './render/boardView';
import { drawAlien } from './render/crystal';
import { preloadGems } from './render/gems';
import { BoardInput } from './ui/input';
import { Swatches } from './ui/swatches';

type PraiseStyle = 'glass' | 'spark' | 'alien';
/** The look of an affirmation (see showPraise). */
const PRAISE_STYLE: PraiseStyle = 'alien';

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;

/** The level the player was last on, so the game picks up there on the next launch. */
const SAVE_KEY = 'spacedoku.level';
const SAVE_NUM_KEY = 'spacedoku.levelNumber';
function savedLevel(): number {
  try {
    const id = localStorage.getItem(SAVE_KEY);
    const i = id ? LEVELS.findIndex((l) => l.id === id) : -1;
    if (i >= 0) return i;
    // The saved board left the campaign (a level list update): stay on the same level number instead.
    const num = Number(localStorage.getItem(SAVE_NUM_KEY));
    return num >= 1 && num <= LEVELS.length ? num - 1 : 0;
  } catch { return 0; }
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
  /** The one rewarded-ad hook (hints and continues). Stubbed: swap StubRewardedAds for a real SDK adapter. */
  readonly ads = new StubRewardedAds((placement) => this.playAdPlaceholder(placement));
  /** Hint inventory, earned through the same ads. */
  readonly wallet = new HintWallet(this.ads);
  /** Levels cleared in a row. */
  readonly streak = new Streak();
  /** X's the player placed in the drag under way (judged for an affirmation when it ends). */
  private strokeMarks: number[] = [];
  private readonly praise = new PraisePolicy();
  /** Idle nudge toward Hint: timer, and whether the player has moved this attempt. */
  private idleNudgeTimer = 0;
  private nudgeHideTimer = 0;
  private movedThisAttempt = false;

  constructor() {
    this.view = new BoardView($<HTMLCanvasElement>('board'));
    this.state = new PuzzleState(LEVELS[0]);
    this.swatches = new Swatches($('swatches'), (color) => this.tapSwatch(color));
    this.gestures = new BoardGestures(() => this.state, {
      mark: (cell, on) => {
        this.view.play(on ? 'mark' : 'unmark', cell); haptic('select'); this.hideTip(); this.movedThisAttempt = true;
        if (on) { if (this.gestures.dragging) this.strokeMarks.push(cell); else this.affirm([cell]); }
        this.syncHud(); this.wake();
      },
      doubleClear: (cell) => {
        this.view.play('unmark', cell); haptic('select');
        logEvent({ type: 'clear-by-double-tap', board: this.state.board.id, cell });
        this.syncHud(); this.wake();
      },
      reveal: (cell, result) => this.onReveal(cell, result),
      strokeEnd: () => { this.affirm(this.strokeMarks); this.strokeMarks = []; this.syncHud(); },
      pending: (cell) => { this.view.pendingCell = cell; this.wake(); },
      schedule: (fn, ms) => window.setTimeout(fn, ms),
      cancel: (h) => window.clearTimeout(h as number),
      now: () => performance.now(),
    });
    new BoardInput(this.view.canvas, this.gestures, () => this.view.geom, () => !this.state.over);

    $('btnUndo').addEventListener('click', () => {
      this.gestures.flush();
      const changed = this.state.undo();
      if (changed.length) this.hideTip();
      if (changed.length) { this.undos++; for (const c of changed) this.view.play(this.state.marks[c] ? 'mark' : 'unmark', c); haptic('select'); }
      this.syncHud(); this.wake();
    });
    $('btnRestart').addEventListener('click', () => {
      const st = this.state;
      // A restart after a miss counts as a loss (so it can't dodge one); before any miss it's free.
      const lost = st.missCount > 0 && !st.complete && this.streak.count > 0 ? this.streak.count : 0;
      logEvent({ type: 'restart', board: st.board.id, found: st.foundCount, streakLost: lost });
      if (st.missCount > 0 && !st.complete) { this.streak.lose(); this.streak.settle(); }
      this.load(this.index);
      if (lost) this.toast(`Streak of ${lost} ended`);
    });
    $('btnRetry').addEventListener('click', () => {
      logEvent({ type: 'retry', board: this.state.board.id, streakLost: this.streak.atRisk });
      this.load(this.index);
    });
    $('btnNext').addEventListener('click', () => {
      logEvent({ type: 'next', board: this.state.board.id, afterMs: Math.round(performance.now() - this.finishShownAt) });
      this.load((this.index + 1) % LEVELS.length);
    });
    $('btnReplay').addEventListener('click', () => {
      logEvent({ type: 'replay', board: this.state.board.id, afterMs: Math.round(performance.now() - this.finishShownAt) });
      this.load(this.index);
    });
    $('tipCard').addEventListener('click', () => this.hideTip());
    $('btnContinue').addEventListener('click', () => this.continueWithAd());
    $('btnEliminate').addEventListener('click', () => this.hint('eliminate'));
    $('btnAlien').addEventListener('click', () => this.hint('alien'));
    this.paintAlienIcon();
    // Any touch anywhere is activity: it hides the nudge and restarts the idle clock.
    $('app').addEventListener('pointerdown', (e) => { if (!(e.target as Element).closest?.('#nudge')) this.activity(); }, { capture: true });
    $('nudge').addEventListener('click', () => { this.hideNudge(); this.hint('eliminate'); });
    document.addEventListener('visibilitychange', () => this.activity());
    $('wordmark').addEventListener('click', () => this.wordmarkTap());
    $('ptClose').addEventListener('click', () => { $('playtest').hidden = true; });
    $('ptCopy').addEventListener('click', () => {
      const text = JSON.stringify(playtestLog(), null, 1);
      navigator.clipboard?.writeText(text).then(() => this.toast('Playtest log copied'), () => this.toast('Copy failed'));
    });
    $('ptClear').addEventListener('click', () => { clearPlaytestLog(); $('ptLog').textContent = summarize(); });
    const boards = $('ptBoards');
    LEVELS.forEach((b, i) => {
      const btn = document.createElement('button');
      btn.className = 'btn btn-secondary'; btn.innerHTML = `${b.number}${b.boss ? '★' : ''}<small>${b.n}×${b.n}</small>`; btn.setAttribute('aria-label', `Play level ${b.number}, ${b.name}, ${b.n} by ${b.n}`);
      btn.addEventListener('click', () => { $('playtest').hidden = true; this.load(i); });
      boards.append(btn);
    });

    window.addEventListener('resize', () => this.layout());
    // The board takes whatever height the lesson line leaves; re-fit it whenever that changes.
    if (typeof ResizeObserver !== 'undefined') {
      let last = '';
      new ResizeObserver(([e]) => {
        const key = `${Math.round(e.contentRect.width)}x${Math.round(e.contentRect.height)}`;
        if (key !== last) { last = key; this.view.resize(); this.wake(); }
      }).observe($('boardWrap'));
    }
    document.fonts?.ready.then(() => this.drawWordmark());
    preloadGems().then(() => { this.layout(); this.swatches.paint(); });
    this.load(savedLevel());
    this.layout();
  }

  /** Starts a fresh attempt on board i: board, marks and both counters reset. */
  load(i: number) {
    window.clearTimeout(this.endTimer);
    this.gestures.reset();
    this.streak.settle();
    this.index = i;
    this.state = new PuzzleState(LEVELS[i]);
    this.undos = 0;
    this.selected = -1;
    this.step = 0;
    this.warnKey = '';
    $('boardHint').textContent = '';
    this.hideTip();
    this.strokeMarks = [];
    this.praise.reset();
    this.movedThisAttempt = false;
    this.activity();
    this.view.resetFx();
    this.view.setSize(LEVELS[i].n);
    this.swatches.setColors(colorsOf(LEVELS[i].colors));
    $('finish').hidden = true;
    $('failed').hidden = true;
    $('controls').hidden = false;
    const b = LEVELS[i];
    $('boardName').textContent = `${b.number} · ${b.name}`;
    $('boardSize').textContent = `${b.n}×${b.n}`;
    $('boardTag').hidden = !b.boss;
    this.view.setBoss(b.boss);
    this.showBossIntro(b.boss);
    try { localStorage.setItem(SAVE_KEY, b.id); localStorage.setItem(SAVE_NUM_KEY, String(b.number)); } catch { /* private mode: start from level 1 next time */ }
    logEvent({ type: 'start', board: b.id });
    this.syncHud();
    this.wake();
  }

  private onReveal(cell: number, result: 'found' | 'empty' | 'ignored') {
    const st = this.state;
    if (result !== 'ignored') { this.hideTip(); this.movedThisAttempt = true; }
    if (result === 'found') {
      this.view.clearGlow(cell);
      this.view.play('found', cell);
      haptic('record');
      logEvent({ type: 'found', board: st.board.id, cell, at: Math.round(performance.now() - st.startedAt) });
      if (st.complete) this.endTimer = window.setTimeout(() => this.finish(), Math.min(FOUND_MS, 700));
    } else if (result === 'empty') {
      this.view.play('miss', cell);
      this.float(cell, st.failed ? 'Empty · out of misses' : 'Empty', 'miss');
      haptic('invalid');
      this.bump('misses');
      const m = st.missLog[st.missLog.length - 1];
      logEvent({ type: 'miss', board: st.board.id, cell, at: m.at, gap: m.gap, found: m.found, misses: st.missCount });
      if (st.failed) {
        logEvent({ type: 'fail', board: st.board.id, ms: m.at, found: st.foundCount });
        this.streak.lose();
        // Let the final miss flash and settle into its red X before the Retry card covers the lower board.
        this.endTimer = window.setTimeout(() => this.fail(), MISS_MS + 450);
      }
    }
    this.syncHud();
    this.wake();
  }

  /** Swatch tap: outline that color, clear it, or switch to another. Never changes the board. */
  private tapSwatch(color: number) {
    this.gestures.flush();
    this.selected = this.selected === color ? -1 : color;
    this.view.selected = this.selected;
    haptic('select');
    this.syncHud(); this.wake();
  }

  private bump(id: 'misses') {
    const el = $(id); el.classList.add('bump'); window.setTimeout(() => el.classList.remove('bump'), 600);
  }

  private finish() {
    const st = this.state;
    this.view.playFinish();
    haptic('levelup');
    this.wake();
    const ms = Math.round((st.finishedAt ?? performance.now()) - st.startedAt);
    const won = this.streak.win();
    logEvent({ type: 'finish', board: st.board.id, ms, misses: st.missCount, undos: this.undos, hints: st.hintsUsed, streak: won.count, continues: st.continues });
    this.endTimer = window.setTimeout(() => {
      const secs = Math.round(ms / 1000);
      const time = secs >= 60 ? `${Math.floor(secs / 60)}m ${secs % 60}s` : `${secs}s`;
      const miss = st.missCount === 0 ? 'no misses' : st.missCount === 1 ? '1 miss' : `${st.missCount} misses`;
      const hints = st.hintsUsed === 0 ? '' : st.hintsUsed === 1 ? ' · 1 hint' : ` · ${st.hintsUsed} hints`;
      $('finishStats').textContent = `${st.board.name} · ${time} · ${miss}${hints}`;
      $('finishKicker').textContent = `All ${st.n} found`;
      const next = LEVELS[this.index + 1];
      $('btnNext').textContent = !next ? 'BACK TO LEVEL 1' : next.boss ? 'NEXT: BOSS LEVEL' : 'NEXT PUZZLE';
      $('finishNext').hidden = !next?.boss;
      this.showStreak(won.count, won.newBest);
      this.syncHud();
      $('finish').hidden = false;
      this.finishShownAt = performance.now();
    }, FINISH_MS - 250);
  }

  private fail() {
    const st = this.state;
    // The board stays fully visible (with every red X); the Retry bar takes the controls' place.
    $('failStats').textContent = `${st.board.name} · found ${st.foundCount} of ${st.n}`;
    // A streak on the line (and no continue used yet this attempt): offer a video to keep it and play on.
    const risk = this.streak.atRisk;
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

  /** The finish card's streak line: one crystal per level in the streak (up to 10), the newest one glowing. */
  private showStreak(count: number, newBest: boolean) {
    const row = $('finishStreak');
    row.hidden = count < 2;
    if (count < 2) return;
    const shown = Math.min(count, 10);
    const gems = $('streakGems');
    gems.replaceChildren(...Array.from({ length: shown }, (_, i) => {
      const g = document.createElement('i');
      g.style.animationDelay = `${150 + i * 70}ms`;
      if (i === shown - 1) { g.className = 'new'; g.style.animationDelay = `${150 + i * 70}ms, ${550 + i * 70}ms`; }
      return g;
    }));
    const big = isMilestone(count);
    row.classList.toggle('milestone', big);
    $('streakText').textContent = big ? `${count} in a row!` : `Streak ${count}`;
    $('streakBest').hidden = !newBest;
    if (big) haptic('levelup');
  }

  private syncHud() {
    const st = this.state;
    const m = $('misses');
    m.innerHTML = `Misses <b>${st.missCount}</b>/${MAX_MISSES}`;
    m.classList.toggle('has', st.missCount > 0);
    if (st.maxMisses !== MAX_MISSES) m.innerHTML = `Misses <b>${st.missCount}</b>/${st.maxMisses}`;
    const pill = $('streakPill');
    const shown = this.streak.count >= 2 ? this.streak.count : 0;
    if (String(shown) !== pill.dataset.n) {
      const up = shown > Number(pill.dataset.n || 0) && pill.dataset.n !== undefined;
      pill.dataset.n = String(shown);
      pill.hidden = shown === 0;
      $('streakCount').textContent = String(shown);
      pill.setAttribute('aria-label', `Win streak: ${shown} levels in a row`);
      if (up) { pill.classList.remove('up'); void pill.offsetWidth; pill.classList.add('up'); }
    }
    this.swatches.update(st.foundColors, this.selected);
    $('foundLive').textContent = `Found ${st.foundCount} of ${st.n}`;

    // Inline lesson: one step at a time, moving on when the player does what it asks.
    const lesson = st.board.lesson;
    const next = lessonStep(st.board, st, this.selected, this.step);
    const hint = $('boardHint');
    if (next !== this.step || !hint.textContent) {
      if (next !== this.step) logEvent({ type: 'lesson', board: st.board.id, step: next, found: st.foundCount, misses: st.missCount });
      this.step = next;
      hint.textContent = lesson[next].text;
      hint.classList.remove('flash'); void hint.offsetWidth; hint.classList.add('flash');
    }
    hint.classList.toggle('after', !lesson[this.step].until && st.foundCount > 0);
    hint.classList.toggle('boss', LEVELS[this.index].boss && this.step === 0);

    // Gentle cue for a group with no possible alien left (from the visible board only).
    const groups = st.over ? [] : st.emptyGroups();
    this.view.setWarn(groups);
    const key = groups.map((g) => `${g.type}${g.index}`).join();
    if (key !== this.warnKey) {
      this.warnKey = key;
      const status = $('status');
      status.textContent = groups.length ? this.warnText(groups) : 'One alien per row, column and color. Aliens never touch.';
      status.classList.toggle('warn', groups.length > 0);
      if (groups.length) logEvent({ type: 'empty-group', board: st.board.id, groups: key });
    }
    $<HTMLButtonElement>('btnUndo').disabled = !st.canUndo;
    for (const kind of ['eliminate', 'alien'] as const) {
      const id = kind === 'eliminate' ? 'Eliminate' : 'Alien';
      const label = kind === 'eliminate' ? 'Hint' : 'Reveal';
      const n = this.wallet.count(kind);
      const badge = $(`cnt${id}`);
      badge.textContent = n > 0 ? String(n) : 'AD';
      badge.classList.toggle('ad', n <= 0);
      const btn = $<HTMLButtonElement>(`btn${id}`);
      btn.disabled = st.over;
      btn.setAttribute('aria-label', `${label}, ${n > 0 ? `${n} left` : 'watch a video to earn one'}`);
    }
  }

  // ---- hints ----

  /** A hint button: use one if the player has it, otherwise offer a rewarded video, then use the hint it earned. */
  private async hint(kind: HintKind) {
    this.gestures.flush();
    const st = this.state;
    if (st.over) return;
    if (!this.hasWork(kind)) { this.toast(kind === 'eliminate' ? 'Nothing left to cross out. Reveal an alien!' : 'Every alien is found.'); return; }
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

  private useEliminate() {
    const st = this.state;
    const h = eliminateHint(st);
    if (!h) { this.wallet.refund('eliminate'); return; }
    const changed = st.hintMarks(h.cells);
    const now = performance.now();
    // The reason lights up first; then the X's land one by one, each with a tap of haptics.
    const lead = h.why.length ? 500 : 150, step = Math.max(60, Math.min(130, 900 / Math.max(1, changed.length)));
    changed.forEach((c, i) => {
      const at = now + lead + i * step;
      this.view.play('mark', c, at);
      // A single crossed tile ("an alien here would...") keeps a longer pulse so "here" is clear.
      this.view.play(changed.length === 1 && h.focus === undefined ? 'point' : 'hint', c, at);
      window.setTimeout(() => haptic('select'), lead + i * step);
    });
    if (h.focus !== undefined) { this.view.play('point', h.focus, now); if (!changed.length) st.hintPointed(); }
    this.view.setReason(h.why, h.where ?? []);
    this.showTip('Hint', h.text);
  }

  private useAlien() {
    const st = this.state;
    const cell = alienHint(st);
    if (cell === null || !st.hintReveal(cell)) { this.wallet.refund('alien'); return; }
    this.view.clearGlow(cell);
    this.view.play('found', cell);
    this.view.play('hint', cell);
    haptic('record');
    logEvent({ type: 'found', board: st.board.id, cell, at: Math.round(performance.now() - st.startedAt) });
    this.showTip('Reveal', 'Found one! Tap Hint to clear around it.');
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
    if (this.view.reason.length || this.view.reasonWhere.length) { this.view.setReason([]); this.wake(); }
  }

  /** A short cheer when the player's own X's needed real logic. Never for cleanup or lucky guesses. */
  private affirm(cells: number[]) {
    const skill = trickyMarks(this.state, cells);
    const text = this.praise.pick(skill, performance.now());
    if (!text || !skill) return;
    this.showPraise(cells[cells.length - 1], text);
    haptic('select');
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
    const el = this.float(cell, text, 'praise', style);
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

  // ---- idle nudge ----

  /** The player did something: hide any nudge and start the idle clock again. */
  private activity() {
    this.hideNudge();
    window.clearTimeout(this.idleNudgeTimer);
    this.idleNudgeTimer = window.setTimeout(() => this.nudge(), idleNudgeMs(this.state.n));
  }

  /**
   * After a stretch with no touches, a small alien above the Hint button suggests it. Once per idle stretch, and
   * never before the first move of an attempt, while a hint card, sheet or end card is up, or in the background.
   */
  private nudge() {
    const st = this.state;
    const blocked = st.over || !this.movedThisAttempt || document.hidden || !$('tipCard').hidden
      || !$('adSheet').hidden || !$('playtest').hidden || !$('finish').hidden || $('controls').hidden
      || eliminateHint(st) === null;
    if (blocked) return;
    const has = this.wallet.count('eliminate') > 0;
    $('nudgeText').textContent = has ? 'Stuck? Tap Hint for the next step.' : 'Stuck? Watch a short video for a Hint.';
    const btn = $('btnEliminate').getBoundingClientRect(), app = $('app').getBoundingClientRect();
    const el = $('nudge');
    el.hidden = false;
    const w = el.offsetWidth;
    const cx = btn.left + btn.width / 2 - app.left;
    const left = Math.max(8, Math.min(app.width - w - 8, cx - w / 2));
    el.style.left = `${left}px`;
    el.style.top = `${btn.top - app.top - el.offsetHeight - 12}px`;
    el.style.setProperty('--tail', `${cx - left}px`);
    $('btnEliminate').classList.add('nudged');
    logEvent({ type: 'hint-nudge', board: st.board.id, found: st.foundCount });
    window.clearTimeout(this.nudgeHideTimer);
    this.nudgeHideTimer = window.setTimeout(() => this.hideNudge(), 8000);
  }

  private hideNudge() {
    window.clearTimeout(this.nudgeHideTimer);
    $('nudge').hidden = true;
    $('btnEliminate').classList.remove('nudged');
  }

  /** Asks whether to watch a rewarded video for this hint type. Resolves true once the reward is earned. */
  private offerAd(kind: HintKind): Promise<boolean> {
    const name = kind === 'eliminate' ? 'Hint' : 'Reveal';
    $('adKicker').textContent = `Out of ${name}s`;
    $('adTitle').textContent = 'Watch a short video?';
    const got = HINTS_PER_AD[kind];
    $('adNote').textContent = `Watch to earn ${got} ${name}${got === 1 ? '' : 's'}. It's used right away.`;
    $('adPlay').hidden = true;
    $('adWatch').hidden = false; $('adCancel').hidden = false;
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
    const n = $<HTMLCanvasElement>('nudgeAlien');
    { const dpr = Math.min(3, window.devicePixelRatio || 1), size = 28;
      n.width = size * dpr; n.height = size * dpr;
      const g = n.getContext('2d')!; g.setTransform(dpr, 0, 0, dpr, 0, 0);
      drawAlien(g, size / 2, size * 0.95, size * 0.8, 1, 0, { smile: 1 }); }
    const c = $<HTMLCanvasElement>('icoAlien');
    const dpr = Math.min(3, window.devicePixelRatio || 1);
    const size = 26;
    c.width = size * dpr; c.height = size * dpr;
    const g = c.getContext('2d')!;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    drawAlien(g, size / 2, size * 0.92, size * 0.78, 1);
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

  private wordmarkTap() {
    const now = performance.now();
    this.wordTaps = [...this.wordTaps.filter((t) => now - t < 2500), now];
    if (this.wordTaps.length >= 5) {
      this.wordTaps = [];
      $('ptLog').textContent = summarize();
      $('playtest').hidden = false;
    }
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
    drawName(g, nameWidth(g, fs) / 2 + 6, r.height / 2, fs);
  }

  layout() {
    this.view.resize();
    this.drawWordmark();
    this.wake();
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
