// All game content and tuning lives here. Change names, prices, recipes and level
// settings in this one file.

export const NAMES = {
  game: 'Fart Attack!',
  hero: 'Sir Mason',
  heroTitle: 'Commander in Cheeks',
  villain: 'Lord Flatulor',
  skunkBoss: 'Skunkzilla',
};

export const GAME_W = 960;
export const GAME_H = 540;
export const GROUND_Y = 450; // top surface of the ground

export const TUNING = {
  gravity: 1800,
  jumpV: 720,
  boostV: 640,
  coyoteMs: 110,
  bufferMs: 140,
  startBeans: 5,
  hearts: 3,
  invulnMs: 1500,
  stunMs: 900,
  magnet: 60,
  magnetClover: 200,
  stinkyLoss: 5,
  failBankRatio: 0.5,
  winBonus: 25,
  maxGadgets: 5,
  unicornChance: 0.08,
  unicornChanceBoost: 0.25,
  rideMs: 8000,
  heroX: 250, // where Mason sits on screen
  autoFire: true, // farts fire by themselves whenever an enemy or boss is ahead
  autoFireRange: 520, // how far ahead (px) an enemy must be for auto-fire to start
  flatEnemyChance: 0.4, // chance a plain stretch of ground also has one enemy
};

// Fart ammo, from the concept sheet. cost = beans per shot.
export const FARTS = [
  {
    id: 'tooter', name: "Lil' Tooter", emoji: '💨', style: 'Short + Loud', power: 1, cost: 1, cooldown: 230,
    desc: 'Baby blast. Great for quick bursts.',
    effect: 'Fast little puff. 1 damage.',
    recipe: null, origin: 'One baked bean (you start with this one)',
  },
  {
    id: 'bubbler', name: 'Bubbler', emoji: '🫧', style: 'Wet + Wiggly', power: 2, cost: 2, cooldown: 420,
    desc: 'Slippery and slippery. Leaves a goo trail.',
    effect: 'Bouncing bubble, 2 damage. Goo puddles slow enemies down.',
    recipe: ['milkshake', 'beans'], hint: 'Something thick and creamy... plus the classic.',
  },
  {
    id: 'thunder', name: 'Thunderclap', emoji: '🔊', style: 'Long + Loud', power: 3, cost: 3, cooldown: 750,
    desc: 'Crowd-clearing volume. Echoes off walls.',
    effect: 'Shockwave hits everything ahead for 3 damage and knocks them back.',
    recipe: ['cabbage', 'broccoli'], hint: 'Two green veggies grown-ups love.',
  },
  {
    id: 'sbd', name: 'SBD (Silent But Deadly)', emoji: '🕶️', style: 'Silent + Green Gas', power: 4, cost: 4, cooldown: 850,
    desc: 'Silent launch, cloud of doom. Slow motion cloud lingers.',
    effect: 'A lingering cloud that keeps hurting and slowing anything inside it.',
    recipe: ['eggs', 'cabbage'], hint: 'Something that smells like... eggs. Plus something leafy.',
  },
  {
    id: 'shart', name: 'SHART', emoji: '💩', style: 'Wet + Explosive', power: 5, cost: 5, cooldown: 1500,
    desc: 'Ultimate ammo. Massive blast radius. All enemies stunned. Leaves "damage" on screen.',
    effect: 'Hits every enemy on screen for 5 damage and stuns the rest. Splat!',
    recipe: ['vindaloo', 'milkshake'], hint: 'The spiciest curry + something that should NEVER go with it.',
  },
  {
    id: 'mega', name: 'Mega Beanstorm', emoji: '💫', style: 'Special Combo', power: 6, cost: 10, cooldown: 2600,
    desc: 'Unlockable. Unleashes every fart type in sequence like a firework finale.',
    effect: 'Fires every fart type in a row, with fireworks.',
    recipe: ['vindaloo', 'chili'], requiresAll: true, hint: 'Discover all 5 other farts first. Then go full spicy.',
  },
];

