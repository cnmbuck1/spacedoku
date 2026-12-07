// The main menu's hero: Blip climbing out of a big amethyst, with crystals floating behind.
// Blip blinks, winks, waves and wiggles its antennae on its own; a tap makes it wave and wink at once.

import { drawAlien, setRenderScale } from '../render/crystal';
import { GEM_RISE, gemImage } from '../render/gems';

/**
 * Crystals around Blip, placed relative to his head in units of the big crystal's size S: offset, drawn size,
 * bob phase, tilt, and whether it shows a side face (depth). One light, from the upper left, for the whole set.
 */
const FLOATERS = [
  { color: 4, dx: -0.92, dy: -0.06, s: 0.46, p: 0.0, tilt: -0.2, depth: true },
  { color: 0, dx: -0.56, dy: -0.86, s: 0.36, p: 1.7, tilt: 0.16, depth: false },
  { color: 2, dx: 0.58, dy: -0.86, s: 0.4, p: 3.1, tilt: -0.12, depth: true },
  { color: 3, dx: 0.92, dy: 0.0, s: 0.46, p: 4.4, tilt: 0.22, depth: true },
  { color: 7, dx: -0.86, dy: 0.72, s: 0.34, p: 2.3, tilt: 0.28, depth: false },
  { color: 5, dx: 0.86, dy: 0.7, s: 0.36, p: 5.2, tilt: -0.26, depth: false },
];
/** A few small sparkles between the crystals and Blip, drawing the eye in (offsets from his head, in S). */
const GLINTS = [[-0.5, -0.62, 0], [0.5, -0.7, 1.4], [-0.62, 0.3, 2.7]];
/** How far a crystal bobs (fraction of S) and the extra room kept round it for its tilt and glow. */
const BOB = 0.05;

const ease = (x: number) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));

export class HomeHero {
  private raf = 0;
  private t0 = 0;
  /** Seconds (scene clock) when the next wave and wink start. */
  private waveAt = 1.2;
  private winkAt = 4.2;
  private blinkAt = 2.4;
  private readonly still = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;

  constructor(private readonly canvas: HTMLCanvasElement) {}

  start() {
    if (this.raf) return;
    this.t0 = performance.now();
    this.waveAt = 0.9; this.winkAt = 3.6; this.blinkAt = 2.2;
    const loop = () => { this.draw(this.still ? 0.9 + 0.3 : (performance.now() - this.t0) / 1000); this.raf = this.still ? 0 : requestAnimationFrame(loop); };
    loop();
  }

  stop() { cancelAnimationFrame(this.raf); this.raf = 0; }

  /** A tap on Blip: wave and wink right now. */
  poke() {
    const t = (performance.now() - this.t0) / 1000;
    if (t - this.waveAt > 2.2) this.waveAt = t;
    if (t - this.winkAt > 1.2) this.winkAt = t + 0.25;
  }

  private layerCanvas: HTMLCanvasElement | null = null;
  private layer(w: number, h: number) {
    const L = (this.layerCanvas ??= document.createElement('canvas'));
    if (L.width !== w || L.height !== h) { L.width = w; L.height = h; }
    return L;
  }

