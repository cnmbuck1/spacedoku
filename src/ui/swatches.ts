// The crystal swatches across the top: one per board color, in the fixed palette order. When a color's alien is
// found, the alien pops into a badge on its swatch. Tapping one outlines that color on the board; tapping it again clears the
// outline; tapping another switches. Swatches never touch marks, reveals or misses.

import { COLORS } from '../puzzle/rules';
import { drawAlien, drawCrystal, drawGem, type AlienLook } from '../render/crystal';
import { gemImage, gemRect, gemsReady } from '../render/gems';

export class Swatches {
  private buttons: HTMLButtonElement[] = [];
  private colors: number[] = [];

  constructor(private el: HTMLElement, private onTap: (color: number) => void) {}

  /** Builds one swatch per color, in order. */
  setColors(colors: number[]) {
    this.colors = colors;
    this.el.replaceChildren();
    this.el.style.setProperty('--count', String(colors.length));
    this.el.classList.toggle('dense', colors.length >= 9);
    this.buttons = colors.map((color) => {
      const b = document.createElement('button');
      b.className = 'swatch';
      b.type = 'button';
      b.dataset.color = COLORS[color].key;
      b.innerHTML = '<canvas aria-hidden="true"></canvas><span class="badge" aria-hidden="true"><canvas></canvas></span>';
      b.addEventListener('click', () => this.onTap(color));
      this.el.append(b);
      return b;
    });
    this.paint();
  }

  /** Draws each swatch's stone (BLOQ's render when loaded, else the drawn fallback). */
  paint() {
    const dpr = Math.min(3, window.devicePixelRatio || 1);
    this.buttons.forEach((b, i) => {
      const c = b.querySelector('canvas')!;
      this.paintBadge(b.querySelector('.badge canvas')!, dpr);
      const size = Math.max(16, Math.round(c.getBoundingClientRect().width || 30));
      c.width = Math.round(size * dpr); c.height = Math.round(size * dpr);
      const g = c.getContext('2d')!;
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      g.clearRect(0, 0, size, size);
      const im = gemsReady() ? gemImage(this.colors[i]) : undefined;
      if (im) drawGem(g, im, 0, 0, size, gemRect(size));
      else drawCrystal(g, this.colors[i], size * 0.05, size * 0.05, size * 0.9, false);
    });
  }

  /** The alien badge: the same alien as on the board, head and hands, on a dark disc. */
  private paintBadge(c: HTMLCanvasElement, dpr: number) {
    const size = Math.max(14, Math.round(c.getBoundingClientRect().width || 22));
    c.width = Math.round(size * dpr); c.height = Math.round(size * dpr);
    const g = c.getContext('2d')!;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, size, size);
    drawAlien(g, size / 2, size * 0.84, size * 0.66, 1, 0, { species: this.species });
  }

  /** The board's alien species, for the badges. */
  species: AlienLook | undefined;
  setSpecies(look: AlienLook | undefined) { if (look !== this.species) { this.species = look; this.paint(); } }

  /** A color's alien was just found: its swatch lights up for a moment. */
  flash(color: number) {
    const b = this.buttons[this.colors.indexOf(color)];
    if (!b) return;
    b.classList.remove('flash'); void b.offsetWidth; b.classList.add('flash');
    window.setTimeout(() => b.classList.remove('flash'), 1400);
  }

  /** In order (challenge sample): the color to find next gets a gold ring. */
  setNext(color: number) { this.buttons.forEach((b, i) => b.classList.toggle('next', this.colors[i] === color)); }

  /** Draws one color's stone on a small canvas. */
  paintGem(c: HTMLCanvasElement, color: number, size = 26) {
    const dpr = Math.min(3, window.devicePixelRatio || 1);
    c.width = size * dpr; c.height = size * dpr;
    const g = c.getContext('2d')!;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    const im = gemsReady() ? gemImage(color) : undefined;
    if (im) drawGem(g, im, 0, 0, size, gemRect(size));
    else drawCrystal(g, color, size * 0.05, size * 0.05, size * 0.9, false);
  }

  update(found: Set<number>, selected: number) {
    this.buttons.forEach((b, i) => {
      const color = this.colors[i];
      const done = found.has(color);
      b.classList.toggle('done', done);
      b.classList.toggle('selected', color === selected);
      b.setAttribute('aria-pressed', String(color === selected));
      b.setAttribute('aria-label', `${COLORS[color].name}${done ? ', alien found' : ''}. ${color === selected ? 'Outlined; tap to clear' : 'Tap to outline'}`);
    });
  }
}
