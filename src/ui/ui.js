// The HTML layer: splash, prelude, hub, level select, store, Fart Lab, Fartdex,
// pause, results and the in-game HUD. Talks to the Phaser game through `bus`.
import { bus } from '../bus.js';
import { Save } from '../save.js';
import { Sfx } from '../audio.js';
import { Music } from '../music.js';
import { portrait } from '../art.js';
import {
  NAMES, FARTS, FOODS, GADGETS, FARTIMALS, SKINS, WEAPONS, LEVELS, ENDLESS, PRELUDE, TUNING,
} from '../config.js';

const $ = (sel, el = document) => el.querySelector(sel);
const screen = $('#screen');
let game = null;
let mode = 'splash'; // splash | prelude | menu | playing | paused | results
let rerender = null;
let cleanupScreen = null;
let currentLevel = '1';
let storeTab = 'foods';
const lab = { slots: [null, null], msg: '', result: null, mixing: false };

// ---------- screen plumbing ----------
function setScreen(html, cls = '') {
  cleanupScreen?.();
  cleanupScreen = null;
  screen.className = cls;
  screen.innerHTML = html;
  screen.hidden = false;
  screen.scrollTop = 0;
}
function hideScreen() {
  cleanupScreen?.();
  cleanupScreen = null;
  screen.hidden = true;
  screen.innerHTML = '';
  rerender = null;
}
// Music plays only when sound is on and the Music toggle is on.
function syncMusic() {
  const s = Save.get();
  Music.setEnabled(!s.muted && s.music);
}
const musicLabel = (s) => (s.music ? '🎵 Music: ON' : '🎵 Music: OFF');
const walletHtml = () => `<div class="wallet" title="Your beans"><i class="bean"></i><b>${Save.get().wallet}</b></div>`;
const header = (title, back = 'hub') => `<header class="bar"><button class="back" data-act="${back}" aria-label="Back">◀</button><h2>${title}</h2>${walletHtml()}</header>`;

function toast(msg) {
  const box = $('#toasts');
  while (box.children.length >= 3) box.firstChild.remove();
  const t = document.createElement('div');
  t.className = 'toast';
  t.textContent = msg;
  box.appendChild(t);
  setTimeout(() => t.remove(), 2900);
}

function banner(title, sub = '') {
  const b = $('#banner');
  b.innerHTML = `<b></b><span></span>`;
  b.querySelector('b').textContent = title;
  b.querySelector('span').textContent = sub;
  b.classList.remove('show');
  void b.offsetWidth;
  b.classList.add('show');
}

// ---------- splash & prelude ----------
function showSplash() {
  mode = 'splash';
  rerender = null;
  // Starts on the first tap (browsers block sound until then). First-timers go straight
  // into the intro comic, which has no music.
  if (Save.get().seenPrelude) Music.play('menu');
  else Music.stop();
  setScreen(`
    <div class="splash">
      <img class="logo-img" src="assets/prelude/p6.jpg" alt="Fart Attack!">
      <button class="btn primary huge pulse" data-act="begin">💨 TAP TO START</button>
      <p class="tiny">Sound on for maximum toots 🔊</p>
    </div>`, 'sky');
}

function showPrelude() {
  mode = 'prelude';
  rerender = null;
  Music.stop();
  setScreen(`
    <div class="prelude">
      <div class="pframe"><img id="pimg" alt=""></div>
      <p id="pcap" class="pcap"></p>
      <div class="ptap">tap to continue</div>
      <button class="skip" data-act="skipPrelude">Skip ▶▶</button>
    </div>`, 'dark');
  const img = $('#pimg');
  const cap = $('#pcap');
  let i = 0;
  let typer = null;
  let auto = null;
  const clear = () => {
    clearInterval(typer);
    clearTimeout(auto);
    typer = null;
  };
  const next = () => {
    i++;
    show();
  };
  const finishTyping = (text) => {
    clear();
    cap.textContent = text;
    auto = setTimeout(next, 2600);
  };
  const show = () => {
    clear();
    if (i >= PRELUDE.length) {
      finishPrelude();
      return;
    }
    const p = PRELUDE[i];
    img.classList.remove('kb');
    img.src = `assets/prelude/${p.img}.jpg`;
    void img.offsetWidth;
    img.classList.add('kb');
    if (p.sfx === 'roar') {
      Sfx.play('rumble');
      Sfx.play('roar');
    } else Sfx.play(p.sfx);
    let n = 0;
    cap.textContent = '';
    typer = setInterval(() => {
      n++;
      cap.textContent = p.text.slice(0, n);
      if (n % 2 === 0) Sfx.play('type');
      if (n >= p.text.length) finishTyping(p.text);
    }, 32);
  };
  const root = $('.prelude');
  root.addEventListener('click', (e) => {
    if (e.target.closest('[data-act]')) return;
    if (typer) finishTyping(PRELUDE[i].text);
    else next();
  });
  cleanupScreen = clear;
  show();
}

