// Background music, synthesized live with WebAudio like the sound effects (no audio files).
// A song is a loop of bars: one chord per bar, a melody written as note names, a bass style
// and a drum pattern. A small look-ahead scheduler plays the current song on repeat.
//
// Melody bars: space-separated tokens that split the bar evenly (8 tokens = eighth notes,
// 16 = sixteenths). A note name ("C5", "F#4", "Bb5") starts a note, "-" holds the previous
// note, "." is a rest. Drum lanes: 16 characters per bar, "x" hit, "X" accent, "o" open hat.
import { audioCore, onAudioReady } from './audio.js';

const BASS = {
  // Each entry: [step (16ths), degree, length in 16ths]. Degrees: r root, 3 third, 5 fifth,
  // 6 sixth, 7 seventh, 8 octave. stabs: steps for a short brass "pah" chord.
  oompah: { bass: [[0, 'r', 3], [8, '5', 3]], stabs: [4, 12] },
  bounce: { bass: [[0, 'r', 2], [4, '5', 2], [8, '8', 2], [12, '5', 2]], stabs: [2, 6, 10, 14] },
  walk: { bass: [[0, 'r', 3], [4, '3', 3], [8, '5', 3], [12, '6', 3]], stabs: [6, 14] },
  sneak: { bass: [[0, 'r', 2], [6, '8', 1], [8, '5', 2], [14, 'r', 1]] },
  drive: { bass: [[0, 'r', 1.5], [2, 'r', 1.5], [4, 'r', 1.5], [6, '8', 1.5], [8, 'r', 1.5], [10, 'r', 1.5], [12, '5', 1.5], [14, '8', 1.5]] },
  pulse: { bass: [0, 2, 3, 4, 6, 7, 8, 10, 11, 12, 14, 15].map((s) => [s, s % 4 === 3 || s === 15 ? '8' : s === 14 ? '5' : 'r', 1]) },
  stomp: { bass: [[0, 'r', 2], [3, 'r', 1], [4, '8', 2], [8, 'r', 2], [11, 'r', 1], [12, '5', 2]], stabs: [6, 14] },
  float: { bass: [[0, 'r', 7], [8, '5', 7]], inst: 'soft', arp: true },
};

