// Procedural cartoon art. Every texture key the game uses is created in buildTextures().
// To swap in real art later, load an image under the same key and skip its draw call here.
import { SKINS, FARTIMALS } from './config.js';

const TAU = Math.PI * 2;
const OUT = '#1d1820';

// ---------- drawing helpers ----------
function rr(ctx, x, y, w, h, r) {
  r = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
function circ(ctx, x, y, r) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
}
function ell(ctx, x, y, rx, ry, rot = 0) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, rot, 0, TAU);
}
function fs(ctx, fill, lw = 2.5, stroke = OUT) {
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
  if (lw) {
    ctx.lineWidth = lw;
    ctx.strokeStyle = stroke;
    ctx.stroke();
  }
}
function line(ctx, x1, y1, x2, y2) {
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
}
function limb(ctx, x1, y1, x2, y2, w, color) {
  ctx.lineCap = 'round';
  line(ctx, x1, y1, x2, y2);
  ctx.strokeStyle = OUT;
  ctx.lineWidth = w + 3.5;
  ctx.stroke();
  ctx.strokeStyle = color;
  ctx.lineWidth = w;
  ctx.stroke();
}
// Union of circles with a single outer outline.
function blob(ctx, circles, fill, lw = 3, stroke = OUT) {
  if (lw) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lw * 2;
    for (const [x, y, r] of circles) {
      circ(ctx, x, y, r);
      ctx.stroke();
    }
  }
  ctx.fillStyle = fill;
  for (const [x, y, r] of circles) {
    circ(ctx, x, y, r);
    ctx.fill();
  }
}
function softBlob(ctx, x, y, r, rgb, a) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, `rgba(${rgb},${a})`);
  g.addColorStop(0.6, `rgba(${rgb},${a * 0.6})`);
  g.addColorStop(1, `rgba(${rgb},0)`);
  ctx.fillStyle = g;
  circ(ctx, x, y, r);
  ctx.fill();
}
function star(ctx, x, y, r1, r2, n = 5, rot = -Math.PI / 2) {
  ctx.beginPath();
  for (let i = 0; i < n * 2; i++) {
    const r = i % 2 ? r2 : r1;
    const a = rot + (i * Math.PI) / n;
    ctx.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
  }
  ctx.closePath();
}
function sparkle(ctx, x, y, r, color = '#fff') {
  star(ctx, x, y, r, r * 0.28, 4, 0);
  ctx.fillStyle = color;
  ctx.fill();
}
function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function stinkLines(ctx, x, y, color, n = 3, h = 18) {
  ctx.strokeStyle = color;
  ctx.lineWidth = 2.5;
  ctx.lineCap = 'round';
  for (let i = 0; i < n; i++) {
    const sx = x + i * 12;
    ctx.beginPath();
    ctx.moveTo(sx, y);
    ctx.bezierCurveTo(sx - 6, y - h * 0.33, sx + 6, y - h * 0.66, sx, y - h);
    ctx.stroke();
  }
}