  private draw(t: number) {
    const c = this.canvas;
    const r = c.getBoundingClientRect();
    if (!r.width || !r.height) return;
    const dpr = Math.min(3, window.devicePixelRatio || 1);
    const W = Math.round(r.width * dpr), H = Math.round(r.height * dpr);
    if (c.width !== W || c.height !== H) { c.width = W; c.height = H; }
    const g = c.getContext('2d')!;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    setRenderScale(dpr);
    const w = r.width, h = r.height;
    g.clearRect(0, 0, w, h);

    // Layout. S is the big amethyst; Blip sits on its top edge, a little larger than it.
    const pad = 4;
    const S = Math.max(40, Math.min((h - pad * 2) / 1.7, w * 0.36));
    const cx = w / 2;
    const gy = h - pad - S * 0.42;            // the amethyst image's centre
    const stoneTop = gy - S * GEM_RISE - S * 0.341;
    const rim = stoneTop + S * 0.1;           // Blip's body overlaps the crystal's top edge
    const A = S * 1.24;                       // Blip's size
    const ax = cx, ay = rim - A * 0.3;        // Blip's head

    // Soft glow behind the scene: an oval that fades out inside the canvas, so no edge shows.
    const gr = Math.min(h * 0.5, S * 1.5);
    g.save();
    g.translate(cx, ay + S * 0.15); g.scale(Math.min(1.5, (w / 2) / gr), 1);
    const glow = g.createRadialGradient(0, 0, 0, 0, 0, gr);
    glow.addColorStop(0, 'rgba(130,90,255,0.30)'); glow.addColorStop(0.45, 'rgba(0,160,255,0.11)'); glow.addColorStop(0.8, 'rgba(0,140,255,0.03)'); glow.addColorStop(1, 'rgba(0,120,255,0)');
    g.fillStyle = glow; g.beginPath(); g.arc(0, 0, gr, 0, Math.PI * 2); g.fill();
    g.restore();

    // Crystals: kept inside the canvas through their whole bob and tilt.
    for (const f of FLOATERS) {
      const im = gemImage(f.color);
      if (!im) continue;
      const d = S * f.s / 0.682;              // image size whose stone is S * f.s across
      const half = S * f.s * 0.78;            // rotated half-diagonal plus depth and glow
      const x = Math.min(w - half, Math.max(half, ax + f.dx * S));
      const y = Math.min(h - half - S * BOB, Math.max(half + S * BOB, ay + f.dy * S));
      const bob = Math.sin(t * 1.1 + f.p) * S * BOB;
      g.save();
      g.translate(x, y + bob);
      g.rotate(f.tilt + Math.sin(t * 0.7 + f.p) * 0.05);
      g.shadowColor = 'rgba(0,0,0,0.45)'; g.shadowBlur = S * 0.08; g.shadowOffsetX = S * 0.02; g.shadowOffsetY = S * 0.05;
      if (f.depth) {
        // A side face: darker copies stepped down and right, under the lit top.
        const side = darkGem(f.color, im);
        const steps = 12, depth = S * f.s * 0.17;
        for (let k = steps; k >= 1; k--) {
          const o = (depth * k) / steps;
          g.drawImage(side, -d / 2 + o * 0.35, -d / 2 + o, d, d);
          if (k === steps) { g.shadowColor = 'transparent'; }
        }
      }
      g.drawImage(im, -d / 2, -d / 2, d, d);
      g.restore();
    }
    // Sparkles.
    for (const [dx, dy, p] of GLINTS) {
      const k = Math.max(0, Math.sin(t * 1.6 + p * 2.1));
      if (k > 0.05) star(g, ax + dx * S, ay + dy * S, S * 0.07 * k, k);
    }

    // The amethyst Blip sits on.
    const amethyst = gemImage(6);
    if (amethyst) g.drawImage(amethyst, cx - S / 2, gy - S / 2, S, S);

    // Blip's moves: blink, wink (a happy closed eye with a head tilt), wave, antenna wiggle, a gentle bob.
    if (t > this.blinkAt + 0.18) this.blinkAt = t + 2.6 + Math.random() * 2.4;
    const bt = (t - this.blinkAt) / 0.18;
    const blink = bt >= 0 && bt <= 1 ? Math.sin(bt * Math.PI) : 0;
    if (t > this.winkAt + 0.9) this.winkAt = t + 5 + Math.random() * 3;
    const wt = t - this.winkAt;
    const wink = wt >= 0 && wt <= 0.9 ? ease(wt / 0.12) * (1 - ease((wt - 0.7) / 0.2)) : 0;
    if (t > this.waveAt + 2.4) this.waveAt = t + 4.5 + Math.random() * 3;
    const vt = t - this.waveAt;
    const wave = vt >= 0 && vt <= 2.4 ? ease(vt / 0.3) * (1 - ease((vt - 2) / 0.4)) : 0;
    const waveAngle = Math.sin(vt * 9) * 1.4;
    const wiggle = Math.sin(t * 2.2) * 0.25 + wave * Math.sin(t * 7) * 0.35;
    const squash = 1 + Math.sin(t * 2.4) * 0.025;
    const tilt = wink * 0.12 + Math.sin(t * 0.9) * 0.03;
    // Blip goes on his own layer so the crystal's purple light can be added to his underside only.
    const L = this.layer(c.width, c.height);
    const lg = L.getContext('2d')!;
    lg.setTransform(1, 0, 0, 1, 0, 0); lg.clearRect(0, 0, L.width, L.height);
    lg.setTransform(dpr, 0, 0, dpr, 0, 0);
    lg.globalCompositeOperation = 'source-over';
    drawAlien(lg, cx, rim, A, 1, wink > 0.5 ? 0 : blink, { wave, waveAngle, wiggle, squash, tilt, smile: wink > 0.5 ? 1 : 0, look: Math.sin(t * 0.5) * 0.5 });
    lg.globalCompositeOperation = 'source-atop';
    const up = lg.createLinearGradient(0, rim, 0, rim - A * 0.55);
    up.addColorStop(0, 'rgba(176,110,255,0.7)'); up.addColorStop(0.4, 'rgba(160,105,255,0.28)'); up.addColorStop(1, 'rgba(150,100,255,0)');
    lg.fillStyle = up; lg.fillRect(cx - S, rim - S, S * 2, S * 1.2);
    lg.globalCompositeOperation = 'source-over';
    g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(L, 0, 0); g.restore();
    // A little sparkle off the wink.
    if (wink > 0.5) star(g, cx + A * 0.26, rim - A * 0.5, A * 0.055 * wink, wink);
  }
}

/** Each gem darkened, for the side faces (made once per color). */
const dark = new Map<number, HTMLCanvasElement>();
function darkGem(color: number, im: CanvasImageSource): HTMLCanvasElement {
  let c = dark.get(color);
  if (!c) {
    const src = im as HTMLImageElement;
    c = document.createElement('canvas');
    c.width = src.naturalWidth || src.width; c.height = src.naturalHeight || src.height;
    const g = c.getContext('2d')!;
    g.drawImage(im, 0, 0, c.width, c.height);
    g.globalCompositeOperation = 'source-atop';
    g.fillStyle = 'rgba(4,6,20,0.6)'; g.fillRect(0, 0, c.width, c.height);
    dark.set(color, c);
  }
  return c;
}

/** A four-point sparkle. */
function star(g: CanvasRenderingContext2D, x: number, y: number, r: number, a: number) {
  g.save();
  g.globalAlpha = Math.min(1, a);
  g.fillStyle = '#EAF8FF';
  g.shadowColor = 'rgba(140,220,255,0.9)'; g.shadowBlur = r * 1.5;
  g.beginPath();
  g.moveTo(x, y - r); g.quadraticCurveTo(x, y, x + r, y); g.quadraticCurveTo(x, y, x, y + r); g.quadraticCurveTo(x, y, x - r, y); g.quadraticCurveTo(x, y, x, y - r);
  g.fill();
  g.restore();
}
