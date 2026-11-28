// Board pieces, drawn with Canvas 2D like BLOQ.
//  - paintFrame: BLOQ's machined frame and recessed well (src/render/blocks.ts paintFrame), with the cyan
//    corner strips kept for Reveal mode.
//  - crystal tiles: BLOQ's bevelled tile construction (four chamfers lit from the top left around a face),
//    re-cut as a gem: translucent colored face, facet lines and one small sparkle. No glow, so the grid stays
//    easy to scan.
//  - the X mark, the Cnmbuck orb capsule and Blip, the Build 01 alien.

import { drawOrbIcon } from '../brand/cnmbuck-orb';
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
 * The orb capsule: a dark glass pod with metal end caps, holding the Cnmbuck orb (drawn by the brand kit's
 * drawOrbIcon, unchanged). `light` 0..1 brightens the pod and turns on the orb's halo.
 */
export function drawCapsule(g: CanvasRenderingContext2D, cx: number, cy: number, s: number, scale: number, light: number, spin = 0) {
  if (scale <= 0) return;
  const w = s * 0.62 * scale, h = s * 0.8 * scale;
  const x = cx - w / 2, y = cy - h / 2, r = w / 2;
  g.save();
  if (light > 0) {
    const glow = g.createRadialGradient(cx, cy, 0, cx, cy, s * 0.75 * scale);
    glow.addColorStop(0, `rgba(0,220,255,${0.45 * light})`); glow.addColorStop(1, 'rgba(0,150,255,0)');
    g.fillStyle = glow; g.fillRect(cx - s, cy - s, s * 2, s * 2);
  }
  // Shadow and housing.
  g.fillStyle = 'rgba(0,0,0,0.5)';
  roundRect(g, x + w * 0.04, y + h * 0.06, w, h, r); g.fill();
  const body = g.createLinearGradient(x, y, x + w, y);
  body.addColorStop(0, '#24344A'); body.addColorStop(0.5, '#0B1424'); body.addColorStop(1, '#050A14');
  g.fillStyle = body;
  roundRect(g, x, y, w, h, r); g.fill();
  // Metal caps.
  const cap = g.createLinearGradient(x, 0, x + w, 0);
  cap.addColorStop(0, '#A9C4D4'); cap.addColorStop(0.45, '#657F92'); cap.addColorStop(1, '#304657');
  g.fillStyle = cap;
  g.save(); roundRect(g, x, y, w, h, r); g.clip();
  g.fillRect(x, y, w, h * 0.13); g.fillRect(x, y + h * 0.87, w, h * 0.13);
  g.restore();
  g.strokeStyle = `rgba(0,216,255,${0.35 + 0.5 * light})`; g.lineWidth = Math.max(1, s * 0.025);
  roundRect(g, x, y, w, h, r); g.stroke();
  // The orb, centred in the window.
  const box = w * 1.08;
  drawOrbIcon(g, box, cx - box / 2, cy - box / 2, spin, light > 0.05);
  g.restore();
}

/**
 * Blip, the Build 01 alien (original): a round mint head with one big eye, two stubby antennae with
 * glowing tips, and two small hands on the capsule rim. `rise` 0..1 is how far it has climbed out.
 * `blink` 0..1 closes the eye.
 */
export function drawAlien(g: CanvasRenderingContext2D, cx: number, rimY: number, s: number, rise: number, blink = 0) {
  if (rise <= 0) return;
  const hr = s * 0.3; // head radius
  const headY = rimY + hr * 1.1 - rise * hr * 2.1;
  g.save();
  // Clip to above the capsule rim so it looks like it climbs out of the pod.
  g.beginPath(); g.rect(cx - s * 2, rimY - s * 3, s * 4, s * 3 + 0.5); g.clip();
  // Antennae.
  g.strokeStyle = THEME.alienShade; g.lineWidth = Math.max(1.2, s * 0.045); g.lineCap = 'round';
  for (const side of [-1, 1]) {
    g.beginPath(); g.moveTo(cx + side * hr * 0.35, headY - hr * 0.8); g.lineTo(cx + side * hr * 0.6, headY - hr * 1.35); g.stroke();
    g.fillStyle = '#E8FF8A';
    g.beginPath(); g.arc(cx + side * hr * 0.6, headY - hr * 1.38, s * 0.05, 0, Math.PI * 2); g.fill();
  }
  // Head.
  const head = g.createRadialGradient(cx - hr * 0.35, headY - hr * 0.45, hr * 0.1, cx, headY, hr * 1.1);
  head.addColorStop(0, '#D8FFE2'); head.addColorStop(0.55, THEME.alien); head.addColorStop(1, THEME.alienShade);
  g.fillStyle = head;
  g.beginPath(); g.ellipse(cx, headY, hr * 1.08, hr, 0, 0, Math.PI * 2); g.fill();
  // Eye.
  const ey = headY - hr * 0.05, er = hr * 0.48;
  g.fillStyle = '#FFFFFF';
  g.beginPath(); g.ellipse(cx, ey, er, er * Math.max(0.08, 1 - blink), 0, 0, Math.PI * 2); g.fill();
  if (blink < 0.7) {
    g.fillStyle = '#16233A';
    g.beginPath(); g.arc(cx + er * 0.12, ey + er * 0.08, er * 0.55, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#FFFFFF';
    g.beginPath(); g.arc(cx + er * 0.3, ey - er * 0.18, er * 0.18, 0, Math.PI * 2); g.fill();
  }
  // Cheeks.
  g.fillStyle = 'rgba(255,140,170,0.35)';
  for (const side of [-1, 1]) { g.beginPath(); g.arc(cx + side * hr * 0.68, headY + hr * 0.4, hr * 0.14, 0, Math.PI * 2); g.fill(); }
  g.restore();
  // Hands on the rim (drawn unclipped, over the pod's edge).
  if (rise > 0.45) {
    g.fillStyle = THEME.alien;
    g.strokeStyle = THEME.alienShade; g.lineWidth = 1;
    for (const side of [-1, 1]) {
      g.beginPath(); g.ellipse(cx + side * hr * 0.78, rimY, hr * 0.24, hr * 0.17, 0, 0, Math.PI * 2); g.fill(); g.stroke();
    }
  }
}
