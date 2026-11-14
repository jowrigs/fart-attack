import Phaser from 'phaser';
import './styles.css';
import { GAME_W, GAME_H, TUNING } from './config.js';
import { BootScene } from './scenes/BootScene.js';
import { MenuScene } from './scenes/MenuScene.js';
import { GameScene } from './scenes/GameScene.js';
import { initUI } from './ui/ui.js';
import { Save } from './save.js';
import { bus } from './bus.js';
import { Sfx } from './audio.js';
import { Music } from './music.js';

async function fontsReady() {
  try {
    await Promise.race([
      Promise.all([document.fonts.load('32px "Luckiest Guy"'), document.fonts.load('800 16px Nunito')]),
      new Promise((resolve) => setTimeout(resolve, 2000)),
    ]);
  } catch {
    // Fall back to system fonts.
  }
}

fontsReady().then(() => {
  const params = new URLSearchParams(window.location.search);
  const game = new Phaser.Game({
    // ?canvas forces the 2D canvas renderer (handy for testing and very old devices).
    type: params.has('canvas') ? Phaser.CANVAS : Phaser.AUTO,
    parent: 'game',
    width: GAME_W,
    height: GAME_H,
    backgroundColor: '#1d2a12',
    scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
    physics: { default: 'arcade', arcade: { gravity: { y: TUNING.gravity }, debug: false } },
    input: { activePointers: 3 },
    scene: [BootScene, MenuScene, GameScene],
  });
  initUI(game);
  if (params.has('debug')) {
    window.FA = { game, Save, bus, Sfx, Music, scene: () => game.scene.getScene('Game') };
  }
});
