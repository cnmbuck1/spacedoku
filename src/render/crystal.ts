// Board pieces, drawn with Canvas 2D like BLOQ.
//  - paintFrame: BLOQ's machined frame and recessed well (src/render/blocks.ts paintFrame), with the cyan
//    corner strips kept for Reveal mode.
//  - crystal tiles: BLOQ's bevelled tile construction (four chamfers lit from the top left around a face),
//    re-cut as a gem: translucent colored face, facet lines and one small sparkle. No glow, so the grid stays
//    easy to scan.
//  - the X mark and Blip, the Build 01 alien.

import { CRYSTALS, THEME, mix, rgba } from './theme';

export function roundRect(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  const rr = Math.max(0, Math.min(r, w / 2, h / 2));
  g.beginPath();
  g.moveTo(x + rr, y);
  g.arcTo(x + w, y, x + w, y + h, rr);
  g.arcTo(x + w, y + h, x, y + h, rr);
  g.arcTo(x, y + h, x, y, rr);
  g.arcTo(x, y, x + w, y, rr);
  g.closePath();
}

/** BLOQ's machined metal frame around a recessed well. `accent` lights the cyan corner strips. */
export function paintFrame(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number, rim: number, accent: number) {
  g.save();
  g.shadowColor = 'rgba(0,0,0,0.6)'; g.shadowBlur = rim * 3; g.shadowOffsetY = rim;
  g.fillStyle = '#1B2733';
  roundRect(g, x, y, w, h, r); g.fill();
  g.restore();
  const metal = g.createLinearGradient(x, y, x, y + h);
  metal.addColorStop(0, '#3A4D5D'); metal.addColorStop(0.08, '#2A3A48'); metal.addColorStop(0.92, '#1C2834'); metal.addColorStop(1, '#141D27');
  g.fillStyle = metal;
  roundRect(g, x, y, w, h, r); g.fill();
  g.strokeStyle = 'rgba(200,225,240,0.28)'; g.lineWidth = 1;
  roundRect(g, x + 0.5, y + 0.5, w - 1, h - 1, r); g.stroke();
  const wx = x + rim, wy = y + rim, ww = w - rim * 2, wh = h - rim * 2, wr = Math.max(2, r - rim * 0.6);
  g.fillStyle = THEME.well;
  roundRect(g, wx, wy, ww, wh, wr); g.fill();
  g.save();
  roundRect(g, wx, wy, ww, wh, wr); g.clip();
  const inner = g.createLinearGradient(0, wy, 0, wy + rim * 2.5);
  inner.addColorStop(0, 'rgba(0,0,0,0.6)'); inner.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = inner; g.fillRect(wx, wy, ww, rim * 2.5);
  g.restore();
  g.strokeStyle = 'rgba(169,196,212,0.12)'; g.lineWidth = 1;
  g.beginPath(); g.moveTo(wx + wr, wy + wh + 0.5); g.lineTo(wx + ww - wr, wy + wh + 0.5); g.stroke();
  if (accent > 0) {
    // Reveal armed: the frame edge lights up cyan as well as the corner strips.
    g.strokeStyle = rgba(THEME.accent, 0.25 + 0.35 * accent); g.lineWidth = 2;
    roundRect(g, x + 1, y + 1, w - 2, h - 2, r); g.stroke();
    g.save();
    g.strokeStyle = rgba(THEME.accent, 0.35 + 0.5 * accent); g.lineWidth = Math.max(1.5, rim * 0.3); g.lineCap = 'round';
    g.shadowColor = THEME.accent; g.shadowBlur = rim * accent;
    const L = Math.min(w, h) * 0.12, o = rim * 0.45;
    const seg = (x1: number, y1: number, x2: number, y2: number) => { g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke(); };
    seg(x + r, y + o, x + r + L, y + o); seg(x + w - r - L, y + o, x + w - r, y + o);
    seg(x + r, y + h - o, x + r + L, y + h - o); seg(x + w - r - L, y + h - o, x + w - r, y + h - o);
    g.restore();
  }
}

/** Paints one crystal tile filling (0,0,s,s). */
function paintCrystal(g: CanvasRenderingContext2D, s: number, look: { base: string; hi: string; lo: string }) {
  const r = s * 0.1;
  const b = Math.max(2, s * 0.16); // chamfer width
  g.save();
  roundRect(g, 0, 0, s, s, r); g.clip();
  const quad = (pts: number[], fill: string | CanvasGradient) => {
    g.beginPath(); g.moveTo(pts[0], pts[1]);
    for (let i = 2; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1]);
    g.closePath(); g.fillStyle = fill; g.fill();
  };
  const ix = b, iy = b, iw = s - b * 2, ih = s - b * 2;
  // Chamfers: top brightest, left lit, right shaded, bottom darkest (BLOQ's lighting).
  quad([0, 0, s, 0, ix + iw, iy, ix, iy], mix(look.hi, look.base, 0.25));
  quad([0, 0, ix, iy, ix, iy + ih, 0, s], mix(look.hi, look.base, 0.6));
  quad([s, 0, s, s, ix + iw, iy + ih, ix + iw, iy], mix(look.base, look.lo, 0.45));
  quad([0, s, ix, iy + ih, ix + iw, iy + ih, s, s], mix(look.base, look.lo, 0.7));
  // Table (face): light passing through, brighter low down where it exits the stone.
  const face = g.createLinearGradient(ix, iy, ix + iw, iy + ih);
  face.addColorStop(0, mix(look.base, look.lo, 0.2));
  face.addColorStop(0.55, look.base);
  face.addColorStop(1, mix(look.base, look.hi, 0.35));
  g.fillStyle = face;
  g.fillRect(ix, iy, iw, ih);
  // Facet lines: two crossing cuts across the table and the chamfer seams.
  g.strokeStyle = rgba(look.hi, 0.28); g.lineWidth = Math.max(0.6, s * 0.018);
  g.beginPath();
  g.moveTo(ix, iy + ih * 0.55); g.lineTo(ix + iw * 0.45, iy); g.moveTo(ix + iw * 0.45, iy + ih); g.lineTo(ix + iw, iy + ih * 0.4);
  g.stroke();
  g.strokeStyle = rgba(look.lo, 0.45);
  g.beginPath();
  g.moveTo(0, 0); g.lineTo(ix, iy); g.moveTo(s, 0); g.lineTo(ix + iw, iy); g.moveTo(0, s); g.lineTo(ix, iy + ih); g.moveTo(s, s); g.lineTo(ix + iw, iy + ih);
  g.stroke();
  g.strokeStyle = rgba(look.lo, 0.5);
  g.strokeRect(ix + 0.3, iy + 0.3, iw - 0.6, ih - 0.6);
  // One small sparkle, kept soft and low so the grid reads as color first.
  const sp = g.createRadialGradient(ix + iw * 0.28, iy + ih * 0.26, 0, ix + iw * 0.28, iy + ih * 0.26, iw * 0.4);
  sp.addColorStop(0, 'rgba(255,255,255,0.3)'); sp.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = sp; g.fillRect(ix, iy, iw, ih);
  g.restore();
  // Crisp top edge.
  g.strokeStyle = 'rgba(255,255,255,0.45)'; g.lineWidth = Math.max(0.7, s * 0.02);
  g.beginPath(); g.moveTo(r, 0.6); g.lineTo(s - r, 0.6); g.stroke();
}

