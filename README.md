# Fart Attack!

A flatulence-fuelled side-scrolling runner for kids (and kids at heart). Sir Mason, Commander in Cheeks, blasts through four levels and an endless mode, beats Skunkzilla, reaches the Golden Throne and defeats Lord Flatulor.

Built with [Phaser 3.90](https://phaser.io) and Vite. Runs in any modern browser, on desktop and phones (landscape).

## Run it

```bash
npm install
npm run dev
```

Open the URL Vite prints. To play on a phone on the same Wi-Fi, open the **Network** URL it prints.

```bash
npm run build     # static site in dist/ — upload anywhere (Netlify, Vercel, GitHub Pages, S3)
npm run preview   # serve the built dist/ locally
npm run build:web # one-page version for hosts that only allow CDN scripts (claude.ai pages)
```

`build:web` writes `dist-web/fart-attack.html` (game code inlined, Phaser 3.90.0 from cdnjs) plus `dist-web/assets/prelude/` for the intro comic. That page is what's published at the private claude.ai link; republish it after changes so the link stays the same.

## Controls

| Action | Phone | Keyboard |
| --- | --- | --- |
| Jump (tap again in the air to fart-boost) | JUMP button, or tap anywhere | Space / ↑ / W |
| Fart (automatic when an enemy is ahead; press to fire yourself) | FART button | X / Enter / J |
| Switch fart | Tap the fart icons | Q / E / 1–6 |
| Pause | ⏸ | P / Esc |

## What's in the game

- **Prelude**: the six-panel comic intro with corrected captions (skippable, replayable from the menu).
- **Levels**: Bean Fields, Cafeteria Chaos, Skunk Swamp (boss: **Skunkzilla**, Lord Flatulor's pet skunk), Stink Storm (boss: **Lord Flatulor**), plus Endless Toot (unlocks after Level 1). Each level ends at the Golden Throne.
- **Skunkzilla** sends out baby skunks, hops and slams the ground (jump the mud shockwave), turns round to spray stink balls that become stinky clouds, and throws stink fog. While it wiggles its bottom, every hit does double damage.
- **Music**: a different tune for the menus, each level, each boss and the Unicorn Ride, all synthesized live (no audio files). Turn it on or off with 🎵 on the menu, in Settings or on the pause screen. It drops to a low volume while paused and stops when the tab is hidden.
- **Six farts** from the ammo sheet: Lil' Tooter, Bubbler, Thunderclap, SBD, SHART, Mega Beanstorm. Each has its own effect and its own synthesized sound.
- **Auto-fire**: Mason farts automatically whenever an enemy or boss is ahead, using the selected fart (or the cheapest one when there aren't enough beans for it). Turn it off with `autoFire` in `TUNING`.
- **Enemy packs**: enemies come in groups that get bigger through each level (`enemyRate` and `pack` per level in `config.js`).
- **Beans** are ammo *and* money: unspent beans are banked at the end of a level.
- **Fart Lab**: mix two foods to discover new farts. **Fartdex** logs each one with its food origin, power and effect, and hints for the ones you haven't found.
- **Store** (beans only, no real money): foods, gadgets (Nose Peg, Headphones, Goggles), Fartimals (Stinky the Skunk, Clover the Cow, Doug the Dog), skins, and gear (Bean Blaster, SBD Sneaker, Shart Cannon).
- **Rare Unicorn Ride**: double-jump into the unicorn to ride above the clouds vacuuming bonus beans. The first ride unlocks the Rainbow-Farting Unicorn.
- Progress saves in the browser (localStorage).

## Changing things

- **Names, prices, recipes, level length/difficulty, tuning**: all in [`src/config.js`](src/config.js).
- **Art**: every sprite is drawn in code in [`src/art.js`](src/art.js) under a texture key (`hero_commander`, `en_goat`, `flatulor`, `toilet`, …). To use real art (for example images generated with Higgsfield), load a PNG under the same key in `BootScene` and skip that key's draw call.
- **Sounds**: synthesized in [`src/audio.js`](src/audio.js); no audio files.
- **Music**: [`src/music.js`](src/music.js). Each song in `SONGS` is a line of chords, melody bars written as note names (`'C5 - E5 - G5 - E5 -'`, where `-` holds and `.` rests) and drum patterns. `BUS_VOL` sets the overall music volume. Each level picks its song with `music:` in `config.js`; each boss with `music:` in `BOSSES`.
- **Bosses**: health, score and names in `BOSSES` in `config.js`.
- **Intro comic**: `public/assets/prelude/p1–p6.jpg`, captions in `PRELUDE` in `config.js`.

## Project layout

```
src/
  config.js          content + tuning (single source of truth)
  art.js             procedural sprites and backgrounds
  audio.js           WebAudio fart synth and sound effects
  music.js           background music: songs + look-ahead scheduler
  save.js            localStorage save
  scenes/            BootScene (builds art), MenuScene (menu backdrop), GameScene (gameplay)
  ui/ui.js           HTML menus, store, lab, fartdex, HUD, prelude
  styles.css
public/assets/prelude/   comic panels
```

## Testing hooks

- `?debug` exposes `window.FA` (game, save, event bus, current scene) in the browser console.
- `?canvas` forces the 2D canvas renderer.

## Going to the app stores

The game is a static web app, so it can be wrapped as an iOS/Android app with [Capacitor](https://capacitorjs.com) without rewriting it. That step is not set up yet.
