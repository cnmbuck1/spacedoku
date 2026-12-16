// Spacedoku palette. Surfaces come from BLOQ (graphite frame, recessed well); the ten crystal colors are new.
// The crystals are spaced around the hue wheel plus a white quartz, and each has a different lightness step,
// so neighbours stay apart even when dimmed under an X.

export const THEME = {
  bg: '#0A1019',
  bg2: '#121C29',
  well: '#070C13',
  groove: '#04070C',
  text: '#EAF5FF',
  textDim: '#8FA8B9',
  mark: '#F6FAFF',
  markEdge: '#03060A',
  accent: '#59DDEB',
  /** Boss levels: the BOSS tag, heads-up line and board corner strips. */
  boss: '#FFB547',
  miss: '#FF3D3D',
  alien: '#9FE7B4',
  alienShade: '#4E9E71',
} as const;

/** Crystal looks, in the same order as COLORS in puzzle/rules.ts. */
export interface CrystalLook { base: string; hi: string; lo: string }
export const CRYSTALS: readonly CrystalLook[] = [
  { base: '#E2394F', hi: '#FF9AA6', lo: '#6E0F1E' }, // Red
  { base: '#F08A24', hi: '#FFC98A', lo: '#7A3A05' }, // Orange
  { base: '#F3D23C', hi: '#FFF3A8', lo: '#7D6408' }, // Yellow
  { base: '#5DC24A', hi: '#B5F0A2', lo: '#1F5A16' }, // Green
  { base: '#22C3B8', hi: '#9AF3EC', lo: '#075A55' }, // Teal
  { base: '#3B6FE8', hi: '#A3BEFF', lo: '#122C73' }, // Blue
  { base: '#9A55E3', hi: '#D6B1FF', lo: '#3F1572' }, // Violet
  { base: '#F06BB8', hi: '#FFC0E3', lo: '#7A1D55' }, // Pink
  { base: '#D9E2EA', hi: '#FFFFFF', lo: '#68768A' }, // White (quartz)
  { base: '#A8E62A', hi: '#E6FF9C', lo: '#3D6608' }, // Lime (10×10 only; replaced Onyx 2026-12-16)
];

export function rgba(hex: string, a: number): string {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}

export function mix(a: string, b: string, t: number): string {
  const x = parseInt(a.slice(1), 16), y = parseInt(b.slice(1), 16);
  const ch = (s: number) => Math.round(((x >> s) & 255) + (((y >> s) & 255) - ((x >> s) & 255)) * t);
  const h = (v: number) => v.toString(16).padStart(2, '0');
  return `#${h(ch(16))}${h(ch(8))}${h(ch(0))}`;
}
