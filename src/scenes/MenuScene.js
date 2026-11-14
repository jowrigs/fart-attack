import Phaser from 'phaser';
import { GAME_W, GAME_H, GROUND_Y } from '../config.js';
import { Save } from '../save.js';
import { bus } from '../bus.js';

// Animated backdrop behind the HTML menus: Mason jogging through the bean fields.
export class MenuScene extends Phaser.Scene {
  constructor() {
    super('Menu');
  }

  create() {
    this.add.image(0, 0, 'sky_fields').setOrigin(0);
    this.far = this.add.tileSprite(0, GAME_H - 330, GAME_W, 260, 'far_fields').setOrigin(0);
    this.near = this.add.tileSprite(0, GAME_H - 280, GAME_W, 200, 'near_fields').setOrigin(0);
    this.ground = this.add.tileSprite(0, GROUND_Y, GAME_W, GAME_H - GROUND_Y, 'ground_fields').setOrigin(0);
    this.hero = this.add.sprite(170, GROUND_Y - 43, 'hero_commander').setDepth(5);
    this.puffs = this.add.particles(0, 0, 'puff', {
      lifespan: 900, speedX: { min: -160, max: -60 }, speedY: { min: -30, max: 10 },
      scale: { start: 0.5, end: 1.4 }, alpha: { start: 0.9, end: 0 }, emitting: false,
    }).setDepth(4);
    this.refresh();
    const off = bus.on('save', () => this.refresh());
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, off);
    this.time.addEvent({ delay: 2400, loop: true, callback: () => this.puffs.explode(6, this.hero.x - 18, this.hero.y + 20) });
  }

  refresh() {
    const s = Save.get();
    this.hero.setTexture(`hero_${s.skin}`, 'run0');
    this.hero.play(`run_${s.skin}`);
    if (this.pal) this.pal.destroy();
    this.pal = null;
    if (s.fartimal) {
      this.pal = this.add.sprite(100, GROUND_Y - 21, `pal_${s.fartimal}`).setDepth(5).play(`pal_${s.fartimal}`);
    }
  }

  update(time, delta) {
    const v = delta * 0.22;
    this.far.tilePositionX += v * 0.12;
    this.near.tilePositionX += v * 0.35;
    this.ground.tilePositionX += v;
    if (this.pal) this.pal.y = GROUND_Y - 21 - Math.abs(Math.sin(time / 140)) * 6;
  }
}