const SONGS = {
  // Menus: a cheerful oom-pah march.
  menu: {
    bpm: 116, lead: 'square', bass: 'oompah', toots: [3, 7],
    chords: 'C C F C G G7 C C',
    melody: [
      'C5 - E5 - G5 - E5 -', 'C6 - B5 A5 G5 - . .', 'A5 - A5 - F5 - A5 -', 'G5 - - - E5 - . .',
      'D5 - D5 E5 F5 - D5 -', 'B4 - D5 - G5 - F5 -', 'E5 - G5 - C6 - G5 -', 'C6 - - - . . G4 -',
    ],
    drums: { k: 'x.......x.......', s: '....x.......x...', h: '..x...x...x...x.' },
  },
  // Level 1, Bean Fields: bouncy and sunny.
  fields: {
    bpm: 132, lead: 'square', bass: 'bounce', toots: [7],
    chords: 'G C G D G C D G',
    melody: [
      'D5 G5 - B5 - G5 A5 B5', 'C6 - B5 - A5 - G5 -', 'B5 - D6 - B5 G5 - .', 'A5 - - F#5 E5 - D5 -',
      'D5 G5 - B5 - G5 A5 B5', 'C6 - E6 - D6 - C6 -', 'B5 - A5 - F#5 - A5 -', 'G5 - - - . . D5 -',
    ],
    drums: { k: 'x.....x.x.......', s: '....x.......x...', h: 'x.x.x.x.x.x.x.x.' },
  },
  // Level 2, Cafeteria Chaos: a goofy shuffle.
  cafeteria: {
    bpm: 144, lead: 'square', bass: 'walk', swing: 0.3, toots: [3, 7],
    chords: 'F F Bb F C7 Bb F C7',
    melody: [
      'F5 . F5 . A5 G#5 A5 .', 'C6 - A5 - F5 - . .', 'D6 . D6 . C6 - Bb5 -', 'A5 - F5 - C5 - . .',
      'E5 . G5 . Bb5 - G5 -', 'D5 . F5 . Bb5 - A5 G5', 'F5 - A5 - C6 - A5 -', 'G5 - E5 - C5 - . .',
    ],
    drums: { k: 'x.......x.......', s: '....x.......x...', h: 'x.x.x.x.x.x.x.x.' },
  },
  // Level 3, Skunk Swamp: sneaky pizzicato.
  swamp: {
    bpm: 112, lead: 'pluck', bass: 'sneak', toots: [3, 7],
    chords: 'Dm Dm Gm Dm A7 A7 Dm A7',
    melody: [
      'D5 . F5 . A5 . G#5 .', 'A5 . . F5 D5 . . .', 'G5 . Bb5 . D6 . C#6 .', 'D6 . . A5 F5 . . .',
      'E5 . G5 . C#6 . Bb5 .', 'A5 . G5 . F5 . E5 .', 'D5 . F5 . A5 . D6 .', 'C#6 . . . A5 . . .',
    ],
    drums: { k: 'x.......x.......', c: '............x...', h: '..x...x...x...x.' },
  },
  // Level 4, Stink Storm: driving and heroic.
  storm: {
    bpm: 150, lead: 'square', bass: 'drive',
    chords: 'Em C D Em Em C D B7',
    melody: [
      'B4 E5 G5 B5 - A5 G5 F#5', 'E5 - - - G5 - E5 -', 'F#5 - A5 - D6 - C6 B5', 'B5 - - - . . B4 -',
      'E5 - E5 F#5 G5 - A5 -', 'B5 - C6 - B5 - G5 -', 'A5 - F#5 - D5 - F#5 -', 'D#5 - F#5 - B5 - A5 -',
    ],
    drums: { k: 'x.....x.x.....x.', s: '....x.......x...', h: 'x.x.x.x.x.x.x.x.' },
    fill: { k: 'x.....x.x.......', s: '....x.......xxxx', h: 'x.x.x.x.x.x.....' },
  },
  // Lord Flatulor's boss fight.
  boss: {
    bpm: 160, lead: 'square', bass: 'pulse',
    chords: 'Cm Cm Ab G Cm Cm Ab G',
    melody: [
      'C5 . C5 . Eb5 - D5 C5', 'G5 - - - F5 - Eb5 -', 'Ab5 . Ab5 . G5 - F5 Eb5', 'D5 - - - B4 - G4 -',
      'C6 . C6 . Bb5 - Ab5 G5', 'G5 - Eb5 - C5 - Eb5 -', 'F5 - Ab5 - C6 - Bb5 Ab5', 'G5 - - - B5 - D6 -',
    ],
    drums: { k: 'x...x...x...x...', s: '....x.......x..x', h: 'x.x.x.x.x.x.x.x.' },
    fill: { k: 'x...x...x...x...', s: '....x...x.x.xxxx', h: 'x.x.x.x.........' },
  },
  // Skunkzilla's boss fight: stompy, with a toot every other bar.
  skunkboss: {
    bpm: 150, lead: 'square', bass: 'stomp', toots: [1, 3, 5, 7],
    chords: 'Am Am F E Am Am Dm E7',
    melody: [
      'A4 . C5 . E5 . A5 G#5', 'A5 - E5 - C5 - E5 -', 'F5 . A5 . C6 . A5 .', 'G#5 - - - E5 - B4 -',
      'A5 . A5 . C6 - B5 A5', 'E5 - - - C5 - A4 -', 'D5 . F5 . A5 - F5 D5', 'E5 - G#5 - B5 - D6 -',
    ],
    drums: { k: 'x..x..x.x..x..x.', s: '....x.......x...', h: 'x.x.x.x.x.x.x.x.' },
  },
  // Unicorn Ride: dreamy bells over a sparkly arpeggio.
  unicorn: {
    bpm: 126, lead: 'bell', bass: 'float',
    chords: 'D Bm G A',
    melody: ['F#6 - - - A6 - - -', 'F#6 - - - D6 - - -', 'B5 - D6 - G6 - - -', 'A6 - - - E6 - C#6 -'],
    drums: { k: 'x.......x.......', h: '..x...x...x...x.' },
  },
};