// ---------- hero ----------
export function drawHero(ctx, s, pose = 'run', ph = 0) {
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  const sw = Math.sin(ph * TAU);
  let lf = 0, lb = 0, af = 0.2, ab = 0.2, bob = 0, lean = 0;
  if (pose === 'run') { lf = sw; lb = -sw; af = 0.2 + sw * 0.9; ab = 0.2 - sw * 0.9; bob = -Math.abs(Math.cos(ph * TAU)) * 2.5; }
  else if (pose === 'jump') { lf = 0.9; lb = -0.5; af = 2.5; ab = 2.0; }
  else if (pose === 'fart') { lf = 0.5; lb = -0.7; af = 1.0; ab = 0.7; lean = 0.32; }
  else if (pose === 'hurt') { lf = 0.4; lb = -0.4; af = 2.8; ab = 2.6; }
  else if (pose === 'sit') { af = 1.1; ab = 0.9; }
  else if (pose === 'idle') { af = 0.15; ab = 0.1; }

  ctx.translate(30, 74 + bob);
  ctx.rotate(lean);

  const leg = (x, p) => {
    let fx, fy;
    if (pose === 'sit') { fx = x + 16; fy = 2; }
    else { fx = x + p * 10; fy = 15 - Math.abs(p) * 3; }
    limb(ctx, x, -2, fx, fy - 3, 8, s.suit);
    rr(ctx, fx - 5, fy - 6, 13, 8, 3);
    fs(ctx, s.dark, 2.2);
  };
  const arm = (x, ang) => {
    const sx = x, sy = -25;
    const hx = sx + Math.sin(ang) * 14, hy = sy + Math.cos(ang) * 14;
    limb(ctx, sx, sy, hx, hy, 7, s.suit);
    circ(ctx, hx, hy, 4.6);
    fs(ctx, s.dark, 2.2);
  };

  // backpack
  rr(ctx, -21, -29, 10, 21, 3);
  fs(ctx, s.dark, 2.2);
  leg(-4, lb);
  arm(-6, ab);
  // butt (stuck out when farting)
  if (pose === 'fart') {
    ell(ctx, -12, -5, 9, 8);
    fs(ctx, s.suit, 2.5);
  }
  // torso
  rr(ctx, -13, -31, 26, 31, 9);
  const tg = ctx.createLinearGradient(-13, -31, 13, 0);
  tg.addColorStop(0, s.suitHi);
  tg.addColorStop(1, s.suit);
  fs(ctx, tg, 2.5);
  rr(ctx, -5, -25, 12, 10, 2);
  fs(ctx, s.dark, 1.5);
  rr(ctx, -3, -23, 8, 6, 1);
  fs(ctx, s.accent, 0);
  rr(ctx, -13, -7, 26, 5, 2);
  fs(ctx, s.dark, 1.5);
  leg(4, lf);

  // helmet
  const hx = 3, hy = -43;
  circ(ctx, hx - 16, hy + 1, 6);
  fs(ctx, '#8b949e', 2);
  circ(ctx, hx, hy, 17);
  fs(ctx, s.helm, 2.6);
  circ(ctx, hx + 1, hy + 1, 13.5);
  fs(ctx, '#2f3a45', 0);
  // face
  circ(ctx, hx + 2.5, hy + 2, 11.2);
  fs(ctx, '#f3c6a0', 0);
  // hair
  ctx.beginPath();
  ctx.moveTo(hx - 9, hy + 2);
  ctx.quadraticCurveTo(hx - 9, hy - 12, hx + 3, hy - 11.5);
  ctx.quadraticCurveTo(hx + 13, hy - 11, hx + 14, hy - 3);
  ctx.lineTo(hx + 11, hy - 4);
  ctx.lineTo(hx + 9, hy - 1);
  ctx.lineTo(hx + 7, hy - 5);
  ctx.lineTo(hx + 4, hy - 1.5);
  ctx.lineTo(hx + 1, hy - 5.5);
  ctx.lineTo(hx - 2, hy - 1);
  ctx.lineTo(hx - 5, hy - 3);
  ctx.closePath();
  fs(ctx, '#b8692c', 1.2, '#6d3812');
  // face features
  const ex1 = hx + 5.5, ex2 = hx + 11, ey = hy + 2;
  if (pose === 'hurt') {
    ctx.strokeStyle = '#2a1a12';
    ctx.lineWidth = 1.6;
    for (const ex of [ex1, ex2]) {
      line(ctx, ex - 2, ey - 2, ex + 2, ey + 2); ctx.stroke();
      line(ctx, ex + 2, ey - 2, ex - 2, ey + 2); ctx.stroke();
    }
    ell(ctx, hx + 8.5, hy + 8, 2.2, 2.6);
    fs(ctx, '#5a1d1d', 0);
  } else {
    for (const ex of [ex1, ex2]) {
      ell(ctx, ex, ey, 1.7, 2.3);
      fs(ctx, '#2a1a12', 0);
      circ(ctx, ex + 0.6, ey - 0.8, 0.6);
      fs(ctx, '#fff', 0);
    }
    ctx.strokeStyle = '#6d3812';
    ctx.lineWidth = 1.4;
    line(ctx, ex1 - 2, ey - 4, ex1 + 2, ey - 3.3); ctx.stroke();
    line(ctx, ex2 - 2, ey - 3.3, ex2 + 2, ey - 4); ctx.stroke();
    ctx.beginPath();
    if (pose === 'fart') ctx.arc(hx + 8.5, hy + 7.5, 2.2, 0, TAU);
    else ctx.arc(hx + 8.5, hy + 6, 2.6, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.strokeStyle = '#5a2a1a';
    ctx.lineWidth = 1.4;
    ctx.stroke();
    circ(ctx, hx + 13, hy + 5, 2);
    fs(ctx, 'rgba(255,110,110,0.35)', 0);
  }
  // glass
  circ(ctx, hx + 1, hy + 1, 13.5);
  fs(ctx, 'rgba(190,230,255,0.16)', 1.5, 'rgba(40,50,60,0.6)');
  ctx.beginPath();
  ctx.arc(hx, hy, 11, 1.1 * Math.PI, 1.42 * Math.PI);
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 2.2;
  ctx.stroke();
  // neck ring
  rr(ctx, hx - 9, hy + 15, 19, 5, 2);
  fs(ctx, '#7d8690', 1.6);

  if (s.crown) {
    ctx.beginPath();
    ctx.moveTo(hx - 9, hy - 14);
    ctx.lineTo(hx - 10, hy - 25);
    ctx.lineTo(hx - 4, hy - 19);
    ctx.lineTo(hx + 1, hy - 28);
    ctx.lineTo(hx + 6, hy - 19);
    ctx.lineTo(hx + 12, hy - 25);
    ctx.lineTo(hx + 11, hy - 14);
    ctx.closePath();
    fs(ctx, '#ffd23f', 2);
    circ(ctx, hx + 1, hy - 18, 2);
    fs(ctx, '#e74c3c', 0);
  }
  if (s.antenna) {
    limb(ctx, hx + 6, hy - 16, hx + 11, hy - 25, 1.5, '#ccc');
    circ(ctx, hx + 11, hy - 26, 3.4);
    fs(ctx, s.accent, 1.8);
  }
  if (s.plume) {
    ctx.beginPath();
    ctx.moveTo(hx + 2, hy - 16);
    ctx.quadraticCurveTo(hx - 6, hy - 30, hx - 20, hy - 24);
    ctx.quadraticCurveTo(hx - 8, hy - 22, hx - 2, hy - 14);
    ctx.closePath();
    fs(ctx, '#e74c3c', 2);
  }
  arm(8, af);
  ctx.restore();
}

// ---------- enemies (all face left) ----------
function drawMinion(ctx, f) {
  const sq = f ? 1.07 : 0.95;
  ctx.save();
  ctx.translate(26, 46);
  ctx.scale(1 / sq, sq);
  ctx.translate(-26, -46);
  const g = ctx.createRadialGradient(22, 20, 2, 26, 28, 26);
  g.addColorStop(0, '#d4f27c');
  g.addColorStop(1, '#5c8f20');
  // horns
  for (const hx of [17, 35]) {
    ctx.beginPath();
    ctx.moveTo(hx - 5, 14);
    ctx.lineTo(hx + (hx < 26 ? -3 : 3), 2);
    ctx.lineTo(hx + 5, 14);
    ctx.closePath();
    fs(ctx, '#3c5a14', 2);
  }
  blob(ctx, [[26, 30, 16], [14, 33, 10], [38, 33, 10], [20, 19, 10], [32, 19, 10], [18, 40, 7], [34, 40, 7], [26, 41, 8]], g, 2.5);
  // eyes (looking left at the hero)
  for (const ex of [19, 31]) {
    ell(ctx, ex, 26, 4.5, 4);
    fs(ctx, '#fff35a', 1.6);
    circ(ctx, ex - 1.5, 26.5, 1.8);
    fs(ctx, OUT, 0);
  }
  ctx.strokeStyle = OUT;
  ctx.lineWidth = 2.6;
  line(ctx, 14, 19, 22, 23); ctx.stroke();
  line(ctx, 36, 19, 28, 23); ctx.stroke();
  // jagged grin
  ell(ctx, 25, 35, 8, 4);
  fs(ctx, '#2a1d10', 1.5);
  ctx.fillStyle = '#fff35a';
  for (let i = 0; i < 4; i++) {
    ctx.beginPath();
    ctx.moveTo(19 + i * 4, 32);
    ctx.lineTo(21 + i * 4, 36);
    ctx.lineTo(23 + i * 4, 32);
    ctx.fill();
  }
  ctx.restore();
}

function drawGoat(ctx, f) {
  ctx.save();
  const legs = f ? [[30, -4], [38, 4], [52, -4], [58, 4]] : [[30, 4], [38, -4], [52, 4], [58, -4]];
  for (const [x, o] of legs) {
    limb(ctx, x, 40, x + o, 55, 5, '#e9e4d8');
    rr(ctx, x + o - 3, 53, 7, 5, 1.5);
    fs(ctx, '#3a2f2a', 1.5);
  }
  // tail
  ell(ctx, 66, 26, 4, 6, 0.5);
  fs(ctx, '#f4f1ea', 2);
  // body
  ell(ctx, 45, 33, 23, 14);
  const g = ctx.createLinearGradient(0, 18, 0, 48);
  g.addColorStop(0, '#ffffff');
  g.addColorStop(1, '#d8d2c4');
  fs(ctx, g, 2.6);
  // neck + head
  ctx.beginPath();
  ctx.moveTo(30, 24);
  ctx.lineTo(20, 16);
  ctx.lineTo(16, 30);
  ctx.lineTo(28, 36);
  ctx.closePath();
  fs(ctx, '#f4f1ea', 0);
  ell(ctx, 17, 22, 11, 9, -0.35);
  fs(ctx, '#f4f1ea', 2.6);
  ell(ctx, 8, 27, 5, 4.2, -0.2);
  fs(ctx, '#e8cfc8', 2);
  circ(ctx, 6, 26, 1);
  fs(ctx, OUT, 0);
  // beard
  ctx.beginPath();
  ctx.moveTo(10, 30);
  ctx.lineTo(9, 40);
  ctx.lineTo(15, 31);
  ctx.closePath();
  fs(ctx, '#d8d2c4', 1.8);
  // horns
  ctx.lineCap = 'round';
  ctx.strokeStyle = OUT;
  ctx.lineWidth = 6.5;
  ctx.beginPath(); ctx.arc(26, 14, 8, 1.1 * Math.PI, 2.2 * Math.PI); ctx.stroke();
  ctx.strokeStyle = '#9b8b78';
  ctx.lineWidth = 4;
  ctx.beginPath(); ctx.arc(26, 14, 8, 1.1 * Math.PI, 2.2 * Math.PI); ctx.stroke();
  // ear
  ell(ctx, 27, 21, 6, 3, 0.4);
  fs(ctx, '#e9e4d8', 1.8);
  // angry eye with goat pupil
  ell(ctx, 16, 20, 4, 3.5);
  fs(ctx, '#ffdd55', 1.6);
  rr(ctx, 13.5, 19.2, 5, 1.8, 0.8);
  fs(ctx, OUT, 0);
  ctx.strokeStyle = OUT;
  ctx.lineWidth = 2.4;
  line(ctx, 11, 14, 20, 17); ctx.stroke();
  ctx.restore();
}

function drawBully(ctx, f) {
  ctx.save();
  const a = f ? 5 : -5;
  // legs
  limb(ctx, 26, 56, 26 + a, 74, 9, '#3b5ba5');
  limb(ctx, 36, 56, 36 - a, 74, 9, '#3b5ba5');
  for (const x of [26 + a, 36 - a]) {
    rr(ctx, x - 8, 72, 14, 7, 3);
    fs(ctx, '#f5f5f5', 2);
  }
  // back arm
  limb(ctx, 42, 36, 46, 54, 8, '#f0c09a');
  // body
  rr(ctx, 16, 30, 32, 30, 11);
  const g = ctx.createLinearGradient(0, 30, 0, 60);
  g.addColorStop(0, '#e8433a');
  g.addColorStop(1, '#b52a22');
  fs(ctx, g, 2.6);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 11px sans-serif';
  ctx.fillText('B', 28, 49);
  // front arm (fist)
  limb(ctx, 20, 36, 12, 50, 8, '#f0c09a');
  circ(ctx, 11, 51, 5.5);
  fs(ctx, '#f0c09a', 2.2);
  // head
  circ(ctx, 30, 20, 13);
  fs(ctx, '#f0c09a', 2.6);
  // backwards cap
  ctx.beginPath();
  ctx.arc(30, 16, 13, Math.PI, 2 * Math.PI);
  ctx.closePath();
  fs(ctx, '#2e7dd1', 2.4);
  rr(ctx, 36, 12, 16, 5, 2);
  fs(ctx, '#2465a8', 2.2);
  // face
  for (const ex of [23, 31]) {
    circ(ctx, ex, 21, 2);
    fs(ctx, OUT, 0);
  }
  ctx.strokeStyle = OUT;
  ctx.lineWidth = 2.4;
  line(ctx, 19, 16, 26, 18.5); ctx.stroke();
  line(ctx, 35, 16, 28, 18.5); ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(21, 27);
  ctx.quadraticCurveTo(26, 30, 32, 26);
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#c8714f';
  for (const [x, y] of [[20, 24], [22, 25], [33, 24]]) {
    circ(ctx, x, y, 0.9);
    ctx.fill();
  }
  ctx.restore();
}

function drawLunchLady(ctx, f) {
  ctx.save();
  // legs
  limb(ctx, 26, 70, 26, 82, 7, '#e8c9a8');
  limb(ctx, 38, 70, 38, 82, 7, '#e8c9a8');
  for (const x of [26, 38]) {
    rr(ctx, x - 7, 80, 12, 6, 2);
    fs(ctx, '#5b3a6b', 2);
  }
  // dress
  ctx.beginPath();
  ctx.moveTo(18, 36);
  ctx.lineTo(46, 36);
  ctx.lineTo(52, 72);
  ctx.lineTo(12, 72);
  ctx.closePath();
  fs(ctx, '#8e5bb5', 2.6);
  // apron
  rr(ctx, 20, 42, 24, 28, 4);
  fs(ctx, '#f8f8f2', 2);
  ell(ctx, 30, 58, 4, 3);
  fs(ctx, '#9ccc3c', 0);
  // arm + ladle
  const ly = f ? -10 : 0;
  limb(ctx, 22, 42, 10, 46 + ly, 7, '#e8c9a8');
  ctx.strokeStyle = OUT;
  ctx.lineWidth = 4;
  line(ctx, 10, 46 + ly, 4, 26 + ly); ctx.stroke();
  ctx.strokeStyle = '#b8bec4';
  ctx.lineWidth = 2.4;
  line(ctx, 10, 46 + ly, 4, 26 + ly); ctx.stroke();
  ctx.beginPath();
  ctx.arc(4, 24 + ly, 6, 0, Math.PI);
  ctx.closePath();
  fs(ctx, '#b8bec4', 2);
  ell(ctx, 4, 22 + ly, 6, 3);
  fs(ctx, '#9ccc3c', 1.5);
  // head
  circ(ctx, 32, 22, 12);
  fs(ctx, '#ead1b4', 2.6);
  // hair bun + net
  ell(ctx, 34, 11, 13, 7);
  fs(ctx, '#9aa0a6', 2.2);
  circ(ctx, 44, 8, 6);
  fs(ctx, '#9aa0a6', 2.2);
  ctx.strokeStyle = 'rgba(255,255,255,0.7)';
  ctx.lineWidth = 0.8;
  for (let i = 0; i < 6; i++) {
    line(ctx, 22 + i * 5, 5, 26 + i * 5, 17); ctx.stroke();
    line(ctx, 26 + i * 5, 5, 22 + i * 5, 17); ctx.stroke();
  }
  // glasses + face
  for (const ex of [26, 34]) {
    circ(ctx, ex, 22, 3.6);
    fs(ctx, 'rgba(220,240,255,0.6)', 1.6);
    circ(ctx, ex - 1, 22, 1.2);
    fs(ctx, OUT, 0);
  }
  ctx.strokeStyle = OUT;
  ctx.lineWidth = 1.5;
  line(ctx, 29.6, 22, 30.4, 22); ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(25, 29);
  ctx.quadraticCurveTo(29, 27, 33, 29.5);
  ctx.lineWidth = 2;
  ctx.stroke();
  circ(ctx, 21, 27, 1.6);
  fs(ctx, '#7a5c3a', 0); // mole
  ctx.restore();
}

function drawFlatulor(ctx, f) {
  ctx.save();
  // lightning
  ctx.shadowColor = '#f2ff6a';
  ctx.shadowBlur = 14;
  ctx.strokeStyle = '#f4ff7a';
  ctx.lineWidth = 4;
  ctx.lineJoin = 'miter';
  for (const [x, dir] of [[95, -1], [205, 1]]) {
    ctx.beginPath();
    ctx.moveTo(x, 190);
    ctx.lineTo(x + 10 * dir, 212);
    ctx.lineTo(x - 2 * dir, 214);
    ctx.lineTo(x + 14 * dir, 244);
    ctx.stroke();
  }
  ctx.shadowBlur = 0;
  // horns
  for (const dir of [-1, 1]) {
    const bx = 150 + dir * 52;
    ctx.beginPath();
    ctx.moveTo(bx - dir * 18, 62);
    ctx.quadraticCurveTo(bx + dir * 30, 40, bx + dir * 40, 4);
    ctx.quadraticCurveTo(bx + dir * 10, 30, bx + dir * 16, 70);
    ctx.closePath();
    fs(ctx, '#1d2a10', 3);
  }
  const g = ctx.createRadialGradient(150, 110, 10, 150, 120, 150);
  g.addColorStop(0, '#7aa83a');
  g.addColorStop(0.55, '#3b5a1a');
  g.addColorStop(1, '#16230a');
  blob(ctx, [[150, 118, 78], [88, 124, 52], [212, 124, 52], [110, 74, 44], [190, 74, 44], [150, 64, 48], [62, 158, 36], [238, 158, 36], [150, 166, 58], [100, 176, 36], [200, 176, 36]], g, 3, '#0e1607');
  // eyes
  ctx.shadowColor = '#ffe94a';
  ctx.shadowBlur = 22;
  for (const dir of [-1, 1]) {
    const ex = 150 + dir * 34;
    ctx.beginPath();
    ctx.moveTo(ex - dir * 22, 92);
    ctx.lineTo(ex + dir * 20, 104);
    ctx.lineTo(ex + dir * 12, 118);
    ctx.lineTo(ex - dir * 14, 116);
    ctx.closePath();
    fs(ctx, '#ffe94a', 0);
  }
  ctx.shadowBlur = 0;
  for (const dir of [-1, 1]) {
    ell(ctx, 150 + dir * 30, 108, 2.5, 6);
    fs(ctx, '#3a2c00', 0);
  }
  // mouth
  const open = f ? 22 : 10;
  ctx.beginPath();
  ctx.moveTo(98, 140);
  ctx.quadraticCurveTo(150, 150 + open, 202, 140);
  ctx.quadraticCurveTo(150, 168 + open * 1.4, 98, 140);
  ctx.closePath();
  ctx.shadowColor = '#e8ff6a';
  ctx.shadowBlur = 16;
  fs(ctx, '#1a2208', 0);
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#eef25a';
  for (let i = 0; i < 7; i++) {
    const x = 106 + i * 13;
    const yTop = 141 + Math.sin((i / 6) * Math.PI) * (6 + open * 0.45);
    ctx.beginPath();
    ctx.moveTo(x, yTop - 2);
    ctx.lineTo(x + 6.5, yTop + 12);
    ctx.lineTo(x + 13, yTop - 2);
    ctx.fill();
  }
  for (let i = 0; i < 6; i++) {
    const x = 114 + i * 13;
    const yBot = 151 + Math.sin(((i + 0.5) / 6) * Math.PI) * (12 + open * 1.1);
    ctx.beginPath();
    ctx.moveTo(x, yBot + 2);
    ctx.lineTo(x + 6.5, yBot - 11);
    ctx.lineTo(x + 13, yBot + 2);
    ctx.fill();
  }
  ctx.restore();
}

// ---------- Skunkzilla (Level 3 boss), faces left ----------
const SK = '#2b2833';
const SK_HI = '#4d4757';
const SK_WHITE = '#f4f1ea';
function circlesPath(ctx, circles) {
  ctx.beginPath();
  for (const [x, y, r] of circles) {
    ctx.moveTo(x + r, y);
    ctx.arc(x, y, r, 0, TAU);
  }
}
function stripe(ctx, circles, pts, width) {
  ctx.save();
  circlesPath(ctx, circles);
  ctx.clip();
  ctx.strokeStyle = SK_WHITE;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.stroke();
  ctx.restore();
}

// Poses: walk0, walk1, crouch, jump, tailup (shown flipped while spraying), hurt.
function drawSkunkzilla(ctx, pose) {
  ctx.save();
  const crouch = pose === 'crouch';
  const jump = pose === 'jump';
  const tailUp = pose === 'tailup';
  const hurt = pose === 'hurt';
  const by = crouch ? 12 : 0;
  const sway = pose === 'walk1' ? 5 : pose === 'walk0' ? -3 : 0;

  // tail, behind everything
  let tail;
  let tailLine;
  if (tailUp) {
    softBlob(ctx, 222, 64, 64, '140,220,60', 0.35);
    tail = [[214, 124, 28], [222, 94, 34], [226, 62, 36], [221, 32, 30], [246, 72, 20], [202, 62, 20]];
    tailLine = tail.slice(0, 4);
  } else {
    tail = [[222, 128 + by, 26], [238 + sway * 0.3, 100 + by, 30], [244 + sway * 0.6, 68 + by * 0.5, 32],
      [236 + sway, 38 + by * 0.3, 28], [214 + sway, 26, 22], [196 + sway, 32, 16]];
    tailLine = tail;
  }
  blob(ctx, tail, SK, 3);
  stripe(ctx, tail, tailLine, 15);
  if (tailUp) stinkLines(ctx, 196, 26, 'rgba(110,190,40,0.95)', 3, 20);

  // legs
  const legTop = 184 + by;
  const footY = jump ? 222 : 215;
  for (const [x, ph] of [[96, -1], [124, 1], [182, -1], [210, 1]]) {
    let o = 0;
    if (pose === 'walk0') o = ph * 7;
    else if (pose === 'walk1') o = -ph * 7;
    else if (crouch) o = ph * 9;
    else if (jump) o = ph * 4;
    limb(ctx, x, legTop, x + o, footY - 4, 24, SK);
    ell(ctx, x + o - 4, footY, 15, 7);
    fs(ctx, SK, 2.5);
    ctx.fillStyle = SK_WHITE;
    for (const cx of [-15, -9, -3]) {
      ctx.beginPath();
      ctx.moveTo(x + o + cx - 1, footY - 2);
      ctx.lineTo(x + o + cx - 5, footY + 5);
      ctx.lineTo(x + o + cx + 2, footY + 3);
      ctx.fill();
    }
  }

  // body with a white stripe down the back
  const bodyY = 148 + by;
  const bw = crouch ? 90 : 84;
  const bh = crouch ? 54 : 60;
  ell(ctx, 142, bodyY, bw, bh);
  const g = ctx.createRadialGradient(118, bodyY - 32, 8, 142, bodyY, 100);
  g.addColorStop(0, SK_HI);
  g.addColorStop(1, SK);
  ctx.fillStyle = g;
  ctx.fill();
  ctx.save();
  ctx.clip();
  ctx.strokeStyle = SK_WHITE;
  ctx.lineWidth = 20;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(96, bodyY - 50);
  ctx.quadraticCurveTo(160, bodyY - 74, 228, bodyY - 30);
  ctx.stroke();
  ctx.restore();
  ell(ctx, 142, bodyY, bw, bh);
  fs(ctx, null, 3);

  // head
  const hy = 118 + by * 1.2 + (jump ? -4 : 0);
  for (const [ex, ey] of [[50, hy - 38], [90, hy - 42]]) {
    circ(ctx, ex, ey, 14);
    fs(ctx, SK, 3);
    circ(ctx, ex, ey, 7);
    fs(ctx, '#ff9fbf', 0);
  }
  const head = [[68, hy, 44], [30, hy + 16, 22]];
  blob(ctx, head, SK, 3);
  stripe(ctx, head, [[14, hy + 6], [40, hy - 22], [70, hy - 42]], 9);

  // spiked collar with a gold "LF" tag (Lord Flatulor's pet)
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(58, hy + 40);
  ctx.quadraticCurveTo(96, hy + 54, 116, hy + 16);
  ctx.strokeStyle = OUT;
  ctx.lineWidth = 15;
  ctx.stroke();
  ctx.strokeStyle = '#8e44ad';
  ctx.lineWidth = 10;
  ctx.stroke();
  for (const t of [0.15, 0.4, 0.65, 0.9]) {
    const u = 1 - t;
    const px = u * u * 58 + 2 * u * t * 96 + t * t * 116;
    const py = u * u * (hy + 40) + 2 * u * t * (hy + 54) + t * t * (hy + 16);
    ctx.beginPath();
    ctx.moveTo(px - 5, py + 3);
    ctx.lineTo(px + 2, py + 13);
    ctx.lineTo(px + 6, py + 1);
    ctx.closePath();
    fs(ctx, '#d9dde3', 1.5);
  }
  circ(ctx, 86, hy + 60, 9);
  fs(ctx, '#ffd23f', 2);
  ctx.fillStyle = '#7a5a00';
  ctx.font = 'bold 9px sans-serif';
  ctx.fillText('LF', 80, hy + 63);

  // eyes: glowing green, with angry lids sloping down toward the middle
  for (const [ex, ey, rx, ry, side] of [[46, hy - 6, 10, 12, 1], [82, hy - 10, 11, 13, -1]]) {
    ell(ctx, ex, ey, rx, ry);
    fs(ctx, '#fff', 2.5);
    if (hurt) {
      ctx.strokeStyle = OUT;
      ctx.lineWidth = 3;
      line(ctx, ex - 5, ey - 5, ex + 5, ey + 5); ctx.stroke();
      line(ctx, ex + 5, ey - 5, ex - 5, ey + 5); ctx.stroke();
      continue;
    }
    circ(ctx, ex - 3, ey + 3, 5);
    fs(ctx, '#7dff3a', 0);
    circ(ctx, ex - 3, ey + 3, 2.2);
    fs(ctx, OUT, 0);
    const yl = side > 0 ? ey - ry * 0.9 : ey - ry * 0.1;
    const yr = side > 0 ? ey - ry * 0.1 : ey - ry * 0.9;
    ctx.save();
    ell(ctx, ex, ey, rx, ry);
    ctx.clip();
    ctx.beginPath();
    ctx.moveTo(ex - rx - 2, ey - ry - 4);
    ctx.lineTo(ex + rx + 2, ey - ry - 4);
    ctx.lineTo(ex + rx + 2, yr);
    ctx.lineTo(ex - rx - 2, yl);
    ctx.closePath();
    fs(ctx, SK, 0);
    ctx.restore();
    ell(ctx, ex, ey, rx, ry);
    fs(ctx, null, 2.5);
    ctx.strokeStyle = SK_WHITE;
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    line(ctx, ex - rx - 2, yl - 3, ex + rx + 2, yr - 3); ctx.stroke();
  }

  // nose and mouth
  ell(ctx, 10, hy + 10, 9, 7);
  fs(ctx, '#ff8fb1', 2.5);
  if (jump || hurt) {
    ell(ctx, 30, hy + 32, 12, jump ? 10 : 7);
    fs(ctx, '#5a1a2a', 2.5);
    if (hurt) {
      ell(ctx, 25, hy + 40, 6, 8);
      fs(ctx, '#ff7aa2', 2);
    }
  } else {
    ctx.beginPath();
    ctx.moveTo(14, hy + 28);
    ctx.quadraticCurveTo(34, hy + 40, 56, hy + 28);
    ctx.strokeStyle = OUT;
    ctx.lineWidth = 3;
    ctx.stroke();
    for (const fx of [24, 40]) {
      ctx.beginPath();
      ctx.moveTo(fx, hy + 33);
      ctx.lineTo(fx + 4, hy + 42);
      ctx.lineTo(fx + 8, hy + 33);
      ctx.closePath();
      fs(ctx, '#fff', 1.5);
    }
  }
  ctx.restore();
}

// Baby skunk enemy: Stinky's grumpy cousin, facing left.
function drawSkunklet(ctx, f) {
  softBlob(ctx, 42, 16, 16, '130,200,50', 0.4);
  ctx.save();
  ctx.translate(54, 0);
  ctx.scale(-1, 1);
  drawSkunk(ctx, f);
  ctx.restore();
  ctx.strokeStyle = '#fff';
  ctx.lineWidth = 2;
  ctx.lineCap = 'round';
  line(ctx, 16, 15, 8, 18); ctx.stroke();
  // purple collar like their mum's, so they never look like Stinky the sidekick
  line(ctx, 20, 16, 22, 29);
  ctx.strokeStyle = OUT;
  ctx.lineWidth = 6.5;
  ctx.stroke();
  ctx.strokeStyle = '#a557d6';
  ctx.lineWidth = 3.5;
  ctx.stroke();
}

// ---------- friends ----------
function drawUnicorn(ctx, f, scale = 1) {
  ctx.save();
  ctx.scale(scale, scale);
  const RAIN = ['#ff4d4d', '#ff9f1a', '#ffe14d', '#4cd964', '#3fa9f5', '#9b59b6'];
  // tail
  RAIN.forEach((c, i) => {
    ctx.strokeStyle = c;
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(38, 48 + i * 2);
    ctx.quadraticCurveTo(18, 40 + i * 4, 6, 58 + i * 3);
    ctx.stroke();
  });
  // legs
  const leg = [[50, f ? 8 : -6], [60, f ? -6 : 8], [82, f ? 8 : -6], [92, f ? -6 : 8]];
  for (const [x, o] of leg) {
    limb(ctx, x, 62, x + o, 82, 6, '#fdfbff');
    rr(ctx, x + o - 4, 80, 9, 5, 2);
    fs(ctx, '#ffd23f', 1.6);
  }
  // body
  ell(ctx, 70, 56, 34, 19);
  const g = ctx.createLinearGradient(0, 38, 0, 76);
  g.addColorStop(0, '#ffffff');
  g.addColorStop(1, '#e9dcff');
  fs(ctx, g, 2.6);
  // neck + head
  ctx.beginPath();
  ctx.moveTo(88, 50);
  ctx.quadraticCurveTo(98, 34, 104, 26);
  ctx.lineTo(116, 32);
  ctx.quadraticCurveTo(106, 46, 100, 62);
  ctx.closePath();
  fs(ctx, '#fdfbff', 2.4);
  ell(ctx, 112, 28, 15, 10.5, 0.35);
  fs(ctx, '#fdfbff', 2.6);
  ell(ctx, 123, 34, 6, 5, 0.3);
  fs(ctx, '#ffd6e8', 1.8);
  // horn
  ctx.beginPath();
  ctx.moveTo(106, 18);
  ctx.lineTo(122, 0);
  ctx.lineTo(113, 21);
  ctx.closePath();
  const hg = ctx.createLinearGradient(106, 20, 122, 0);
  hg.addColorStop(0, '#f4c430');
  hg.addColorStop(1, '#fff3a8');
  fs(ctx, hg, 2);
  // mane
  RAIN.forEach((c, i) => {
    ctx.strokeStyle = c;
    ctx.lineWidth = 3.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(104 - i * 2.5, 20 + i * 4);
    ctx.quadraticCurveTo(92 - i * 3, 28 + i * 5, 90 - i * 2, 44 + i * 2);
    ctx.stroke();
  });
  // eye + blush
  ctx.strokeStyle = OUT;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(113, 26, 3, 0.1 * Math.PI, 0.9 * Math.PI);
  ctx.stroke();
  for (const dx of [-2, 0, 2]) {
    line(ctx, 113 + dx * 1.3, 28.5, 113 + dx * 1.8, 31); ctx.stroke();
  }
  circ(ctx, 117, 33, 2.5);
  fs(ctx, 'rgba(255,120,170,0.45)', 0);
  ctx.restore();
}

function drawSkunk(ctx, f) {
  ctx.save();
  const t = f ? 2 : 0;
  // tail
  ctx.beginPath();
  ctx.moveTo(14, 30);
  ctx.bezierCurveTo(-4, 20 - t, 4, -2, 18, 4 + t);
  ctx.bezierCurveTo(24, 10, 20, 22, 22, 28);
  ctx.closePath();
  fs(ctx, '#26232b', 2.2);
  ctx.strokeStyle = '#fff';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(14, 26);
  ctx.bezierCurveTo(4, 16, 8, 6, 17, 7 + t);
  ctx.stroke();
  for (const [x, o] of [[20, 2], [36, -2]]) limb(ctx, x, 30, x + (f ? o : -o), 37, 4, '#26232b');
  ell(ctx, 28, 26, 14, 9);
  fs(ctx, '#26232b', 2.2);
  ctx.strokeStyle = '#fff';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(16, 21);
  ctx.quadraticCurveTo(30, 15, 40, 18);
  ctx.stroke();
  circ(ctx, 41, 22, 7);
  fs(ctx, '#26232b', 2.2);
  ctx.strokeStyle = '#fff';
  ctx.lineWidth = 2;
  line(ctx, 40, 15, 42, 21); ctx.stroke();
  circ(ctx, 48, 24, 2);
  fs(ctx, '#ff8fb1', 0);
  circ(ctx, 43, 21, 1.4);
  fs(ctx, '#fff', 0);
  ctx.restore();
}

function drawCow(ctx, f) {
  ctx.save();
  for (const [x, o] of [[16, 2], [22, -2], [34, 2], [40, -2]]) {
    limb(ctx, x, 30, x + (f ? o : -o), 37, 4, '#f7f4ee');
    rr(ctx, x + (f ? o : -o) - 2.5, 35, 6, 4, 1);
    fs(ctx, '#3a2f2a', 1);
  }
  ell(ctx, 28, 24, 18, 10);
  fs(ctx, '#f7f4ee', 2.2);
  ctx.fillStyle = OUT;
  ell(ctx, 22, 21, 5, 3.5);
  ctx.fill();
  ell(ctx, 33, 27, 4, 3);
  ctx.fill();
  ctx.strokeStyle = OUT;
  ctx.lineWidth = 2;
  line(ctx, 10, 22, 6, 30); ctx.stroke();
  ell(ctx, 46, 18, 8, 7);
  fs(ctx, '#f7f4ee', 2.2);
  ell(ctx, 51, 22, 5, 4);
  fs(ctx, '#ffb3c6', 1.6);
  for (const dx of [-3, 3]) {
    ctx.beginPath();
    ctx.moveTo(44 + dx, 12);
    ctx.lineTo(44 + dx * 1.6, 6);
    ctx.lineWidth = 2.4;
    ctx.strokeStyle = '#e6d39a';
    ctx.stroke();
  }
  circ(ctx, 47, 16, 1.4);
  fs(ctx, OUT, 0);
  ctx.restore();
}

function drawDog(ctx, f) {
  ctx.save();
  // tail wag
  limb(ctx, 14, 22, 6, f ? 10 : 14, 3, '#c98a4b');
  for (const [x, o] of [[18, 2], [24, -2], [34, 2], [40, -2]]) limb(ctx, x, 30, x + (f ? o : -o), 37, 4, '#c98a4b');
  ell(ctx, 28, 25, 16, 9);
  fs(ctx, '#c98a4b', 2.2);
  rr(ctx, 36, 18, 6, 10, 2);
  fs(ctx, '#e74c3c', 1.2);
  circ(ctx, 45, 17, 8);
  fs(ctx, '#c98a4b', 2.2);
  ell(ctx, 52, 20, 5, 3.5);
  fs(ctx, '#e3b07a', 1.6);
  circ(ctx, 56, 19, 1.8);
  fs(ctx, OUT, 0);
  ell(ctx, 40, 18, 3.5, 7, 0.4);
  fs(ctx, '#8a5a2b', 1.6);
  circ(ctx, 47, 15, 1.4);
  fs(ctx, OUT, 0);
  ell(ctx, 51, 25, 2, 3.5);
  fs(ctx, '#ff7a9a', 1.2);
  ctx.restore();
}

const PAL_DRAW = {
  stinky: drawSkunk,
  clover: drawCow,
  doug: drawDog,
  unicorn: (ctx, f) => {
    ctx.save();
    ctx.translate(-2, 2);
    drawUnicorn(ctx, f, 0.44);
    ctx.restore();
  },
};

// ---------- props & fx ----------
function drawBean(ctx, x, y, s, gold) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-0.25);
  ctx.scale(s, s);
  ctx.beginPath();
  ctx.moveTo(-9, 0);
  ctx.bezierCurveTo(-9, -8, 9, -8, 9, 0);
  ctx.bezierCurveTo(9, 7, 3, 7, 0, 3.5);
  ctx.bezierCurveTo(-3, 7, -9, 7, -9, 0);
  ctx.closePath();
  const g = ctx.createLinearGradient(0, -7, 0, 7);
  if (gold) {
    g.addColorStop(0, '#fff6b0');
    g.addColorStop(0.5, '#f5c518');
    g.addColorStop(1, '#a8740a');
  } else {
    g.addColorStop(0, '#f0a46a');
    g.addColorStop(0.5, '#c0602f');
    g.addColorStop(1, '#7a3416');
  }
  fs(ctx, g, 1.8 / s);
  ell(ctx, -3, -3.2, 3.2, 1.4, -0.1);
  fs(ctx, 'rgba(255,255,255,0.6)', 0);
  ctx.restore();
}

