// App icon and launch image, drawn from the game's own pieces (crystal tiles and Blip the alien).
// Crystalien does not use the Cnmbuck orb (Chris, 2026-12-06).

import { drawAlien, drawCrystal, drawMark, roundRect, setRenderScale } from '../render/crystal';
import { drawName, GAME_SUBTITLE } from './title';
import { gemImage, gemRect, gemsReady } from '../render/gems';

function canvas(w: number, h: number) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return { c, g: c.getContext('2d')! };
}

function backdrop(g: CanvasRenderingContext2D, w: number, h: number) {
  g.fillStyle = '#070C13'; g.fillRect(0, 0, w, h);
  const glow = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, Math.max(w, h) * 0.6);
  glow.addColorStop(0, 'rgba(19,40,70,0.95)'); glow.addColorStop(1, 'rgba(7,12,19,0)');
  g.fillStyle = glow; g.fillRect(0, 0, w, h);
}

function glowAt(g: CanvasRenderingContext2D, x: number, y: number, r: number, a = 0.35) {
  const glow = g.createRadialGradient(x, y, 0, x, y, r);
  glow.addColorStop(0, `rgba(0,200,255,${a})`); glow.addColorStop(1, 'rgba(0,150,255,0)');
  g.fillStyle = glow; g.fillRect(x - r, y - r, r * 2, r * 2);
}

function grid(g: CanvasRenderingContext2D, size: number, n: number, colors: number[], cellK: number) {
  const cell = size * cellK, gap = cell * 0.066, total = cell * n + gap * (n - 1);
  const x0 = (size - total) / 2, y0 = (size - total) / 2;
  g.fillStyle = '#04070C';
  roundRect(g, x0 - gap * 2, y0 - gap * 2, total + gap * 4, total + gap * 4, cell * 0.2); g.fill();
  const at = (i: number) => ({ x: x0 + (i % n) * (cell + gap), y: y0 + Math.floor(i / n) * (cell + gap) });
  colors.forEach((col, i) => { const { x, y } = at(i); drawCrystal(g, col, x, y, cell, false); });
  return { cell, at };
}

/** Icon concepts: 1 alien climbing out of one big crystal, 2 alien in the middle of a 3×3 grid,
 *  3 a 4×4 board in play (white X marks, alien found). */
export function renderIconConcept(n: number, size = 1024): HTMLCanvasElement {
  setRenderScale(1);
  const { c, g } = canvas(size, size);
  backdrop(g, size, size);
  if (n === 1) {
    const s = size * 0.62, x = (size - s) / 2, y = size * 0.34;
    glowAt(g, size / 2, y + s * 0.3, s * 0.9);
    drawCrystal(g, 6, x, y, s, false);
    drawAlien(g, size / 2, y + s * 0.32, s * 0.95, 1, 0, { wave: 1, waveAngle: 0.6 });
  } else if (n === 2) {
    const { cell, at } = grid(g, size, 3, [5, 6, 7, 4, 6, 0, 1, 2, 3], 0.27);
    const { x, y } = at(4);
    glowAt(g, x + cell / 2, y + cell / 2, cell * 1.1, 0.5);
    drawAlien(g, x + cell / 2, y + cell * 0.78, cell * 1.45, 1, 0, { smile: 1 });
  } else {
    const cols = [0, 0, 1, 1, 3, 0, 1, 2, 3, 3, 2, 2, 3, 4, 4, 2];
    const { cell, at } = grid(g, size, 4, cols, 0.205);
    for (const i of [0, 1, 4, 5, 8, 12, 13, 15]) { const { x, y } = at(i); drawMark(g, x, y, cell); }
    const { x, y } = at(6);
    glowAt(g, x + cell / 2, y + cell / 2, cell, 0.45);
    drawAlien(g, x + cell / 2, y + cell * 0.8, cell * 1.5, 1, 0, { wave: 1, waveAngle: 0.6 });
  }
  return c;
}

/** 1024 app icon (iOS masks the corners). */
export const ICON_CONCEPT = 1;
export function renderAppIcon(size = 1024): HTMLCanvasElement {
  return renderIconConcept(ICON_CONCEPT, size);
}

/** 2732 square launch image (centre-cropped by iOS). */
export function renderLaunch(size = 2732): HTMLCanvasElement {
  const { c, g } = canvas(size, size);
  backdrop(g, size, size);
  drawName(g, size / 2, size / 2 - size * 0.01, size * 0.04);
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillStyle = 'rgba(190,214,232,0.95)';
  g.font = `700 ${size * 0.0135}px -apple-system, "Helvetica Neue", Arial, sans-serif`;
  g.fillText([...GAME_SUBTITLE].join('\u200A'), size / 2, size / 2 + size * 0.035);
  g.fillStyle = 'rgba(143,168,185,0.9)';
  g.font = `700 ${size * 0.012}px -apple-system, "Helvetica Neue", Arial, sans-serif`;
  g.fillText('CNMBUCK STUDIOS', size / 2, size / 2 + size * 0.1);
  return c;
}

/**
 * Game Center leaderboard art (Chris, 2026-12-13): 1024×1024, opaque, uploaded in App Store Connect (not shipped in
 * the app). No text, so it reads in every language. 'streak' Best level streak, 'level' Highest level, 'daily' Daily streak.
 */
