// BLOQ's pre-rendered gemstones and board compartment, loaded for Spacedoku.
// Source: cnmbuck1/bloq Build 8 (branch build-5), src/render/gems.ts and src/assets/gems/. The images are copied
// unchanged (see src/assets/gems/SOURCE.md); the loader below is BLOQ's, with the material mapping replaced by
// Spacedoku's ten crystal colors (Lime is the diamond render tinted at load).

import ruby from '../assets/gems/ruby.webp?inline';
import amber from '../assets/gems/amber.webp?inline';
import topaz from '../assets/gems/topaz.webp?inline';
import emerald from '../assets/gems/emerald.webp?inline';
import aqua from '../assets/gems/aqua.webp?inline';
import sapphire from '../assets/gems/sapphire.webp?inline';
import amethyst from '../assets/gems/amethyst.webp?inline';
import pink from '../assets/gems/pink.webp?inline';
import diamond from '../assets/gems/diamond.webp?inline';
import compartment from '../assets/gems/compartment.webp?inline';

/** Gem for each color index, in the order of COLORS in puzzle/rules.ts. */
const GEM_SRC = [ruby, amber, topaz, emerald, aqua, sapphire, amethyst, pink, diamond, diamond];

/** The crystal's width as a fraction of its render (BLOQ: 0.88 units through a 1.3-unit orthographic camera). */
export const GEM_SPAN = 0.682;
/** The 16-degree view puts the stone's visual centre 7.8% of the image above the image centre (BLOQ, measured). */
export const GEM_RISE = 0.078;

const gems: (CanvasImageSource | undefined)[] = [];
let tile: HTMLImageElement | undefined;
let loading: Promise<void> | null = null;

function load(src: string) {
  return new Promise<HTMLImageElement | undefined>((res) => {
    const im = new Image();
    im.onload = () => res(im);
    im.onerror = () => res(undefined);
    im.src = src;
  });
}

/**
 * Colour adjustments for a phone screen, applied once at load to a copy (the shipped render files are untouched):
 *  - Yellow (golden topaz, hue ~37°) is pushed towards lemon (~53°) so it no longer reads as amber orange (~22°).
 *  - Pink (pink sapphire) is lifted lighter and cooler so it separates from ruby by brightness as well as hue.
 *  - Lime (10×10 only) is the diamond render tinted a bright yellow-green, keeping its facet highlights. It replaced
 *    a dark Onyx that was hard to see on the dark board (Chris, 2026-12-16).
 * Average hue/lightness of the stones after this: ruby 357°/0.44, amber 22°/0.42, yellow 53°/0.44, pink 315°/0.51.
 */
const TUNE: Record<number, (r: number, g: number, b: number) => [number, number, number]> = {
  2: (r, g, b) => [r * 1.06 + 8, g * 1.38 + 14, b],
  7: (r, g, b) => [r, g * 1.08 + 26, b * 1.1 + 18],
  9: (r, g, b) => {
    const l = (r * 0.3 + g * 0.55 + b * 0.15) / 255;
    // The clear stone's light and shade, in lime; the brightest facets glint towards white.
    const v = Math.min(1.4, l * 1.25 + 0.12), glint = Math.max(0, v - 1) * 255;
    return [175 * v + glint, 240 * v + glint, 30 * v + glint];
  },
};

function tune(im: HTMLImageElement, f: (r: number, g: number, b: number) => [number, number, number]): CanvasImageSource {
  try {
    const c = document.createElement('canvas');
    c.width = im.naturalWidth; c.height = im.naturalHeight;
    const g = c.getContext('2d', { willReadFrequently: true })!;
    g.drawImage(im, 0, 0);
    const d = g.getImageData(0, 0, c.width, c.height);
    const p = d.data;
    for (let i = 0; i < p.length; i += 4) {
      const [r, gg, b] = f(p[i], p[i + 1], p[i + 2]);
      p[i] = Math.min(255, r); p[i + 1] = Math.min(255, gg); p[i + 2] = Math.min(255, b);
    }
    g.putImageData(d, 0, 0);
    return c;
  } catch {
    return im;
  }
}

/** Decodes every image once. Resolves even if decoding fails (the renderer then falls back to drawn crystals). */
export function preloadGems(): Promise<void> {
  if (loading) return loading;
  if (typeof Image === 'undefined') return (loading = Promise.resolve());
  loading = Promise.all([...GEM_SRC.map(load), load(compartment)]).then((ims) => {
    ims.slice(0, GEM_SRC.length).forEach((im, i) => { gems[i] = im && TUNE[i] ? tune(im, TUNE[i]) : im; });
    tile = ims[GEM_SRC.length];
  });
  return loading;
}

export const gemImage = (color: number) => gems[color];
export const compartmentImage = () => tile;
export const gemsReady = () => gems.length === GEM_SRC.length && gems.every(Boolean) && !!tile;

/**
 * Where a gem render is drawn relative to a cell of size s (BLOQ gemRect). The stone covers 94% of the cell, a
 * little less than the compartment opening, so a dark seam and the lit lip show round it.
 */
export function gemRect(s: number) {
  const w = (s * 0.94) / GEM_SPAN;
  return { x: s / 2 - w / 2, y: s / 2 - w / 2 + w * GEM_RISE, w };
}
