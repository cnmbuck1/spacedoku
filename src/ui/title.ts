// The CRYSTALIEN title. The name has no O, so the brand kit's orb-as-O wordmark can't be used; the orb sits
// in front of the name instead, and the letters use the same glow and spacing as drawOrbWordmark.
import { drawOrbIcon } from '../brand/cnmbuck-orb';

export const GAME_NAME = 'CRYSTALIEN';
export const GAME_SUBTITLE = 'A SUDOKU-STYLE ALIEN HUNT';

const font = (fs: number) => `800 ${fs}px -apple-system, "Helvetica Neue", Arial, sans-serif`;

/** Width of the name at font size fs (letters only). */
export function nameWidth(g: CanvasRenderingContext2D, fs: number) {
  g.save(); g.font = font(fs);
  const spacing = fs * 0.12;
  const w = [...GAME_NAME].reduce((s, ch) => s + g.measureText(ch).width + spacing, 0) - spacing;
  g.restore();
  return w;
}

/** Glowing letters, centred at (cx, cy). */
export function drawName(g: CanvasRenderingContext2D, cx: number, cy: number, fs: number) {
  g.save();
  g.font = font(fs);
  g.textBaseline = 'middle';
  const spacing = fs * 0.12;
  let x = cx - nameWidth(g, fs) / 2;
  for (const ch of GAME_NAME) {
    g.shadowColor = '#0a8cff'; g.shadowBlur = fs * 0.35;
    g.fillStyle = '#eaf6ff'; g.fillText(ch, x, cy);
    g.shadowBlur = 0;
    x += g.measureText(ch).width + spacing;
  }
  g.restore();
}

/** Orb + name on one line, left edge at x. Returns the total width. */
export function drawOrbTitle(g: CanvasRenderingContext2D, x: number, cy: number, fs: number) {
  const orbBox = fs * 1.5, orbW = orbBox * 0.8, gap = fs * 0.25;
  drawOrbIcon(g, orbBox, x + orbW / 2 - orbBox / 2, cy - orbBox / 2);
  const w = nameWidth(g, fs);
  drawName(g, x + orbW + gap + w / 2, cy, fs);
  return orbW + gap + w;
}

/** Width drawOrbTitle would use at font size fs. */
export const orbTitleWidth = (g: CanvasRenderingContext2D, fs: number) => fs * 1.2 + fs * 0.25 + nameWidth(g, fs);
