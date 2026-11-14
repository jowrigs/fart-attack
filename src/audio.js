// Every sound in the game is synthesized here with WebAudio, so there are no audio files.
// Farts are a sawtooth voice with pitch wobble, a square-wave "rasp", noise, and optional
// wet bubbles or echo.

let ctx = null;
let master = null;
let echoIn = null;
let noiseBuf = null;
let muted = false;
const VOL = 0.75;
const readyFns = [];

function init() {
  if (ctx) return true;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return false;
  ctx = new AC();
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -12;
  comp.ratio.value = 4;
  comp.connect(ctx.destination);
  master = ctx.createGain();
  master.gain.value = muted ? 0 : VOL;
  master.connect(comp);

  const len = ctx.sampleRate * 2;
  noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
  const ch = noiseBuf.getChannelData(0);
  for (let i = 0; i < len; i++) ch[i] = Math.random() * 2 - 1;

  // Echo send (Thunderclap "echoes off walls").
  const delay = ctx.createDelay(1);
  delay.delayTime.value = 0.24;
  const fb = ctx.createGain();
  fb.gain.value = 0.4;
  const tone = ctx.createBiquadFilter();
  tone.type = 'lowpass';
  tone.frequency.value = 1600;
  delay.connect(tone);
  tone.connect(fb);
  fb.connect(delay);
  tone.connect(master);
  echoIn = delay;
  ctx.addEventListener?.('statechange', notifyReady);
  return true;
}

function notifyReady() {
  for (const fn of readyFns) {
    try {
      fn();
    } catch (e) {
      console.warn('audio ready callback failed', e);
    }
  }
}

// Shared with the music player (src/music.js).
export function audioCore() {
  return ctx ? { ctx, master } : null;
}
export function onAudioReady(fn) {
  readyFns.push(fn);
}

const now = () => ctx.currentTime;
const rv = (amt = 0.08) => 1 + (Math.random() * 2 - 1) * amt;