const cache = new Map<string, HTMLCanvasElement>();
let dpr = 1;
export function setRenderScale(scale: number) { if (scale !== dpr) { dpr = scale; cache.clear(); } }

/** Cached crystal sprite. `dim` darkens the stone (marked tiles), keeping its hue. */
function crystalSprite(color: number, s: number, dim: boolean): HTMLCanvasElement {
  const key = `${color}|${Math.round(s * 4)}|${dim ? 1 : 0}`;
  let c = cache.get(key);
  if (!c) {
    c = document.createElement('canvas');
    const px = Math.ceil(s * dpr);
    c.width = px; c.height = px;
    const g = c.getContext('2d')!;
    g.scale(px / s, px / s);
    const base = CRYSTALS[color];
    // Dimmed toward the stone's own shadow color, so a marked tile keeps its hue.
    const look = dim ? { base: mix(base.base, base.lo, 0.55), hi: mix(base.hi, base.base, 0.6), lo: mix(base.lo, '#000000', 0.35) } : base;
    paintCrystal(g, s, look);
    cache.set(key, c);
  }
  return c;
}

export function drawCrystal(g: CanvasRenderingContext2D, color: number, x: number, y: number, s: number, dim: boolean) {
  g.drawImage(crystalSprite(color, s, dim), x, y, s, s);
}

/** The X: a white stroke on a dark outline, so it reads on every crystal, including white quartz. */
export function drawMark(g: CanvasRenderingContext2D, x: number, y: number, s: number, scale = 1, alpha = 1) {
  const cx = x + s / 2, cy = y + s / 2, d = s * 0.22 * scale;
  g.save();
  g.globalAlpha = alpha;
  g.lineCap = 'round';
  const path = () => { g.beginPath(); g.moveTo(cx - d, cy - d); g.lineTo(cx + d, cy + d); g.moveTo(cx + d, cy - d); g.lineTo(cx - d, cy + d); };
  g.strokeStyle = THEME.markEdge; g.lineWidth = Math.max(3, s * 0.15); path(); g.stroke();
  g.strokeStyle = THEME.mark; g.lineWidth = Math.max(1.8, s * 0.075); path(); g.stroke();
  g.restore();
}

/**
 * The board's X on an eliminated tile: thinner and softer than the bold X, so open crystals stand out, but still a
 * clear X on a phone (a dark hairline keeps it readable on white quartz).
 */
export function drawSoftMark(g: CanvasRenderingContext2D, x: number, y: number, s: number, scale = 1, alpha = 1) {
  const cx = x + s / 2, cy = y + s / 2, d = s * 0.2 * scale;
  g.save();
  g.globalAlpha = alpha;
  g.lineCap = 'round';
  const path = () => { g.beginPath(); g.moveTo(cx - d, cy - d); g.lineTo(cx + d, cy + d); g.moveTo(cx + d, cy - d); g.lineTo(cx - d, cy + d); };
  g.strokeStyle = 'rgba(6,10,18,0.55)'; g.lineWidth = Math.max(2.2, s * 0.085); path(); g.stroke();
  g.strokeStyle = 'rgba(232,240,250,0.8)'; g.lineWidth = Math.max(1.2, s * 0.042); path(); g.stroke();
  g.restore();
}

/** A tile a reveal opened and found empty: a small hollow ring under the X. */
export function drawEmptyRing(g: CanvasRenderingContext2D, x: number, y: number, s: number) {
  g.save();
  g.strokeStyle = rgba('#000000', 0.55); g.lineWidth = Math.max(2.5, s * 0.08);
  g.beginPath(); g.arc(x + s / 2, y + s / 2, s * 0.33, 0, Math.PI * 2); g.stroke();
  g.strokeStyle = rgba(THEME.miss, 0.85); g.lineWidth = Math.max(1.2, s * 0.035);
  g.beginPath(); g.arc(x + s / 2, y + s / 2, s * 0.33, 0, Math.PI * 2); g.stroke();
  g.restore();
}

/**
 * Blip, the Build 01 alien (original): a round mint head with one big eye, two stubby antennae with
 * glowing tips, and two small hands on the capsule rim. `rise` 0..1 is how far it has climbed out.
 * `blink` 0..1 closes the eye.
 */
/** A quick reveal expression: antenna swing (-1..1) and a startled look (0..1, wide eye, small pupil). */
export interface AlienMood {
  /** Antenna swing, -1..1. */
  wiggle?: number;
  /** Startled look, 0..1: wide eye, small pupil, antennae up. */
  startle?: number;
  /** Pupil looking left or right, -1..1. */
  look?: number;
  /** Squash and stretch of the body, around 1 (0.8 squashed, 1.15 stretched). */
  squash?: number;
  /** Head tilt in radians. */
  tilt?: number;
  /** Waving hand, 0..1 how far raised, with `waveAngle` swinging it. */
  wave?: number;
  waveAngle?: number;
  /** A happy closed-eye smile instead of the open eye, 0..1. */
  smile?: number;
  /** Which alien (the collection's species look). Omitted: Blip, the original green one-eyed alien. */
  species?: AlienLook;
}

/** How a species of alien looks: body colors, eyes, antennae and extras. All drawn in code (original art). */
export interface AlienLook {
  /** Highlight, body and shade colors. */
  body: [string, string, string];
  eyes: 1 | 2 | 3 | 4;
  antenna: 'bobble' | 'single' | 'horns' | 'none' | 'curl' | 'stalks'
    // Levels 301–600 (Chris 2026-12-13): new head-tops so the later species look new, not recolored.
    | 'leaf' | 'star' | 'halo' | 'crest' | 'feelers' | 'trio'
    // Levels 601–1000 (Chris 2026-12-19): more head-tops.
    | 'shards' | 'propeller' | 'flame' | 'bunny' | 'mushroom'
    // Levels 1001–1400 (Chris 2026-12-26): one for each of the eight new planets.
    | 'lollipop' | 'gear' | 'note' | 'bolt' | 'lamp' | 'blocks' | 'witch' | 'crown';
  /** Antenna tip color. */
  tip?: string;
  ears?: boolean;
  spots?: boolean;
  /** Head width relative to Blip's (1). */
  wide?: number;
  /** Cheek blush color. */
  blush?: string;
  /** Soft stripes across the top of the head. */
  stripes?: boolean;
  /** A dusting of tiny freckles under the eyes. */
  freckles?: boolean;
  /** A small crystal set in the forehead, this color. */
  gem?: string;
  /** Mouth: the usual smile, a little fang, a tongue poking out, or two buck teeth (601+). */
  mouth?: 'smile' | 'fang' | 'tongue' | 'teeth';
  /** Levels 601–1000: a tuft of hair on top (this color), goggles across the eyes (lens tint), a soft glow around the head. */
  tuft?: string;
  visor?: string;
  glow?: string;
  /** Levels 1001–1400: sleepy half-closed eyelids, a monocle (rim color), a mustache (this color), whiskers. */
  lids?: boolean;
  monocle?: string;
  mustache?: string;
  whiskers?: boolean;
  /** A rare shiny variant: twinkles around the head (the colors come from collection.ts shinyLook). */
  shiny?: boolean;
}

