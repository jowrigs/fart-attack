import Phaser from 'phaser';
import { buildTextures } from '../art.js';
import { SKINS, FARTIMALS, ENEMIES } from '../config.js';
import { bus } from '../bus.js';

const pair = (key) => [{ key, frame: '0' }, { key, frame: '1' }];

export class BootScene extends Phaser.Scene {
  constructor() {
    super('Boot');
  }

  create() {
    buildTextures(this);
    for (const s of SKINS) {
      this.anims.create({
        key: `run_${s.id}`,
        frames: [0, 1, 2, 3].map((i) => ({ key: `hero_${s.id}`, frame: `run${i}` })),
        frameRate: 12,
        repeat: -1,
      });
    }
    for (const k of Object.keys(ENEMIES)) {
      this.anims.create({ key: `walk_${k}`, frames: pair(`en_${k}`), frameRate: k === 'goat' || k === 'skunklet' ? 8 : 5, repeat: -1 });
    }
    this.anims.create({ key: 'flatulor_talk', frames: pair('flatulor'), frameRate: 3, repeat: -1 });
    this.anims.create({ key: 'skunk_walk', frames: [{ key: 'skunkzilla', frame: 'walk0' }, { key: 'skunkzilla', frame: 'walk1' }], frameRate: 5, repeat: -1 });
    this.anims.create({ key: 'unicorn_fly', frames: pair('unicorn'), frameRate: 7, repeat: -1 });
    for (const p of FARTIMALS) {
      this.anims.create({ key: `pal_${p.id}`, frames: pair(`pal_${p.id}`), frameRate: 6, repeat: -1 });
    }
    this.scene.start('Menu');
    bus.emit('booted');
  }
}