function env(g, t, peak, dur, attack = 0.01) {
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(Math.max(peak, 0.0002), t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
}

function tone({ type = 'sine', f0 = 440, f1 = null, dur = 0.1, vol = 0.2, t = now(), lp = null, vib = 0, vibHz = 6, attack = 0.005, dest = master }) {
  const o = ctx.createOscillator();
  o.type = type;
  o.frequency.setValueAtTime(f0, t);
  if (f1) o.frequency.exponentialRampToValueAtTime(f1, t + dur);
  const g = ctx.createGain();
  env(g, t, vol, dur, attack);
  let node = o;
  if (lp) {
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = lp;
    o.connect(f);
    node = f;
  }
  if (vib) {
    const l = ctx.createOscillator();
    l.frequency.value = vibHz;
    const lg = ctx.createGain();
    lg.gain.value = vib;
    l.connect(lg);
    lg.connect(o.frequency);
    l.start(t);
    l.stop(t + dur + 0.05);
  }
  node.connect(g);
  g.connect(dest);
  o.start(t);
  o.stop(t + dur + 0.05);
}

function noise({ dur = 0.2, vol = 0.3, t = now(), type = 'bandpass', f0 = 1000, f1 = null, q = 1, attack = 0.005, dest = master }) {
  const n = ctx.createBufferSource();
  n.buffer = noiseBuf;
  const f = ctx.createBiquadFilter();
  f.type = type;
  f.frequency.setValueAtTime(f0, t);
  if (f1) f.frequency.exponentialRampToValueAtTime(f1, t + dur);
  f.Q.value = q;
  const g = ctx.createGain();
  env(g, t, vol, dur, attack);
  n.connect(f);
  f.connect(g);
  g.connect(dest);
  n.start(t, Math.random() * 0.8);
  n.stop(t + dur + 0.05);
}

function bubbles(t, dur, count, vol) {
  for (let i = 0; i < count; i++) {
    const bt = t + Math.random() * dur * 0.9;
    const f = 250 + Math.random() * 600;
    noise({ t: bt, dur: 0.035 + Math.random() * 0.04, vol: vol * 0.55, f0: f, f1: f * 2.2, q: 6 });
  }
}

function fartVoice(o) {
  const t = o.t ?? now();
  const dur = o.dur * rv(0.12);
  const out = ctx.createGain();
  out.gain.setValueAtTime(0.0001, t);
  out.gain.exponentialRampToValueAtTime(o.vol, t + 0.02);
  out.gain.setValueAtTime(o.vol, t + Math.max(0.03, dur * 0.65));
  out.gain.exponentialRampToValueAtTime(0.0001, t + dur);

  const filt = ctx.createBiquadFilter();
  filt.type = 'lowpass';
  filt.frequency.setValueAtTime(o.lp, t);
  filt.frequency.exponentialRampToValueAtTime(o.lp * 0.55, t + dur);
  filt.Q.value = o.q ?? 5;

  const raspAmt = o.raspAmt ?? 0.6;
  const am = ctx.createGain();
  am.gain.value = 1 - raspAmt / 2;

  const osc = ctx.createOscillator();
  osc.type = 'sawtooth';
  osc.frequency.setValueAtTime(o.f0 * rv(), t);
  osc.frequency.exponentialRampToValueAtTime(o.f1 * rv(), t + dur);

  const wob = ctx.createOscillator();
  wob.frequency.value = o.wobHz * rv(0.2);
  const wobG = ctx.createGain();
  wobG.gain.value = o.wobAmt;
  wob.connect(wobG);
  wobG.connect(osc.frequency);

  const rasp = ctx.createOscillator();
  rasp.type = 'square';
  rasp.frequency.setValueAtTime(o.raspHz * rv(0.15), t);
  rasp.frequency.linearRampToValueAtTime(o.raspHz * 0.7, t + dur);
  const raspG = ctx.createGain();
  raspG.gain.value = raspAmt / 2;
  rasp.connect(raspG);
  raspG.connect(am.gain);

  osc.connect(am);
  if (o.noise) {
    const n = ctx.createBufferSource();
    n.buffer = noiseBuf;
    const nf = ctx.createBiquadFilter();
    nf.type = 'bandpass';
    nf.frequency.value = o.f0 * 2.5;
    nf.Q.value = 1.2;
    const ng = ctx.createGain();
    ng.gain.value = o.noise;
    n.connect(nf);
    nf.connect(ng);
    ng.connect(am);
    n.start(t, Math.random() * 0.8);
    n.stop(t + dur + 0.05);
  }
  am.connect(filt);
  filt.connect(out);
  out.connect(master);
  if (o.echo) {
    const send = ctx.createGain();
    send.gain.value = 0.7;
    out.connect(send);
    send.connect(echoIn);
  }
  for (const x of [osc, wob, rasp]) {
    x.start(t);
    x.stop(t + dur + 0.05);
  }
  if (o.wet) bubbles(t, dur, o.wet, o.vol);
}

const FART = {
  tooter: { dur: 0.24, f0: 175, f1: 125, wobHz: 28, wobAmt: 25, raspHz: 42, raspAmt: 0.65, lp: 1150, vol: 0.9, noise: 0.25 },
  bubbler: { dur: 0.6, f0: 118, f1: 82, wobHz: 9, wobAmt: 38, raspHz: 24, raspAmt: 0.8, lp: 720, vol: 0.85, noise: 0.3, wet: 8 },
  thunder: { dur: 1.15, f0: 86, f1: 50, wobHz: 5, wobAmt: 12, raspHz: 31, raspAmt: 0.78, lp: 560, vol: 1.0, noise: 0.35, echo: true },
  shart: { dur: 0.5, f0: 100, f1: 58, wobHz: 14, wobAmt: 30, raspHz: 50, raspAmt: 0.85, lp: 680, vol: 1.0, noise: 0.45, wet: 14 },
  boost: { dur: 0.17, f0: 220, f1: 300, wobHz: 30, wobAmt: 18, raspHz: 52, raspAmt: 0.5, lp: 1500, vol: 0.5, noise: 0.15 },
  empty: { dur: 0.2, f0: 430, f1: 300, wobHz: 22, wobAmt: 35, raspHz: 64, raspAmt: 0.3, lp: 2600, vol: 0.3, noise: 0 },
  burp: { dur: 0.65, f0: 120, f1: 95, wobHz: 7, wobAmt: 14, raspHz: 34, raspAmt: 0.7, lp: 900, q: 9, vol: 0.85, noise: 0.2 },
};

function play(name, arg) {
  const t = now();
  switch (name) {
    case 'bean': {
      const step = Math.min(arg || 0, 12);
      const f = 880 * Math.pow(2, step / 12);
      tone({ f0: f, f1: f * 1.5, dur: 0.09, vol: 0.18 });
      tone({ type: 'triangle', f0: f * 2, dur: 0.06, vol: 0.06, t: t + 0.02 });
      break;
    }
    case 'gold':
      [0, 4, 7, 12].forEach((s, i) => tone({ f0: 1046 * Math.pow(2, s / 12), dur: 0.12, vol: 0.14, t: t + i * 0.05 }));
      break;
    case 'jump':
      tone({ type: 'square', f0: 300, f1: 640, dur: 0.13, vol: 0.09, lp: 2200 });
      break;
    case 'hurt':
      tone({ type: 'sawtooth', f0: 420, f1: 110, dur: 0.35, vol: 0.3, lp: 1800 });
      break;
    case 'stomp':
      tone({ type: 'square', f0: 220, f1: 70, dur: 0.13, vol: 0.28, lp: 1200 });
      noise({ dur: 0.06, vol: 0.25, f0: 800 });
      break;
    case 'hit':
      noise({ dur: 0.07, vol: 0.28, f0: 1300, q: 2 });
      tone({ type: 'square', f0: 260, f1: 200, dur: 0.05, vol: 0.12, lp: 1500 });
      break;
    case 'pop':
      tone({ f0: 520, f1: 90, dur: 0.2, vol: 0.38 });
      noise({ dur: 0.12, vol: 0.2, f0: 600, f1: 200 });
      break;
    case 'cough':
      for (let i = 0; i < 3; i++) noise({ t: t + i * 0.15, dur: 0.1, vol: 0.45, f0: 650, q: 2.5, attack: 0.004 });
      break;
    case 'trumpet':
      [[392, 0, 0.09], [392, 0.11, 0.09], [523, 0.22, 0.3]].forEach(([f, d, l]) =>
        tone({ type: 'sawtooth', f0: f, dur: l, vol: 0.18, lp: 1700, t: t + d, vib: d > 0.2 ? 6 : 0 }));
      fartVoice({ ...FART.tooter, vol: 0.35, t: t + 0.5 });
      break;
    case 'goat':
      tone({ type: 'sawtooth', f0: 520, f1: 470, dur: 0.55, vol: 0.18, lp: 1400, vib: 45, vibHz: 9 });
      break;
    case 'burp':
      fartVoice({ ...FART.burp });
      break;
    case 'dizzy':
      tone({ type: 'triangle', f0: 900, f1: 300, dur: 0.6, vol: 0.18, vib: 80, vibHz: 12 });
      break;
    case 'slop':
      tone({ f0: 280, f1: 700, dur: 0.12, vol: 0.12 });
      break;
    case 'splat':
      noise({ dur: 0.22, vol: 0.45, type: 'lowpass', f0: 700, f1: 200 });
      break;
    case 'chime':
      [0, 4, 7, 12, 16].forEach((s, i) => tone({ f0: 1046 * Math.pow(2, s / 12), dur: 0.35, vol: 0.12, t: t + i * 0.07 }));
      break;
    case 'buy':
      tone({ type: 'square', f0: 988, dur: 0.07, vol: 0.1, lp: 3000 });
      tone({ type: 'square', f0: 1319, dur: 0.18, vol: 0.1, lp: 3000, t: t + 0.07 });
      break;
    case 'nope':
      tone({ type: 'square', f0: 200, f1: 150, dur: 0.18, vol: 0.12, lp: 900 });
      break;
    case 'click':
      tone({ type: 'triangle', f0: 900, dur: 0.035, vol: 0.12 });
      break;
    case 'type':
      tone({ type: 'square', f0: 1100 + Math.random() * 300, dur: 0.018, vol: 0.025 });
      break;
    case 'victory':
      [523, 659, 784, 1046].forEach((f, i) => tone({ type: 'square', f0: f, dur: i === 3 ? 0.5 : 0.12, vol: 0.12, lp: 2600, t: t + i * 0.12 }));
      fartVoice({ ...FART.thunder, vol: 0.6, echo: false, t: t + 0.7 });
      break;
    case 'sad':
      [392, 370, 349, 330].forEach((f, i) => tone({ type: 'sawtooth', f0: f, f1: i === 3 ? 260 : null, dur: i === 3 ? 0.9 : 0.3, vol: 0.18, lp: 1000, vib: i === 3 ? 8 : 0, t: t + i * 0.32 }));
      break;
    case 'roar':
      tone({ type: 'sawtooth', f0: 60, f1: 38, dur: 1.5, vol: 0.55, lp: 500, vib: 9, vibHz: 7 });
      noise({ dur: 1.4, vol: 0.4, type: 'lowpass', f0: 500, f1: 150 });
      break;
    case 'rumble':
      noise({ dur: 2.4, vol: 0.6, type: 'lowpass', f0: 260, f1: 60, attack: 0.05 });
      break;
    case 'flush':
      noise({ dur: 1.5, vol: 0.4, f0: 400, f1: 1600, q: 1.5, attack: 0.08 });
      noise({ t: t + 0.9, dur: 0.8, vol: 0.3, f0: 1500, f1: 300, q: 1.5 });
      break;
    case 'plop':
      tone({ f0: 900, f1: 220, dur: 0.12, vol: 0.3 });
      break;
    case 'birds':
      for (let i = 0; i < 4; i++) tone({ f0: 2600 + Math.random() * 800, f1: 3400, dur: 0.07, vol: 0.06, t: t + 0.2 + i * 0.18 + Math.random() * 0.05 });
      break;
    case 'whoosh':
      noise({ dur: 0.5, vol: 0.3, f0: 300, f1: 2200, q: 1.2, attack: 0.1 });
      break;
    case 'fanfare':
      [[523, 0], [659, 0.15], [784, 0.3], [1046, 0.45]].forEach(([f, d]) => tone({ type: 'sawtooth', f0: f, dur: 0.4, vol: 0.12, lp: 2000, t: t + d }));
      tone({ type: 'sawtooth', f0: 523, dur: 1.0, vol: 0.08, lp: 2000, t: t + 0.6 });
      tone({ type: 'sawtooth', f0: 784, dur: 1.0, vol: 0.08, lp: 2000, t: t + 0.6 });
      break;
    case 'bossHit':
      tone({ type: 'square', f0: 160, f1: 80, dur: 0.12, vol: 0.2, lp: 1000 });
      break;
    case 'bark':
      [0, 0.16].forEach((d) => tone({ type: 'sawtooth', f0: 420, f1: 230, dur: 0.1, vol: 0.25, lp: 1300, t: t + d }));
      break;
    case 'boing':
      tone({ f0: 180, f1: 620, dur: 0.32, vol: 0.2, vib: 40, vibHz: 14 });
      break;
    case 'slam':
      tone({ f0: 110, f1: 32, dur: 0.45, vol: 0.85 });
      noise({ dur: 0.4, vol: 0.55, type: 'lowpass', f0: 900, f1: 120 });
      break;
    case 'spray':
      noise({ dur: 1.0, vol: 0.4, f0: 900, f1: 2600, q: 0.9, attack: 0.04 });
      fartVoice({ ...FART.bubbler, dur: 0.8, vol: 0.6 });
      break;
    case 'squeak':
      [0, 0.09].forEach((d) => tone({ type: 'triangle', f0: 1250, f1: 1700, dur: 0.07, vol: 0.12, t: t + d }));
      break;
    case 'magic':
      [0, 7, 12, 19, 24].forEach((s, i) => tone({ type: 'triangle', f0: 523 * Math.pow(2, s / 12), dur: 0.3, vol: 0.12, t: t + i * 0.06 }));
      break;
    default:
      break;
  }
}

function fart(id) {
  const t = now();
  switch (id) {
    case 'sbd':
      // Silent... mostly.
      noise({ dur: 1.3, vol: 0.07, type: 'highpass', f0: 2600, attack: 0.15 });
      noise({ dur: 0.5, vol: 0.06, type: 'lowpass', f0: 320, attack: 0.05 });
      break;
    case 'shart':
      fartVoice({ ...FART.shart });
      noise({ t: t + 0.35, dur: 0.3, vol: 0.8, type: 'lowpass', f0: 600, f1: 150 });
      tone({ f0: 75, f1: 30, dur: 0.6, vol: 0.9, t: t + 0.3 });
      break;
    case 'boss':
      fartVoice({ ...FART.thunder, dur: 2.2, f0: 70, f1: 35, vol: 1 });
      break;
    default:
      if (FART[id]) fartVoice({ ...FART[id] });
  }
}

export const Sfx = {
  unlock() {
    const first = !ctx;
    if (!init()) return;
    if (ctx.state === 'suspended') ctx.resume().then(notifyReady, () => {});
    if (first) notifyReady();
  },
  setMuted(m) {
    muted = !!m;
    if (master) master.gain.setValueAtTime(muted ? 0 : VOL, ctx.currentTime);
  },
  play(name, arg) {
    if (!ctx || muted || ctx.state !== 'running') return;
    try {
      play(name, arg);
    } catch (e) {
      console.warn('sfx failed', name, e);
    }
  },
  fart(id) {
    if (!ctx || muted || ctx.state !== 'running') return;
    try {
      fart(id);
    } catch (e) {
      console.warn('fart sfx failed', id, e);
    }
  },
};