function drawToilet(ctx) {
  const gold = (y0, y1) => {
    const g = ctx.createLinearGradient(0, y0, 0, y1);
    g.addColorStop(0, '#fff3a8');
    g.addColorStop(0.45, '#f4c430');
    g.addColorStop(1, '#a8740a');
    return g;
  };
  ctx.save();
  // crown on tank
  ctx.beginPath();
  ctx.moveTo(34, 18);
  ctx.lineTo(32, 2);
  ctx.lineTo(42, 10);
  ctx.lineTo(50, 0);
  ctx.lineTo(58, 10);
  ctx.lineTo(68, 2);
  ctx.lineTo(66, 18);
  ctx.closePath();
  fs(ctx, gold(0, 18), 2.4);
  circ(ctx, 50, 11, 2.5);
  fs(ctx, '#e74c3c', 1);
  rr(ctx, 20, 18, 60, 38, 7);
  fs(ctx, gold(18, 56), 2.8);
  rr(ctx, 16, 14, 68, 9, 4);
  fs(ctx, gold(14, 23), 2.4);
  rr(ctx, 64, 28, 12, 4, 2);
  fs(ctx, '#fff6c8', 1.6);
  // bowl
  ctx.beginPath();
  ctx.moveTo(10, 72);
  ctx.quadraticCurveTo(12, 104, 34, 108);
  ctx.lineTo(66, 108);
  ctx.quadraticCurveTo(88, 104, 90, 72);
  ctx.closePath();
  fs(ctx, gold(70, 110), 2.8);
  rr(ctx, 30, 106, 40, 18, 4);
  fs(ctx, gold(106, 124), 2.6);
  ell(ctx, 50, 70, 41, 12);
  fs(ctx, gold(58, 82), 2.8);
  ell(ctx, 50, 70, 29, 7);
  fs(ctx, '#7a5408', 2);
  ell(ctx, 50, 71, 22, 4.5);
  fs(ctx, '#7fd3ff', 0);
  // shine
  ctx.strokeStyle = 'rgba(255,255,255,0.8)';
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  line(ctx, 26, 24, 26, 46); ctx.stroke();
  line(ctx, 18, 80, 24, 96); ctx.stroke();
  sparkle(ctx, 86, 22, 8);
  sparkle(ctx, 12, 52, 6);
  sparkle(ctx, 92, 92, 5);
  ctx.restore();
}