function finishPrelude() {
  Save.update((s) => {
    s.seenPrelude = true;
  });
  setScreen(`
    <div class="reveal">
      <img class="logo-img big" src="assets/prelude/p6.jpg" alt="Fart Attack!">
      <button class="btn primary huge" data-act="hub">LET'S GO! 💨</button>
    </div>`, 'dark');
  Sfx.fart('thunder');
  setTimeout(() => Sfx.play('fanfare'), 500);
}

// ---------- hub ----------
function showHub() {
  mode = 'menu';
  rerender = showHub;
  Music.play('menu');
  const s = Save.get();
  setScreen(`
    <div class="panel hub">
      <div class="hub-top">${walletHtml()}
        <div class="icons">
          <button class="icon-btn ${s.music ? '' : 'off'}" data-act="music" aria-label="Music" title="${musicLabel(s)}">🎵</button>
          <button class="icon-btn" data-act="mute" aria-label="Sound">${s.muted ? '🔇' : '🔊'}</button>
          <button class="icon-btn" data-act="settings" aria-label="Settings">⚙️</button>
        </div>
      </div>
      <div class="hub-body">
        <div class="hub-art">
          <img class="logo-img" src="assets/prelude/p6.jpg" alt="Fart Attack!">
          <p class="hero-name">${NAMES.hero}, <em>${NAMES.heroTitle}</em></p>
        </div>
        <div class="hub-menu">
          <button class="btn primary huge" data-act="levels">▶ PLAY</button>
          <div class="tiles">
            <button class="tile" data-act="lab"><span class="te">🧪</span>Fart Lab</button>
            <button class="tile" data-act="dex"><span class="te">📖</span>Fartdex<small>${s.farts.length}/${FARTS.length}</small></button>
            <button class="tile" data-act="store"><span class="te">🛒</span>Store</button>
          </div>
          <button class="link" data-act="intro">🎬 Watch the intro again</button>
        </div>
      </div>
    </div>`);
}

// ---------- level select ----------
function loadoutHtml() {
  const s = Save.get();
  const f = FARTS.find((x) => x.id === s.selectedFart) || FARTS[0];
  const pal = FARTIMALS.find((x) => x.id === s.fartimal);
  const w = WEAPONS.find((x) => x.id === s.weapon);
  const g = GADGETS.map((x) => `${x.emoji}×${s.gadgets[x.id] || 0}`).join(' ');
  return `<div class="loadout">
      <span>Fart: <b>${f.emoji} ${f.name}</b></span>
      <span>Sidekick: <b>${pal ? `${pal.emoji} ${pal.name}` : 'none'}</b></span>
      <span>Gear: <b>${w.emoji} ${w.name}</b></span>
      <span>Gadgets: <b>${g}</b></span>
      <button class="link" data-act="store" data-arg="gadgets">Change in the Store ›</button>
    </div>`;
}

function showLevels() {
  mode = 'menu';
  rerender = showLevels;
  Music.play('menu');
  const s = Save.get();
  const card = (l, locked, lockMsg) => `
    <button class="level-card theme-${l.theme} ${locked ? 'locked' : ''}" data-act="${locked ? 'locked' : 'start'}" data-arg="${l.id}">
      <div class="lc-num">${l.num ? l.num : '∞'}</div>
      <div class="lc-body"><b>${l.name}</b><span>${l.blurb}</span>
        ${locked ? `<em>🔒 ${lockMsg}</em>` : `<em>Best: ${(s.best[l.id] || 0).toLocaleString()}</em>`}
      </div>
    </button>`;
  setScreen(`
    <div class="panel">${header('Choose a Level')}
      <div class="levels">
        ${LEVELS.map((l) => card(l, l.num > s.levelsUnlocked, `Beat Level ${l.num - 1} to unlock`)).join('')}
        ${card(ENDLESS, !s.endlessUnlocked, 'Beat Level 1 to unlock')}
      </div>
      ${loadoutHtml()}
    </div>`);
}

// ---------- store ----------
function priceBtn(price, arg, extraBlock = false) {
  const s = Save.get();
  const cant = s.wallet < price || extraBlock;
  return `<button class="btn buy ${cant ? 'cant' : ''}" data-act="buy" data-arg="${arg}"><i class="bean"></i>${price}</button>`;
}
function equipBtn(kind, id, equipped) {
  return equipped
    ? `<button class="btn equipped" data-act="equip" data-arg="${kind}:${id}">✓ ${kind === 'pal' ? 'With you' : 'Equipped'}</button>`
    : `<button class="btn" data-act="equip" data-arg="${kind}:${id}">${kind === 'pal' ? 'Take along' : 'Equip'}</button>`;
}
function itemHtml(icon, name, desc, action, extra = '') {
  return `<div class="item"><div class="icon">${icon}</div><div class="info"><b>${name}</b><p>${desc}</p>${extra}</div><div class="act">${action}</div></div>`;
}

