// Sound effects and music, synthesized live with Web Audio: no audio files, nothing licensed.
// iPhone: the session is "ambient", so the ring/silent switch mutes it and it mixes with the player's own music.

export type SfxKind = 'mark' | 'unmark' | 'select' | 'found' | 'miss' | 'clear' | 'streak' | 'praise' | 'hint' | 'fail';

let ctx: AudioContext | null = null;
let master: GainNode;
let sfxBus: GainNode;
let musicBus: GainNode;
let reverb: ConvolverNode;
let soundOn = true;
let musicOn = false;

/** A–minor pentatonic, the one scale every chime and sparkle uses, so nothing ever clashes with the music. */
const PENTA = [0, 3, 5, 7, 10];
const hz = (midi: number) => 440 * Math.pow(2, (midi - 69) / 12);
const pentaNote = (base: number, step: number) => base + 12 * Math.floor(step / 5) + PENTA[((step % 5) + 5) % 5];

function ensure(): AudioContext | null {
  if (ctx) return ctx;
  const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AC) return null;
  try {
    // Safari 16.4+: honor the silent switch and mix with other apps' audio.
    const s = (navigator as unknown as { audioSession?: { type: string } }).audioSession;
    if (s) s.type = 'ambient';
  } catch { /* older WebKit */ }
  ctx = new AC();
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -14; comp.ratio.value = 4;
  master = ctx.createGain(); master.gain.value = 0.9;
  master.connect(comp).connect(ctx.destination);
  sfxBus = ctx.createGain(); sfxBus.gain.value = soundOn ? 1 : 0; sfxBus.connect(master);
  musicBus = ctx.createGain(); musicBus.gain.value = 0; musicBus.connect(master);
  reverb = ctx.createConvolver();
  reverb.buffer = impulse(ctx, 2.4);
  const wet = ctx.createGain(); wet.gain.value = 0.55;
  reverb.connect(wet).connect(master);
  return ctx;
}

/** A soft, dark hall: decaying stereo noise. */
function impulse(c: AudioContext, secs: number) {
  const len = Math.floor(c.sampleRate * secs);
  const buf = c.createBuffer(2, len, c.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const d = buf.getChannelData(ch);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.2);
  }
  return buf;
}

/** Call from the first touch: iOS starts audio only inside a user gesture. */
export function unlockAudio() {
  const c = ensure();
  if (!c) return;
  if (c.state !== 'running') {
    c.resume().catch(() => {});
    // iOS WebKit also wants a sound started inside the gesture before the context really plays.
    try {
      const src = c.createBufferSource();
      src.buffer = c.createBuffer(1, 1, c.sampleRate);
      src.connect(c.destination);
      src.start(0);
    } catch { /* closed */ }
  }
  if (musicOn) startMusic();
}

export function setSoundEnabled(on: boolean) {
  soundOn = on;
  if (ctx) sfxBus.gain.setTargetAtTime(on ? 1 : 0, ctx.currentTime, 0.02);
}

export function setMusicEnabled(on: boolean) {
  musicOn = on;
  if (on) { if (ctx) startMusic(); } else stopMusic();
}

// ---- Building blocks ----

/** A bell/crystal voice: sine + a bright partial, fast attack, long decay, part of it into the hall. */
function bell(at: number, f: number, gain: number, decay = 0.9, wet = 0.5, bus: AudioNode = sfxBus) {
  const c = ctx!;
  const out = c.createGain();
  out.gain.setValueAtTime(0, at);
  out.gain.linearRampToValueAtTime(gain, at + 0.006);
  out.gain.exponentialRampToValueAtTime(0.0001, at + decay);
  out.connect(bus);
  const send = c.createGain(); send.gain.value = wet; out.connect(send).connect(reverb);
  for (const [mult, g, type] of [[1, 1, 'sine'], [2.76, 0.28, 'sine'], [5.4, 0.08, 'triangle']] as const) {
    const o = c.createOscillator(); o.type = type; o.frequency.value = f * mult;
    const og = c.createGain(); og.gain.value = g;
    o.connect(og).connect(out);
    o.start(at); o.stop(at + decay + 0.05);
  }
}