function drawGoodCloud(ctx) {
  const g = ctx.createRadialGradient(60, 40, 5, 60, 44, 60);
  g.addColorStop(0, '#ffffff');
  g.addColorStop(1, '#ffe9a8');
  blob(ctx, [[30, 48, 19], [52, 38, 24], [80, 40, 22], [100, 50, 15], [62, 54, 21], [40, 56, 15], [86, 56, 14]], g, 2.5, '#c49a2e');
  // happy face
  ctx.strokeStyle = '#7a5b10';
  ctx.lineWidth = 2.4;
  ctx.lineCap = 'round';
  for (const x of [52, 70]) {
    ctx.beginPath();
    ctx.arc(x, 46, 4, 1.1 * Math.PI, 1.9 * Math.PI);
    ctx.stroke();
  }
  circ(ctx, 61, 56, 3.4);
  fs(ctx, '#7a5b10', 0);
  // notes
  ctx.fillStyle = '#e8a400';
  ctx.font = 'bold 20px sans-serif';
  ctx.fillText('♪', 18, 22);
  ctx.fillText('♫', 92, 20);
}

function drawStinkCloud(ctx) {
  const g = ctx.createRadialGradient(60, 40, 5, 60, 44, 60);
  g.addColorStop(0, '#c7da78');
  g.addColorStop(1, '#6f8c2f');
  blob(ctx, [[30, 50, 18], [52, 40, 23], [80, 42, 21], [100, 52, 14], [62, 56, 20], [40, 58, 14], [86, 58, 13]], g, 2.5, '#34460f');
  ctx.fillStyle = 'rgba(100,70,20,0.55)';
  for (const [x, y, r] of [[40, 46, 5], [76, 50, 6], [60, 38, 4], [90, 58, 3.5]]) {
    circ(ctx, x, y, r);
    ctx.fill();
  }
  // grumpy face
  ctx.strokeStyle = '#26330a';
  ctx.lineWidth = 2.4;
  ctx.lineCap = 'round';
  line(ctx, 47, 44, 55, 47); ctx.stroke();
  line(ctx, 75, 44, 67, 47); ctx.stroke();
  ctx.beginPath();
  ctx.arc(61, 62, 6, 1.15 * Math.PI, 1.85 * Math.PI);
  ctx.stroke();
  stinkLines(ctx, 44, 18, '#5b7a1c', 3, 16);
  // flies
  for (const [x, y] of [[20, 26], [98, 24], [106, 70]]) {
    ell(ctx, x - 2, y - 3, 3, 2, -0.5);
    fs(ctx, 'rgba(255,255,255,0.8)', 0);
    ell(ctx, x + 2, y - 3, 3, 2, 0.5);
    fs(ctx, 'rgba(255,255,255,0.8)', 0);
    circ(ctx, x, y, 2.4);
    fs(ctx, '#111', 0);
  }
}