export const FOODS = [
  { id: 'beans', name: 'Baked Beans', emoji: '🥫', price: 0, desc: 'The classic. You start with a can.' },
  { id: 'milkshake', name: 'Milkshake', emoji: '🥤', price: 25, desc: 'Thick, creamy, rumbly.' },
  { id: 'cabbage', name: 'Cabbage', emoji: '🥬', price: 25, desc: 'A leafy green gas factory.' },
  { id: 'broccoli', name: 'Broccoli', emoji: '🥦', price: 35, desc: 'Tiny trees. Huge trouble.' },
  { id: 'eggs', name: 'Boiled Eggs', emoji: '🥚', price: 45, desc: 'Smells exactly how you think.' },
  { id: 'vindaloo', name: 'Vindaloo Curry', emoji: '🍛', price: 70, desc: 'Spicy. Like, SPICY spicy.' },
  { id: 'chili', name: 'Ghost Chili', emoji: '🌶️', price: 100, desc: 'Only for legends.' },
];

export const GADGETS = [
  { id: 'nosepeg', name: 'Nose Peg', emoji: '👃', price: 15, desc: 'Blocks one stinky cloud. No beans lost!' },
  { id: 'headphones', name: 'Headphones', emoji: '🎧', price: 20, desc: 'Blocks one big BURP blast, so you don\'t get dizzy.' },
  { id: 'goggles', name: 'Goggles', emoji: '🥽', price: 20, desc: 'Keeps your eyes clear in one stink fog.' },
];

export const FARTIMALS = [
  { id: 'stinky', name: 'Stinky the Skunk', emoji: '🦨', price: 60, perk: 'Puffs a free SBD cloud at enemies every 6 seconds.' },
  { id: 'clover', name: 'Clover the Cow', emoji: '🐄', price: 90, perk: 'Moo-gnet! Pulls in beans from much further away.' },
  { id: 'doug', name: 'Doug the Dog', emoji: '🐕', price: 120, perk: 'Good boy! Takes the first hit for you each level.' },
  { id: 'unicorn', name: 'Rainbow-Farting Unicorn', emoji: '🦄', price: null, perk: 'Unicorn Rides happen way more often and score double.', unlock: 'Rare! Catch a unicorn during a run to unlock.' },
];

export const SKINS = [
  { id: 'commander', name: 'Commander Suit', emoji: '🧑‍🚀', price: 0, desc: 'The suit from the stall of destiny.',
    suit: '#9aa4ae', suitHi: '#c9d0d7', dark: '#2c3038', helm: '#d5dbe1', accent: '#62d36f' },
  { id: 'spacefarter', name: 'Space Farter', emoji: '🚀', price: 80, desc: 'Orange, loud and out of this world.',
    suit: '#f08a24', suitHi: '#ffb763', dark: '#3b2414', helm: '#fffaf0', accent: '#8cff5a', antenna: true },
  { id: 'beanknight', name: 'Bean Knight', emoji: '🛡️', price: 110, desc: 'Sworn protector of the bean.',
    suit: '#5fae3a', suitHi: '#8fd463', dark: '#2b4d18', helm: '#e7e2c4', accent: '#ff5a4a', plume: true },
  { id: 'titan', name: 'Toilet Titan', emoji: '🚽', price: 150, desc: 'Porcelain white. Solid gold. Royal flush.',
    suit: '#f4f1e8', suitHi: '#ffffff', dark: '#c9a227', helm: '#ffe27a', accent: '#4fc3f7', crown: true },
];

export const WEAPONS = [
  { id: 'undies', name: 'Trusty Undies', emoji: '🩲', price: 0, desc: 'No gadgets. Just raw talent.' },
  { id: 'blaster', name: 'Bean Blaster', emoji: '🎺', price: 60, desc: "Lil' Tooters and Bubblers fly 40% faster and further." },
  { id: 'sneaker', name: 'SBD Sneaker', emoji: '👟', price: 90, desc: 'SBD clouds are bigger and last twice as long.' },
  { id: 'cannon', name: 'Shart Cannon', emoji: '💥', price: 150, desc: 'SHARTs cost 3 beans instead of 5.' },
];

export const ENEMIES = {
  minion: { name: 'Methane Minion', hp: 1, score: 50, drop: 1, speed: 55, body: [34, 32] },
  goat: { name: 'Grumpy Goat', hp: 3, score: 120, drop: 3, speed: 40, charge: 300, body: [52, 40] },
  bully: { name: 'Cafeteria Bully', hp: 3, score: 120, drop: 3, speed: 45, body: [38, 70] },
  lunchlady: { name: 'Toxic Lunch Lady', hp: 4, score: 160, drop: 4, speed: 0, body: [40, 74] },
  skunklet: { name: 'Skunklet', hp: 1, score: 60, drop: 1, speed: 85, body: [30, 20] },
};