/** A gear outline with `teeth` square teeth, radius `r`, turned by `rot`. */
export function gearPath(g: CanvasRenderingContext2D, x: number, y: number, r: number, teeth: number, rot: number) {
  g.beginPath();
  const step = (Math.PI * 2) / teeth;
  for (let i = 0; i < teeth; i++) {
    const a = rot + i * step;
    for (const [da, k] of [[-0.28, 0.76], [-0.2, 1], [0.2, 1], [0.28, 0.76]] as const) g.lineTo(x + Math.cos(a + da * step) * r * k, y + Math.sin(a + da * step) * r * k);
  }
  g.closePath();
}

export function drawAlien(g: CanvasRenderingContext2D, cx: number, rimY: number, s: number, rise: number, blink = 0, mood: AlienMood = {}) {
  const wiggle = mood.wiggle ?? 0, startle = mood.startle ?? 0, look0 = mood.look ?? 0, squash = mood.squash ?? 1;
  const smile = mood.smile ?? 0, wave = mood.wave ?? 0;
  if (rise <= 0) return;
  const hr = s * 0.3; // head radius
  const headY = rimY + hr * 1.1 - rise * hr * 2.1;
  g.save();
  // Clip to above the capsule rim so it looks like it climbs out of the pod.
  g.beginPath(); g.rect(cx - s * 2, rimY - s * 3, s * 4, s * 3 + 0.5); g.clip();
  // Squash, stretch and tilt about the point where the body meets the rim.
  g.translate(cx, rimY); g.rotate(mood.tilt ?? 0); g.scale(1 / Math.sqrt(squash), squash); g.translate(-cx, -rimY);
  const look = mood.species;
  const [cLight, cMid, cShade] = look?.body ?? ['#D8FFE2', THEME.alien, THEME.alienShade];
  const hw = hr * 1.08 * (look?.wide ?? 1);
  if (look?.glow) {
    const aura = g.createRadialGradient(cx, headY, hr * 0.6, cx, headY, hr * 1.9);
    aura.addColorStop(0, look.glow); aura.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = aura; g.beginPath(); g.arc(cx, headY, hr * 1.9, 0, Math.PI * 2); g.fill();
  }
  // Antennae (Blip: two with bobbles).
  const kind = look?.antenna ?? 'bobble';
  g.strokeStyle = cShade; g.lineWidth = Math.max(1.2, s * 0.045); g.lineCap = 'round'; g.lineJoin = 'round';
  const tip = look?.tip ?? '#E8FF8A';
  if (kind === 'bobble' || kind === 'stalks') {
    for (const side of [-1, 1]) {
      const reach = kind === 'stalks' ? 1.75 : 1.35;
      const tx = cx + side * hr * (0.6 + 0.12 * startle) + wiggle * hr * 0.42, ty = headY - hr * (reach + 0.15 * startle) + Math.abs(wiggle) * hr * 0.1;
      g.beginPath(); g.moveTo(cx + side * hr * 0.35, headY - hr * 0.8); g.lineTo(tx, ty); g.stroke();
      g.fillStyle = tip;
      g.beginPath(); g.arc(tx, ty - hr * 0.03, s * (kind === 'stalks' ? 0.065 : 0.05), 0, Math.PI * 2); g.fill();
      if (kind === 'stalks') { g.fillStyle = '#16233A'; g.beginPath(); g.arc(tx, ty - hr * 0.03, s * 0.028, 0, Math.PI * 2); g.fill(); }
    }
  } else if (kind === 'single' || kind === 'curl') {
    const tx = cx + wiggle * hr * 0.5, ty = headY - hr * (1.5 + 0.15 * startle);
    g.beginPath(); g.moveTo(cx, headY - hr * 0.9);
    if (kind === 'curl') g.quadraticCurveTo(cx + hr * 0.7 + wiggle * hr * 0.3, headY - hr * 1.3, tx, ty);
    else g.lineTo(tx, ty);
    g.stroke();
    g.fillStyle = tip;
    if (kind === 'curl') { g.beginPath(); g.arc(tx - hr * 0.12, ty, hr * 0.16, 0, Math.PI * 2); g.fill(); }
    else { g.beginPath(); g.arc(tx, ty - hr * 0.03, s * 0.06, 0, Math.PI * 2); g.fill(); }
  } else if (kind === 'leaf') {
    // A sprout: short stem, one leaf that sways.
    const tx = cx + wiggle * hr * 0.35, ty = headY - hr * (1.32 + 0.12 * startle);
    g.beginPath(); g.moveTo(cx, headY - hr * 0.9); g.lineTo(tx, ty); g.stroke();
    g.fillStyle = tip;
    g.save(); g.translate(tx, ty); g.rotate(-0.6 + wiggle * 0.4);
    g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(hr * 0.42, -hr * 0.32, hr * 0.62, 0); g.quadraticCurveTo(hr * 0.3, hr * 0.22, 0, 0); g.fill();
    g.restore();
  } else if (kind === 'star') {
    // One stalk topped with a five-point star.
    const tx = cx + wiggle * hr * 0.5, ty = headY - hr * (1.55 + 0.15 * startle);
    g.beginPath(); g.moveTo(cx, headY - hr * 0.9); g.lineTo(tx, ty); g.stroke();
    g.fillStyle = tip; g.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + (i * Math.PI) / 5 + wiggle * 0.3, rr = i % 2 ? hr * 0.11 : hr * 0.26;
      g.lineTo(tx + Math.cos(a) * rr, ty + Math.sin(a) * rr);
    }
    g.closePath(); g.fill();
  } else if (kind === 'halo') {
    // A glowing ring floating over the head (no stalk).
    g.save(); g.strokeStyle = tip; g.lineWidth = Math.max(1.4, hr * 0.13); g.globalAlpha = 0.9;
    g.beginPath(); g.ellipse(cx + wiggle * hr * 0.3, headY - hr * (1.28 + 0.12 * startle), hr * 0.62, hr * 0.17, 0, 0, Math.PI * 2); g.stroke();
    g.restore();
  } else if (kind === 'crest') {
    // Three rounded fins along the top of the head, tallest in the middle.
    g.fillStyle = tip;
    for (const [dx, h] of [[-0.42, 0.42], [0, 0.62], [0.42, 0.42]] as const) {
      const bx = cx + dx * hr, by = headY - hr * Math.sqrt(Math.max(0, 1 - dx * dx * 0.9)) * 0.92;
      g.beginPath(); g.moveTo(bx - hr * 0.17, by + hr * 0.08);
      g.quadraticCurveTo(bx + wiggle * hr * 0.2, by - hr * (h + 0.1 * startle) * 1.5, bx + hr * 0.17, by + hr * 0.08); g.closePath(); g.fill();
    }
  } else if (kind === 'feelers') {
    // Two long droopy feelers that curl outward, like a moth's.
    for (const side of [-1, 1]) {
      const sx = cx + side * hr * 0.3, sy = headY - hr * 0.85;
      const tx = cx + side * hr * (1.15 + 0.1 * startle) + wiggle * hr * 0.3, ty = headY - hr * (1.05 + 0.2 * startle);
      g.beginPath(); g.moveTo(sx, sy); g.quadraticCurveTo(cx + side * hr * 0.5, headY - hr * 1.85, tx, ty); g.stroke();
      g.fillStyle = tip; g.beginPath(); g.ellipse(tx, ty, hr * 0.13, hr * 0.09, side * 0.6, 0, Math.PI * 2); g.fill();
    }
  } else if (kind === 'trio') {
    // Three short antennae fanned out, each with a dot.
    for (const side of [-1, 0, 1]) {
      const tx = cx + side * hr * 0.62 + wiggle * hr * 0.35, ty = headY - hr * ((side === 0 ? 1.55 : 1.25) + 0.15 * startle);
      g.beginPath(); g.moveTo(cx + side * hr * 0.28, headY - hr * 0.85); g.lineTo(tx, ty); g.stroke();
      g.fillStyle = tip; g.beginPath(); g.arc(tx, ty, s * 0.045, 0, Math.PI * 2); g.fill();
    }
  } else if (kind === 'shards') {
    // Three crystal spikes growing out of the head, the middle one tallest.
    for (const [dx, h, lean] of [[-0.42, 0.55, -0.35], [0, 0.85, 0], [0.42, 0.5, 0.35]] as const) {
      const bx = cx + dx * hr, by = headY - hr * 0.82 + Math.abs(dx) * hr * 0.25;
      const tx = bx + lean * hr * 0.5 + wiggle * hr * 0.15, ty = by - hr * (h + 0.12 * startle);
      const w = hr * 0.15;
      g.fillStyle = tip;
      g.beginPath(); g.moveTo(bx - w, by + hr * 0.1); g.lineTo(tx - w * 0.6, ty + hr * 0.12); g.lineTo(tx, ty); g.lineTo(tx + w * 0.6, ty + hr * 0.12); g.lineTo(bx + w, by + hr * 0.1); g.closePath(); g.fill();
      g.fillStyle = 'rgba(255,255,255,0.55)';
      g.beginPath(); g.moveTo(bx - w * 0.2, by); g.lineTo(tx - w * 0.2, ty + hr * 0.12); g.lineTo(tx, ty); g.closePath(); g.fill();
    }
  } else if (kind === 'propeller') {
    // A little beanie propeller on a short post; it spins with the wiggle.
    const px = cx + wiggle * hr * 0.2, py = headY - hr * (1.25 + 0.12 * startle);
    g.beginPath(); g.moveTo(cx, headY - hr * 0.9); g.lineTo(px, py); g.stroke();
    const spin = Math.cos((wiggle + startle) * 6);
    g.fillStyle = tip;
    for (const side of [-1, 1]) { g.beginPath(); g.ellipse(px + side * hr * 0.32 * spin, py, hr * 0.32 * Math.abs(spin) + hr * 0.04, hr * 0.08, 0, 0, Math.PI * 2); g.fill(); }
    g.fillStyle = cShade; g.beginPath(); g.arc(px, py, hr * 0.07, 0, Math.PI * 2); g.fill();
  } else if (kind === 'flame') {
    // A flickering flame on top of the head.
    const fx = cx + wiggle * hr * 0.3, base = headY - hr * 0.8, ht = hr * (0.9 + 0.15 * startle + 0.08 * Math.sin(wiggle * 9));
    for (const [k, col] of [[1, tip], [0.55, '#FFF3C4']] as const) {
      g.fillStyle = col;
      g.beginPath(); g.moveTo(fx - hr * 0.3 * k, base);
      g.quadraticCurveTo(fx - hr * 0.35 * k, base - ht * 0.6 * k, fx + wiggle * hr * 0.2, base - ht * k);
      g.quadraticCurveTo(fx + hr * 0.35 * k, base - ht * 0.6 * k, fx + hr * 0.3 * k, base); g.closePath(); g.fill();
    }
  } else if (kind === 'bunny') {
    // Two tall rounded ears standing up from the head.
    for (const side of [-1, 1]) {
      const bx = cx + side * hr * 0.38, by = headY - hr * 0.7;
      g.save(); g.translate(bx, by); g.rotate(side * (0.18 + 0.08 * startle) + wiggle * 0.2);
      g.fillStyle = cMid; g.beginPath(); g.ellipse(0, -hr * 0.55, hr * 0.2, hr * 0.62, 0, 0, Math.PI * 2); g.fill();
      g.fillStyle = tip; g.beginPath(); g.ellipse(0, -hr * 0.52, hr * 0.1, hr * 0.44, 0, 0, Math.PI * 2); g.fill();
      g.restore();
    }
  } else if (kind === 'mushroom') {
    // A spotted mushroom cap sitting on top.
    const mx = cx + wiggle * hr * 0.25, my = headY - hr * (1.05 + 0.1 * startle);
    g.fillStyle = tip;
    g.beginPath(); g.ellipse(mx, my, hr * 0.62, hr * 0.38, 0, Math.PI, Math.PI * 2); g.closePath(); g.fill();
    g.fillStyle = 'rgba(255,255,255,0.85)';
    for (const [dx, dy, r] of [[-0.3, -0.18, 0.08], [0.12, -0.28, 0.07], [0.36, -0.1, 0.06]] as const) { g.beginPath(); g.arc(mx + dx * hr, my + dy * hr, r * hr, 0, Math.PI * 2); g.fill(); }
    g.fillStyle = cLight; g.fillRect(mx - hr * 0.1, my, hr * 0.2, hr * 0.2);
  } else if (kind === 'lollipop') {
    // A swirled lollipop on a white stick.
    const tx = cx + wiggle * hr * 0.45, ty = headY - hr * (1.55 + 0.15 * startle), rr = hr * 0.31;
    g.save(); g.strokeStyle = '#FFFFFF';
    g.beginPath(); g.moveTo(cx, headY - hr * 0.9); g.lineTo(tx, ty); g.stroke();
    g.fillStyle = tip; g.beginPath(); g.arc(tx, ty, rr, 0, Math.PI * 2); g.fill();
    g.strokeStyle = 'rgba(255,255,255,0.9)'; g.lineWidth = Math.max(1, hr * 0.07);
    g.beginPath();
    for (let i = 0; i <= 24; i++) { const a = i * 0.45 + wiggle, q = (rr * 0.85 * i) / 24; g.lineTo(tx + Math.cos(a) * q, ty + Math.sin(a) * q); }
    g.stroke(); g.restore();
  } else if (kind === 'gear') {
    // A cog on a short post; it turns with the wiggle.
    const tx = cx + wiggle * hr * 0.25, ty = headY - hr * (1.42 + 0.12 * startle);
    g.beginPath(); g.moveTo(cx, headY - hr * 0.9); g.lineTo(tx, ty); g.stroke();
    g.fillStyle = tip; gearPath(g, tx, ty, hr * 0.36, 8, wiggle * 1.2); g.fill();
    g.fillStyle = cShade; g.beginPath(); g.arc(tx, ty, hr * 0.12, 0, Math.PI * 2); g.fill();
  } else if (kind === 'note') {
    // A pair of joined eighth notes floating over the head.
    const tx = cx + wiggle * hr * 0.4, ty = headY - hr * (1.24 + 0.15 * startle);
    g.save(); g.translate(tx, ty); g.rotate(wiggle * 0.25);
    g.fillStyle = tip; g.strokeStyle = tip; g.lineWidth = Math.max(1.2, hr * 0.09);
    for (const side of [-1, 1]) {
      const nx = side * hr * 0.26, ny = side < 0 ? hr * 0.06 : 0;
      g.beginPath(); g.ellipse(nx - hr * 0.09, ny, hr * 0.15, hr * 0.11, -0.35, 0, Math.PI * 2); g.fill();
      g.beginPath(); g.moveTo(nx + hr * 0.03, ny); g.lineTo(nx + hr * 0.03, ny - hr * 0.52); g.stroke();
    }
    g.beginPath(); g.moveTo(-hr * 0.27, -hr * 0.52); g.lineTo(hr * 0.335, -hr * 0.58); g.lineTo(hr * 0.335, -hr * 0.42); g.lineTo(-hr * 0.27, -hr * 0.36); g.closePath(); g.fill();
    g.restore();
  } else if (kind === 'bolt') {
    // Two zigzag lightning antennae.
    g.fillStyle = tip;
    for (const side of [-1, 1]) {
      g.save(); g.translate(cx + side * hr * 0.36 + wiggle * hr * 0.12, headY - hr * 0.78); g.rotate(side * (0.32 + 0.1 * startle)); g.scale(side, 1);
      g.beginPath(); g.moveTo(0, hr * 0.06); g.lineTo(-hr * 0.12, -hr * 0.38); g.lineTo(hr * 0.02, -hr * 0.36); g.lineTo(-hr * 0.06, -hr * 0.86);
      g.lineTo(hr * 0.24, -hr * 0.24); g.lineTo(hr * 0.09, -hr * 0.27); g.lineTo(hr * 0.13, hr * 0.02); g.closePath(); g.fill();
      g.restore();
    }
  } else if (kind === 'lamp') {
    // A bent stalk with a little paper lantern hanging from it, glowing.
    const hx = cx + hr * (0.62 + wiggle * 0.2), hy = headY - hr * (1.5 + 0.12 * startle);
    g.beginPath(); g.moveTo(cx - hr * 0.1, headY - hr * 0.9); g.quadraticCurveTo(cx - hr * 0.1, hy - hr * 0.28, hx, hy); g.stroke();
    const ly = hy + hr * 0.3;
    const lit = g.createRadialGradient(hx, ly, 0, hx, ly, hr * 0.62);
    lit.addColorStop(0, rgba(tip, 0.6)); lit.addColorStop(1, rgba(tip, 0));
    g.fillStyle = lit; g.beginPath(); g.arc(hx, ly, hr * 0.62, 0, Math.PI * 2); g.fill();
    g.fillStyle = tip; g.beginPath(); g.ellipse(hx, ly, hr * 0.25, hr * 0.22, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = 'rgba(255,255,255,0.75)'; g.beginPath(); g.ellipse(hx, ly, hr * 0.1, hr * 0.17, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = cShade; g.fillRect(hx - hr * 0.13, ly - hr * 0.27, hr * 0.26, hr * 0.08); g.fillRect(hx - hr * 0.13, ly + hr * 0.18, hr * 0.26, hr * 0.08);
  } else if (kind === 'blocks') {
    // Two stepped pixel antennae, like an arcade invader's.
    const u = hr * 0.19;
    for (const side of [-1, 1]) {
      const at = (i: number, j: number) => g.fillRect(cx + side * (hr * 0.3 + i * u) - u / 2 + wiggle * j * u * 0.25, headY - hr * 0.88 - j * u * (1 + 0.15 * startle), u * 1.04, u * 1.04);
      g.fillStyle = cMid; at(0, 0); at(0, 1); at(1, 2);
      g.fillStyle = tip; at(2, 3); at(1, 3); at(2, 4); at(1, 4);
    }
  } else if (kind === 'witch') {
    // A pointed hat with a floppy tip, a band and a buckle.
    const bx = cx + wiggle * hr * 0.1, by = headY - hr * 0.9, lift = hr * 0.1 * startle;
    g.fillStyle = tip;
    g.beginPath(); g.moveTo(bx - hr * 0.5, by - lift); g.quadraticCurveTo(bx - hr * 0.2, by - hr * 0.7, bx + hr * (0.06 + wiggle * 0.2), by - hr * 1.12 - lift);
    g.lineTo(bx + hr * (0.34 + wiggle * 0.2), by - hr * 0.98 - lift); g.quadraticCurveTo(bx + hr * 0.3, by - hr * 0.6, bx + hr * 0.5, by - lift); g.closePath(); g.fill();
    g.beginPath(); g.ellipse(bx, by - lift, hr * 0.88, hr * 0.17, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#FFE48A'; g.fillRect(bx - hr * 0.42, by - hr * 0.28 - lift, hr * 0.84, hr * 0.12);
    g.fillStyle = cShade; g.fillRect(bx - hr * 0.09, by - hr * 0.31 - lift, hr * 0.18, hr * 0.18);
  } else if (kind === 'crown') {
    // A five-point crown with a jewel on each tip.
    const bx = cx + wiggle * hr * 0.12, by = headY - hr * (0.8 + 0.1 * startle), w = hr * 0.58;
    g.fillStyle = '#FFD24A';
    g.beginPath(); g.moveTo(bx - w, by + hr * 0.06); g.lineTo(bx - w * 1.1, by - hr * 0.46); g.lineTo(bx - w * 0.52, by - hr * 0.2); g.lineTo(bx, by - hr * 0.62);
    g.lineTo(bx + w * 0.52, by - hr * 0.2); g.lineTo(bx + w * 1.1, by - hr * 0.46); g.lineTo(bx + w, by + hr * 0.06); g.closePath(); g.fill();
    g.fillStyle = tip;
    for (const [dx, dy] of [[-1.1, -0.48], [0, -0.66], [1.1, -0.48]] as const) { g.beginPath(); g.arc(bx + dx * w, by + dy * hr, hr * 0.09, 0, Math.PI * 2); g.fill(); }
  } else if (kind === 'horns') {
    g.fillStyle = tip;
    for (const side of [-1, 1]) {
      const bx = cx + side * hr * 0.5, by = headY - hr * 0.78;
      g.beginPath(); g.moveTo(bx - side * hr * 0.2, by + hr * 0.1); g.lineTo(bx + side * hr * (0.25 + wiggle * 0.1 * side), by - hr * (0.55 + 0.1 * startle)); g.lineTo(bx + side * hr * 0.2, by + hr * 0.12); g.closePath(); g.fill();
    }
  }
  // Ears: small points on each side.
  if (look?.ears) {
    g.fillStyle = cMid;
    for (const side of [-1, 1]) {
      g.beginPath(); g.moveTo(cx + side * hw * 0.8, headY - hr * 0.35); g.lineTo(cx + side * hw * 1.32, headY - hr * 0.62 + wiggle * hr * 0.1); g.lineTo(cx + side * hw * 0.92, headY + hr * 0.12); g.closePath(); g.fill();
    }
  }
  // Head.
  const head = g.createRadialGradient(cx - hr * 0.35, headY - hr * 0.45, hr * 0.1, cx, headY, hr * 1.1);
  head.addColorStop(0, cLight); head.addColorStop(0.55, cMid); head.addColorStop(1, cShade);
  g.fillStyle = head;
  g.beginPath(); g.ellipse(cx, headY, hw, hr, 0, 0, Math.PI * 2); g.fill();
  if (look?.tuft) {
    // Three curly strands of hair on the crown.
    g.save(); g.strokeStyle = look.tuft; g.lineWidth = Math.max(1.4, hr * 0.11); g.lineCap = 'round';
    for (const dx of [-0.18, 0, 0.18]) {
      g.beginPath(); g.moveTo(cx + dx * hr, headY - hr * 0.92);
      g.quadraticCurveTo(cx + dx * hr * 2.2 + wiggle * hr * 0.3, headY - hr * 1.35, cx + dx * hr * 3 + hr * 0.12, headY - hr * 1.18); g.stroke();
    }
    g.restore();
  }
  if (look?.spots) {
    g.fillStyle = cShade; g.globalAlpha = 0.55;
    for (const [dx, dy, r] of [[-0.55, -0.55, 0.13], [0.5, -0.62, 0.1], [0.72, -0.2, 0.08]] as const) { g.beginPath(); g.arc(cx + dx * hw, headY + dy * hr, r * hr, 0, Math.PI * 2); g.fill(); }
    g.globalAlpha = 1;
  }
  if (look?.stripes) {
    // Three soft bands across the crown, clipped to the head.
    g.save(); g.beginPath(); g.ellipse(cx, headY, hw, hr, 0, 0, Math.PI * 2); g.clip();
    g.strokeStyle = cShade; g.globalAlpha = 0.4; g.lineWidth = hr * 0.13; g.lineCap = 'round';
    for (const dy of [-0.78, -0.52]) { g.beginPath(); g.ellipse(cx, headY + dy * hr + hr * 1.1, hw * 1.25, hr * 1.1, 0, Math.PI * 1.18, Math.PI * 1.82); g.stroke(); }
    g.restore();
  }
  if (look?.gem) {
    // A small faceted crystal in the forehead, catching the light.
    const gx = cx, gy = headY - hr * (look.eyes === 2 ? 0.6 : 0.8), gr = hr * 0.15;
    g.fillStyle = look.gem;
    g.beginPath(); g.moveTo(gx, gy - gr); g.lineTo(gx + gr * 0.8, gy); g.lineTo(gx, gy + gr); g.lineTo(gx - gr * 0.8, gy); g.closePath(); g.fill();
    g.fillStyle = 'rgba(255,255,255,0.75)';
    g.beginPath(); g.moveTo(gx, gy - gr); g.lineTo(gx + gr * 0.35, gy - gr * 0.1); g.lineTo(gx, gy); g.lineTo(gx - gr * 0.35, gy - gr * 0.1); g.closePath(); g.fill();
  }
  if (look?.shiny) {
    // Shiny: a sheen across the head and three four-point twinkles around it.
    const sheen = g.createLinearGradient(cx - hw, headY - hr, cx + hw, headY + hr);
    sheen.addColorStop(0.25, 'rgba(255,255,255,0)'); sheen.addColorStop(0.45, 'rgba(255,255,255,0.45)'); sheen.addColorStop(0.6, 'rgba(255,255,255,0)');
    g.fillStyle = sheen; g.beginPath(); g.ellipse(cx, headY, hw, hr, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#FFFFFF';
    for (const [dx, dy, r] of [[-1.25, -0.7, 0.2], [1.3, -0.25, 0.15], [1.05, -1.05, 0.11]] as const) {
      const sx = cx + dx * hw, sy = headY + dy * hr, rr = r * hr * (1 + 0.25 * Math.sin((wiggle + dx) * 3));
      g.beginPath(); g.moveTo(sx, sy - rr); g.quadraticCurveTo(sx, sy, sx + rr, sy); g.quadraticCurveTo(sx, sy, sx, sy + rr);
      g.quadraticCurveTo(sx, sy, sx - rr, sy); g.quadraticCurveTo(sx, sy, sx, sy - rr); g.fill();
    }
  }
  // Eyes: Blip has one big eye; other species have two or three smaller ones.
  const eyeCount = look?.eyes ?? 1;
  const eyeSpots: [number, number, number][] = eyeCount === 1 ? [[0, -0.05, 0.48]] : eyeCount === 2 ? [[-0.36, -0.05, 0.3], [0.36, -0.05, 0.3]]
    : eyeCount === 3 ? [[-0.42, 0.02, 0.24], [0.42, 0.02, 0.24], [0, -0.36, 0.27]]
      : [[-0.34, -0.32, 0.2], [0.34, -0.32, 0.2], [-0.42, 0.08, 0.17], [0.42, 0.08, 0.17]];
  for (const [dx, dy, rr] of eyeSpots) {
    const ex = cx + dx * hw, ey = headY + dy * hr, er = hr * rr * (1 + 0.22 * startle);
    if (smile > 0.5) {
      // Happy closed eye: an upturned arc.
      g.strokeStyle = '#16233A'; g.lineWidth = Math.max(1.2, er * 0.28); g.lineCap = 'round';
      g.beginPath(); g.arc(ex, ey + er * 0.35, er * 0.62, Math.PI * 1.15, Math.PI * 1.85); g.stroke();
    } else {
      g.fillStyle = '#FFFFFF';
      g.beginPath(); g.ellipse(ex, ey, er, er * Math.max(0.08, 1 - blink), 0, 0, Math.PI * 2); g.fill();
      if (blink < 0.7) {
        const px = ex + er * (0.12 * (1 - startle) + 0.38 * look0), py = ey + er * 0.08 * (1 - startle);
        g.fillStyle = '#16233A';
        g.beginPath(); g.arc(px, py, er * 0.55 * (1 - 0.4 * startle), 0, Math.PI * 2); g.fill();
        g.fillStyle = '#FFFFFF';
        g.beginPath(); g.arc(px + er * 0.18, py - er * 0.26, er * 0.18, 0, Math.PI * 2); g.fill();
      }
    }
  }
  if (look?.lids && smile <= 0.5) {
    // Sleepy: the lids hang halfway down each eye (they lift when it is startled).
    g.fillStyle = mix(cMid, cShade, 0.35);
    for (const [dx, dy, rr] of eyeSpots) {
      const ex = cx + dx * hw, ey = headY + dy * hr, er = hr * rr * (1 + 0.22 * startle) * 1.05;
      const drop = 0.05 - 0.6 * startle;
      g.beginPath(); g.arc(ex, ey, er, Math.PI + Math.asin(-drop), Math.PI * 2 - Math.asin(-drop)); g.closePath(); g.fill();
    }
  }
  if (look?.monocle) {
    // A round lens on the right-hand eye, on a thin chain.
    const [dx, dy, rr] = eyeCount === 1 ? eyeSpots[0] : eyeSpots[1];
    const mx = cx + dx * hw, my = headY + dy * hr, mr = hr * rr * 1.22;
    g.strokeStyle = look.monocle; g.lineWidth = Math.max(1.2, hr * 0.08);
    g.beginPath(); g.arc(mx, my, mr, 0, Math.PI * 2); g.stroke();
    g.lineWidth = Math.max(0.7, hr * 0.035);
    g.beginPath(); g.moveTo(mx + mr * 0.7, my + mr * 0.7); g.quadraticCurveTo(mx + mr * 1.25, my + mr * 1.6, mx + mr * 0.6, my + mr * 2.3); g.stroke();
  }
  if (look?.visor) {
    // Goggles: a tinted lens band across the eyes, with a strap and a glint.
    const vy = headY - hr * (eyeCount === 4 ? 0.12 : 0.05), vh = hr * (eyeCount === 1 ? 0.56 : 0.42);
    g.save(); g.beginPath(); g.ellipse(cx, headY, hw, hr, 0, 0, Math.PI * 2); g.clip();
    g.fillStyle = cShade; g.fillRect(cx - hw, vy - vh * 0.18, hw * 2, vh * 0.36);
    g.restore();
    g.fillStyle = look.visor; g.globalAlpha = 0.55;
    g.beginPath(); g.ellipse(cx, vy, hw * 0.82, vh / 2, 0, 0, Math.PI * 2); g.fill();
    g.globalAlpha = 1; g.strokeStyle = cShade; g.lineWidth = Math.max(1, hr * 0.07);
    g.beginPath(); g.ellipse(cx, vy, hw * 0.82, vh / 2, 0, 0, Math.PI * 2); g.stroke();
    g.strokeStyle = 'rgba(255,255,255,0.7)'; g.lineWidth = Math.max(1, hr * 0.06);
    g.beginPath(); g.ellipse(cx, vy, hw * 0.7, vh * 0.36, 0, Math.PI * 1.1, Math.PI * 1.4); g.stroke();
  }
  // Mouth: a small smile, wider when happy, an "o" when startled.
  g.strokeStyle = 'rgba(22,35,58,0.75)'; g.lineWidth = Math.max(1, hr * 0.08); g.lineCap = 'round';
  if (startle > 0.35) { g.fillStyle = 'rgba(22,35,58,0.8)'; g.beginPath(); g.ellipse(cx, headY + hr * 0.62, hr * 0.1, hr * 0.13 * startle, 0, 0, Math.PI * 2); g.fill(); }
  else {
    const w = hr * (0.18 + 0.14 * smile);
    if (look?.mouth === 'tongue') {
      g.fillStyle = '#FF7FA0';
      g.beginPath(); g.ellipse(cx + hr * 0.05, headY + hr * 0.7, hr * 0.09, hr * 0.11, 0, 0, Math.PI * 2); g.fill();
    }
    g.beginPath(); g.arc(cx, headY + hr * 0.5, w, Math.PI * 0.2, Math.PI * 0.8); g.stroke();
    if (look?.mouth === 'teeth') {
      g.fillStyle = '#FFFFFF';
      const ty = headY + hr * 0.5 + w * 0.92;
      for (const side of [-1, 1]) { g.fillRect(cx + (side < 0 ? -hr * 0.1 : hr * 0.01), ty - hr * 0.03, hr * 0.09, hr * 0.12); }
    }
    if (look?.mouth === 'fang') {
      g.fillStyle = '#FFFFFF';
      const fx = cx + w * 0.45, fy = headY + hr * 0.5 + w * 0.9;
      g.beginPath(); g.moveTo(fx - hr * 0.05, fy - hr * 0.02); g.lineTo(fx + hr * 0.05, fy - hr * 0.02); g.lineTo(fx, fy + hr * 0.1); g.closePath(); g.fill();
    }
  }
  if (look?.mustache) {
    // Two curled halves just above the mouth.
    g.fillStyle = look.mustache;
    const my = headY + hr * 0.5;
    for (const side of [-1, 1]) {
      g.beginPath(); g.moveTo(cx, my - hr * 0.06);
      g.quadraticCurveTo(cx + side * hr * 0.26, my - hr * 0.14, cx + side * hr * 0.52, my - hr * 0.1);
      g.quadraticCurveTo(cx + side * hr * 0.32, my + hr * 0.24, cx, my + hr * 0.08); g.closePath(); g.fill();
    }
  }
  // Cheeks.
  g.fillStyle = look?.blush ?? 'rgba(255,140,170,0.35)';
  for (const side of [-1, 1]) { g.beginPath(); g.arc(cx + side * hw * 0.63, headY + hr * 0.4, hr * 0.14, 0, Math.PI * 2); g.fill(); }
  if (look?.freckles) {
    g.fillStyle = cShade; g.globalAlpha = 0.6;
    for (const side of [-1, 1]) for (const [dx, dy] of [[0.5, 0.25], [0.64, 0.2], [0.57, 0.33]] as const) { g.beginPath(); g.arc(cx + side * hw * dx, headY + hr * dy, hr * 0.035, 0, Math.PI * 2); g.fill(); }
    g.globalAlpha = 1;
  }
  if (look?.whiskers) {
    // Three fine whiskers on each cheek, reaching past the head.
    g.strokeStyle = 'rgba(255,255,255,0.85)'; g.lineWidth = Math.max(0.8, hr * 0.045);
    for (const side of [-1, 1]) for (const k of [-1, 0, 1]) {
      g.beginPath(); g.moveTo(cx + side * hw * 0.55, headY + hr * (0.42 + k * 0.08)); g.lineTo(cx + side * hw * 1.18, headY + hr * (0.4 + k * 0.2 + wiggle * 0.05)); g.stroke();
    }
  }
  g.restore();
  // Hands on the rim (drawn unclipped, over the pod's edge). The right one can come up and wave.
  if (rise > 0.45) {
    g.fillStyle = cMid;
    g.strokeStyle = cShade; g.lineWidth = 1;
    g.beginPath(); g.ellipse(cx - hr * 0.78, rimY, hr * 0.24, hr * 0.17, 0, 0, Math.PI * 2); g.fill(); g.stroke();
    const hx0 = cx + hr * 0.78, hy0 = rimY;
    const a = (mood.waveAngle ?? 0) * 0.5;
    const hx1 = cx + hr * (1.25 + 0.25 * Math.sin(a)), hy1 = headY - hr * (0.55 + 0.2 * Math.cos(a));
    const hx = hx0 + (hx1 - hx0) * wave, hy = hy0 + (hy1 - hy0) * wave;
    if (wave > 0.05) {
      g.lineWidth = Math.max(1.4, hr * 0.2); g.lineCap = 'round'; g.strokeStyle = cShade;
      g.beginPath(); g.moveTo(cx + hr * 0.7, rimY - hr * 0.15); g.lineTo(hx, hy); g.stroke();
      g.lineWidth = 1;
    }
    g.beginPath(); g.ellipse(hx, hy, hr * 0.24, hr * 0.19, wave * 0.8, 0, Math.PI * 2); g.fill(); g.stroke();
  }
}

// ---------------------------------------------------------------------------------------------------------------
// Build 02: BLOQ Build 8 board and gemstones (cnmbuck1/bloq branch build-5, src/render/blocks.ts paintBoard8 and
// paintGem8). Copied with two changes: the field is n×n instead of 8×8, and the cyan colour comes from this theme.

/**
 * BLOQ paintBoard8: gunmetal frame with a machined bevel around a field of tiled recessed compartments.
 * `accent` colors the corner strips (cyan normally, amber on a boss level).
 */
export function paintBoard8(g: CanvasRenderingContext2D, x: number, y: number, w: number, rim: number, r: number, pad: number, pitch: number, tile: CanvasImageSource, n: number, accent: string = THEME.accent) {
  g.save();
  g.shadowColor = 'rgba(0,0,0,0.75)'; g.shadowBlur = rim * 3.2; g.shadowOffsetY = rim * 1.1; g.shadowOffsetX = rim * 0.35;
  g.fillStyle = '#10141A';
  roundRect(g, x, y, w, w, r); g.fill();
  g.restore();
  const metal = g.createLinearGradient(x, y, x + w * 0.3, y + w);
  metal.addColorStop(0, '#323944'); metal.addColorStop(0.1, '#1F242C'); metal.addColorStop(0.9, '#14181E'); metal.addColorStop(1, '#0C0F14');
  g.fillStyle = metal;
  roundRect(g, x, y, w, w, r); g.fill();
  const bev = g.createLinearGradient(x, y, x + w, y + w);
  bev.addColorStop(0, 'rgba(220,230,245,0.42)'); bev.addColorStop(0.4, 'rgba(160,175,195,0.1)'); bev.addColorStop(1, 'rgba(0,0,0,0.55)');
  g.strokeStyle = bev; g.lineWidth = 1.2;
  roundRect(g, x + 0.6, y + 0.6, w - 1.2, w - 1.2, r); g.stroke();
  const fx = x + pad, fy = y + pad, fw = pitch * n;
  g.fillStyle = '#0B0E13';
  g.fillRect(fx - 1, fy - 1, fw + 2, fw + 2);
  for (let rr = 0; rr < n; rr++) for (let cc = 0; cc < n; cc++) g.drawImage(tile, fx + cc * pitch, fy + rr * pitch, pitch + 0.5, pitch + 0.5);
  g.save();
  g.beginPath(); g.rect(fx, fy, fw, fw); g.clip();
  const top = g.createLinearGradient(0, fy, 0, fy + pitch * 0.35);
  top.addColorStop(0, 'rgba(0,0,0,0.55)'); top.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = top; g.fillRect(fx, fy, fw, pitch * 0.35);
  const left = g.createLinearGradient(fx, 0, fx + pitch * 0.25, 0);
  left.addColorStop(0, 'rgba(0,0,0,0.4)'); left.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = left; g.fillRect(fx, fy, pitch * 0.25, fw);
  g.restore();
  g.strokeStyle = 'rgba(0,0,0,0.7)'; g.lineWidth = 1;
  g.strokeRect(fx - 0.5, fy - 0.5, fw + 1, fw + 1);
  g.strokeStyle = 'rgba(190,205,225,0.12)';
  g.beginPath(); g.moveTo(fx + fw + 0.5, fy); g.lineTo(fx + fw + 0.5, fy + fw + 0.5); g.lineTo(fx, fy + fw + 0.5); g.stroke();
  const o = pad * 0.45, ix = x + o, iy = y + o, iw = w - o * 2, ir = Math.max(2, r - o);
  g.save();
  g.strokeStyle = rgba(accent, 0.16); g.lineWidth = Math.max(1, rim * 0.12);
  roundRect(g, ix, iy, iw, iw, ir); g.stroke();
  g.strokeStyle = rgba(accent, 0.8); g.lineWidth = Math.max(1.4, rim * 0.2); g.lineCap = 'round';
  g.shadowColor = accent; g.shadowBlur = rim * 1.2;
  const Lc = w * 0.08;
  const corner = (cx: number, cy: number, sx: number, sy: number) => {
    g.beginPath();
    g.moveTo(cx + sx * (ir + Lc), cy); g.lineTo(cx + sx * ir, cy);
    g.arcTo(cx, cy, cx, cy + sy * ir, ir);
    g.lineTo(cx, cy + sy * (ir + Lc)); g.stroke();
  };
  corner(ix, iy, 1, 1); corner(ix + iw, iy, -1, 1); corner(ix, iy + iw, 1, -1); corner(ix + iw, iy + iw, -1, -1);
  g.restore();
}

/** BLOQ paintGem8: the gem render seated in its compartment over a soft contact shadow towards the lower right. */
export function drawGem(g: CanvasRenderingContext2D, im: CanvasImageSource, x: number, y: number, s: number, rect: { x: number; y: number; w: number }) {
  for (let i = 0; i < 5; i++) {
    const grow = s * (i * 0.03);
    g.fillStyle = 'rgba(0,0,0,0.16)';
    roundRect(g, x + s * 0.05 - grow / 2 + s * 0.035, y + s * 0.06 - grow / 2 + s * 0.06, s * 0.9 + grow, s * 0.9 + grow, s * 0.1 + grow / 2); g.fill();
  }
  g.drawImage(im, x + rect.x, y + rect.y, rect.w, rect.w);
}

/** Lights a gem with an additive copy of itself (BLOQ's clear/placement brightening). */
export function brightenGem(g: CanvasRenderingContext2D, im: CanvasImageSource, x: number, y: number, rect: { x: number; y: number; w: number }, k: number) {
  if (k <= 0) return;
  const prevA = g.globalAlpha, prevC = g.globalCompositeOperation;
  g.globalCompositeOperation = 'lighter'; g.globalAlpha = Math.min(1, k);
  g.drawImage(im, x + rect.x, y + rect.y, rect.w, rect.w);
  g.globalAlpha = prevA; g.globalCompositeOperation = prevC;
}

/** The miss mark: a bold red X with a dark outline. */
export function drawMissMark(g: CanvasRenderingContext2D, x: number, y: number, s: number, scale = 1) {
  const cx = x + s / 2, cy = y + s / 2, d = s * 0.25 * scale;
  g.save();
  g.lineCap = 'round';
  const path = () => { g.beginPath(); g.moveTo(cx - d, cy - d); g.lineTo(cx + d, cy + d); g.moveTo(cx + d, cy - d); g.lineTo(cx - d, cy + d); };
  g.strokeStyle = '#1A0204'; g.lineWidth = Math.max(4, s * 0.19); path(); g.stroke();
  g.strokeStyle = THEME.miss; g.lineWidth = Math.max(2.4, s * 0.105); path(); g.stroke();
  g.restore();
}
