// The sky behind the board: each planet's own colors, a planet on the horizon, and something drifting in the air
// (bubbles on Coralis, fireflies on Mossveil, snow on Frostmere...). One full-screen canvas behind #app.
// The still parts are drawn once per planet and size; only the motes move, at about 30 frames a second.

import type { Planet, Scene } from '../game/planets';
import { gearPath } from './crystal';

interface Mote { x: number; y: number; vx: number; vy: number; r: number; ph: number; spin: number }

const BG = '#0A1019';
const FRAME_MS = 33;

/** Mote count per motif, for a 390-pt-wide phone; scaled with screen area. */
const COUNT: Record<Scene['motif'], number> = {
  stars: 45, glints: 34, embers: 34, snow: 60, leaves: 18, gold: 40, bubbles: 26, fireflies: 22, sand: 46, nebula: 40, aurora: 40, starfield: 110,
  rain: 70, prisms: 16, ash: 44, spores: 30, comets: 60, petals: 20, vortex: 90, shards: 22,
  sprinkles: 34, gears: 9, notes: 18, lightning: 46, lanterns: 13, pixels: 34, ghosts: 9, pulsar: 70,
};

/** Where Voidreach's black hole sits: low on the left, between the board and the controls. */
const holeAt = (w: number, h: number): [number, number] => [w * 0.2, h * 0.8];

/** Where Omegara's spinning star sits: low on the right. */
const pulsarAt = (w: number, h: number): [number, number] => [w * 0.82, h * 0.8];

/** Candy colors for Sugarloom's sprinkles. */
const CANDY_TINTS = ['#FF7FB2', '#FFD36B', '#8AF0C4', '#7DD8FF', '#FFFFFF'];
/** Arcade colors for Pixelon. */
const PIXEL_TINTS = ['#3DFF8B', '#4AB8FF', '#FF6FCF', '#FFD83A'];

/** Rainbow tints for Prismara's prisms. */
const PRISM_TINTS = ['#FF8FA3', '#FFD36B', '#8AF0A6', '#7DD8FF', '#B79BFF'];

function hexA(hex: string, a: number): string {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}

export class PlanetSky {
  private planet: Planet | null = null;
  private still: HTMLCanvasElement | null = null;
  private motes: Mote[] = [];
  private w = 0;
  private h = 0;
  private dpr = 1;
  private raf = 0;
  /** Top of the horizon in CSS pixels; 0 until the layout is known (then 85% down the screen). */
  private horizon = 0;
  private last = 0;
  private t = 0;
  private readonly reduce = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

  constructor(private readonly canvas: HTMLCanvasElement) {
    window.addEventListener('resize', () => this.resize());
    document.addEventListener('visibilitychange', () => (document.hidden ? this.stop() : this.start()));
  }

  set(planet: Planet) {
    if (planet === this.planet) return;
    this.planet = planet;
    this.resize(true);
    this.start();
  }

  /** Puts the top of the horizon at `y` (the top of the controls), so its bright rim never runs through the text above. */
  setHorizon(y: number) {
    y = Math.round(y);
    if (y <= 0 || y === this.horizon) return;
    this.horizon = y;
    if (this.planet && this.w) { this.paintStill(); this.frame(performance.now(), true); }
  }

  private resize(force = false) {
    const w = window.innerWidth, h = window.innerHeight;
    if (!force && w === this.w && h === this.h) return;
    this.w = w; this.h = h;
    this.dpr = Math.min(2, window.devicePixelRatio || 1);
    this.canvas.width = Math.round(w * this.dpr);
    this.canvas.height = Math.round(h * this.dpr);
    this.paintStill();
    this.seed();
    this.frame(performance.now(), true);
  }

  private start() {
    if (this.raf || this.reduce || !this.planet) return;
    const loop = (now: number) => {
      this.raf = requestAnimationFrame(loop);
      if (now - this.last >= FRAME_MS) this.frame(now);
    };
    this.raf = requestAnimationFrame(loop);
  }

  private stop() { cancelAnimationFrame(this.raf); this.raf = 0; }

