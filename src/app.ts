// Spacedoku Build 01 app shell: one screen, opens straight onto the first board.

import { drawOrbWordmark } from './brand/orb-wordmark';
import { clearPlaytestLog, logEvent, playtestLog, summarize } from './game/playtest';
import { PuzzleState } from './game/state';
import { haptic } from './platform/haptics';
import { BOARDS } from './puzzle/boards';
import { BoardView, FOUND_MS } from './render/boardView';
import { BoardInput } from './ui/input';

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;

export class App {
  index = 0;
  state: PuzzleState;
  readonly view: BoardView;
  private raf = 0;
  private undos = 0;
  private finishShownAt = 0;
  private finishTimer = 0;
  private wordTaps: number[] = [];

  constructor() {
    this.view = new BoardView($<HTMLCanvasElement>('board'));
    this.state = new PuzzleState(BOARDS[0]);
    new BoardInput(this.view.canvas, {
      state: () => this.state,
      geom: () => this.view.geom,
      enabled: () => !this.state.complete,
      onMark: (cell, on) => { this.view.play(on ? 'mark' : 'unmark', cell); if (on) haptic('select'); this.wake(); },
      onStrokeEnd: () => { this.syncHud(); this.wake(); },
      onRevealTap: (cell) => this.reveal(cell),
      onRevealCancel: () => { this.state.disarmReveal(); this.toast('Reveal cancelled'); this.syncHud(); this.wake(); },
    });
    $('btnReveal').addEventListener('click', () => {
      if (this.state.mode === 'reveal') this.state.disarmReveal(); else { this.state.armReveal(); haptic('select'); }
      this.syncHud(); this.wake();
    });
    $('btnUndo').addEventListener('click', () => {
      if (this.state.mode === 'reveal') this.state.disarmReveal();
      const changed = this.state.undo();
      if (changed.length) { this.undos++; for (const c of changed) this.view.play(this.state.marks[c] ? 'mark' : 'unmark', c); haptic('select'); }
      this.syncHud(); this.wake();
    });
    $('btnRestart').addEventListener('click', () => {
      logEvent({ type: 'restart', board: this.state.board.id, found: this.state.foundCount });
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
    this.load(0);
    this.layout();
  }

  load(i: number) {
    window.clearTimeout(this.finishTimer);
    this.index = i;
    this.state = new PuzzleState(BOARDS[i]);
    this.undos = 0;
    this.view.resetFx();
    $('finish').hidden = true;
    const b = BOARDS[i];
    $('boardName').textContent = `${b.number} · ${b.name}`;
    $('boardHint').textContent = b.hint;
    logEvent({ type: 'start', board: b.id });
    this.syncHud();
    this.wake();
  }

  private reveal(cell: number) {
    const st = this.state;
    const res = st.reveal(cell);
    if (res === 'blocked') {
      this.float(cell, st.marks[cell] ? 'Remove the X first' : 'Already open', 'hint');
      haptic('invalid');
    } else if (res === 'found') {
      this.view.play('found', cell);
      haptic('record');
      logEvent({ type: 'found', board: st.board.id, cell, at: Math.round(performance.now() - st.startedAt) });
      const el = $('found'); el.classList.add('bump'); window.setTimeout(() => el.classList.remove('bump'), 600);
      if (st.complete) this.finishTimer = window.setTimeout(() => this.finish(), FOUND_MS - 700);
    } else {
      this.view.play('miss', cell);
      this.float(cell, 'Empty', 'miss');
      haptic('invalid');
      const m = st.missLog[st.missLog.length - 1];
      logEvent({ type: 'miss', board: st.board.id, cell, at: m.at, armedFor: m.armedFor, found: m.found });
    }
    this.syncHud();
    this.wake();
  }

  private finish() {
    const st = this.state;
    this.view.playFinish();
    haptic('levelup');
    this.wake();
    const ms = Math.round((st.finishedAt ?? performance.now()) - st.startedAt);
    logEvent({ type: 'finish', board: st.board.id, ms, misses: st.misses.size, undos: this.undos });
    this.finishTimer = window.setTimeout(() => {
      const secs = Math.round(ms / 1000);
      const time = secs >= 60 ? `${Math.floor(secs / 60)}m ${secs % 60}s` : `${secs}s`;
      const miss = st.misses.size === 0 ? 'no wrong reveals' : st.misses.size === 1 ? '1 wrong reveal' : `${st.misses.size} wrong reveals`;
      $('finishStats').textContent = `${st.board.name} · ${time} · ${miss}`;
      $('btnNext').textContent = this.index === BOARDS.length - 1 ? 'BACK TO BOARD 1' : 'NEXT PUZZLE';
      $('finish').hidden = false;
      this.finishShownAt = performance.now();
    }, 1250);
  }

  private syncHud() {
    const st = this.state;
    $('found').innerHTML = `Found <b>${st.foundCount}</b> / 9`;
    const rv = $<HTMLButtonElement>('btnReveal');
    rv.setAttribute('aria-pressed', String(st.mode === 'reveal'));
    rv.disabled = st.complete;
    $('revealSub').textContent = st.mode === 'reveal' ? 'tap a tile to open' : 'then tap a tile';
    $<HTMLButtonElement>('btnUndo').disabled = !st.canUndo || st.complete;
    $<HTMLButtonElement>('btnRestart').disabled = false;
  }

  private float(cell: number, text: string, kind: 'miss' | 'hint') {
    const p = this.view.cellCenter(cell);
    const el = document.createElement('div');
    el.className = `float ${kind}`;
    el.textContent = text;
    const layer = $('floatLayer');
    const w = layer.clientWidth;
    el.style.left = `${Math.min(w - 60, Math.max(60, p.x))}px`;
    el.style.top = `${p.y - this.view.geom.pitch * 0.7}px`;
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
    const fs = r.height * 0.5;
    // drawOrbWordmark centres the word; measure it to left-align inside the canvas.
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
      this.raf = this.view.busy(now, this.state) ? requestAnimationFrame(tick) : 0;
    };
    this.raf = requestAnimationFrame(tick);
  }
}
