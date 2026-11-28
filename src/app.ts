// Spacedoku app shell: one screen, opens straight onto the first board.

import { drawOrbWordmark } from './brand/orb-wordmark';
import { BoardGestures } from './game/gesture';
import { clearPlaytestLog, logEvent, playtestLog, summarize } from './game/playtest';
import { MAX_MISSES, PuzzleState } from './game/state';
import { haptic } from './platform/haptics';
import { BOARDS } from './puzzle/boards';
import { BoardView, FINISH_MS, FOUND_MS, MISS_MS } from './render/boardView';
import { preloadGems } from './render/gems';
import { BoardInput } from './ui/input';

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;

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

  constructor() {
    this.view = new BoardView($<HTMLCanvasElement>('board'));
    this.state = new PuzzleState(BOARDS[0]);
    this.gestures = new BoardGestures(() => this.state, {
      mark: (cell, on) => { this.view.play(on ? 'mark' : 'unmark', cell); haptic('select'); this.syncHud(); this.wake(); },
      doubleClear: (cell) => {
        this.view.play('unmark', cell); haptic('select');
        logEvent({ type: 'clear-by-double-tap', board: this.state.board.id, cell });
        this.syncHud(); this.wake();
      },
      reveal: (cell, result) => this.onReveal(cell, result),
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
      this.load((this.index + 1) % BOARDS.length);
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
    BOARDS.forEach((b, i) => {
      const btn = document.createElement('button');
      btn.className = 'btn btn-secondary'; btn.textContent = String(b.number); btn.setAttribute('aria-label', `Play board ${b.number}, ${b.name}`);
      btn.addEventListener('click', () => { $('playtest').hidden = true; this.load(i); });
      boards.append(btn);
    });

    window.addEventListener('resize', () => this.layout());
    document.fonts?.ready.then(() => this.drawWordmark());
    preloadGems().then(() => this.layout());
    this.load(0);
    this.layout();
  }

  /** Starts a fresh attempt on board i: board, marks and both counters reset. */
  load(i: number) {
    window.clearTimeout(this.endTimer);
    this.gestures.reset();
    this.index = i;
    this.state = new PuzzleState(BOARDS[i]);
    this.undos = 0;
    this.view.resetFx();
    $('finish').hidden = true;
    $('failed').hidden = true;
    $('controls').hidden = false;
    const b = BOARDS[i];
    $('boardName').textContent = `${b.number} · ${b.name}`;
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
      this.bump('found');
      if (st.foundCount === 1) $('boardHint').classList.add('flash');
      if (st.complete) this.endTimer = window.setTimeout(() => this.finish(), FOUND_MS);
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

  private bump(id: 'found' | 'misses') {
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
      $('btnNext').textContent = this.index === BOARDS.length - 1 ? 'BACK TO BOARD 1' : 'NEXT PUZZLE';
      $('finish').hidden = false;
      this.finishShownAt = performance.now();
    }, FINISH_MS - 250);
  }

  private fail() {
    const st = this.state;
    // The board stays fully visible (with every red X); the Retry bar takes the controls' place.
    $('failStats').textContent = `${st.board.name} · found ${st.foundCount} of 9`;
    $('controls').hidden = true;
    $('failed').hidden = false;
  }

  private syncHud() {
    const st = this.state;
    $('found').innerHTML = `Found <b>${st.foundCount}</b>/9`;
    const m = $('misses');
    m.innerHTML = `Misses <b>${st.missCount}</b>/${MAX_MISSES}`;
    m.classList.toggle('has', st.missCount > 0);
    const hint = $('boardHint');
    const after = st.foundCount > 0;
    hint.textContent = after ? st.board.hintAfter : st.board.hint;
    hint.classList.toggle('after', after);
    $<HTMLButtonElement>('btnUndo').disabled = !st.canUndo;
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
    };
    this.raf = requestAnimationFrame(tick);
  }
}