  /** Sky gradient, horizon planet, suns: everything that doesn't move. */
  private paintStill() {
    const pl = this.planet;
    if (!pl) return;
    const sc = pl.scene;
    const c = this.still ?? document.createElement('canvas');
    this.still = c;
    c.width = this.canvas.width; c.height = this.canvas.height;
    const g = c.getContext('2d')!;
    g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    const { w, h } = this;
    const sky = g.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, sc.top);
    sky.addColorStop(0.32, pl.sky);
    sky.addColorStop(0.62, BG);
    sky.addColorStop(1, hexA(pl.accent, 0.10));
    g.fillStyle = BG; g.fillRect(0, 0, w, h);
    g.fillStyle = sky; g.fillRect(0, 0, w, h);

    // Suns or moons, high on the left.
    for (let i = 0; i < (sc.suns ?? 0); i++) {
      const x = w * (0.16 + i * 0.2), y = h * (0.085 + i * 0.03), r = Math.min(w, h) * (0.07 - i * 0.025);
      const glow = g.createRadialGradient(x, y, 0, x, y, r * 4);
      glow.addColorStop(0, hexA(pl.accent, 0.45)); glow.addColorStop(1, hexA(pl.accent, 0));
      g.fillStyle = glow; g.beginPath(); g.arc(x, y, r * 4, 0, Math.PI * 2); g.fill();
      g.fillStyle = hexA('#FFF6E0', 0.6); g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
    }

    // Everything that stands on the horizon is drawn for a horizon 85% down, then moved to where it is.
    const ground = this.horizon ? this.horizon - h * 0.85 : 0;
    // The planet's surface on the horizon: a huge disc whose top shows under the controls.
    const R = Math.max(w, h) * 1.15;
    const cx = w * 0.5, cy = h + R - h * 0.15 + ground;
    const body = g.createRadialGradient(cx - R * 0.25, cy - R * 0.9, R * 0.1, cx, cy, R);
    body.addColorStop(0, hexA(sc.ground, 0.95)); body.addColorStop(0.6, hexA(sc.ground, 0.55)); body.addColorStop(1, hexA(BG, 0.9));
    if (sc.rings) {
      g.save(); g.strokeStyle = hexA(pl.accent, 0.35); g.lineWidth = 3;
      // Raised a little so it passes between the board and the lines under it.
      g.beginPath(); g.ellipse(cx, cy - R * 0.98 - 18, R * 0.9, R * 0.06, -0.05, Math.PI, Math.PI * 2); g.stroke();
      g.restore();
    }
    g.fillStyle = body; g.beginPath(); g.arc(cx, cy, R, 0, Math.PI * 2); g.fill();
    // Rim light.
    g.save();
    g.shadowColor = pl.accent; g.shadowBlur = 24;
    g.strokeStyle = hexA(pl.accent, 0.8); g.lineWidth = 2;
    g.beginPath(); g.arc(cx, cy, R, Math.PI * 1.15, Math.PI * 1.85); g.stroke();
    g.restore();

