// The CRYSTALIEN title: glowing letters, no orb (Chris, 2026-12-06: Crystalien does not use the Cnmbuck orb).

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