// Bosses guard the end of a level. weakMult: damage multiplier while the boss shows its weak spot.
export const BOSSES = {
  skunk: {
    id: 'skunk', name: NAMES.skunkBoss, hp: 80, score: 2000, drop: 20, music: 'skunkboss', weakMult: 2,
    intro: `${NAMES.villain}'s pet skunk. Do NOT cuddle it!`,
  },
  flatulor: {
    id: 'flatulor', name: NAMES.villain, hp: 100, score: 3000, drop: 30, music: 'boss',
    intro: 'has appeared! Fart him into oblivion!',
  },
};

// enemyRate: how often a stretch is an enemy pack. pack: [smallest, biggest] pack size;
// packs grow toward the biggest size as the level goes on.
export const LEVELS = [
  {
    id: '1', num: 1, name: 'Bean Fields', theme: 'fields', music: 'fields', length: 13000, speed: 250,
    enemies: ['minion', 'goat'], enemyRate: 0.9, pack: [1, 3], cloudRate: 0.35, gapRate: 0.28, gapMin: 90, gapMax: 140, platRate: 0.25, fogRate: 0,
    blurb: 'Sunny fields full of beans... and grumpy goats.',
  },
  {
    id: '2', num: 2, name: 'Cafeteria Chaos', theme: 'cafeteria', music: 'cafeteria', length: 16000, speed: 270,
    enemies: ['bully', 'lunchlady', 'minion'], enemyRate: 1.1, pack: [2, 4], cloudRate: 0.45, gapRate: 0.25, gapMin: 100, gapMax: 165, platRate: 0.25, fogRate: 0,
    blurb: 'Bullies, burps and toxic lunch ladies. Bring headphones!',
  },
  {
    id: '3', num: 3, name: 'Skunk Swamp', theme: 'swamp', music: 'swamp', length: 13000, speed: 280,
    enemies: ['skunklet', 'minion', 'goat'], enemyRate: 1.1, pack: [2, 4], cloudRate: 0.55, gapRate: 0.3, gapMin: 100, gapMax: 170, platRate: 0.3, fogRate: 0.05,
    boss: 'skunk',
    blurb: `Mucky mud, stinky clouds and ${NAMES.villain}'s pet skunk. Pack nose pegs!`,
  },
  {
    id: '4', num: 4, name: 'Stink Storm', theme: 'storm', music: 'storm', length: 14000, speed: 290,
    enemies: ['minion', 'goat', 'bully', 'lunchlady', 'skunklet'], enemyRate: 1.2, pack: [2, 5], cloudRate: 0.5, gapRate: 0.3, gapMin: 110, gapMax: 185, platRate: 0.25, fogRate: 0.12,
    boss: 'flatulor',
    blurb: `Fog, storms and ${NAMES.villain} himself. Bring goggles!`,
  },
];

export const ENDLESS = {
  id: 'endless', num: 0, name: 'Endless Toot', theme: 'fields', music: 'fields', length: Infinity, speed: 260, speedMax: 430, endless: true,
  enemies: ['minion', 'goat', 'bully', 'lunchlady', 'skunklet'], enemyRate: 1.0, pack: [1, 5], cloudRate: 0.4, gapRate: 0.28, gapMin: 90, gapMax: 175, platRate: 0.22, fogRate: 0.05,
  blurb: 'How far can you toot? Banks every bean you hold.',
};

export function levelById(id) {
  return id === 'endless' ? ENDLESS : LEVELS.find((l) => l.id === id);
}

export const PRELUDE = [
  { img: 'p1', text: 'In a world where silence can be deadly, and beans are more precious than gold...', sfx: 'birds' },
  { img: 'p2', text: 'One boy sat upon the porcelain throne, unaware of the destiny bubbling beneath him...', sfx: 'plop' },
  { img: 'p3', text: `${NAMES.villain} has returned! Clogging the skies, stinking up the earth, and unleashing his minions of methane!`, sfx: 'roar' },
  { img: 'p4', text: 'But from the stall of destiny, a hero rises...', sfx: 'flush' },
  { img: 'p5', text: `He is swift. He is smelly. He is... ${NAMES.heroTitle.toUpperCase()}!`, sfx: 'fanfare' },
];