function drawPuff(ctx, w, h, rgb, a) {
  const r = h * 0.42;
  softBlob(ctx, w * 0.3, h * 0.55, r, rgb, a);
  softBlob(ctx, w * 0.55, h * 0.42, r * 1.15, rgb, a);
  softBlob(ctx, w * 0.72, h * 0.6, r * 0.9, rgb, a);
}

// ---------- backgrounds ----------
function wrapDraw(w, x, fn) {
  fn(x);
  if (x < 120) fn(x + w);
  if (x > w - 120) fn(x - w);
}

function skyFields(ctx, w, h) {
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, '#4fa8ea');
  g.addColorStop(0.7, '#bfe7ff');
  g.addColorStop(1, '#e8f7ff');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  softBlob(ctx, 820, 90, 120, '255,240,170', 0.6);
  circ(ctx, 820, 90, 42);
  fs(ctx, '#fff3a0', 0);
  const r = rng(7);
  for (let i = 0; i < 6; i++) {
    const x = r() * w, y = 40 + r() * 150, s = 0.6 + r() * 0.7;
    blob(ctx, [[x, y, 26 * s], [x + 30 * s, y - 12 * s, 30 * s], [x + 62 * s, y, 24 * s]], 'rgba(255,255,255,0.9)', 0);
  }
}
function farFields(ctx, w, h) {
  const hill = (base, amp, k, ph, color) => {
    ctx.beginPath();
    ctx.moveTo(0, h);
    for (let x = 0; x <= w; x += 8) ctx.lineTo(x, base + amp * Math.sin((x / w) * TAU * k + ph) + amp * 0.4 * Math.sin((x / w) * TAU * (k * 2 + 1) + ph * 2));
    ctx.lineTo(w, h);
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
  };
  hill(120, 34, 2, 0.5, '#a6d98a');
  hill(170, 26, 3, 2.1, '#86c463');
  const r = rng(11);
  for (let i = 0; i < 14; i++) {
    const x = r() * w;
    wrapDraw(w, x, (xx) => {
      circ(ctx, xx, 160 + r() * 10, 9 + r() * 6);
      fs(ctx, '#5f9f40', 0);
    });
  }
}
function nearFields(ctx, w, h) {
  const r = rng(5);
  for (const x0 of [60, 290, 540, 760]) {
    const x = x0 + r() * 40;
    const s = 0.8 + r() * 0.5;
    wrapDraw(w, x, (xx) => {
      rr(ctx, xx - 7 * s, h - 80 * s, 14 * s, 80 * s, 4);
      fs(ctx, '#7a4a26', 2.5);
      const g = ctx.createRadialGradient(xx - 10, h - 120 * s, 5, xx, h - 100 * s, 70 * s);
      g.addColorStop(0, '#78c556');
      g.addColorStop(1, '#3c7d2a');
      blob(ctx, [[xx, h - 110 * s, 38 * s], [xx - 30 * s, h - 90 * s, 28 * s], [xx + 30 * s, h - 92 * s, 28 * s], [xx, h - 140 * s, 28 * s]], g, 2.5);
    });
  }
  for (const x0 of [180, 430, 660, 900]) {
    wrapDraw(w, x0, (xx) => blob(ctx, [[xx, h - 10, 20], [xx + 22, h - 14, 24], [xx + 46, h - 8, 18]], '#4f9a3a', 2.5));
  }
}
function groundFields(ctx, w, h) {
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, '#8a5a32');
  g.addColorStop(1, '#5e3b20');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  const r = rng(3);
  for (let i = 0; i < 9; i++) {
    const x = r() * w;
    const y = 26 + r() * (h - 34);
    wrapDraw(w, x, (xx) => {
      ell(ctx, xx, y, 4 + r() * 3, 3);
      fs(ctx, '#a8754a', 0);
    });
  }
  ctx.fillStyle = '#5cb83a';
  ctx.fillRect(0, 0, w, 16);
  ctx.fillStyle = '#7fd35a';
  ctx.fillRect(0, 0, w, 5);
  ctx.fillStyle = '#5cb83a';
  for (let x = 0; x < w; x += 8) {
    ctx.beginPath();
    ctx.moveTo(x, 15);
    ctx.lineTo(x + 4, 22 + (x % 3) * 2);
    ctx.lineTo(x + 8, 15);
    ctx.fill();
  }
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ctx.fillRect(0, 16, w, 2);
}
function platFields(ctx, w, h) {
  rr(ctx, 1, 4, w - 2, h - 6, 4);
  fs(ctx, '#b07a43', 2.5);
  ctx.strokeStyle = '#8a5a2c';
  ctx.lineWidth = 1.5;
  line(ctx, 6, 13, w - 6, 13); ctx.stroke();
  for (const x of [8, w - 8]) {
    circ(ctx, x, 9, 1.8);
    fs(ctx, '#5a3a1a', 0);
  }
  ctx.fillStyle = '#5cb83a';
  ctx.fillRect(2, 3, w - 4, 5);
}

