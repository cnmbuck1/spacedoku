// Spacedoku app shell: one screen, opens straight onto the first board.

import { drawOrbWordmark } from './brand/orb-wordmark';
import { BoardGestures } from './game/gesture';
import { clearPlaytestLog, logEvent, playtestLog, summarize } from './game/playtest';
import { lessonStep } from './game/lesson';
import { MAX_MISSES, PuzzleState, type Group } from './game/state';
import { haptic } from './platform/haptics';
import { CAMPAIGN as LEVELS } from './puzzle/campaign';
import { COLORS, colorsOf } from './puzzle/rules';
import { BoardView, FINISH_MS, FOUND_MS, MISS_MS } from './render/boardView';
import { preloadGems } from './render/gems';
import { BoardInput } from './ui/input';
import { Swatches } from './ui/swatches';

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;

/** The level the player was last on, so the game picks up there on the next launch. */
const SAVE_KEY = 'spacedoku.level';
function savedLevel(): number {
  try {
    const id = localStorage.getItem(SAVE_KEY);
    const i = id ? LEVELS.findIndex((l) => l.id === id) : -1;
    return i >= 0 ? i : 0;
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

  constructor() {
    this.view = new BoardView($<HTMLCanvasElement>('board'));
    this.state = new PuzzleState(LEVELS[0]);
    this.swatches = new Swatches($('swatches'), (color) => this.tapSwatch(color));
    this.gestures = new BoardGestures(() => this.state, {
      mark: (cell, on) => { this.view.play(on ? 'mark' : 'unmark', cell); haptic('select'); this.syncHud(); this.wake(); },
      doubleClear: (cell) => {
        this.view.play('unmark', cell); haptic('select');
        logEvent({ type: 'clear-by-double-tap', board: this.state.board.id, cell });
        this.syncHud(); this.wake();
      },
      reveal: (cell, result) => this.onReveal(cell, result),
      strokeEnd: () => { this.syncHud(); },
      pending: (cell) => { this.view.pendingCell = cell; this.wake(); },
      schedule: (fn, ms) => window.setTimeout(fn, ms),
      cancel: (h) => window.clearTimeout(h as number),
      now: () => performance.now(),
    });
    new BoardInput(this.view.canvas, this.gestures, () => this.view.geom, () => !this.state.over);

    $('btnUndo').addEventListener('click', () => {
      this.gestures.flush();
      const changed = this.state.undo();
      if (changed.length) { this.undos++; for (const c of changed) this.view.play(this.state.marks[c] ? 'mark' : 'unmark', c); haptic('select'); }
      this.syncHud(); this.wake();
    });
    $('btnRestart').addEventListener('click', () => {
      logEvent({ type: 'restart', board: this.state.board.id, found: this.state.foundCount });
      this.load(this.index);
    });
    $('btnRetry').addEventListener('click', () => {
      logEvent({ type: 'retry', board: this.state.board.id });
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
    this.index = i;
    this.state = new PuzzleState(LEVELS[i]);
    this.undos = 0;
    this.selected = -1;
    this.step = 0;
    this.warnKey = '';
    $('boardHint').textContent = '';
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
    try { localStorage.setItem(SAVE_KEY, b.id); } catch { /* private mode: start from level 1 next time */ }
    logEvent({ type: 'start', board: b.id });
    this.syncHud();
    this.wake();
  }

  private onReveal(cell: number, result: 'found' | 'empty' | 'ignored') {
    const st = this.state;
    if (result === 'found') {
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
    logEvent({ type: 'finish', board: st.board.id, ms, misses: st.missCount, undos: this.undos });
    this.endTimer = window.setTimeout(() => {
      const secs = Math.round(ms / 1000);
      const time = secs >= 60 ? `${Math.floor(secs / 60)}m ${secs % 60}s` : `${secs}s`;
      const miss = st.missCount === 0 ? 'no misses' : st.missCount === 1 ? '1 miss' : `${st.missCount} misses`;
      $('finishStats').textContent = `${st.board.name} · ${time} · ${miss}`;
      $('finishKicker').textContent = `All ${st.n} found`;
      $('btnNext').textContent = this.index === LEVELS.length - 1 ? 'BACK TO LEVEL 1' : 'NEXT PUZZLE';
      $('finish').hidden = false;
      this.finishShownAt = performance.now();
    }, FINISH_MS - 250);
  }

  private fail() {
    const st = this.state;
    // The board stays fully visible (with every red X); the Retry bar takes the controls' place.
    $('failStats').textContent = `${st.board.name} · found ${st.foundCount} of ${st.n}`;
    $('controls').hidden = true;
    $('failed').hidden = false;
  }

  private syncHud() {
    const st = this.state;
    const m = $('misses');
    m.innerHTML = `Misses <b>${st.missCount}</b>/${MAX_MISSES}`;
    m.classList.toggle('has', st.missCount > 0);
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
  }

  private warnText(groups: Group[]) {
    const g = groups[0];
    const where = g.type === 'row' ? `in row ${g.index + 1}` : g.type === 'col' ? `in column ${g.index + 1}` : `for ${COLORS[g.index].name}`;
    const more = groups.length > 1 ? ` (and ${groups.length - 1} more)` : '';
    return `No candidates left ${where}${more}. Check your marks.`;
  }

  private float(cell: number, text: string, kind: 'miss' | 'hint') {
    const p = this.view.cellCenter(cell);
    const el = document.createElement('div');
    el.className = `float ${kind}`;
    el.textContent = text;
    const layer = $('floatLayer');
    const w = layer.clientWidth;
    el.style.left = `${Math.min(w - 80, Math.max(80, p.x))}px`;
    el.style.top = `${p.y - this.view.geom.pitch * 0.75}px`;
    layer.append(el);
    window.setTimeout(() => el.remove(), 950);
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
    const fs = Math.min(r.height * 0.5, r.width / 8.6);
    g.font = `800 ${fs}px -apple-system, "Helvetica Neue", Arial, sans-serif`;
    const spacing = fs * 0.12;
    const width = [...'SPACEDKU'].reduce((w, ch) => w + g.measureText(ch).width + spacing, 0) + fs * 1.2;
    drawOrbWordmark(g, 'SPACED', 'KU', Math.min(r.width / 2, width / 2 + 4), r.height / 2, fs);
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
