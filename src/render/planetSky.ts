// The sky behind the board: each planet's own colors, a planet on the horizon, and something drifting in the air
// (bubbles on Coralis, fireflies on Mossveil, snow on Frostmere...). One full-screen canvas behind #app.
// The still parts are drawn once per planet and size; only the motes move, at about 30 frames a second.

import type { Planet, Scene } from '../game/planets';

interface Mote { x: number; y: number; vx: number; vy: number; r: number; ph: number; spin: number }

const BG = '#0A1019';
const FRAME_MS = 33;

/** Mote count per motif, for a 390-pt-wide phone; scaled with screen area. */
const COUNT: Record<Scene['motif'], number> = {
  stars: 45, glints: 34, embers: 34, snow: 60, leaves: 18, gold: 40, bubbles: 26, fireflies: 22, sand: 46, nebula: 40, aurora: 40, starfield: 110,
  rain: 70, prisms: 16, ash: 44, spores: 30, comets: 60, petals: 20, vortex: 90, shards: 22,
};

/** Where Voidreach's black hole sits: low on the left, between the board and the controls. */
const holeAt = (w: number, h: number): [number, number] => [w * 0.2, h * 0.8];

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

    // The planet's surface on the horizon: a huge disc whose top shows under the controls.
    const R = Math.max(w, h) * 1.15;
    const cx = w * 0.5, cy = h + R - h * 0.15;
    const body = g.createRadialGradient(cx - R * 0.25, cy - R * 0.9, R * 0.1, cx, cy, R);
    body.addColorStop(0, hexA(sc.ground, 0.95)); body.addColorStop(0.6, hexA(sc.ground, 0.55)); body.addColorStop(1, hexA(BG, 0.9));
    if (sc.rings) {
      g.save(); g.strokeStyle = hexA(pl.accent, 0.35); g.lineWidth = 3;
      g.beginPath(); g.ellipse(cx, cy - R * 0.98, R * 0.9, R * 0.06, -0.05, Math.PI, Math.PI * 2); g.stroke();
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
        const x = w * (i + 0.5) / 9, base = h * 0.86, ht = h * (0.06 + ((i * 41) % 5) * 0.018), bw = w * 0.035;
        const grad = g.createLinearGradient(x, base - ht, x, base);
        grad.addColorStop(0, hexA('#FFFFFF', 0.5)); grad.addColorStop(1, hexA(pl.accent, 0.12));
        g.fillStyle = grad;
        g.beginPath(); g.moveTo(x - bw, base); g.lineTo(x - bw * 0.6, base - ht * 0.8); g.lineTo(x, base - ht); g.lineTo(x + bw * 0.6, base - ht * 0.8); g.lineTo(x + bw, base); g.closePath(); g.fill();
      }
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