function skyCafeteria(ctx, w, h) {
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, '#fff1c9');
  g.addColorStop(1, '#efcf88');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = 'rgba(160,120,50,0.18)';
  ctx.lineWidth = 2;
  for (let y = 0; y < h; y += 40) { line(ctx, 0, y, w, y); ctx.stroke(); }
  for (let x = 0; x < w; x += 40) { line(ctx, x, 0, x, h); ctx.stroke(); }
  ctx.fillStyle = '#c0392b';
  ctx.fillRect(0, 26, w, 34);
  ctx.fillStyle = '#fff';
  ctx.font = '26px "Luckiest Guy", "Arial Black", sans-serif';
  for (let x = 30; x < w; x += 320) ctx.fillText('CAFETERIA', x, 54);
}
function farCafeteria(ctx, w, h) {
  for (let x = 40; x < w; x += 240) {
    rr(ctx, x, 30, 120, 110, 6);
    fs(ctx, '#7cc8f2', 4, '#8d6b3a');
    blob(ctx, [[x + 40, 80, 16], [x + 60, 72, 20], [x + 80, 82, 14]], 'rgba(255,255,255,0.9)', 0);
    ctx.strokeStyle = '#8d6b3a';
    ctx.lineWidth = 4;
    line(ctx, x + 60, 30, x + 60, 140); ctx.stroke();
    line(ctx, x, 85, x + 120, 85); ctx.stroke();
  }
  for (let x = 170; x < w; x += 480) {
    rr(ctx, x, 46, 60, 76, 3);
    fs(ctx, '#fffdf4', 2.5);
    ctx.fillStyle = '#2e7d32';
    ctx.font = 'bold 11px sans-serif';
    ctx.fillText('EAT YOUR', x + 6, 66);
    ctx.fillText('GREENS!', x + 8, 80);
    circ(ctx, x + 30, 102, 10);
    fs(ctx, '#4caf50', 2);
  }
  circ(ctx, 400, 70, 22);
  fs(ctx, '#fff', 4, '#5d4037');
  ctx.strokeStyle = '#5d4037';
  ctx.lineWidth = 3;
  line(ctx, 400, 70, 400, 56); ctx.stroke();
  line(ctx, 400, 70, 410, 74); ctx.stroke();
  ctx.fillStyle = '#7fb8a6';
  ctx.fillRect(0, 180, w, h - 180);
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 2;
  for (let x = 0; x < w; x += 30) { line(ctx, x, 180, x, h); ctx.stroke(); }
}
function nearCafeteria(ctx, w, h) {
  for (const x of [80, 400, 720]) {
    rr(ctx, x, h - 70, 170, 14, 4);
    fs(ctx, '#a0522d', 2.5);
    rr(ctx, x + 12, h - 56, 10, 56, 2);
    fs(ctx, '#6d3a1a', 2);
    rr(ctx, x + 148, h - 56, 10, 56, 2);
    fs(ctx, '#6d3a1a', 2);
    rr(ctx, x + 30, h - 84, 40, 14, 3);
    fs(ctx, '#e98a2c', 2);
    circ(ctx, x + 50, h - 84, 7);
    fs(ctx, '#9ccc3c', 1.5);
    rr(ctx, x + 100, h - 84, 40, 14, 3);
    fs(ctx, '#e98a2c', 2);
    circ(ctx, x + 112, h - 85, 6);
    fs(ctx, '#f5e6c8', 1.5);
  }
  for (const x of [300, 620, 900]) {
    wrapDraw(w, x, (xx) => {
      rr(ctx, xx - 18, h - 60, 36, 60, 4);
      fs(ctx, '#7f8c8d', 2.5);
      rr(ctx, xx - 21, h - 66, 42, 9, 3);
      fs(ctx, '#95a5a6', 2.5);
      stinkLines(ctx, xx - 12, h - 72, 'rgba(110,140,40,0.8)', 3, 22);
    });
  }
}
function groundCafeteria(ctx, w, h) {
  const t = 32;
  for (let y = 0; y < h; y += t) {
    for (let x = 0; x < w; x += t) {
      ctx.fillStyle = ((x + y) / t) % 2 ? '#3d3a46' : '#ece6d8';
      ctx.fillRect(x, y, t, t);
    }
  }
  ctx.fillStyle = '#9c2f2f';
  ctx.fillRect(0, 0, w, 10);
  ctx.fillStyle = '#c94a4a';
  ctx.fillRect(0, 0, w, 3);
}
function platCafeteria(ctx, w, h) {
  rr(ctx, 1, 4, w - 2, h - 6, 5);
  fs(ctx, '#e98a2c', 2.5);
  rr(ctx, 6, 7, w / 2 - 9, h - 13, 3);
  fs(ctx, '#d4761c', 1.5);
  rr(ctx, w / 2 + 3, 7, w / 2 - 9, h - 13, 3);
  fs(ctx, '#d4761c', 1.5);
}