function showStore(tab = storeTab) {
  mode = 'menu';
  Music.play('menu');
  storeTab = tab;
  rerender = () => showStore(storeTab);
  const s = Save.get();
  const tabs = [['foods', '🍛 Foods'], ['gadgets', '🎧 Gadgets'], ['fartimals', '🦨 Fartimals'], ['skins', '🧑‍🚀 Skins'], ['weapons', '🎺 Gear']];
  let items = '';
  if (tab === 'foods') {
    items = FOODS.map((f) => itemHtml(f.emoji, f.name, f.desc,
      s.foods.includes(f.id) ? '<span class="owned">✓ Owned</span>' : priceBtn(f.price, `food:${f.id}`))).join('');
  } else if (tab === 'gadgets') {
    items = GADGETS.map((g) => {
      const n = s.gadgets[g.id] || 0;
      return itemHtml(g.emoji, g.name, g.desc, priceBtn(g.price, `gadget:${g.id}`, n >= TUNING.maxGadgets),
        `<p class="count">You have <b>${n}</b> / ${TUNING.maxGadgets}. Used up automatically when needed.</p>`);
    }).join('');
  } else if (tab === 'fartimals') {
    items = FARTIMALS.map((p) => {
      const owned = s.fartimals.includes(p.id);
      let act;
      if (owned) act = equipBtn('pal', p.id, s.fartimal === p.id);
      else if (p.price == null) act = `<span class="locked-note">🔒 ${p.unlock}</span>`;
      else act = priceBtn(p.price, `pal:${p.id}`);
      return itemHtml(`<img src="${portrait('pal', p.id)}" alt="">`, p.name, p.perk, act);
    }).join('');
  } else if (tab === 'skins') {
    items = SKINS.map((k) => {
      const owned = s.skins.includes(k.id);
      return itemHtml(`<img class="tall" src="${portrait('skin', k.id)}" alt="">`, k.name, k.desc,
        owned ? equipBtn('skin', k.id, s.skin === k.id) : priceBtn(k.price, `skin:${k.id}`));
    }).join('');
  } else if (tab === 'weapons') {
    items = WEAPONS.map((w) => {
      const owned = s.weapons.includes(w.id);
      return itemHtml(w.emoji, w.name, w.desc, owned ? equipBtn('weapon', w.id, s.weapon === w.id) : priceBtn(w.price, `weapon:${w.id}`));
    }).join('');
  }
  setScreen(`
    <div class="panel">${header('Store')}
      <nav class="tabs">${tabs.map(([id, l]) => `<button class="tab ${id === tab ? 'on' : ''}" data-act="storeTab" data-arg="${id}">${l}</button>`).join('')}</nav>
      <div class="items">${items}</div>
      <p class="hint">Beans are ammo <i>and</i> money. Beans you don't fart away are saved when the level ends.</p>
    </div>`);
}

const CATALOG = {
  food: FOODS, gadget: GADGETS, pal: FARTIMALS, skin: SKINS, weapon: WEAPONS,
};

function buy(arg) {
  const [kind, id] = arg.split(':');
  const item = CATALOG[kind]?.find((x) => x.id === id);
  if (!item || item.price == null) return;
  const s = Save.get();
  const owned = (kind === 'food' && s.foods.includes(id)) || (kind === 'pal' && s.fartimals.includes(id))
    || (kind === 'skin' && s.skins.includes(id)) || (kind === 'weapon' && s.weapons.includes(id));
  if (owned) return;
  if (kind === 'gadget' && (s.gadgets[id] || 0) >= TUNING.maxGadgets) {
    Sfx.play('nope');
    toast(`Your pockets are full! (max ${TUNING.maxGadgets})`);
    return;
  }
  if (s.wallet < item.price) {
    Sfx.play('nope');
    toast(`You need ${item.price - s.wallet} more beans. Go play!`);
    return;
  }
  Save.update((d) => {
    d.wallet -= item.price;
    if (kind === 'food') d.foods.push(id);
    else if (kind === 'gadget') d.gadgets[id] = (d.gadgets[id] || 0) + 1;
    else if (kind === 'pal') { d.fartimals.push(id); d.fartimal = id; }
    else if (kind === 'skin') { d.skins.push(id); d.skin = id; }
    else if (kind === 'weapon') { d.weapons.push(id); d.weapon = id; }
  });
  Sfx.play('buy');
  toast(kind === 'food' ? `Bought ${item.name}! Mix it in the Fart Lab 🧪` : `Got ${item.name}!`);
  showStore(storeTab);
}

