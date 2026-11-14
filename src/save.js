import { bus } from './bus.js';

const KEY = 'fartattack.save.v1';

const VERSION = 2;

function defaults() {
  return {
    v: VERSION,
    music: true,
    wallet: 0,
    seenPrelude: false,
    levelsUnlocked: 1,
    endlessUnlocked: false,
    best: {},
    foods: ['beans'],
    farts: ['tooter'],
    fartUses: {},
    selectedFart: 'tooter',
    gadgets: { nosepeg: 1, headphones: 1, goggles: 1 },
    fartimals: [],
    fartimal: null,
    skins: ['commander'],
    skin: 'commander',
    weapons: ['undies'],
    weapon: 'undies',
    muted: false,
    unicornRides: 0,
    runs: 0,
  };
}

function load() {
  const base = defaults();
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return base;
    const d = JSON.parse(raw);
    if (!d || typeof d !== 'object' || Array.isArray(d)) return base;
    // Keep only fields whose type matches the default, so a damaged save can't crash the menus.
    const out = { ...base };
    for (const [k, def] of Object.entries(base)) {
      const v = d[k];
      if (v === undefined) continue;
      if (Array.isArray(def)) {
        if (Array.isArray(v)) out[k] = v.filter((x) => typeof x === 'string');
      } else if (def !== null && typeof def === 'object') {
        if (v && typeof v === 'object' && !Array.isArray(v)) out[k] = { ...def, ...v };
      } else if (typeof def === 'number') {
        if (Number.isFinite(v)) out[k] = v;
      } else if (def === null) {
        if (v === null || typeof v === 'string') out[k] = v;
      } else if (typeof v === typeof def) out[k] = v;
    }
    for (const id of ['beans']) if (!out.foods.includes(id)) out.foods.push(id);
    if (!out.farts.includes('tooter')) out.farts.unshift('tooter');
    if (!out.skins.includes('commander')) out.skins.unshift('commander');
    if (!out.weapons.includes('undies')) out.weapons.unshift('undies');
    if (!out.skins.includes(out.skin)) out.skin = 'commander';
    if (!out.weapons.includes(out.weapon)) out.weapon = 'undies';
    if (out.fartimal && !out.fartimals.includes(out.fartimal)) out.fartimal = null;
    // v2 added Skunk Swamp as Level 3, so Stink Storm moved from Level 3 to Level 4.
    if (!(d.v >= 2)) {
      if (out.best['3'] != null) {
        out.best['4'] = out.best['3'];
        delete out.best['3'];
      }
      if (out.levelsUnlocked >= 3) out.levelsUnlocked = 4;
    }
    out.v = VERSION;
    return out;
  } catch {
    return base;
  }
}

let data = load();

function persist() {
  try {
    localStorage.setItem(KEY, JSON.stringify(data));
  } catch {
    // Private mode or storage full: progress lasts for this session only.
  }
}

export const Save = {
  get: () => data,
  update(fn) {
    fn(data);
    persist();
    bus.emit('save', data);
  },
  reset() {
    data = defaults();
    persist();
    bus.emit('save', data);
  },
};
