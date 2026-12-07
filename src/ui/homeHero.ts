// The main menu's hero: Blip climbing out of a big amethyst, with crystals floating behind.
// Blip blinks, winks, waves and wiggles its antennae on its own; a tap makes it wave and wink at once.

import { drawAlien, setRenderScale } from '../render/crystal';
import { GEM_RISE, gemImage } from '../render/gems';

/** Floating crystals behind Blip: color index, position (fraction of the scene), size (fraction of height), bob phase. */
const FLOATERS = [
  { color: 4, x: 0.15, y: 0.34, s: 0.3, p: 0.0, tilt: -0.22 },
  { color: 0, x: 0.3, y: 0.1, s: 0.2, p: 1.7, tilt: 0.18 },
  { color: 2, x: 0.73, y: 0.1, s: 0.22, p: 3.1, tilt: -0.12 },
  { color: 3, x: 0.86, y: 0.36, s: 0.28, p: 4.4, tilt: 0.25 },
  { color: 7, x: 0.06, y: 0.74, s: 0.18, p: 2.3, tilt: 0.3 },
  { color: 5, x: 0.94, y: 0.76, s: 0.2, p: 5.2, tilt: -0.28 },
];
/** Glints that twinkle on and off around the crystals. */
const GLINTS = [[0.22, 0.24, 0], [0.8, 0.22, 1.3], [0.38, 0.05, 2.6], [0.64, 0.04, 0.7], [0.1, 0.56, 3.4], [0.92, 0.6, 1.9]];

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

    // Soft glow behind the scene.
    // An oval that fades out well inside the canvas, so no edge shows against the page.
    const gr = h * 0.46;
    g.save();
    g.translate(w / 2, h * 0.52); g.scale(Math.min(1.7, w / (gr * 2)), 1);
    const glow = g.createRadialGradient(0, 0, 0, 0, 0, gr);
    glow.addColorStop(0, 'rgba(130,90,255,0.30)'); glow.addColorStop(0.45, 'rgba(0,160,255,0.11)'); glow.addColorStop(0.8, 'rgba(0,140,255,0.03)'); glow.addColorStop(1, 'rgba(0,120,255,0)');
    g.fillStyle = glow; g.beginPath(); g.arc(0, 0, gr, 0, Math.PI * 2); g.fill();
    g.restore();

    // Floating crystals, bobbing and turning a little.
    for (const f of FLOATERS) {
      const im = gemImage(f.color);
      if (!im) continue;
      const s = h * f.s * 1.35, bob = Math.sin(t * 1.1 + f.p) * h * 0.025;
      g.save();
      g.translate(f.x * w, f.y * h + s * 0.35 + bob);
      g.rotate(f.tilt + Math.sin(t * 0.7 + f.p) * 0.06);
      g.globalAlpha = 0.92;
      g.drawImage(im, -s / 2, -s / 2, s, s);
      g.restore();
    }
    // Glints.
    for (const [x, y, p] of GLINTS) {
      const k = Math.max(0, Math.sin(t * 1.6 + p * 2.1));
      if (k > 0.05) star(g, x * w, y * h + h * 0.05, h * 0.04 * k, k);
    }

    // The big amethyst Blip climbs out of.
    const S = Math.min(h * 0.6, w * 0.4);
    const cx = w / 2, gy = h - S * 0.5 + S * GEM_RISE * 0.4;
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
    const rim = gy - S * 0.04;
    // Blip goes on his own layer so the crystal's purple light can be added to his underside only.
    const L = this.layer(c.width, c.height);
    const lg = L.getContext('2d')!;
    lg.setTransform(1, 0, 0, 1, 0, 0); lg.clearRect(0, 0, L.width, L.height);
    lg.setTransform(dpr, 0, 0, dpr, 0, 0);
    lg.globalCompositeOperation = 'source-over';
    drawAlien(lg, cx, rim, S * 0.95, 1, wink > 0.5 ? 0 : blink, { wave, waveAngle, wiggle, squash, tilt, smile: wink > 0.5 ? 1 : 0, look: Math.sin(t * 0.5) * 0.5 });
    lg.globalCompositeOperation = 'source-atop';
    const up = lg.createLinearGradient(0, rim, 0, rim - S * 0.55);
    up.addColorStop(0, 'rgba(176,110,255,0.7)'); up.addColorStop(0.4, 'rgba(160,105,255,0.28)'); up.addColorStop(1, 'rgba(150,100,255,0)');
    lg.fillStyle = up; lg.fillRect(cx - S, rim - S, S * 2, S * 1.2);
    lg.globalCompositeOperation = 'source-over';
    g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(L, 0, 0); g.restore();
    // A little sparkle off the wink.
    if (wink > 0.5) star(g, cx + S * 0.28, rim - S * 0.52, S * 0.06 * wink, wink);
  }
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