function skyStorm(ctx, w, h) {
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, '#0d160a');
  g.addColorStop(0.55, '#2b4318');
  g.addColorStop(1, '#6b8f2c');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  const r = rng(21);
  for (let i = 0; i < 9; i++) {
    const x = r() * w, y = 30 + r() * 160, s = 0.8 + r() * 0.9;
    blob(ctx, [[x, y, 30 * s], [x + 36 * s, y - 14 * s, 34 * s], [x + 72 * s, y, 28 * s]], `rgba(${20 + i * 4},${40 + i * 5},18,0.85)`, 0);
  }
  softBlob(ctx, 680, 140, 160, '210,255,120', 0.15);
}
function farStorm(ctx, w, h) {
  ctx.beginPath();
  ctx.moveTo(0, h);
  const r = rng(8);
  const pts = [];
  for (let x = 0; x <= w; x += 60) pts.push([x, 90 + r() * 90]);
  pts[pts.length - 1][1] = pts[0][1];
  for (const [x, y] of pts) ctx.lineTo(x, y);
  ctx.lineTo(w, h);
  ctx.closePath();
  fs(ctx, '#1b2912', 0);
  ctx.strokeStyle = 'rgba(170,230,80,0.45)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.stroke();
  ctx.shadowColor = '#eaff7a';
  ctx.shadowBlur = 12;
  ctx.strokeStyle = '#eaff9a';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(300, 0);
  ctx.lineTo(285, 40);
  ctx.lineTo(300, 44);
  ctx.lineTo(280, 95);
  ctx.stroke();
  ctx.shadowBlur = 0;
}
function nearStorm(ctx, w, h) {
  const r = rng(9);
  for (const x0 of [100, 420, 760]) {
    const x = x0 + r() * 50;
    wrapDraw(w, x, (xx) => {
      ctx.strokeStyle = '#121b0b';
      ctx.lineCap = 'round';
      ctx.lineWidth = 12;
      line(ctx, xx, h, xx + 6, h - 110); ctx.stroke();
      ctx.lineWidth = 6;
      line(ctx, xx + 4, h - 70, xx - 30, h - 120); ctx.stroke();
      line(ctx, xx + 6, h - 90, xx + 40, h - 140); ctx.stroke();
      ctx.lineWidth = 4;
      line(ctx, xx - 20, h - 104, xx - 34, h - 104); ctx.stroke();
      line(ctx, xx + 28, h - 122, xx + 44, h - 118); ctx.stroke();
    });
  }
  for (const x0 of [260, 600, 880]) {
    wrapDraw(w, x0, (xx) => blob(ctx, [[xx, h - 6, 22], [xx + 26, h - 2, 16]], '#22301a', 0));
  }
}
function groundStorm(ctx, w, h) {
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, '#3e3326');
  g.addColorStop(1, '#221b14');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = '#6a8f2a';
  ctx.fillRect(0, 0, w, 12);
  ctx.fillStyle = '#9bd13c';
  ctx.fillRect(0, 0, w, 3);
  ctx.fillStyle = 'rgba(160,230,70,0.35)';
  for (const [x, y, r] of [[20, 40, 2.5], [70, 66, 3], [104, 32, 2], [44, 96, 2.5], [96, 108, 2]]) {
    circ(ctx, x, y, r);
    ctx.fill();
  }
}
function platStorm(ctx, w, h) {
  rr(ctx, 1, 4, w - 2, h - 6, 4);
  fs(ctx, '#5b5f55', 2.5);
  ctx.fillStyle = '#6a8f2a';
  ctx.fillRect(3, 4, w - 6, 5);
  ctx.strokeStyle = '#43463e';
  ctx.lineWidth = 1.5;
  line(ctx, w / 2, 9, w / 2 - 4, h - 3); ctx.stroke();
}

function skySwamp(ctx, w, h) {
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, '#231a38');
  g.addColorStop(0.5, '#3b3f4a');
  g.addColorStop(0.8, '#55704a');
  g.addColorStop(1, '#88a35c');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  softBlob(ctx, 760, 110, 130, '240,240,190', 0.35);
  circ(ctx, 760, 110, 44);
  fs(ctx, '#f2efc6', 0);
  for (const [x, y, r] of [[748, 98, 8], [774, 124, 6], [770, 94, 4]]) {
    circ(ctx, x, y, r);
    fs(ctx, 'rgba(190,190,150,0.6)', 0);
  }
  const r = rng(31);
  for (let i = 0; i < 7; i++) {
    const x = r() * w, y = 60 + r() * 160;
    blob(ctx, [[x, y, 22], [x + 30, y - 8, 26], [x + 60, y, 20]], 'rgba(120,150,90,0.35)', 0);
  }
  for (let i = 0; i < 26; i++) {
    const x = r() * w, y = 200 + r() * 260;
    softBlob(ctx, x, y, 7, '230,255,120', 0.6);
    circ(ctx, x, y, 1.6);
    fs(ctx, '#f8ffb0', 0);
  }
}
function farSwamp(ctx, w, h) {
  const r = rng(13);
  for (const x0 of [70, 250, 430, 610, 800]) {
    const x = x0 + r() * 40;
    const s = 0.75 + r() * 0.3;
    wrapDraw(w, x, (xx) => {
      ctx.beginPath();
      ctx.moveTo(xx - 22 * s, h - 40);
      ctx.quadraticCurveTo(xx - 8 * s, h - 80, xx - 7 * s, h - 190 * s);
      ctx.lineTo(xx + 7 * s, h - 190 * s);
      ctx.quadraticCurveTo(xx + 8 * s, h - 80, xx + 22 * s, h - 40);
      ctx.closePath();
      fs(ctx, '#1e2b22', 0);
      blob(ctx, [[xx, h - 200 * s, 40 * s], [xx - 40 * s, h - 185 * s, 30 * s], [xx + 42 * s, h - 188 * s, 32 * s]], '#22352a', 0);
      ctx.strokeStyle = 'rgba(110,140,80,0.8)';
      ctx.lineWidth = 3;
      ctx.lineCap = 'round';
      for (let k = -3; k <= 3; k++) {
        const mx = xx + k * 12 * s;
        line(ctx, mx, h - 180 * s, mx + 2, h - 180 * s + (30 + ((k + 3) * 13) % 40) * s);
        ctx.stroke();
      }
    });
  }
  ctx.fillStyle = '#2d4034';
  ctx.fillRect(0, h - 44, w, 44);
  ctx.strokeStyle = 'rgba(180,220,160,0.25)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 18; i++) {
    const x = r() * w, y = h - 36 + r() * 30;
    line(ctx, x, y, x + 30 + r() * 30, y);
    ctx.stroke();
  }
}
function nearSwamp(ctx, w, h) {
  const r = rng(17);
  for (const x0 of [40, 200, 380, 520, 690, 860]) {
    const x = x0 + r() * 30;
    wrapDraw(w, x, (xx) => {
      ctx.beginPath();
      ctx.moveTo(xx - 4, h);
      ctx.quadraticCurveTo(xx - 26, h - 40, xx - 30, h - 70);
      ctx.quadraticCurveTo(xx - 12, h - 40, xx + 4, h);
      fs(ctx, '#4f8a33', 2);
      for (let k = 0; k < 4; k++) {
        const sx = xx + k * 9;
        const tx = sx + (k - 1.5) * 3;
        const top = h - 70 - ((k * 23) % 40);
        ctx.strokeStyle = '#3f6b2a';
        ctx.lineWidth = 4;
        ctx.lineCap = 'round';
        line(ctx, sx, h, tx, top);
        ctx.stroke();
        if (k % 2 === 0) {
          rr(ctx, tx - 5, top - 4, 10, 26, 5);
          fs(ctx, '#6b4423', 2);
        }
      }
    });
  }
  for (const x0 of [300, 760]) {
    wrapDraw(w, x0, (xx) => {
      rr(ctx, xx - 7, h - 34, 14, 34, 5);
      fs(ctx, '#efe6cf', 2.5);
      ctx.beginPath();
      ctx.ellipse(xx, h - 34, 30, 18, 0, Math.PI, 0);
      ctx.closePath();
      fs(ctx, '#b33a5a', 2.5);
      for (const [dx, dy, rad] of [[-12, -42, 4], [6, -46, 5], [16, -38, 3]]) {
        circ(ctx, xx + dx, h + dy, rad);
        fs(ctx, '#fff', 0);
      }
    });
  }
}
function groundSwamp(ctx, w, h) {
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, '#4b3a24');
  g.addColorStop(1, '#2a1f14');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  const r = rng(19);
  for (let i = 0; i < 8; i++) {
    const x = r() * w, y = 30 + r() * (h - 40), rad = 2 + r() * 4;
    wrapDraw(w, x, (xx) => {
      circ(ctx, xx, y, rad);
      fs(ctx, 'rgba(140,110,70,0.6)', 1.2, 'rgba(30,20,10,0.5)');
    });
  }
  ctx.fillStyle = '#5e8a2e';
  ctx.fillRect(0, 0, w, 12);
  for (let x = 0; x < w; x += 16) {
    ctx.beginPath();
    ctx.ellipse(x + 8, 12, 6, 4 + ((x / 16) % 3) * 2, 0, 0, Math.PI);
    ctx.fill();
  }
  ctx.fillStyle = '#86b84a';
  ctx.fillRect(0, 0, w, 4);
}
function platSwamp(ctx, w, h) {
  rr(ctx, 1, 5, w - 2, h - 7, 8);
  fs(ctx, '#7a5230', 2.5);
  ctx.strokeStyle = '#5a3a1e';
  ctx.lineWidth = 1.5;
  line(ctx, 8, 13, 28, 13); ctx.stroke();
  line(ctx, 34, 18, 56, 18); ctx.stroke();
  ctx.fillStyle = '#5e8a2e';
  ctx.fillRect(4, 4, w - 8, 4);
  for (const [x, rad] of [[14, 4], [44, 5]]) {
    circ(ctx, x, 6, rad);
    ctx.fill();
  }
}

function drawCarpet(ctx, w, h) {
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, '#ffffff');
  g.addColorStop(1, '#cfe9ff');
  const circles = [];
  for (let x = -20; x <= w + 20; x += 48) circles.push([x, 44 + Math.sin(x * 0.05) * 8, 40]);
  ctx.fillStyle = g;
  ctx.fillRect(0, 50, w, h - 50);
  blob(ctx, circles, g, 0);
}

// ---------- texture builders ----------
function canvasTex(scene, key, w, h, draw) {
  const t = scene.textures.createCanvas(key, w, h);
  const ctx = t.getContext();
  draw(ctx, w, h);
  t.refresh();
  return t;
}

function sheetTex(scene, key, fw, fh, frames) {
  const names = Object.keys(frames);
  const t = scene.textures.createCanvas(key, fw * names.length, fh);
  const ctx = t.getContext();
  names.forEach((name, i) => {
    ctx.save();
    ctx.translate(i * fw, 0);
    frames[name](ctx);
    ctx.restore();
    t.add(name, 0, i * fw, 0, fw, fh);
  });
  t.refresh();
  return t;
}

export const HERO_FRAMES = ['run0', 'run1', 'run2', 'run3', 'jump', 'fart', 'hurt', 'sit', 'idle'];