function equip(arg) {
  const [kind, id] = arg.split(':');
  Save.update((d) => {
    if (kind === 'pal') d.fartimal = d.fartimal === id ? null : id;
    else if (kind === 'skin' && d.skins.includes(id)) d.skin = id;
    else if (kind === 'weapon' && d.weapons.includes(id)) d.weapon = id;
  });
  Sfx.play('click');
  showStore(storeTab);
}

// ---------- fart lab ----------
const FAIL_MSGS = [
  'Pfft. That just made a burp.',
  'Your tummy gurgles... but nothing happens.',
  "That's not a fart. That's just lunch.",
  'Squeak! Too weak to count. Try another combo!',
  'Hmm. Smells like... disappointment.',
];

function showLab() {
  mode = 'menu';
  Music.play('menu');
  rerender = showLab;
  const s = Save.get();
  const owned = FOODS.filter((f) => s.foods.includes(f.id));
  const lock = lab.mixing ? 'disabled' : '';
  const slot = (i) => {
    const f = FOODS.find((x) => x.id === lab.slots[i]);
    return `<button class="slot ${f ? 'filled' : ''}" data-act="labClear" data-arg="${i}" ${lock}>${
      f ? `<span class="se">${f.emoji}</span><small>${f.name}</small>` : '<span class="se q">?</span><small>Pick a food</small>'}</button>`;
  };
  const r = lab.result;
  const res = `<div class="slot result ${r ? r.cls : ''}"><span class="se">${r ? r.emoji : '💨'}</span><small>${r ? r.label : '???'}</small></div>`;
  setScreen(`
    <div class="panel lab">${header('Fart Lab')}
      <p class="sub">Pick two foods and mix them to discover new farts!</p>
      <div class="mixer ${lab.mixing ? 'mixing' : ''}">${slot(0)}<span class="op">+</span>${slot(1)}<span class="op">=</span>${res}</div>
      <div class="center"><button class="btn primary big" data-act="mix" ${lab.slots[0] && lab.slots[1] && !lab.mixing ? '' : 'disabled'}>🧪 MIX IT!</button></div>
      <p class="lab-msg ${r ? r.cls : ''}">${lab.msg}</p>
      <h3>Your foods</h3>
      <div class="foods">${owned.map((f) => `<button class="food ${lab.slots.includes(f.id) ? 'on' : ''}" data-act="labPick" data-arg="${f.id}" ${lock}><span>${f.emoji}</span>${f.name}</button>`).join('')}</div>
      ${owned.length < FOODS.length ? '<button class="link" data-act="store" data-arg="foods">🛒 Buy more foods in the Store ›</button>' : ''}
      <p class="hint">Stuck? The Fartdex has a hint for every fart you haven't found yet.</p>
    </div>`);
}

function labPick(id) {
  if (lab.mixing) return;
  const i = lab.slots.indexOf(id);
  if (i >= 0) lab.slots[i] = null;
  else if (!lab.slots[0]) lab.slots[0] = id;
  else if (!lab.slots[1]) lab.slots[1] = id;
  else lab.slots[1] = id;
  lab.result = null;
  lab.msg = '';
  Sfx.play('click');
  showLab();
}

function mix() {
  const [a, b] = lab.slots;
  if (!a || !b || lab.mixing) return;
  lab.mixing = true;
  lab.result = null;
  lab.msg = 'Blending... gurgling... rumbling...';
  Sfx.play('rumble');
  showLab();
  setTimeout(() => {
    lab.mixing = false;
    if (lab.slots[0] !== a || lab.slots[1] !== b) return;
    const key = [a, b].sort().join('+');
    const fart = FARTS.find((f) => f.recipe && [...f.recipe].sort().join('+') === key);
    const s = Save.get();
    if (!fart) {
      lab.result = { emoji: '😶', label: 'Nothing!', cls: 'fail' };
      lab.msg = FAIL_MSGS[Math.floor(Math.random() * FAIL_MSGS.length)];
      Sfx.fart('empty');
    } else if (fart.requiresAll && FARTS.some((f) => f.id !== fart.id && !s.farts.includes(f.id))) {
      lab.result = { emoji: '🌋', label: 'Too powerful!', cls: 'fail' };
      lab.msg = 'Your tummy rumbles like a volcano... You need to discover the other 5 farts first!';
      Sfx.play('roar');
    } else if (s.farts.includes(fart.id)) {
      lab.result = { emoji: fart.emoji, label: fart.name, cls: 'known' };
      lab.msg = `You already know ${fart.name}. Try a new combo!`;
      Sfx.fart(fart.id === 'mega' ? 'thunder' : fart.id);
    } else {
      Save.update((d) => {
        d.farts.push(fart.id);
        d.selectedFart = fart.id;
      });
      lab.result = { emoji: fart.emoji, label: fart.name, cls: 'new' };
      lab.msg = `NEW FART DISCOVERED: ${fart.name}! It's in your Fartdex and ready for your next run.`;
      Sfx.play('magic');
      setTimeout(() => Sfx.fart(fart.id === 'mega' ? 'thunder' : fart.id), 450);
    }
    if (mode === 'menu' && rerender === showLab) showLab();
  }, 900);
}