export const SONG_NAMES = Object.keys(SONGS);

// ---------- theory ----------
const PC = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
function midi(name) {
  const m = /^([A-G])([#b]?)(\d)$/.exec(name);
  if (!m) throw new Error(`Bad note "${name}"`);
  return 12 * (Number(m[3]) + 1) + PC[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0);
}
const hz = (m) => 440 * Math.pow(2, (m - 69) / 12);
const QUALITY = { '': [0, 4, 7], m: [0, 3, 7], 7: [0, 4, 7, 10], m7: [0, 3, 7, 10], dim: [0, 3, 6], maj7: [0, 4, 7, 11] };
function chord(name) {
  const m = /^([A-G][#b]?)(.*)$/.exec(name);
  if (!m || !QUALITY[m[2]]) throw new Error(`Bad chord "${name}"`);
  return { pc: (midi(`${m[1]}4`) - 60 + 12) % 12, iv: QUALITY[m[2]] };
}

// Turn a song definition into a list of note events per 16th-note step.
function compile(def) {
  const bars = def.chords.trim().split(/\s+/);
  const steps = bars.length * 16;
  const ev = Array.from({ length: steps }, () => []);
  const add = (step, e) => ev[step % steps].push(e);

  let cur = null;
  def.melody.forEach((bar, bi) => {
    const toks = bar.trim().split(/\s+/);
    const len = 16 / toks.length;
    if (!Number.isInteger(len)) throw new Error(`Melody bar ${bi + 1} has ${toks.length} notes; use 4, 8 or 16`);
    toks.forEach((tok, i) => {
      if (tok === '-') {
        if (cur) cur.len += len;
        return;
      }
      cur = null;
      if (tok === '.') return;
      cur = { inst: def.lead, m: midi(tok), len };
      add(bi * 16 + i * len, cur);
    });
  });

  const style = BASS[def.bass];
  bars.forEach((name, bi) => {
    const c = chord(name);
    let root = 48 + c.pc;
    if (root > 54) root -= 12; // keep the bass between G2 and F#3 so phone speakers can play it
    const deg = { r: 0, 3: c.iv[1], 5: c.iv[2], 6: 9, 7: c.iv[3] ?? 10, 8: 12 };
    for (const [s, d, len] of style.bass) add(bi * 16 + s, { inst: style.inst || 'tuba', m: root + deg[d], len });
    if (style.stabs) {
      let base = 60 + c.pc;
      if (base > 66) base -= 12;
      const ms = c.iv.slice(0, 3).map((i) => base + i);
      for (const s of style.stabs) add(bi * 16 + s, { inst: 'stab', ms, len: 1.5 });
    }
    if (style.arp) {
      let base = 72 + c.pc;
      if (base > 78) base -= 12;
      const tones = [base, base + c.iv[1], base + c.iv[2], base + 12];
      const order = [0, 1, 2, 3, 2, 1];
      for (let s = 0; s < 16; s++) add(bi * 16 + s, { inst: 'arp', m: tones[order[s % 6]], len: 1 });
    }
    if (def.toots?.includes(bi)) add(bi * 16 + 14, { inst: 'toot', m: root + 12, len: 2 });
  });

  bars.forEach((_, bi) => {
    const lanes = bi === bars.length - 1 && def.fill ? def.fill : def.drums;
    for (const [lane, pat] of Object.entries(lanes)) {
      for (let s = 0; s < 16; s++) {
        const ch = pat[s];
        if (ch && ch !== '.') add(bi * 16 + s, { inst: lane, accent: ch === 'X', open: ch === 'o' });
      }
    }
  });
  return { def, ev, steps, stepDur: 60 / def.bpm / 4 };
}

const compiled = new Map();
function getSong(name) {
  if (!compiled.has(name)) compiled.set(name, compile(SONGS[name]));
  return compiled.get(name);
}

// ---------- instruments ----------
// `o` = { ac, out, noise }: the audio context, the node to play into and a noise buffer.
function envGain(o, t, peak, attack, hold, release) {
  const g = o.ac.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(peak, t + attack);
  if (hold > attack) g.gain.setValueAtTime(peak, t + hold);
  g.gain.exponentialRampToValueAtTime(0.0001, t + Math.max(hold, attack) + release);
  return g;
}
function osc(o, type, f, t, stop) {
  const x = o.ac.createOscillator();
  x.type = type;
  x.frequency.setValueAtTime(f, t);
  x.start(t);
  x.stop(stop);
  return x;
}
function lowpass(o, f, q = 0.7) {
  const n = o.ac.createBiquadFilter();
  n.type = 'lowpass';
  n.frequency.value = f;
  n.Q.value = q;
  return n;
}
function noiseHit(o, t, { type = 'bandpass', f = 1000, q = 1, peak, dur, attack = 0.002 }) {
  const n = o.ac.createBufferSource();
  n.buffer = o.noise;
  const fl = o.ac.createBiquadFilter();
  fl.type = type;
  fl.frequency.value = f;
  fl.Q.value = q;
  const g = envGain(o, t, peak, attack, attack, dur);
  n.connect(fl).connect(g).connect(o.out);
  n.start(t, Math.random() * 0.5);
  n.stop(t + dur + 0.05);
}

const VOICE = {
  square(o, t, e, d) {
    const f = hz(e.m);
    const end = t + d;
    const x = osc(o, 'square', f, t, end + 0.08);
    const g = o.ac.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.075, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.045, t + Math.min(0.1, d * 0.5));
    g.gain.setValueAtTime(0.045, Math.max(t + Math.min(0.1, d * 0.5), end - 0.03));
    g.gain.exponentialRampToValueAtTime(0.0001, end + 0.06);
    if (d > 0.3) {
      const lfo = osc(o, 'sine', 5.5, t, end + 0.08);
      const depth = o.ac.createGain();
      depth.gain.setValueAtTime(0, t);
      depth.gain.linearRampToValueAtTime(f * 0.012, t + 0.3);
      lfo.connect(depth).connect(x.frequency);
    }
    x.connect(lowpass(o, 2600)).connect(g).connect(o.out);
  },
  pluck(o, t, e, d) {
    const f = hz(e.m);
    const x = osc(o, 'triangle', f, t, t + 0.5);
    const y = osc(o, 'square', f, t, t + 0.5);
    const yg = o.ac.createGain();
    yg.gain.value = 0.25;
    const lp = lowpass(o, 3000);
    lp.frequency.setValueAtTime(3000, t);
    lp.frequency.exponentialRampToValueAtTime(500, t + 0.25);
    const g = envGain(o, t, 0.16, 0.004, 0.004, Math.min(0.42, d + 0.2));
    x.connect(lp);
    y.connect(yg).connect(lp);
    lp.connect(g).connect(o.out);
  },
  bell(o, t, e) {
    const f = hz(e.m);
    const g = envGain(o, t, 0.06, 0.005, 0.005, 1.1);
    osc(o, 'sine', f, t, t + 1.2).connect(g);
    const g2 = envGain(o, t, 0.018, 0.003, 0.003, 0.4);
    osc(o, 'sine', f * 3, t, t + 0.5).connect(g2).connect(o.out);
    g.connect(o.out);
  },
  tuba(o, t, e, d) {
    const x = osc(o, 'sawtooth', hz(e.m), t, t + d + 0.1);
    const lp = lowpass(o, 1100, 2.5);
    lp.frequency.setValueAtTime(1100, t);
    lp.frequency.exponentialRampToValueAtTime(380, t + 0.12);
    const g = envGain(o, t, 0.2, 0.015, Math.max(0.03, d * 0.75), 0.06);
    x.connect(lp).connect(g).connect(o.out);
  },
  soft(o, t, e, d) {
    const x = osc(o, 'triangle', hz(e.m), t, t + d + 0.3);
    const g = envGain(o, t, 0.16, 0.06, d * 0.7, 0.25);
    x.connect(g).connect(o.out);
  },
  stab(o, t, e, d) {
    const lp = lowpass(o, 1500);
    const g = envGain(o, t, 0.035, 0.006, Math.min(0.06, d * 0.5), 0.07);
    for (const m of e.ms) osc(o, 'square', hz(m), t, t + 0.2).connect(lp);
    lp.connect(g).connect(o.out);
  },
  arp(o, t, e) {
    const g = envGain(o, t, 0.045, 0.004, 0.004, 0.16);
    osc(o, 'triangle', hz(e.m), t, t + 0.22).connect(g).connect(o.out);
  },
  // A tiny pitched fart: the band's trombone section.
  toot(o, t, e, d) {
    const f = hz(e.m);
    const x = osc(o, 'sawtooth', f, t, t + d + 0.1);
    x.frequency.exponentialRampToValueAtTime(f * 0.85, t + d);
    const wob = osc(o, 'sine', 24, t, t + d + 0.1);
    const wg = o.ac.createGain();
    wg.gain.value = f * 0.12;
    wob.connect(wg).connect(x.frequency);
    const g = envGain(o, t, 0.15, 0.01, d * 0.6, 0.08);
    x.connect(lowpass(o, 850, 4)).connect(g).connect(o.out);
  },
  k(o, t, e) {
    const x = osc(o, 'sine', 150, t, t + 0.2);
    x.frequency.exponentialRampToValueAtTime(42, t + 0.11);
    const g = envGain(o, t, e.accent ? 0.6 : 0.45, 0.003, 0.003, 0.16);
    x.connect(g).connect(o.out);
  },
  s(o, t, e) {
    noiseHit(o, t, { f: 1900, q: 0.7, peak: e.accent ? 0.22 : 0.16, dur: 0.13 });
    const g = envGain(o, t, 0.08, 0.002, 0.002, 0.07);
    osc(o, 'triangle', 185, t, t + 0.1).connect(g).connect(o.out);
  },
  h(o, t, e) {
    noiseHit(o, t, { type: 'highpass', f: 7000, peak: 0.045, dur: e.open ? 0.12 : 0.03 });
  },
  c(o, t) {
    for (let i = 0; i < 3; i++) noiseHit(o, t + i * 0.012, { f: 1150, q: 1.2, peak: 0.13, dur: i === 2 ? 0.11 : 0.012 });
  },
};

function playEvent(o, e, t, stepDur) {
  try {
    VOICE[e.inst](o, t, e, (e.len || 1) * stepDur);
  } catch (err) {
    console.warn('music note failed', e.inst, err);
  }
}

function makeNoise(ac) {
  const buf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
  const ch = buf.getChannelData(0);
  for (let i = 0; i < ch.length; i++) ch[i] = Math.random() * 2 - 1;
  return buf;
}

// ---------- player ----------
const BUS_VOL = 0.8; // overall music volume (sound effects are separate)
const DUCK = 0.3; // volume while paused
const LOOKAHEAD = 0.15;
let ac = null;
let musicBus = null;
let noise = null;
let player = null; // { name, song, gain, step, next }
let want = null;
let enabled = true;
let ducked = false;
let hidden = typeof document !== 'undefined' && document.hidden;
let timer = null;

function ensureBus() {
  const core = audioCore();
  if (!core) return false;
  if (ac !== core.ctx) {
    ac = core.ctx;
    musicBus = ac.createGain();
    musicBus.gain.value = BUS_VOL * (ducked ? DUCK : 1);
    musicBus.connect(core.master);
    noise = makeNoise(ac);
  }
  return true;
}

function fadeTo(param, value, secs) {
  const t = ac.currentTime;
  param.cancelScheduledValues(t);
  param.setValueAtTime(Math.max(0.0001, param.value), t);
  param.exponentialRampToValueAtTime(Math.max(0.0001, value), t + secs);
}

function stopPlayer(fade) {
  if (!player) return;
  const g = player.gain;
  fadeTo(g.gain, 0.0001, fade);
  setTimeout(() => g.disconnect(), (fade + LOOKAHEAD + 0.5) * 1000);
  player = null;
}

function startPlayer(name) {
  const g = ac.createGain();
  g.gain.setValueAtTime(0.0001, ac.currentTime);
  g.gain.exponentialRampToValueAtTime(1, ac.currentTime + 0.3);
  g.connect(musicBus);
  player = { name, song: getSong(name), gain: g, step: 0, next: ac.currentTime + 0.06 };
  if (!timer) timer = setInterval(tick, 25);
}

function tick() {
  if (!player) {
    clearInterval(timer);
    timer = null;
    return;
  }
  const now = ac.currentTime;
  // Not running yet (iOS before the first tap), or timers were throttled: skip ahead rather
  // than firing a burst of late notes.
  if (ac.state !== 'running' || player.next < now - 0.2) {
    player.next = now + 0.06;
    if (ac.state !== 'running') return;
  }
  const { song } = player;
  const o = { ac, out: player.gain, noise };
  while (player.next < now + LOOKAHEAD) {
    const swing = song.def.swing && player.step % 4 === 2 ? song.def.swing * song.stepDur * 2 : 0;
    for (const e of song.ev[player.step]) playEvent(o, e, player.next + swing, song.stepDur);
    player.next += song.stepDur;
    player.step = (player.step + 1) % song.steps;
  }
}

function sync() {
  if (!enabled || !want || hidden) {
    if (player) stopPlayer(0.3);
    return;
  }
  if (!ensureBus()) return; // audio not unlocked yet; onAudioReady calls sync again
  if (player?.name === want) return;
  stopPlayer(0.45);
  startPlayer(want);
}

onAudioReady(sync);
if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', () => {
    hidden = document.hidden;
    sync();
  });
}

