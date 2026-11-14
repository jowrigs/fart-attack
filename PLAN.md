# Fart Attack! — Build Plan (v1 vertical slice)

## Success criteria (observable)
1. Opens in a phone or desktop browser: prelude cutscene (6 panels, corrected captions, skippable) → title → hub.
2. Three levels play start to finish: auto-run, jump + fart-boost double jump, collect beans, fire all 6 fart types, beat enemies, good/stinky clouds, reach the golden toilet. Level 3 ends with the Flatulor boss.
3. Meta loop works and persists across reloads: beans banked → Store (foods, gadgets, fartimals, skins, weapons) → Fart Lab recipes unlock farts → Fartdex logs them.
4. Rare Unicorn Ride event triggers and unlocks the Rainbow Unicorn fartimal. Endless mode unlocks after level 1.
5. Every fart has its own synthesized sound; touch and keyboard controls both work; `npm run build` succeeds with no console errors in play.

## Non-goals (v1)
Native app-store build, multiplayer, accounts/servers, real-money purchases (beans only — kids' game), hand-drawn sprite art (procedural placeholders, swappable by texture key). (Music was a v1 non-goal; added in v1.1 below.)

## Decisions
```
DECISION: Phaser 3.90.0 + Vite 6, gameplay on canvas, menus/HUD as HTML overlay.
WHY: mature 2D engine with arcade physics + scale manager; runs on phone browsers; can be wrapped with Capacitor for app stores; DOM menus scroll and lay out well on phones.
REJECTED: Higgsfield Playable (one-prompt hosted generator, fixed art styles, no stated code export/app-store path, ownership terms unstated, can't hold Lab/Fartdex/Store systems);
          Godot/Unity (heavier toolchain, harder to verify here, slower to iterate); Phaser 4 (newer API, less known — no feature we need).
REVISIT IF: you need native-only features (haptics, IAP, Game Center) → wrap with Capacitor first; only switch engine if performance on low-end phones fails.
```
```
DECISION: Procedural art generated at boot (src/art.js), keyed textures.
WHY: no sprite art exists yet; the key contract lets real art (e.g. Higgsfield-generated PNGs) drop in later by loading files under the same keys.
REVISIT IF: art is supplied.
```
Names (config-driven, easy to change): hero "Sir Mason, Commander in Cheeks"; villain "Lord Flatulor".

## Interfaces
- `src/config.js` — all content + tuning (farts, foods, recipes, gadgets, fartimals, skins, weapons, levels, enemies). Single source of truth.
- `src/save.js` — `Save.get()`, `Save.update(fn)`; localStorage with try/catch, versioned.
- `src/audio.js` — `Sfx.play(name)`, `Sfx.fart(typeId)`; WebAudio synth; unlocked on first gesture.
- `src/art.js` — `buildTextures(scene)`; every texture key used anywhere is created here.
- `src/ui/*` — DOM screens; talk to game via `GameBus` events.

## Steps (action → output → check)
1. Scaffold + boot + walking skeleton: Mason runs on ground, jumps → runs in browser, no errors.
2. Level generator + beans + pits + toilet finish → level 1 completable.
3. Farts (6 types) + enemies + clouds + hearts → each fart visibly/audibly distinct, enemies die.
4. HUD + controls (touch + keys) → playable on mobile viewport.
5. Meta: save, hub, store, lab, fartdex, results → buy → combine → new fart usable in run, survives reload.
6. Prelude, title, unicorn ride, gadgets, fartimals, skins, weapons, boss, endless.
7. Playtest pass in browser (desktop + mobile size), `npm run build`.

## Deviations log
- Testing: the in-app browser pane was hidden (no animation frames), so playtesting moved to a headless-Chrome harness (puppeteer-core, kept outside the repo) that drives real input and screenshots each mechanic.
- Bugs found in playtest and fixed: intro panel 1 mis-cropped; hero frame clipped hats; Lil' Tooter and SBD too faint; Flatulor unreachable by ground-level shots (added aim-assist); slow first enemy (every level now opens with a cloud, then an easy enemy); results/HUD heart overflow.
- Independent Codex review (gpt-5.6-sol, read-only) found 7 issues, all verified and fixed: pause-safe gameplay clock, P/Esc resume re-pausing, portrait auto-pause, tween leak on cleanup, damaged-save validation, Fart Lab race while mixing, stuck tap-to-jump. Keyboard switched to event-driven (polling dropped sub-frame taps).

## Pre-mortem
- Procedural art looks bad → keep shapes bold/cartoony, test-render early (step 1).
- Too much scope → each system data-driven and small; walking skeleton first.
- Audio silent on iOS → unlock AudioContext on first touch.

## v1.1 — background music + Skunkzilla

### Success criteria
1. Music plays on menus, every level, each boss fight and the Unicorn Ride, switching with the action; drops to a low volume while paused; stops when the tab is hidden, the 🎵 toggle is off or sound is muted. No audio files.
2. New Level 3 **Skunk Swamp** (new theme art) ends with **Skunkzilla**, Lord Flatulor's pet skunk: baby skunks, hop-slam shockwave (jump it), tail spray that lands as stinky clouds, stink fog; double damage while it wiggles. Stink Storm becomes Level 4 and stays the final level.
3. Existing saves keep their progress (Stink Storm unlock and best score move to Level 4).
4. Both boss fights last long enough to see their attacks; the final boss stays the harder fight.

```
DECISION: Procedural music (WebAudio sequencer, songs as note-name data in src/music.js), sharing the SFX audio context.
WHY: matches the no-asset approach, ~0 KB, every tune editable as text, can't fail to load; reuses the iOS audio unlock.
REJECTED: MP3/OGG tracks (need composing/licensing, add MBs, separate loading/unlock path); a tracker library (dependency for a few loops).
REVISIT IF: real composed tracks are supplied → play them via an <audio>/AudioBuffer player behind the same Music.play(name) API.
```
```
DECISION: Skunkzilla gets its own level (Skunk Swamp, Level 3) rather than being bolted onto Level 2.
WHY: the concept promises new environments per level and "skunky bosses"; Flatulor stays the final boss at the end.
REJECTED: end-of-Cafeteria boss (theme mismatch); post-game Level 4 (final boss should come last).
REVISIT IF: you want more levels between them; LEVELS is data-driven, unlocks use LEVELS.length.
```

### Deviations log
- Save format v2: levels renumbered, so a v1 save moves best['3'] to best['4'] and keeps Stink Storm unlocked (levelsUnlocked 3 becomes 4).
- Boss health retuned after a bot playtest (jump at hazards, hold FART, 3 hearts, 25 beans): Skunkzilla at 30 HP died in 9 s, Flatulor at 40 HP in 14 s, both too short to show their attacks. Raised to 80 and 100.
- Music volume raised (bus 0.55 → 0.8) after measuring song loudness against the fart effects.
- Independent Codex review (gpt-5.6-sol, read-only) of the v1.1 code found 2 issues, both verified and fixed: a SHART stun didn't cancel Skunkzilla's wind-up (slam/spray still fired) → attacks now carry an id that a stun invalidates, and only attack tweens are stopped (so a stun during the entrance can't freeze it off-screen); hazards outlived a defeated boss and could still cost the last heart → defeat clears shots, minions, fog and boss stink clouds. No music, migration or progression bugs found.
- Shockwave enlarged 1.3× after screenshots showed it was easy to miss.
- Skunklets got a purple collar so they never look like Stinky the Skunk sidekick.