export function buildTextures(scene) {
  for (const s of SKINS) {
    const frames = {};
    for (let i = 0; i < 4; i++) frames[`run${i}`] = (c) => drawHero(c, s, 'run', i / 4);
    for (const p of ['jump', 'fart', 'hurt', 'sit', 'idle']) frames[p] = (c) => drawHero(c, s, p);
    sheetTex(scene, `hero_${s.id}`, 64, 96, frames);
  }
  sheetTex(scene, 'en_minion', 52, 50, { 0: (c) => drawMinion(c, 0), 1: (c) => drawMinion(c, 1) });
  sheetTex(scene, 'en_goat', 72, 60, { 0: (c) => drawGoat(c, 0), 1: (c) => drawGoat(c, 1) });
  sheetTex(scene, 'en_bully', 60, 84, { 0: (c) => drawBully(c, 0), 1: (c) => drawBully(c, 1) });
  sheetTex(scene, 'en_lunchlady', 64, 88, { 0: (c) => drawLunchLady(c, 0), 1: (c) => drawLunchLady(c, 1) });
  sheetTex(scene, 'en_skunklet', 60, 42, { 0: (c) => drawSkunklet(c, 0), 1: (c) => drawSkunklet(c, 1) });
  sheetTex(scene, 'flatulor', 300, 250, { 0: (c) => drawFlatulor(c, 0), 1: (c) => drawFlatulor(c, 1) });
  const skunkPoses = {};
  for (const pose of ['walk0', 'walk1', 'crouch', 'jump', 'tailup', 'hurt']) skunkPoses[pose] = (c) => drawSkunkzilla(c, pose);
  sheetTex(scene, 'skunkzilla', 280, 230, skunkPoses);
  sheetTex(scene, 'unicorn', 132, 92, { 0: (c) => drawUnicorn(c, 0), 1: (c) => drawUnicorn(c, 1) });
  for (const p of FARTIMALS) sheetTex(scene, `pal_${p.id}`, 60, 42, { 0: (c) => PAL_DRAW[p.id](c, 0), 1: (c) => PAL_DRAW[p.id](c, 1) });

  canvasTex(scene, 'bean', 24, 18, (c) => drawBean(c, 12, 9, 1, false));
  canvasTex(scene, 'bean_gold', 32, 24, (c) => drawBean(c, 16, 12, 1.3, true));
  canvasTex(scene, 'toilet', 100, 126, drawToilet);
  canvasTex(scene, 'goodcloud', 120, 76, drawGoodCloud);
  canvasTex(scene, 'stinkcloud', 120, 80, drawStinkCloud);
  canvasTex(scene, 'puff', 48, 36, (c) => {
    blob(c, [[15, 20, 10], [26, 14, 12], [35, 21, 9], [24, 24, 9]], '#f6efcf', 2, '#b9a66a');
    ell(c, 22, 13, 5, 2.5);
    fs(c, 'rgba(255,255,255,0.8)', 0);
  });
  canvasTex(scene, 'greenpuff', 48, 36, (c, w, h) => drawPuff(c, w, h, '150,200,60', 0.9));
  canvasTex(scene, 'sbd', 150, 110, (c) => {
    softBlob(c, 75, 64, 72, '150,200,60', 0.35);
    blob(c, [[44, 66, 25], [72, 52, 31], [104, 62, 25], [88, 78, 21], [58, 80, 19]], 'rgba(150,196,62,0.85)', 2.5, 'rgba(45,75,12,0.95)');
    c.fillStyle = 'rgba(90,120,30,0.5)';
    for (const [x, y, r] of [[48, 74, 5], [96, 70, 6], [70, 40, 4]]) {
      circ(c, x, y, r);
      c.fill();
    }
    // the cool sunglasses of Silent But Deadly
    rr(c, 54, 54, 18, 10, 3);
    fs(c, '#1d1820', 0);
    rr(c, 78, 54, 18, 10, 3);
    fs(c, '#1d1820', 0);
    c.strokeStyle = '#1d1820';
    c.lineWidth = 2;
    line(c, 70, 57, 80, 57);
    c.stroke();
    c.beginPath();
    c.moveTo(66, 74);
    c.quadraticCurveTo(75, 79, 84, 73);
    c.stroke();
    stinkLines(c, 58, 22, 'rgba(40,70,10,0.8)', 3, 16);
  });
  canvasTex(scene, 'fog', 240, 240, (c) => {
    const r = rng(4);
    for (let i = 0; i < 9; i++) softBlob(c, 50 + r() * 140, 50 + r() * 140, 60 + r() * 30, '150,190,70', 0.42);
  });
  canvasTex(scene, 'bubble', 30, 30, (c) => {
    circ(c, 15, 15, 12);
    const g = c.createRadialGradient(12, 11, 2, 15, 15, 13);
    g.addColorStop(0, 'rgba(255,220,250,0.3)');
    g.addColorStop(1, 'rgba(200,120,230,0.75)');
    fs(c, g, 2, '#9a46b0');
    c.beginPath();
    c.arc(15, 15, 8, 1.1 * Math.PI, 1.5 * Math.PI);
    c.strokeStyle = '#fff';
    c.lineWidth = 2.4;
    c.stroke();
  });
  canvasTex(scene, 'goo', 64, 16, (c) => {
    ell(c, 32, 9, 29, 5.5);
    fs(c, '#b6d84a', 2, '#5f7d14');
    ell(c, 24, 7.5, 8, 1.6);
    fs(c, 'rgba(255,255,255,0.6)', 0);
  });
  canvasTex(scene, 'slop', 24, 22, (c) => {
    blob(c, [[12, 12, 8], [7, 14, 5], [17, 14, 5], [12, 7, 5]], '#9ccc3c', 2, '#3e5a10');
    circ(c, 10, 9, 2);
    fs(c, 'rgba(255,255,255,0.7)', 0);
  });
  canvasTex(scene, 'burp', 50, 76, (c) => {
    c.lineCap = 'round';
    for (let i = 0; i < 3; i++) {
      c.beginPath();
      c.arc(46, 38, 12 + i * 11, 0.68 * Math.PI, 1.32 * Math.PI);
      c.strokeStyle = OUT;
      c.lineWidth = 8;
      c.stroke();
      c.strokeStyle = ['#ffe14d', '#ffc23d', '#ff9f1a'][i];
      c.lineWidth = 5;
      c.stroke();
    }
  });
  canvasTex(scene, 'stars', 52, 22, (c) => {
    for (const x of [10, 26, 42]) {
      star(c, x, 11, 8, 3.5);
      fs(c, '#ffe14d', 1.6);
    }
  });
  canvasTex(scene, 'dot', 12, 12, (c) => {
    circ(c, 6, 6, 5);
    fs(c, '#fff', 0);
  });
  canvasTex(scene, 'spark', 16, 16, (c) => sparkle(c, 8, 8, 8));
  canvasTex(scene, 'brownblob', 18, 18, (c) => {
    circ(c, 9, 9, 7);
    fs(c, '#7a4a1e', 1.5, '#3e2410');
    circ(c, 7, 7, 2);
    fs(c, 'rgba(255,255,255,0.45)', 0);
  });
  canvasTex(scene, 'note', 18, 22, (c) => {
    c.fillStyle = '#e8a400';
    c.font = 'bold 20px sans-serif';
    c.fillText('♪', 2, 18);
  });
  canvasTex(scene, 'carpet', 960, 220, drawCarpet);
  // Skunkzilla's attacks: a rolling mud shockwave and a lobbed ball of stink.
  canvasTex(scene, 'wave', 64, 44, (c) => {
    blob(c, [[12, 32, 10], [26, 24, 14], [40, 30, 11], [50, 36, 6]], '#7a5232', 2.5);
    c.fillStyle = '#6a8f2a';
    for (const [x, y, r] of [[20, 18, 4], [32, 14, 3], [42, 24, 3]]) {
      circ(c, x, y, r);
      c.fill();
    }
    c.strokeStyle = 'rgba(255,255,255,0.9)';
    c.lineWidth = 3;
    c.lineCap = 'round';
    for (const y of [12, 22]) {
      line(c, 52, y, 62, y);
      c.stroke();
    }
  });
  canvasTex(scene, 'gasball', 44, 36, (c) => {
    blob(c, [[14, 20, 10], [23, 13, 11], [32, 20, 10], [22, 24, 9]], '#a6cf45', 2, '#3e5a10');
    c.fillStyle = '#3e5a10';
    for (const x of [18, 27]) {
      circ(c, x, 18, 2);
      c.fill();
    }
  });

  const THEMES = {
    fields: [skyFields, farFields, nearFields, groundFields, platFields],
    cafeteria: [skyCafeteria, farCafeteria, nearCafeteria, groundCafeteria, platCafeteria],
    storm: [skyStorm, farStorm, nearStorm, groundStorm, platStorm],
    swamp: [skySwamp, farSwamp, nearSwamp, groundSwamp, platSwamp],
  };
  for (const [th, [sky, far, near, ground, plat]] of Object.entries(THEMES)) {
    canvasTex(scene, `sky_${th}`, 960, 540, sky);
    canvasTex(scene, `far_${th}`, 960, 260, far);
    canvasTex(scene, `near_${th}`, 960, 200, near);
    canvasTex(scene, `ground_${th}`, 128, 130, ground);
    canvasTex(scene, `plat_${th}`, 64, 24, plat);
  }
}

// Small images for the HTML menus (store, locker).
const portraitCache = new Map();
export function portrait(kind, id) {
  const key = `${kind}:${id}`;
  if (portraitCache.has(key)) return portraitCache.get(key);
  const c = document.createElement('canvas');
  const ctx = c.getContext('2d');
  if (kind === 'skin') {
    c.width = 128;
    c.height = 192;
    ctx.scale(2, 2);
    drawHero(ctx, SKINS.find((s) => s.id === id), 'idle');
  } else if (kind === 'pal') {
    c.width = 120;
    c.height = 84;
    ctx.scale(2, 2);
    PAL_DRAW[id](ctx, 0);
  }
  const url = c.toDataURL();
  portraitCache.set(key, url);
  return url;
}