// ---------- fartdex ----------
function powerBar(p, over = false) {
  const segs = [1, 2, 3, 4, 5].map((i) => `<i class="${i <= p ? 'on' : ''}"></i>`).join('');
  return `<span class="pw">${segs}${over ? `<i class="${p > 5 ? 'on' : ''} over"></i>` : ''}</span>`;
}

function showDex() {
  mode = 'menu';
  Music.play('menu');
  rerender = showDex;
  const s = Save.get();
  const cards = FARTS.map((f) => {
    if (!s.farts.includes(f.id)) {
      return `<div class="dex-card unknown"><div class="dex-emoji">❓</div><h3>???</h3>
        <div class="power">${powerBar(0, f.power > 5)}</div><p class="hint">💡 ${f.hint}</p></div>`;
    }
    const origin = f.recipe ? f.recipe.map((id) => {
      const fd = FOODS.find((x) => x.id === id);
      return `${fd.emoji} ${fd.name}`;
    }).join(' + ') : f.origin;
    return `<div class="dex-card"><div class="dex-emoji">${f.emoji}</div><h3>${f.name}</h3>
      <div class="style">${f.style}</div>
      <div class="power">${powerBar(f.power, f.power > 5)}<b>${f.power}/5</b></div>
      <p>${f.desc}</p>
      <dl><dt>Food origin</dt><dd>${origin}</dd><dt>Effect</dt><dd>${f.effect}</dd>
      <dt>Bean cost</dt><dd>${f.cost}</dd><dt>Times used</dt><dd>${s.fartUses[f.id] || 0}</dd></dl></div>`;
  }).join('');
  setScreen(`<div class="panel">${header(`Fartdex <small>${s.farts.length}/${FARTS.length}</small>`)}<div class="dex">${cards}</div></div>`);
}

// ---------- settings ----------
function showSettings(confirmReset = false) {
  mode = 'menu';
  Music.play('menu');
  rerender = () => showSettings(false);
  const s = Save.get();
  setScreen(`
    <div class="panel">${header('Settings')}
      <div class="settings">
        <button class="btn" data-act="mute">${s.muted ? '🔇 Sound: OFF' : '🔊 Sound: ON'}</button>
        <button class="btn" data-act="music">${musicLabel(s)}</button>
        <button class="btn danger" data-act="reset" data-arg="${confirmReset ? 'yes' : ''}">${confirmReset ? '⚠️ Tap again to ERASE everything' : '🗑️ Reset all progress'}</button>
      </div>
      <div class="howto">
        <h3>How to play</h3>
        <ul>
          <li><b>Jump:</b> the JUMP button, SPACE or ↑. Tap again in mid-air to <b>fart-boost</b> higher.</li>
          <li><b>Fart:</b> automatic whenever an enemy is ahead. The FART button, X or ENTER fires one yourself.</li>
          <li><b>Switch farts:</b> tap the fart icons, or press Q / E / 1-6.</li>
          <li>Land on enemies to <b>stomp</b> them.</li>
          <li>Happy clouds give points. Stinky green clouds steal beans.</li>
          <li>Beans are ammo <i>and</i> money. Save some for the Store!</li>
          <li>Reach the <b>Golden Throne</b> 🚽 to finish a level.</li>
        </ul>
      </div>
      <p class="tiny">Every sound and song in this game is synthesized live. Yes, even the farts.</p>
    </div>`);
}

// ---------- game flow ----------
function startLevel(id) {
  currentLevel = id;
  hideScreen();
  clearOverlays();
  mode = 'playing';
  document.body.classList.add('playing');
  $('#hud').hidden = false;
  hudCache.farts = null;
  Music.duck(false);
  game.scene.stop('Menu');
  game.scene.stop('Game');
  game.scene.start('Game', { levelId: id });
}

function releaseInputs() {
  bus.emit('input', 'jump', false);
  bus.emit('input', 'fart', false);
  document.querySelectorAll('.pad.down').forEach((el) => el.classList.remove('down'));
}