/** A pitched blip with a pitch glide, for ticks and thuds. */
function blip(at: number, f0: number, f1: number, dur: number, gain: number, type: OscillatorType = 'sine') {
  const c = ctx!;
  const o = c.createOscillator(); o.type = type;
  o.frequency.setValueAtTime(f0, at);
  o.frequency.exponentialRampToValueAtTime(f1, at + dur);
  const g = c.createGain();
  g.gain.setValueAtTime(0, at);
  g.gain.linearRampToValueAtTime(gain, at + 0.004);
  g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  o.connect(g).connect(sfxBus);
  o.start(at); o.stop(at + dur + 0.02);
}

/** A soft sine thump on any bus (the music's pulse). */
function blipOn(bus: AudioNode, at: number, f0: number, f1: number, dur: number, gain: number) {
  const c = ctx!;
  const o = c.createOscillator(); o.type = 'sine';
  o.frequency.setValueAtTime(f0, at); o.frequency.exponentialRampToValueAtTime(f1, at + dur);
  const g = c.createGain();
  g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(gain, at + 0.08); g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  o.connect(g).connect(bus); o.start(at); o.stop(at + dur + 0.05);
}

/** A short burst of filtered noise. */
function noise(at: number, dur: number, gain: number, freq: number, q = 0.8) {
  const c = ctx!;
  const len = Math.floor(c.sampleRate * dur);
  const buf = c.createBuffer(1, len, c.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  const src = c.createBufferSource(); src.buffer = buf;
  const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q;
  const g = c.createGain();
  g.gain.setValueAtTime(gain, at);
  g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  src.connect(f).connect(g).connect(sfxBus);
  src.start(at);
}

// ---- Sound effects ----

/** `n`: for 'found', how many aliens are found so far, so each find rings a step higher. */
export function sfx(kind: SfxKind, n = 0) {
  if (!soundOn) return;
  const c = ensure();
  if (!c || c.state !== 'running') return;
  const t = c.currentTime + 0.005;
  const jitter = 1 + (Math.random() - 0.5) * 0.06;
  switch (kind) {
    case 'mark': blip(t, 1500 * jitter, 950, 0.045, 0.09, 'triangle'); noise(t, 0.03, 0.05, 3200, 1.2); return;
    case 'unmark': blip(t, 900 * jitter, 700, 0.04, 0.06, 'triangle'); return;
    case 'select': blip(t, 880 * jitter, 1180, 0.06, 0.06); return;
    case 'found': {
      // A rising crystal chime: two quick notes, then the alien's note ringing out.
      const top = pentaNote(69, 3 + n);
      bell(t, hz(top - 7), 0.12, 0.5);
      bell(t + 0.07, hz(top - 3), 0.13, 0.6);
      bell(t + 0.14, hz(top), 0.17, 1.4, 0.7);
      blip(t, 220, 330, 0.12, 0.08); // a little "boop" from Blip
      return;
    }
    case 'miss':
      blip(t, 180, 62, 0.32, 0.32);
      noise(t, 0.18, 0.12, 420, 0.7);
      blip(t + 0.02, 233, 110, 0.22, 0.06, 'square');
      return;
    case 'fail':
      [0, 0.22, 0.44].forEach((d, i) => blip(t + d, hz(57 - i * 3), hz(55 - i * 3), 0.4, 0.12, 'triangle'));
      return;
    case 'clear': {
      // Up the scale, then a ringing chord.
      for (let i = 0; i < 7; i++) bell(t + i * 0.075, hz(pentaNote(69, i)), 0.11, 0.7);
      const end = t + 7 * 0.075 + 0.04;
      for (const m of [69, 76, 81, 84]) bell(end, hz(m), 0.09, 2.6, 0.8);
      return;
    }
    case 'streak':
      for (let i = 0; i < 10; i++) bell(t + 0.9 + i * 0.045, hz(pentaNote(81, i)), 0.06, 0.9, 0.9);
      return;
    case 'praise': bell(t, hz(81), 0.08, 0.6); bell(t + 0.09, hz(88), 0.09, 0.9); return;
    case 'hint': bell(t, hz(76), 0.07, 0.7, 0.8); bell(t + 0.12, hz(72), 0.06, 0.9, 0.8); return;
  }
}

// ---- Music: a slow, generative space pad with sparse crystal sparkles. Never the same twice. ----

/** Each planet has its own loop (src/game/planets.ts). Default: Pebblon's Am9 · Fmaj7 · Cmaj7 · G6sus, low and wide. */
export interface MusicTheme { chords: number[][]; bar: number; wave: OscillatorType; sparkle: number; sparkleGap: number; pulse: number }
let theme: MusicTheme = {
  chords: [[45, 52, 59, 60, 64], [41, 48, 52, 57, 64], [48, 55, 59, 64, 67], [43, 50, 55, 60, 64]],
  bar: 9, wave: 'sawtooth', sparkle: 81, sparkleGap: 3.2, pulse: 0,
};
/** Switch the music to a planet's loop; the next chord picks it up, so the change is a smooth crossfade. */
export function setMusicTheme(t: MusicTheme) { if (t !== theme) { theme = t; chordIx = 0; } }
let musicTimer = 0;
let nextBar = 0;
let chordIx = 0;
let nextSparkle = 0;

function pad(at: number, notes: number[]) {
  const BAR = theme.bar;
  const c = ctx!;
  const filt = c.createBiquadFilter(); filt.type = 'lowpass'; filt.Q.value = 0.4;
  filt.frequency.setValueAtTime(500, at);
  filt.frequency.linearRampToValueAtTime(1100, at + BAR * 0.5);
  filt.frequency.linearRampToValueAtTime(600, at + BAR + 2);
  const g = c.createGain();
  g.gain.setValueAtTime(0, at);
  // Sine and triangle pads have fewer harmonics than a saw, so they get more gain to sit at the same loudness.
  const level = theme.wave === 'sawtooth' ? 0.05 : theme.wave === 'triangle' ? 0.08 : 0.11;
  g.gain.linearRampToValueAtTime(level, at + 3);
  g.gain.setValueAtTime(level, at + BAR - 1);
  g.gain.linearRampToValueAtTime(0, at + BAR + 2.5);
  filt.connect(g).connect(musicBus);
  const send = c.createGain(); send.gain.value = 0.7; g.connect(send).connect(reverb);
  for (const m of notes) for (const det of [-6, 6]) {
    const o = c.createOscillator(); o.type = theme.wave; o.frequency.value = hz(m); o.detune.value = det;
    o.connect(filt); o.start(at); o.stop(at + BAR + 2.6);
  }
}

function scheduleMusic() {
  const c = ctx;
  if (!c || !musicOn) return;
  const ahead = c.currentTime + 1.5;
  while (nextBar < ahead) {
    const chord = theme.chords[chordIx % theme.chords.length];
    pad(nextBar, chord);
    // A soft low root bell to mark each chord.
    bell(nextBar + 0.2, hz(chord[0] + 12), 0.05, 4, 0.9, musicBus);
    // Some planets add a slow heartbeat on the root.
    if (theme.pulse > 0) for (let k = 0; k < 4; k++) blipOn(musicBus, nextBar + 0.5 + (k * theme.bar) / 4, hz(chord[0]), hz(chord[0]) * 0.98, 1.2, theme.pulse);
    chordIx++;
    nextBar += theme.bar;
  }
  while (nextSparkle < ahead) {
    bell(nextSparkle, hz(pentaNote(theme.sparkle, Math.floor(Math.random() * 8))), 0.025 + Math.random() * 0.02, 2.2, 1, musicBus);
    nextSparkle += theme.sparkleGap * (0.5 + Math.random());
  }
}

function startMusic() {
  const c = ctx;
  if (!c || musicTimer) return;
  nextBar = Math.max(nextBar, c.currentTime + 0.1);
  nextSparkle = Math.max(nextSparkle, c.currentTime + 2);
  musicBus.gain.cancelScheduledValues(c.currentTime);
  musicBus.gain.setTargetAtTime(0.5, c.currentTime, 0.6);
  scheduleMusic();
  musicTimer = window.setInterval(scheduleMusic, 400);
}

function stopMusic() {
  window.clearInterval(musicTimer); musicTimer = 0;
  if (ctx) musicBus.gain.setTargetAtTime(0, ctx.currentTime, 0.4);
}

// In the background: stop scheduling and let the audio context sleep; pick up again on return.
document.addEventListener('visibilitychange', () => {
  if (!ctx) return;
  if (document.hidden) { window.clearInterval(musicTimer); musicTimer = 0; ctx.suspend().catch(() => {}); }
  else ctx.resume().then(() => { if (musicOn) { nextBar = 0; nextSparkle = 0; startMusic(); } }).catch(() => {});
});