/** The game's own cut-gem render when it has loaded (it has, once the app is running), else the flat crystal. */
function gem(g: CanvasRenderingContext2D, col: number, x: number, y: number, s: number, _dim = false) {
  const im = gemsReady() ? gemImage(col) : undefined;
  if (!im) { drawCrystal(g, col, x, y, s, false); return; }
  const r = gemRect(s);
  g.save(); g.shadowColor = 'rgba(0,0,0,0.55)'; g.shadowBlur = s * 0.12; g.shadowOffsetY = s * 0.05;
  g.drawImage(im, x + r.x, y + r.y, r.w, r.w);
  g.restore();
}

export function renderLeaderboardArt(kind: 'streak' | 'level' | 'daily', size = 1024): HTMLCanvasElement {
  setRenderScale(1);
  const { c, g } = canvas(size, size);
  backdrop(g, size, size);
  // A few stars.
  let seed = kind.length * 977;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 70; i++) {
    g.fillStyle = `rgba(210,240,255,${0.25 + rnd() * 0.6})`;
    g.beginPath(); g.arc(rnd() * size, rnd() * size, 1 + rnd() * 2.6, 0, Math.PI * 2); g.fill();
  }
  const s = size;
  if (kind === 'streak') {
    // Crystals climbing like steps, a cyan-to-violet streak trailing behind, Blip waving on the top step.
    const cell = s * 0.2;
    const steps = [[0.12, 0.64, 3], [0.36, 0.52, 4], [0.6, 0.40, 6]] as const;
    const trail = g.createLinearGradient(s * 0.1, s * 0.8, s * 0.8, s * 0.3);
    trail.addColorStop(0, 'rgba(89,221,235,0)'); trail.addColorStop(0.5, 'rgba(89,221,235,0.55)'); trail.addColorStop(1, 'rgba(155,123,255,0.85)');
    g.strokeStyle = trail; g.lineWidth = s * 0.05; g.lineCap = 'round';
    g.beginPath(); g.moveTo(s * 0.06, s * 0.95); g.quadraticCurveTo(s * 0.5, s * 0.92, s * 0.82, s * 0.5); g.stroke();
    g.lineWidth = s * 0.018; g.strokeStyle = 'rgba(198,255,255,0.8)';
    g.beginPath(); g.moveTo(s * 0.12, s * 0.94); g.quadraticCurveTo(s * 0.52, s * 0.9, s * 0.8, s * 0.53); g.stroke();
    for (const [x, y, col] of steps) gem(g, col, s * x, s * y, cell, false);
    const [tx, ty] = steps[2];
    glowAt(g, s * tx + cell / 2, s * ty, cell * 1.6, 0.4);
    drawAlien(g, s * tx + cell / 2, s * ty + cell * 0.3, cell * 1.6, 1, 0, { wave: 1, waveAngle: 0.7, smile: 1 });
  } else if (kind === 'level') {
    // A tower of crystals reaching up, a gold star at the summit and Blip on top.
    const cell = s * 0.16, x = s * 0.4 - cell / 2;
    const cols = [0, 2, 3, 5];
    cols.forEach((col, i) => gem(g, col, x, s * 0.86 - cell - i * cell * 1.02 + cell * 0.12, cell, false));
    const topY = s * 0.86 - cell - (cols.length - 1) * cell * 1.02 + cell * 0.12;
    glowAt(g, s * 0.4, topY - cell * 0.3, cell * 2, 0.45);
    drawAlien(g, s * 0.4, topY + cell * 0.32, cell * 1.55, 1, 0, { wave: 1, waveAngle: -0.5 });
    // Gold star above.
    const cx = s * 0.7, cy = s * 0.24, R = s * 0.1;
    const sg = g.createRadialGradient(cx, cy, 0, cx, cy, R * 2.6);
    sg.addColorStop(0, 'rgba(255,216,107,0.55)'); sg.addColorStop(1, 'rgba(255,216,107,0)');
    g.fillStyle = sg; g.fillRect(cx - R * 3, cy - R * 3, R * 6, R * 6);
    g.beginPath();
    for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5, r = i % 2 ? R * 0.45 : R; g.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r); }
    g.closePath();
    const fill = g.createLinearGradient(cx, cy - R, cx, cy + R);
    fill.addColorStop(0, '#FFF1B8'); fill.addColorStop(1, '#FFB547');
    g.fillStyle = fill; g.fill();
  } else {
    // Seven crystals in a ring, one for each day of the week, around Blip with a happy closed-eye smile.
    const R = s * 0.33, cell = s * 0.15;
    const cols = [0, 1, 2, 3, 4, 5, 6];
    g.strokeStyle = 'rgba(89,221,235,0.35)'; g.lineWidth = s * 0.012;
    g.beginPath(); g.arc(s / 2, s / 2, R, 0, Math.PI * 2); g.stroke();
    cols.forEach((col, i) => {
      const a = -Math.PI / 2 + (i * Math.PI * 2) / cols.length;
      gem(g, col, s / 2 + Math.cos(a) * R - cell / 2, s / 2 + Math.sin(a) * R - cell / 2, cell, false);
    });
    glowAt(g, s / 2, s / 2, s * 0.25, 0.5);
    drawAlien(g, s / 2, s * 0.62, s * 0.36, 1, 0, { smile: 1 });
  }
  return c;
}
