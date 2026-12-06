// App icon and launch image, drawn from the game's own pieces: a 3×3 patch of crystal tiles with the
// Cnmbuck orb in a lit capsule at the centre, and the orb above the CRYSTALIEN name
// and its sudoku subtitle on the launch image.

import { drawOrbIcon } from '../brand/cnmbuck-orb';
import { drawName, GAME_SUBTITLE } from './title';
import { drawCrystal, roundRect, setRenderScale } from '../render/crystal';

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

/** 1024 app icon (iOS masks the corners). */
export function renderAppIcon(size = 1024): HTMLCanvasElement {
  setRenderScale(1);
  const { c, g } = canvas(size, size);
  backdrop(g, size, size);
  const cell = size * 0.27, gap = size * 0.018, total = cell * 3 + gap * 2;
  const x0 = (size - total) / 2, y0 = (size - total) / 2;
  const colors = [5, 6, 7, 4, -1, 0, 3, 2, 1];
  g.save();
  g.fillStyle = '#04070C';
  roundRect(g, x0 - gap * 2, y0 - gap * 2, total + gap * 4, total + gap * 4, cell * 0.2); g.fill();
  g.restore();
  colors.forEach((col, i) => {
    const x = x0 + (i % 3) * (cell + gap), y = y0 + Math.floor(i / 3) * (cell + gap);
    if (col >= 0) drawCrystal(g, col, x, y, cell, false);
    else {
      g.fillStyle = '#0B1424'; roundRect(g, x, y, cell, cell, cell * 0.1); g.fill();
    }
  });
  // The orb in the centre well, at full brand size with its halo.
  const box = cell * 1.5;
  drawOrbIcon(g, box, size / 2 - box / 2, size / 2 - box / 2);
  return c;
}

/** 2732 square launch image (centre-cropped by iOS). */
export function renderLaunch(size = 2732): HTMLCanvasElement {
  const { c, g } = canvas(size, size);
  backdrop(g, size, size);
  const orb = size * 0.075;
  drawOrbIcon(g, orb, size / 2 - orb / 2, size / 2 - size * 0.07 - orb / 2);
  drawName(g, size / 2, size / 2, size * 0.04);
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillStyle = 'rgba(190,214,232,0.95)';
  g.font = `700 ${size * 0.0135}px -apple-system, "Helvetica Neue", Arial, sans-serif`;
  g.fillText([...GAME_SUBTITLE].join('\u200A'), size / 2, size / 2 + size * 0.04);
  g.fillStyle = 'rgba(143,168,185,0.9)';
  g.font = `700 ${size * 0.012}px -apple-system, "Helvetica Neue", Arial, sans-serif`;
  g.fillText('CNMBUCK STUDIOS', size / 2, size / 2 + size * 0.1);
  return c;
}