let pausedAt = 0;
function pauseGame() {
  if (mode !== 'playing') return;
  pausedAt = performance.now();
  releaseInputs();
  game.scene.pause('Game');
  Music.duck(true);
  mode = 'paused';
  showPause();
}

function showPause() {
  rerender = showPause;
  const s = Save.get();
  setScreen(`
    <div class="panel pause">
      <h2>Paused</h2>
      <button class="btn primary big" data-act="resume">▶ Resume</button>
      <button class="btn" data-act="restart">↻ Restart level</button>
      <button class="btn" data-act="mute">${s.muted ? '🔇 Sound: OFF' : '🔊 Sound: ON'}</button>
      <button class="btn" data-act="music">${musicLabel(s)}</button>
      <button class="btn" data-act="quit">🏠 Quit to menu</button>
    </div>`, 'dim');
}

function resume() {
  if (mode !== 'paused') return;
  hideScreen();
  mode = 'playing';
  Music.duck(false);
  game.scene.resume('Game');
}

function quitToHub(then = showHub) {
  releaseInputs();
  Music.duck(false);
  clearOverlays();
  $('#hud').hidden = true;
  document.body.classList.remove('playing');
  game.scene.stop('Game');
  if (!game.scene.isActive('Menu')) game.scene.start('Menu');
  then();
}