    if (sc.motif === 'vortex') {
      // Voidreach: a sleeping black hole high in the sky, with a faint glowing disc around it.
      const [x, y] = holeAt(w, h), r = Math.min(w, h) * 0.05;
      const disc = g.createRadialGradient(x, y, r * 0.9, x, y, r * 3.2);
      disc.addColorStop(0, hexA(pl.accent, 0.55)); disc.addColorStop(0.35, hexA('#FFB36B', 0.18)); disc.addColorStop(1, hexA(pl.accent, 0));
      g.fillStyle = disc; g.beginPath(); g.ellipse(x, y, r * 3.2, r * 1.3, -0.25, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#05040B'; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
      g.strokeStyle = hexA('#FFE2B8', 0.5); g.lineWidth = 1.2; g.beginPath(); g.arc(x, y, r * 1.05, 0, Math.PI * 2); g.stroke();
    }
    if (sc.motif === 'spores') {
      // Gloomhollow: stalactites hanging from the cave roof.
      g.fillStyle = hexA('#050A0B', 0.85);
      let x = -10;
      let k = 0;
      while (x < w + 10) {
        const bw = 18 + ((k * 37) % 23), bh = h * (0.05 + ((k * 53) % 7) * 0.012);
        g.beginPath(); g.moveTo(x, 0); g.lineTo(x + bw / 2, bh); g.lineTo(x + bw, 0); g.closePath(); g.fill();
        x += bw * 0.8; k++;
      }
    }
    if (sc.motif === 'shards') {
      // Crystara: crystal spires along the horizon.
      for (let i = 0; i < 9; i++) {
        const x = w * (i + 0.5) / 9, base = h * 0.86 + ground, ht = h * (0.06 + ((i * 41) % 5) * 0.018), bw = w * 0.035;
        const grad = g.createLinearGradient(x, base - ht, x, base);
        grad.addColorStop(0, hexA('#FFFFFF', 0.5)); grad.addColorStop(1, hexA(pl.accent, 0.12));
        g.fillStyle = grad;
        g.beginPath(); g.moveTo(x - bw, base); g.lineTo(x - bw * 0.6, base - ht * 0.8); g.lineTo(x, base - ht); g.lineTo(x + bw * 0.6, base - ht * 0.8); g.lineTo(x + bw, base); g.closePath(); g.fill();
      }
    }
    if (sc.motif === 'gears') {
      // Cogspire: two huge cogs, half sunk below the horizon.
      for (const [x, y, r, n] of [[0.12, 0.88, 0.2, 14], [0.86, 0.9, 0.26, 18]] as const) {
        g.fillStyle = hexA(pl.accent, 0.2); gearPath(g, w * x, h * y + ground, w * r, n, 0.1); g.fill();
        g.fillStyle = hexA(BG, 0.55); g.beginPath(); g.arc(w * x, h * y + ground, w * r * 0.32, 0, Math.PI * 2); g.fill();
      }
    }
    if (sc.motif === 'lightning') {
      // Stormcrest: heavy clouds along the top.
      for (let i = 0; i < 11; i++) {
        const x = (w * i) / 10, y = h * (0.005 + ((i * 47) % 5) * 0.006), r = w * (0.1 + ((i * 31) % 4) * 0.018);
        const cl = g.createRadialGradient(x, y, r * 0.2, x, y, r);
        cl.addColorStop(0, hexA('#8494AE', 0.42)); cl.addColorStop(1, hexA('#8494AE', 0));
        g.fillStyle = cl; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
      }
    }
    if (sc.motif === 'pixels') {
      // Pixelon: a blocky skyline on the horizon.
      const u = w / 26;
      for (let i = 0; i < 26; i++) {
        const ht = 1 + ((i * 7 + (i % 5) * 3) % 6);
        g.fillStyle = hexA(pl.accent, 0.1 + (i % 3) * 0.05);
        g.fillRect(i * u, h * 0.87 + ground - ht * u, u + 0.5, ht * u);
      }
    }
    if (sc.motif === 'ghosts') {
      // Spookara: bare crooked trees on the horizon.
      g.strokeStyle = hexA('#0B0616', 0.9); g.lineCap = 'round';
      const branch = (x: number, y: number, a: number, len: number, wd: number) => {
        const x2 = x + Math.cos(a) * len, y2 = y + Math.sin(a) * len;
        g.lineWidth = wd; g.beginPath(); g.moveTo(x, y); g.lineTo(x2, y2); g.stroke();
        if (wd > 1) for (const d of [-0.55, 0.45]) branch(x2, y2, a + d, len * 0.68, wd * 0.6);
      };
      branch(w * 0.08, h * 0.89 + ground, -1.45, h * 0.045, 6); branch(w * 0.93, h * 0.89 + ground, -1.7, h * 0.055, 7);
    }
    if (sc.motif === 'pulsar') {
      const [x, y] = pulsarAt(w, h), r = Math.min(w, h) * 0.2;
      const glow = g.createRadialGradient(x, y, 0, x, y, r);
      glow.addColorStop(0, '#FFFFFF'); glow.addColorStop(0.12, hexA('#DCEAFF', 0.9)); glow.addColorStop(0.3, hexA('#8FB6FF', 0.35)); glow.addColorStop(1, hexA('#8FB6FF', 0));
      g.fillStyle = glow; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
    }
    if (sc.motif === 'nebula') {
      for (const [x, y, r, col] of [[0.2, 0.12, 0.55, '#FF6FCF'], [0.85, 0.22, 0.5, '#6F8BFF'], [0.6, 0.05, 0.4, '#C77DFF']] as const) {
        const cl = g.createRadialGradient(w * x, h * y, 0, w * x, h * y, w * r);
        cl.addColorStop(0, hexA(col, 0.32)); cl.addColorStop(1, hexA(col, 0));
        g.fillStyle = cl; g.fillRect(0, 0, w, h);
      }
    }
  }