export const Music = {
  // Ask for a song. Repeating the current song keeps it playing without restarting.
  play(name) {
    if (!SONGS[name]) return;
    want = name;
    sync();
  },
  stop() {
    want = null;
    sync();
  },
  setEnabled(on) {
    enabled = !!on;
    sync();
  },
  duck(on) {
    ducked = !!on;
    if (musicBus) fadeTo(musicBus.gain, BUS_VOL * (ducked ? DUCK : 1), 0.2);
  },
  current: () => player?.name ?? null,
  wanted: () => want,
  songs: SONG_NAMES,
  debugState: () => ({ current: player?.name ?? null, want, enabled, ducked, hidden, bus: musicBus ? +musicBus.gain.value.toFixed(3) : null }),
  // Render a song offline, for tests and previews. Resolves to an AudioBuffer.
  render(name, seconds = 12, sampleRate = 22050) {
    const song = getSong(name);
    const off = new OfflineAudioContext(1, Math.ceil(seconds * sampleRate), sampleRate);
    const out = off.createGain();
    out.gain.value = BUS_VOL;
    out.connect(off.destination);
    const o = { ac: off, out, noise: makeNoise(off) };
    for (let i = 0, t = 0.05; t < seconds - 0.1; i++, t += song.stepDur) {
      const step = i % song.steps;
      const swing = song.def.swing && step % 4 === 2 ? song.def.swing * song.stepDur * 2 : 0;
      for (const e of song.ev[step]) playEvent(o, e, t + swing, song.stepDur);
    }
    return off.startRendering();
  },
};