function showResults(r) {
  mode = 'results';
  rerender = null;
  // Let the victory or sad jingle finish, then bring the menu tune back.
  setTimeout(() => {
    if (mode === 'results') Music.play('menu');
  }, 2600);
  const title = r.endless ? 'Out of gas!' : r.won ? (r.finalLevel ? 'YOU SAVED THE WORLD!' : 'LEVEL COMPLETE!') : 'Out of gas!';
  const sub = r.endless ? `You tooted ${r.distance.toLocaleString()} m!`
    : r.won ? (r.finalLevel ? `${NAMES.villain} is defeated and the Golden Throne is yours! 🚽👑` : 'You reached the Golden Throne! 🚽👑')
      : 'The stink got you this time. You keep half your beans.';
  const unlocks = [
    r.unlockedNext ? `🔓 Level ${r.num + 1} unlocked!` : '',
    r.unlockedEndless ? '🔓 Endless Toot unlocked!' : '',
  ].filter(Boolean);
  const nextLevel = r.won && LEVELS.find((l) => l.num === r.num + 1);
  setScreen(`
    <div class="panel results ${r.won ? 'won' : 'lost'}">
      <h2>${title}</h2>
      <p class="sub">${sub}</p>
      <div class="stats">
        <div><span>Score</span><b>${r.score.toLocaleString()}</b>${r.newBest ? '<em>NEW BEST!</em>' : `<small>Best ${r.best.toLocaleString()}</small>`}</div>
        <div><span>Beans saved</span><b><i class="bean"></i> +<span id="bank">0</span></b></div>
        <div><span>Enemies blasted</span><b>${r.kills}</b></div>
        ${r.endless ? `<div><span>Distance</span><b>${r.distance.toLocaleString()} m</b></div>` : `<div><span>Hearts left</span><b>${r.hearts > 5 ? `❤️×${r.hearts}` : '❤️'.repeat(Math.max(0, r.hearts)) || '0'}</b></div>`}
      </div>
      ${unlocks.map((u) => `<p class="unlock">${u}</p>`).join('')}
      <div class="row">
        ${nextLevel ? `<button class="btn primary big" data-act="start" data-arg="${nextLevel.id}">Next level ▶</button>` : ''}
        <button class="btn ${nextLevel ? '' : 'primary big'}" data-act="start" data-arg="${r.levelId}">↻ Play again</button>
        <button class="btn" data-act="toStore">🛒 Store</button>
        <button class="btn" data-act="quit">🏠 Menu</button>
      </div>
    </div>`, 'dim');
  const el = $('#bank');
  const target = r.banked;
  const t0 = performance.now();
  const dur = Math.min(1400, 300 + target * 12);
  let lastTick = 0;
  const step = (t) => {
    if (!el.isConnected) return;
    const k = Math.min(1, (t - t0) / dur);
    const v = Math.round(target * k);
    el.textContent = v;
    if (v !== lastTick && v % 3 === 0) Sfx.play('bean', (v / 3) % 12);
    lastTick = v;
    if (k < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

// ---------- HUD ----------
const hudCache = { hearts: null, beans: null, score: null, farts: null, fartIdx: null, gadgets: null, mode: null };

function updateHud(st) {
  const hearts = st.hearts > st.maxHearts
    ? `❤️×${st.hearts}`
    : `${'❤️'.repeat(Math.max(0, st.hearts))}${'🤍'.repeat(Math.max(0, st.maxHearts - st.hearts))}${st.shield ? '🐕' : ''}`;
  if (hearts !== hudCache.hearts) $('#hearts').textContent = hudCache.hearts = hearts;
  if (st.beans !== hudCache.beans) {
    const el = $('#hud-beans');
    el.textContent = hudCache.beans = st.beans;
    el.parentElement.classList.remove('bump');
    void el.offsetWidth;
    el.parentElement.classList.add('bump');
  }
  if (st.score !== hudCache.score) $('#hud-score').textContent = (hudCache.score = st.score).toLocaleString();
  const endlessMode = st.endless ? 'endless' : 'level';
  if (endlessMode !== hudCache.mode) {
    hudCache.mode = endlessMode;
    $('#progress').hidden = st.endless;
    $('#distance').hidden = !st.endless;
  }
  if (st.endless) $('#distance').textContent = `${st.distance.toLocaleString()} m`;
  else $('#progress-fill').style.width = `${(st.progress * 100).toFixed(1)}%`;

  const sig = st.farts.map((f) => `${f.id}:${f.cost}`).join(',');
  if (sig !== hudCache.farts) {
    hudCache.farts = sig;
    hudCache.fartIdx = null;
    $('#ammo').innerHTML = st.farts.map((f, i) => `<button class="chip" data-idx="${i}" title="${f.name} (${i + 1})"><span>${f.emoji}</span><small>${f.cost}</small></button>`).join('');
  }
  const chips = $('#ammo').children;
  for (let i = 0; i < chips.length; i++) {
    chips[i].classList.toggle('on', i === st.fartIdx);
    chips[i].classList.toggle('cant', st.beans < st.farts[i].cost);
  }
  if (st.fartIdx !== hudCache.fartIdx) {
    hudCache.fartIdx = st.fartIdx;
    const f = st.farts[st.fartIdx];
    $('#fart-emoji').textContent = f.emoji;
    $('#fart-label').textContent = f.cost === 1 ? 'FART' : `FART · ${f.cost}`;
  }
  const g = GADGETS.map((x) => `<span class="${st.gadgets[x.id] ? '' : 'none'}" title="${x.name}">${x.emoji}${st.gadgets[x.id] || 0}</span>`).join('');
  if (g !== hudCache.gadgets) $('#hud-gadgets').innerHTML = hudCache.gadgets = g;
}

let hudJumpPointer = null;
function bindHud() {
  const hold = (el, action) => {
    el.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      Sfx.unlock();
      el.classList.add('down');
      try {
        el.setPointerCapture(e.pointerId);
      } catch {
        // not supported: release still arrives via pointerup
      }
      bus.emit('input', action, true);
    });
    const up = () => {
      if (!el.classList.contains('down')) return;
      el.classList.remove('down');
      bus.emit('input', action, false);
    };
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
    el.addEventListener('lostpointercapture', up);
  };
  hold($('#btn-jump'), 'jump');
  hold($('#btn-fart'), 'fart');
  const hud = $('#hud');
  hud.addEventListener('pointerdown', (e) => {
    if (mode !== 'playing') return;
    const chip = e.target.closest('.chip');
    if (chip) {
      e.preventDefault();
      bus.emit('input', 'select', true, Number(chip.dataset.idx));
      return;
    }
    if (e.target.closest('button')) return;
    hudJumpPointer = e.pointerId;
    bus.emit('input', 'jump', true);
  });
  const releaseHudJump = (e) => {
    if (hudJumpPointer === null || e.pointerId !== hudJumpPointer) return;
    hudJumpPointer = null;
    bus.emit('input', 'jump', false);
  };
  window.addEventListener('pointerup', releaseHudJump);
  window.addEventListener('pointercancel', releaseHudJump);
  $('#btn-pause').addEventListener('click', () => pauseGame());
  hud.addEventListener('contextmenu', (e) => e.preventDefault());
}

let fogTimer = null;
function clearOverlays() {
  clearTimeout(fogTimer);
  $('#fog').classList.remove('on');
  $('#splats').innerHTML = '';
  $('#toasts').innerHTML = '';
  $('#banner').classList.remove('show');
  $('#bossbar').hidden = true;
}

function splat() {
  const box = $('#splats');
  for (let i = 0; i < 7; i++) {
    const d = document.createElement('div');
    d.className = 'splat';
    const size = 40 + Math.random() * 80;
    d.style.width = `${size}px`;
    d.style.height = `${size * (0.75 + Math.random() * 0.3)}px`;
    d.style.left = `${5 + Math.random() * 85}%`;
    d.style.top = `${8 + Math.random() * 70}%`;
    d.style.animationDelay = `${Math.random() * 0.15}s`;
    box.appendChild(d);
    setTimeout(() => d.remove(), 3600);
  }
}

// ---------- actions ----------
const actions = {
  begin: () => {
    Sfx.unlock();
    Sfx.fart('tooter');
    if (Save.get().seenPrelude) showHub();
    else showPrelude();
  },
  skipPrelude: () => finishPrelude(),
  intro: () => showPrelude(),
  hub: () => (mode === 'results' || mode === 'paused' ? quitToHub() : showHub()),
  levels: () => showLevels(),
  start: (id) => startLevel(id),
  locked: () => {
    Sfx.play('nope');
    toast('Locked! Beat the level before it first.');
  },
  lab: () => showLab(),
  dex: () => showDex(),
  store: (tab) => showStore(tab || storeTab),
  storeTab: (tab) => showStore(tab),
  toStore: () => quitToHub(() => showStore('foods')),
  buy: (arg) => buy(arg),
  equip: (arg) => equip(arg),
  labPick: (id) => labPick(id),
  labClear: (i) => {
    if (lab.mixing) return;
    lab.slots[Number(i)] = null;
    lab.result = null;
    lab.msg = '';
    showLab();
  },
  mix: () => mix(),
  settings: () => showSettings(),
  mute: () => {
    Save.update((s) => {
      s.muted = !s.muted;
    });
    Sfx.setMuted(Save.get().muted);
    syncMusic();
    rerender?.();
  },
  music: () => {
    Save.update((s) => {
      s.music = !s.music;
    });
    syncMusic();
    rerender?.();
  },
  reset: (arg) => {
    if (arg !== 'yes') {
      showSettings(true);
      return;
    }
    Save.reset();
    Sfx.setMuted(false);
    syncMusic();
    lab.slots = [null, null];
    lab.result = null;
    lab.msg = '';
    toast('Progress erased. Fresh beans!');
    showHub();
  },
  resume: () => resume(),
  restart: () => startLevel(currentLevel),
  quit: () => quitToHub(),
};

// ---------- init ----------
export function initUI(g) {
  game = g;
  Sfx.setMuted(Save.get().muted);
  syncMusic();
  const fine = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  document.body.classList.toggle('desktop', fine);

  window.addEventListener('pointerdown', () => Sfx.unlock(), { capture: true });
  // Resume on key *release*: resuming on keydown let Phaser see the same press and pause again.
  let resumeArmed = false;
  const isPauseKey = (e) => e.key === 'Escape' || e.key === 'p' || e.key === 'P';
  window.addEventListener('keydown', (e) => {
    Sfx.unlock();
    // Phaser handles the same keydown first (synchronously), so ignore the press that paused us.
    if (mode === 'paused' && isPauseKey(e) && e.timeStamp > pausedAt) resumeArmed = true;
    else if (mode === 'splash' && (e.key === 'Enter' || e.key === ' ')) actions.begin();
  });
  window.addEventListener('keyup', (e) => {
    if (mode === 'paused' && isPauseKey(e) && resumeArmed) resume();
    resumeArmed = false;
  });

  screen.addEventListener('click', (e) => {
    const el = e.target.closest('[data-act]');
    if (!el || !screen.contains(el)) return;
    const fn = actions[el.dataset.act];
    if (!fn) return;
    if (!['buy', 'labPick', 'mute', 'begin', 'locked', 'mix'].includes(el.dataset.act)) Sfx.play('click');
    fn(el.dataset.arg);
  });

  bindHud();
  const portrait = window.matchMedia('(orientation: portrait) and (pointer: coarse)');
  const pauseIfPortrait = () => {
    if (portrait.matches && mode === 'playing') pauseGame();
  };
  portrait.addEventListener?.('change', pauseIfPortrait);
  bus.on('hud', (st) => {
    updateHud(st);
    pauseIfPortrait();
  });
  bus.on('toast', toast);
  bus.on('banner', banner);
  bus.on('requestPause', pauseGame);
  bus.on('splat', splat);
  bus.on('fog', (ms) => {
    clearTimeout(fogTimer);
    $('#fog').classList.add('on');
    fogTimer = setTimeout(() => $('#fog').classList.remove('on'), ms);
  });
  bus.on('boss', (b) => {
    const bar = $('#bossbar');
    if (!b) {
      bar.hidden = true;
      $('#progress').hidden = false;
      return;
    }
    bar.hidden = false;
    $('#progress').hidden = true;
    $('#boss-name').textContent = b.name;
    $('#boss-fill').style.width = `${(100 * b.hp) / b.max}%`;
  });
  bus.on('levelEnd', (r) => {
    releaseInputs();
    $('#hud').hidden = true;
    document.body.classList.remove('playing');
    clearOverlays();
    showResults(r);
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && mode === 'playing' && !window.FA?.noAutoPause) pauseGame();
  });

  showSplash();
}