  private seed() {
    const pl = this.planet;
    if (!pl) return;
    const { w, h } = this;
    const n = Math.round(COUNT[pl.scene.motif] * Math.min(2, (w * h) / (390 * 844)));
    const rnd = Math.random;
    this.motes = Array.from({ length: n }, () => ({ x: rnd() * w, y: rnd() * h, vx: rnd() - 0.5, vy: rnd() - 0.5, r: rnd(), ph: rnd() * Math.PI * 2, spin: rnd() - 0.5 }));
  }

  private frame(now: number, still = false) {
    const pl = this.planet;
    if (!pl || !this.still) return;
    const dt = still || !this.last ? 0 : Math.min(0.1, (now - this.last) / 1000);
    this.last = now;
    this.t += dt;
    const g = this.canvas.getContext('2d')!;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.drawImage(this.still, 0, 0);
    g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    const { w, h, t } = this;
    const sc = pl.scene;
    const col = sc.mote;
    const wrap = (m: Mote) => {
      if (m.y < -20) { m.y = h + 10; m.x = Math.random() * w; }
      if (m.y > h + 20) { m.y = -10; m.x = Math.random() * w; }
      if (m.x < -20) m.x = w + 10;
      if (m.x > w + 20) m.x = -10;
    };

    if (sc.motif === 'aurora') {
      for (let b = 0; b < 3; b++) {
        g.beginPath();
        for (let x = 0; x <= w; x += 12) {
          const y = h * (0.07 + b * 0.05) + Math.sin(x / 70 + t * (0.4 + b * 0.15) + b) * 16 + Math.sin(x / 31 - t * 0.7) * 6;
          if (x === 0) g.moveTo(x, y); else g.lineTo(x, y);
        }
        g.strokeStyle = hexA(b === 1 ? '#7FD8FF' : col, 0.14 + 0.06 * Math.sin(t + b));
        g.lineWidth = 22 - b * 5; g.lineCap = 'round';
        g.stroke();
      }
    }

    if (sc.motif === 'lightning') {
      // A soft bolt every few seconds, fading out slowly. No screen flash, so it stays easy on the eyes.
      const every = 5.5, k = Math.floor(t / every), p = (t % every) / 1.1;
      if (p < 1) {
        const rand = (i: number) => { const v = Math.sin(k * 91.7 + i * 47.3) * 43758.5; return v - Math.floor(v); };
        let x = w * (0.1 + rand(0) * 0.8), y = h * 0.02;
        g.strokeStyle = hexA(pl.accent, 0.55 * (1 - p)); g.lineWidth = 2; g.lineJoin = 'round';
        g.beginPath(); g.moveTo(x, y);
        for (let i = 1; i < 9; i++) { x += (rand(i) - 0.5) * w * 0.14; y += h * 0.022; g.lineTo(x, y); }
        g.stroke();
        g.strokeStyle = hexA(pl.accent, 0.14 * (1 - p)); g.lineWidth = 9; g.stroke();
      }
    }
    if (sc.motif === 'pulsar') {
      // Two long beams turning slowly around the star.
      const [x, y] = pulsarAt(w, h), len = Math.max(w, h);
      for (const side of [0, Math.PI]) {
        const a = t * 0.22 + side + 0.9;
        const beam = g.createRadialGradient(x, y, 0, x, y, len);
        beam.addColorStop(0, hexA('#DCEAFF', 0.42)); beam.addColorStop(0.5, hexA('#8FB6FF', 0.12)); beam.addColorStop(1, hexA('#8FB6FF', 0));
        g.fillStyle = beam;
        g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a - 0.07) * len, y + Math.sin(a - 0.07) * len); g.lineTo(x + Math.cos(a + 0.07) * len, y + Math.sin(a + 0.07) * len); g.closePath(); g.fill();
      }
    }

    for (const m of this.motes) {
      switch (sc.motif) {
        case 'stars': case 'starfield': case 'nebula': {
          const a = 0.35 + 0.65 * Math.abs(Math.sin(t * (0.6 + m.r) + m.ph));
          const r = sc.motif === 'starfield' ? 0.5 + m.r * 1.4 : 0.6 + m.r * 1.2;
          g.fillStyle = hexA(col, a * (sc.motif === 'nebula' ? 0.8 : 1));
          g.beginPath(); g.arc(m.x, m.y * 0.75, r, 0, Math.PI * 2); g.fill();
          break;
        }
        case 'glints': {
          const a = Math.max(0, Math.sin(t * (0.8 + m.r) + m.ph));
          const s = (2 + m.r * 4) * a;
          g.strokeStyle = hexA(col, a); g.lineWidth = 1.2;
          g.beginPath(); g.moveTo(m.x - s, m.y); g.lineTo(m.x + s, m.y); g.moveTo(m.x, m.y - s); g.lineTo(m.x, m.y + s); g.stroke();
          break;
        }
        case 'embers': case 'gold': {
          m.y -= (8 + m.r * 18) * dt;
          m.x += Math.sin(t * 0.8 + m.ph) * 8 * dt;
          wrap(m);
          const a = (sc.motif === 'embers' ? 0.5 : 0.35) + 0.5 * Math.abs(Math.sin(t * 2 + m.ph));
          g.fillStyle = hexA(col, a);
          g.beginPath(); g.arc(m.x, m.y, 0.8 + m.r * 1.6, 0, Math.PI * 2); g.fill();
          break;
        }
        case 'snow': {
          m.y += (14 + m.r * 22) * dt;
          m.x += Math.sin(t * 0.6 + m.ph) * 10 * dt;
          wrap(m);
          g.fillStyle = hexA(col, 0.45 + m.r * 0.45);
          g.beginPath(); g.arc(m.x, m.y, 0.9 + m.r * 2, 0, Math.PI * 2); g.fill();
          break;
        }
        case 'leaves': {
          m.y += (10 + m.r * 14) * dt;
          m.x += Math.sin(t * 0.7 + m.ph) * 18 * dt;
          wrap(m);
          g.save(); g.translate(m.x, m.y); g.rotate(m.ph + t * m.spin * 2);
          g.fillStyle = hexA(col, 0.55);
          g.beginPath(); g.ellipse(0, 0, 4 + m.r * 3, 1.8 + m.r, 0, 0, Math.PI * 2); g.fill();
          g.restore();
          break;
        }
        case 'bubbles': {
          m.y -= (12 + m.r * 20) * dt;
          m.x += Math.sin(t * 1.4 + m.ph) * 9 * dt;
          wrap(m);
          const r = 2 + m.r * 5;
          g.strokeStyle = hexA(col, 0.55); g.lineWidth = 1.1;
          g.beginPath(); g.arc(m.x, m.y, r, 0, Math.PI * 2); g.stroke();
          g.fillStyle = hexA('#FFFFFF', 0.5);
          g.beginPath(); g.arc(m.x - r * 0.35, m.y - r * 0.35, r * 0.25, 0, Math.PI * 2); g.fill();
          break;
        }
        case 'fireflies': {
          m.x += (Math.sin(t * 0.5 + m.ph) * 14 + m.vx * 6) * dt;
          m.y += (Math.cos(t * 0.43 + m.ph * 1.3) * 12 + m.vy * 6) * dt;
          wrap(m);
          const a = Math.max(0, Math.sin(t * (1 + m.r) + m.ph));
          const glow = g.createRadialGradient(m.x, m.y, 0, m.x, m.y, 8);
          glow.addColorStop(0, hexA(col, 0.9 * a)); glow.addColorStop(1, hexA(col, 0));
          g.fillStyle = glow; g.beginPath(); g.arc(m.x, m.y, 8, 0, Math.PI * 2); g.fill();
          break;
        }
        case 'sand': {
          m.x += (30 + m.r * 50) * dt;
          m.y += Math.sin(t + m.ph) * 4 * dt;
          wrap(m);
          g.strokeStyle = hexA(col, 0.25 + m.r * 0.35); g.lineWidth = 1;
          g.beginPath(); g.moveTo(m.x, m.y); g.lineTo(m.x - 6 - m.r * 10, m.y); g.stroke();
          break;
        }
        case 'rain': {
          m.y += (260 + m.r * 220) * dt;
          m.x -= (40 + m.r * 30) * dt;
          wrap(m);
          g.strokeStyle = hexA(col, 0.18 + m.r * 0.3); g.lineWidth = 1;
          g.beginPath(); g.moveTo(m.x, m.y); g.lineTo(m.x + 3 + m.r * 3, m.y - 12 - m.r * 10); g.stroke();
          break;
        }
        case 'prisms': {
          m.y -= (5 + m.r * 8) * dt;
          m.x += Math.sin(t * 0.4 + m.ph) * 6 * dt;
          wrap(m);
          const r = 4 + m.r * 7, a = m.ph + t * m.spin;
          g.save(); g.translate(m.x, m.y); g.rotate(a);
          g.fillStyle = hexA(PRISM_TINTS[Math.floor(m.ph * 10) % PRISM_TINTS.length], 0.2 + 0.25 * Math.abs(Math.sin(t + m.ph)));
          g.strokeStyle = hexA(col, 0.45); g.lineWidth = 0.8;
          g.beginPath(); g.moveTo(0, -r); g.lineTo(r * 0.87, r * 0.5); g.lineTo(-r * 0.87, r * 0.5); g.closePath(); g.fill(); g.stroke();
          g.restore();
          break;
        }
        case 'ash': {
          // Grey ash drifting down, with every fourth speck a glowing ember rising.
          const ember = Math.floor(m.ph * 10) % 4 === 0;
          m.y += (ember ? -(14 + m.r * 16) : 9 + m.r * 12) * dt;
          m.x += Math.sin(t * 0.7 + m.ph) * 10 * dt;
          wrap(m);
          g.fillStyle = ember ? hexA('#FF8A4A', 0.5 + 0.5 * Math.abs(Math.sin(t * 2.4 + m.ph))) : hexA(col, 0.35 + m.r * 0.3);
          g.beginPath(); g.arc(m.x, m.y, ember ? 1 + m.r * 1.4 : 0.8 + m.r * 1.8, 0, Math.PI * 2); g.fill();
          break;
        }
        case 'spores': {
          m.y -= (4 + m.r * 6) * dt;
          m.x += Math.sin(t * 0.3 + m.ph) * 6 * dt;
          wrap(m);
          const a = 0.35 + 0.65 * Math.abs(Math.sin(t * (0.4 + m.r * 0.5) + m.ph));
          const tint = m.r > 0.7 ? '#9AD8FF' : col;
          const glow = g.createRadialGradient(m.x, m.y, 0, m.x, m.y, 5 + m.r * 5);
          glow.addColorStop(0, hexA(tint, 0.85 * a)); glow.addColorStop(1, hexA(tint, 0));
          g.fillStyle = glow; g.beginPath(); g.arc(m.x, m.y, 5 + m.r * 5, 0, Math.PI * 2); g.fill();
          break;
        }
        case 'comets': {
          // Most motes are far stars; one in six is a comet crossing the sky.
          if (Math.floor(m.ph * 10) % 6) {
            g.fillStyle = hexA(col, 0.3 + 0.5 * Math.abs(Math.sin(t * (0.5 + m.r) + m.ph)));
            g.beginPath(); g.arc(m.x, m.y * 0.8, 0.5 + m.r, 0, Math.PI * 2); g.fill();
          } else {
            m.x += (60 + m.r * 70) * dt; m.y += (18 + m.r * 20) * dt;
            wrap(m);
            const tail = g.createLinearGradient(m.x, m.y, m.x - 40, m.y - 12);
            tail.addColorStop(0, hexA(col, 0.85)); tail.addColorStop(1, hexA(col, 0));
            g.strokeStyle = tail; g.lineWidth = 1.4 + m.r;
            g.beginPath(); g.moveTo(m.x, m.y); g.lineTo(m.x - 40, m.y - 12); g.stroke();
          }
          break;
        }
        case 'petals': {
          m.y += (12 + m.r * 12) * dt;
          m.x += (Math.sin(t * 0.6 + m.ph) * 22 + 8) * dt;
          wrap(m);
          g.save(); g.translate(m.x, m.y); g.rotate(m.ph + t * m.spin * 1.6);
          g.fillStyle = hexA(m.r > 0.6 ? '#FFFFFF' : col, 0.55);
          g.beginPath(); g.ellipse(0, 0, 4.5 + m.r * 2.5, 2.4 + m.r, 0, 0, Math.PI * 2); g.fill();
          g.restore();
          break;
        }
        case 'vortex': {
          // Stars swirling slowly around the black hole.
          const [cx0, cy0] = holeAt(w, h);
          const rad = 30 + m.r * Math.max(w, h) * 0.8;
          const ang = m.ph + t * (14 / rad);
          const x = cx0 + Math.cos(ang) * rad, y = cy0 + Math.sin(ang) * rad * 0.45;
          g.fillStyle = hexA(col, (0.25 + 0.6 * Math.abs(Math.sin(t * 0.8 + m.ph))) * Math.min(1, rad / 80));
          g.beginPath(); g.arc(x, y, 0.5 + (1 - m.r) * 1.1, 0, Math.PI * 2); g.fill();
          break;
        }
        case 'shards': {
          m.y -= (6 + m.r * 10) * dt;
          m.x += Math.sin(t * 0.5 + m.ph) * 5 * dt;
          wrap(m);
          const r = 3 + m.r * 5, a = Math.abs(Math.sin(t * (0.7 + m.r) + m.ph));
          g.save(); g.translate(m.x, m.y); g.rotate(m.spin * 0.6);
          g.fillStyle = hexA(col, 0.18 + 0.4 * a);
          g.beginPath(); g.moveTo(0, -r * 1.6); g.lineTo(r * 0.6, 0); g.lineTo(0, r * 1.6); g.lineTo(-r * 0.6, 0); g.closePath(); g.fill();
          g.restore();
          break;
        }
        case 'sprinkles': {
          m.y += (14 + m.r * 18) * dt;
          m.x += Math.sin(t * 0.5 + m.ph) * 7 * dt;
          wrap(m);
          const len = 3 + m.r * 3, a = m.ph + t * m.spin * 1.5;
          g.strokeStyle = hexA(CANDY_TINTS[Math.floor(m.ph * 10) % CANDY_TINTS.length], 0.7); g.lineWidth = 3; g.lineCap = 'round';
          g.beginPath(); g.moveTo(m.x - Math.cos(a) * len, m.y - Math.sin(a) * len); g.lineTo(m.x + Math.cos(a) * len, m.y + Math.sin(a) * len); g.stroke();
          break;
        }
        case 'gears': {
          m.y -= (3 + m.r * 5) * dt;
          wrap(m);
          const r = 7 + m.r * 12;
          g.strokeStyle = hexA(col, 0.4); g.lineWidth = 1.3;
          gearPath(g, m.x, m.y, r, 8 + Math.floor(m.r * 4), m.ph + t * (m.spin > 0 ? 0.5 : -0.5)); g.stroke();
          g.beginPath(); g.arc(m.x, m.y, r * 0.32, 0, Math.PI * 2); g.stroke();
          break;
        }
        case 'notes': {
          m.y -= (9 + m.r * 12) * dt;
          m.x += Math.sin(t * 0.9 + m.ph) * 14 * dt;
          wrap(m);
          const s = 3 + m.r * 2.5;
          g.save(); g.translate(m.x, m.y); g.rotate(Math.sin(t + m.ph) * 0.25);
          g.fillStyle = hexA(col, 0.35 + 0.35 * m.r); g.strokeStyle = g.fillStyle; g.lineWidth = 1.4; g.lineCap = 'round';
          g.beginPath(); g.ellipse(0, 0, s, s * 0.72, -0.35, 0, Math.PI * 2); g.fill();
          g.beginPath(); g.moveTo(s * 0.9, -s * 0.2); g.lineTo(s * 0.9, -s * 3.4); g.quadraticCurveTo(s * 1.2, -s * 2.4, s * 2.2, -s * 2); g.stroke();
          g.restore();
          break;
        }
        case 'lightning': {
          // Wind-blown drizzle, slanting hard.
          m.x -= (190 + m.r * 120) * dt; m.y += (120 + m.r * 90) * dt;
          wrap(m);
          g.strokeStyle = hexA(col, 0.12 + m.r * 0.2); g.lineWidth = 1;
          g.beginPath(); g.moveTo(m.x, m.y); g.lineTo(m.x + 13 + m.r * 8, m.y - 8 - m.r * 5); g.stroke();
          break;
        }
        case 'lanterns': {
          m.y -= (6 + m.r * 9) * dt;
          m.x += Math.sin(t * 0.35 + m.ph) * 5 * dt;
          wrap(m);
          const r = 5 + m.r * 6, a = 0.6 + 0.25 * Math.sin(t * 1.6 + m.ph);
          const glow = g.createRadialGradient(m.x, m.y, 0, m.x, m.y, r * 2.8);
          glow.addColorStop(0, hexA(col, 0.4 * a)); glow.addColorStop(1, hexA(col, 0));
          g.fillStyle = glow; g.beginPath(); g.arc(m.x, m.y, r * 2.8, 0, Math.PI * 2); g.fill();
          g.fillStyle = hexA(m.r > 0.5 ? '#FF8A5C' : col, a);
          g.beginPath(); g.moveTo(m.x - r * 0.62, m.y + r * 0.8); g.quadraticCurveTo(m.x - r * 1.1, m.y - r * 0.5, m.x - r * 0.4, m.y - r);
          g.lineTo(m.x + r * 0.4, m.y - r); g.quadraticCurveTo(m.x + r * 1.1, m.y - r * 0.5, m.x + r * 0.62, m.y + r * 0.8); g.closePath(); g.fill();
          g.fillStyle = hexA('#FFF3C4', 0.8 * a); g.beginPath(); g.ellipse(m.x, m.y + r * 0.35, r * 0.28, r * 0.4, 0, 0, Math.PI * 2); g.fill();
          break;
        }
        case 'pixels': {
          // Squares that fall in steps on a grid, like an old arcade screen.
          m.y += (16 + m.r * 26) * dt;
          wrap(m);
          const u = m.r > 0.6 ? 7 : 4;
          g.fillStyle = hexA(PIXEL_TINTS[Math.floor(m.ph * 10) % PIXEL_TINTS.length], 0.3 + 0.35 * m.r);
          g.fillRect(Math.round(m.x / 8) * 8, Math.round(m.y / 8) * 8, u, u);
          break;
        }
        case 'ghosts': {
          m.x += (6 + m.r * 8) * (m.spin > 0 ? 1 : -1) * dt;
          m.y += Math.sin(t * 0.8 + m.ph) * 6 * dt;
          wrap(m);
          const r = 7 + m.r * 6, a = 0.16 + 0.24 * Math.abs(Math.sin(t * 0.45 + m.ph));
          g.fillStyle = hexA(col, a);
          g.beginPath(); g.arc(m.x, m.y, r, Math.PI, Math.PI * 2);
          g.lineTo(m.x + r, m.y + r * 1.2);
          for (let i = 0; i < 3; i++) { const x1 = m.x + r - (i * 2 * r) / 3; g.quadraticCurveTo(x1 - r / 3, m.y + r * (0.75 + 0.15 * Math.sin(t * 2 + i)), x1 - (2 * r) / 3, m.y + r * 1.2); }
          g.closePath(); g.fill();
          g.fillStyle = hexA('#1C1230', Math.min(1, a * 2.4));
          for (const side of [-1, 1]) { g.beginPath(); g.ellipse(m.x + side * r * 0.34, m.y, r * 0.13, r * 0.2, 0, 0, Math.PI * 2); g.fill(); }
          break;
        }
        case 'pulsar': {
          // Star specks streaming out from the spinning star.
          const [x0, y0] = pulsarAt(w, h);
          const reach = Math.max(w, h) * 0.95, d = ((m.r * reach + t * (10 + m.r * 14)) % reach);
          const x = x0 + Math.cos(m.ph) * d, y = y0 + Math.sin(m.ph) * d;
          g.fillStyle = hexA(col, Math.min(0.8, (d / reach) * 1.6) * (0.5 + 0.5 * Math.abs(Math.sin(t + m.ph * 3))));
          g.beginPath(); g.arc(x, y, 0.5 + (d / reach) * 1.3, 0, Math.PI * 2); g.fill();
          break;
        }
        case 'aurora': {
          const a = 0.3 + 0.6 * Math.abs(Math.sin(t * (0.5 + m.r) + m.ph));
          g.fillStyle = hexA('#FFFFFF', a * 0.8);
          g.beginPath(); g.arc(m.x, m.y * 0.7, 0.5 + m.r, 0, Math.PI * 2); g.fill();
          break;
        }
      }
    }
    // A shooting star now and then on Lumen Prime and Pebblon.
    if (sc.motif === 'starfield' || sc.motif === 'stars') {
      const p = (t % 7) / 0.9;
      if (p < 1) {
        const x0 = w * 0.9, y0 = h * 0.05;
        const x = x0 - p * w * 0.5, y = y0 + p * h * 0.12;
        const tail = g.createLinearGradient(x, y, x + 50, y - 12);
        tail.addColorStop(0, hexA(col, 0.9 * (1 - p))); tail.addColorStop(1, hexA(col, 0));
        g.strokeStyle = tail; g.lineWidth = 1.6;
        g.beginPath(); g.moveTo(x, y); g.lineTo(x + 50, y - 12); g.stroke();
      }
    }
  }
}
