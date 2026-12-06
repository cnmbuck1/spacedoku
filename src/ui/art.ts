// App icon and launch image, drawn from the game's own pieces (crystal tiles and Blip the alien).
// Crystalien does not use the Cnmbuck orb (Chris, 2026-12-06).

import { drawAlien, drawCrystal, drawMark, roundRect, setRenderScale } from '../render/crystal';
import { drawName, GAME_SUBTITLE } from './title';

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
