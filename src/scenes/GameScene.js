import Phaser from 'phaser';
import { GAME_W, GAME_H, GROUND_Y, TUNING, FARTS, ENEMIES, BOSSES, LEVELS, levelById } from '../config.js';
import { Save } from '../save.js';
import { Sfx } from '../audio.js';
import { Music } from '../music.js';
import { bus } from '../bus.js';

const FONT = '"Luckiest Guy", "Arial Black", sans-serif';
const RAINBOW = [0xff4d4d, 0xff9f1a, 0xffe14d, 0x4cd964, 0x3fa9f5, 0x9b59b6];
// Frame y of each enemy's feet, so bodies stand on the ground.
const FOOT = { minion: 48, goat: 58, bully: 79, lunchlady: 86, skunklet: 39 };
// Skunkzilla's sprite centre when standing on the ground (frame is 230 tall, feet at y 222).
const SKUNK_Y = GROUND_Y - 107;

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const alive = (group) => group.getChildren().filter((o) => o.active);
const lerp = (a, b, t) => a + (b - a) * t;

export class GameScene extends Phaser.Scene {
  constructor() {
    super('Game');
  }

  init(data) {
    this.levelId = data?.levelId || '1';
    this.def = levelById(this.levelId);
  }

  create() {
    this.clock = 0;
    const save = Save.get();
    const d = this.def;
    this.rng = mulberry32(d.endless ? Date.now() % 1e9 : 4242 + d.num * 7919);
    this.theme = d.theme;
    this.speed = d.speed;
    this.skin = save.skin;
    this.weapon = save.weapon;
    this.fartimalId = save.fartimal;
    this.over = false;
    this.won = false;
    this.genX = 0;
    this.lastChunk = null;
    this.chunkCount = 0;
    this.finaleGenerated = false;
    this.levelEndX = d.length;
    this.bossState = d.boss ? 'pending' : 'none';
    this.bossDef = d.boss ? BOSSES[d.boss] : null;
    this.boss = null;
    this.bossColliders = [];
    this.segments = [];
    this.effects = [];
    this.riding = false;
    this.rideReady = false;
    this.unicorn = null;
    this.unicornCollider = null;
    this.unicornPendingX = null;
    this.unicornDone = false;
    this.lastUnicornAt = -1e9;
    this.toilet = null;
    this.frame = 0;
    this.nextCleanup = 0;
    this.run = {
      hearts: TUNING.hearts, beans: TUNING.startBeans, score: 0, kills: 0, beansCollected: 0,
      fartUses: {}, shield: save.fartimal === 'doug' ? 1 : 0, combo: 0, comboUntil: 0,
    };
    this.gadgets = { ...save.gadgets };
    this.unlockedFarts = FARTS.filter((f) => save.farts.includes(f.id));
    this.fartIdx = Math.max(0, this.unlockedFarts.findIndex((f) => f.id === save.selectedFart));
    this.cool = {};
    this.invulnUntil = 0;
    this.stunUntil = 0;
    this.hurtPoseUntil = 0;
    this.fartPoseUntil = 0;
    this.lastGround = 0;
    this.jumpedSinceGround = false;
    this.boostAvail = false;
    this.jumpBufferUntil = 0;
    this.fartHeld = false;
    this.keyFart = false;
    this.jumpHeld = false;
    this.safeFallUntil = 0;
    this.emptyMsgAt = 0;
    this.palNextPuff = 0;
    this.hudDirty = true;

    this.physics.world.gravity.y = TUNING.gravity;
    this.buildBackground();

    this.ground = this.physics.add.staticGroup();
    this.platforms = this.physics.add.staticGroup();
    this.beans = this.physics.add.group({ allowGravity: false });
    this.enemies = this.physics.add.group();
    this.clouds = this.physics.add.group({ allowGravity: false });
    this.fogs = this.physics.add.group({ allowGravity: false });
    this.shots = this.physics.add.group();
    this.farts = this.physics.add.group({ allowGravity: false });
    this.bubbles = this.physics.add.group();
    this.goos = this.physics.add.group({ allowGravity: false });

    const p = this.physics.add.sprite(TUNING.heroX, GROUND_Y - 40, `hero_${this.skin}`, 'run0');
    p.setDepth(10);
    p.body.setSize(28, 56).setOffset(17, 35);
    p.play(`run_${this.skin}`);
    this.player = p;
    this.stars = this.add.image(0, 0, 'stars').setDepth(12).setVisible(false);
    if (this.fartimalId) {
      this.pal = this.add.sprite(p.x - 70, GROUND_Y - 21, `pal_${this.fartimalId}`).setDepth(9).play(`pal_${this.fartimalId}`);
    }

    this.makeEmitters();

    this.physics.add.collider(p, this.ground);
    this.physics.add.collider(p, this.platforms);
    this.physics.add.collider(this.enemies, this.ground);
    this.physics.add.collider(this.bubbles, this.ground, (b) => this.bubbleBounce(b));
    this.physics.add.collider(this.bubbles, this.platforms, (b) => this.bubbleBounce(b));
    this.physics.add.collider(this.shots, this.ground, (s) => this.shotLanded(s), (s) => s.kind === 'slop' || s.kind === 'gas');
    this.physics.add.overlap(p, this.beans, (_p, b) => this.collectBean(b));
    this.physics.add.overlap(p, this.enemies, (_p, e) => this.touchEnemy(e));
    this.physics.add.overlap(p, this.clouds, (_p, c) => this.touchCloud(c));
    this.physics.add.overlap(p, this.fogs, (_p, f) => this.touchFog(f));
    this.physics.add.overlap(p, this.shots, (_p, s) => this.touchShot(s));
    this.physics.add.overlap(this.farts, this.enemies, (f, e) => this.puffHit(f, e));
    this.physics.add.overlap(this.bubbles, this.enemies, (b, e) => this.puffHit(b, e));
    this.physics.add.overlap(this.goos, this.enemies, (_g, e) => { e.slowUntil = this.clock + 400; });

    const cam = this.cameras.main;
    cam.setBounds(0, 0, 1e8, GAME_H);
    // followOffset is subtracted from the target, so a negative x keeps Mason left of centre.
    cam.startFollow(p, false, 1, 0, TUNING.heroX - GAME_W / 2, 0);

    this.keys = this.input.keyboard.addKeys('SPACE,UP,W,X,J,K,ENTER,SHIFT,Q,E,P,ESC,ONE,TWO,THREE,FOUR,FIVE,SIX');
    this.keyFartTap = false;
    this.bindKeys();
    const offs = [
      bus.on('input', (action, down, arg) => this.onInput(action, down, arg)),
    ];
    const onResume = () => Object.values(this.keys).forEach((k) => k.reset());
    this.events.on(Phaser.Scenes.Events.RESUME, onResume);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      offs.forEach((f) => f());
      this.events.off(Phaser.Scenes.Events.RESUME, onResume);
      Object.values(this.keys).forEach((key) => key.removeAllListeners());
    });

    while (this.genX < GAME_W * 2.4) this.genChunk();

    bus.emit('banner', d.endless ? 'ENDLESS TOOT' : `LEVEL ${d.num}`, d.name);
    Music.play(d.music);
    if (save.runs === 0 && d.num === 1) {
      this.time.delayedCall(1600, () => bus.emit('toast', 'Tap JUMP (or SPACE). Tap again in the air to FART-BOOST!'));
      this.time.delayedCall(5200, () => bus.emit('toast', 'You fart at enemies automatically. Each fart costs beans!'));
      this.time.delayedCall(9000, () => bus.emit('toast', 'Run through happy clouds. Dodge the stinky green ones!'));
    }
    this.emitHud();
  }

  // ---------- setup ----------
  buildBackground() {
    const th = this.theme;
    this.add.image(0, 0, `sky_${th}`).setOrigin(0).setScrollFactor(0).setDepth(-10);
    this.bgFar = this.add.tileSprite(0, GAME_H - 330, GAME_W, 260, `far_${th}`).setOrigin(0).setScrollFactor(0).setDepth(-9);
    this.bgNear = this.add.tileSprite(0, GAME_H - 280, GAME_W, 200, `near_${th}`).setOrigin(0).setScrollFactor(0).setDepth(-8);
    this.carpet = this.add.tileSprite(0, GAME_H, GAME_W, 220, 'carpet').setOrigin(0).setScrollFactor(0).setDepth(15).setVisible(false);
  }

  makeEmitters() {
    const add = (key, cfg, depth = 11) => this.add.particles(0, 0, key, { emitting: false, ...cfg }).setDepth(depth);
    this.puffFx = add('puff', { lifespan: 650, speed: { min: 40, max: 140 }, angle: { min: -35, max: 35 }, scale: { start: 0.45, end: 1.3 }, alpha: { start: 0.9, end: 0 } }, 9);
    this.dustFx = add('puff', { lifespan: 450, speed: { min: 30, max: 90 }, angle: { min: 100, max: 260 }, scale: { start: 0.35, end: 0.9 }, alpha: { start: 0.8, end: 0 } }, 9);
    this.sparkFx = add('spark', { lifespan: 420, speed: { min: 60, max: 170 }, scale: { start: 0.9, end: 0 }, rotate: { min: 0, max: 360 } });
    this.rainbowFx = add('dot', { lifespan: 900, speed: { min: 120, max: 340 }, gravityY: 300, scale: { start: 1, end: 0 }, tint: RAINBOW });
    this.greenFx = add('greenpuff', { lifespan: 800, speed: { min: 20, max: 90 }, scale: { start: 0.4, end: 1.2 }, alpha: { start: 0.8, end: 0 } }, 9);
    this.brownFx = add('brownblob', { lifespan: 900, speed: { min: 200, max: 620 }, gravityY: 900, scale: { start: 1.3, end: 0.6 }, rotate: { min: 0, max: 360 } });
    this.noteFx = add('note', { lifespan: 900, speed: { min: 50, max: 120 }, angle: { min: -140, max: -40 }, alpha: { start: 1, end: 0 } });
    this.trailFx = this.add.particles(0, 0, 'dot', {
      lifespan: 700, speedX: { min: -140, max: -60 }, speedY: { min: -25, max: 25 }, scale: { start: 0.9, end: 0 },
      tint: RAINBOW, frequency: 22, emitting: false,
    }).setDepth(8);
  }

  // ---------- input ----------
  onInput(action, down, arg) {
    if (action === 'jump') {
      if (down) {
        if (!this.scene.isPaused()) this.jumpPress(this.clock);
      } else this.jumpHeld = false;
    } else if (action === 'fart') {
      this.fartHeld = !!down && !this.scene.isPaused();
    } else if (action === 'select' && !this.scene.isPaused()) {
      this.selectFart(arg, true);
    }
  }

  // Keyboard is event-driven: polling JustDown misses a press and release inside one
  // frame, because Phaser clears the just-pressed flag on key up.
  bindKeys() {
    const k = this.keys;
    const JUMP = ['SPACE', 'UP', 'W'];
    const FART = ['X', 'J', 'K', 'ENTER', 'SHIFT'];
    const on = (names, evt, fn) => names.forEach((n) => k[n].on(evt, fn));
    on(JUMP, 'down', () => this.jumpPress(this.clock));
    on(JUMP, 'up', () => { this.jumpHeld = JUMP.some((n) => k[n].isDown); });
    on(FART, 'down', () => { this.keyFartTap = true; });
    on(['Q'], 'down', () => this.selectFart(this.fartIdx - 1));
    on(['E'], 'down', () => this.selectFart(this.fartIdx + 1));
    ['ONE', 'TWO', 'THREE', 'FOUR', 'FIVE', 'SIX'].forEach((n, i) => k[n].on('down', () => this.selectFart(i, true)));
    on(['P', 'ESC'], 'down', () => { if (!this.over) bus.emit('requestPause'); });
    this.fartKeys = FART.map((n) => k[n]);
  }

  handleKeys() {
    this.keyFart = this.keyFartTap || this.fartKeys.some((key) => key.isDown);
    this.keyFartTap = false;
  }


  selectFart(i, direct = false) {
    const n = this.unlockedFarts.length;
    if (direct && (i < 0 || i >= n)) return;
    const idx = ((i % n) + n) % n;
    if (idx === this.fartIdx) return;
    this.fartIdx = idx;
    const f = this.unlockedFarts[idx];
    Sfx.play('click');
    this.floatText(this.player.x, this.player.y - 60, `${f.emoji} ${f.name}`, '#ffffff', 18);
    this.hudDirty = true;
  }

  canJump(now) {
    return !this.jumpedSinceGround && now - this.lastGround <= TUNING.coyoteMs;
  }

  jumpPress(now) {
    this.jumpHeld = true;
    if (this.over || now < this.stunUntil) return;
    if (this.riding) return;
    if (this.canJump(now)) this.doJump();
    else if (this.boostAvail) this.doBoost();
    else this.jumpBufferUntil = now + TUNING.bufferMs;
  }

  doJump() {
    this.player.setVelocityY(-TUNING.jumpV);
    this.jumpedSinceGround = true;
    this.lastGround = -1e9;
    this.jumpBufferUntil = 0;
    Sfx.play('jump');
    this.dustFx.explode(5, this.player.x - 6, this.player.y + 40);
  }

  doBoost() {
    this.player.setVelocityY(-TUNING.boostV);
    this.boostAvail = false;
    this.jumpBufferUntil = 0;
    Sfx.fart('boost');
    this.dustFx.explode(8, this.player.x - 14, this.player.y + 22);
  }

  // ---------- main loop ----------
  update(_time, delta) {
    // Gameplay clock: advances only while this scene updates, so pausing freezes every
    // deadline (Phaser's time.now is global loop time and keeps running during a pause).
    this.clock += Math.min(delta, 100);
    const now = this.clock;
    const dt = Math.min(delta, 50) / 1000;
    this.frame++;
    while (!this.finaleGenerated && this.genX < this.player.x + GAME_W * 2.2) this.genChunk();
    this.updateBackground();
    this.updateEffects(now, dt);
    if (this.over) {
      this.updatePal(now, dt);
      return;
    }
    if (this.def.endless) this.speed = Math.min(this.def.speedMax, this.def.speed + this.player.x / 160);
    this.player.setVelocityX(this.speed);
    this.handleKeys();
    this.updatePlayer(now, dt);
    if (this.fartHeld || this.keyFart) this.tryFire(now);
    else if (TUNING.autoFire && this.autoTarget()) this.tryFire(now, true);
    this.updateBeans(now, dt);
    this.updateEnemies(now);
    if (this.bossState === 'pending' && this.player.x >= this.def.length) this.spawnBoss();
    this.updateBoss(now);
    this.updateUnicorn(now, dt);
    this.updatePal(now, dt);
    if (now > this.nextCleanup) {
      this.cleanup();
      this.nextCleanup = now + 500;
    }
    if (this.frame % 10 === 0) this.hudDirty = true;
    if (this.hudDirty) this.emitHud();
  }

  updateBackground() {
    const sx = this.cameras.main.scrollX;
    this.bgFar.tilePositionX = sx * 0.12;
    this.bgNear.tilePositionX = sx * 0.35;
    if (this.carpet.visible) this.carpet.tilePositionX = sx * 0.6;
  }

  updatePlayer(now, dt) {
    const p = this.player;
    const body = p.body;
    const onGround = body.blocked.down || body.touching.down;
    if (onGround && body.velocity.y >= 0 && !this.riding) {
      this.lastGround = now;
      this.jumpedSinceGround = false;
      this.boostAvail = true;
    }
    if (this.jumpBufferUntil > now && this.canJump(now) && now >= this.stunUntil) this.doJump();

    if (this.riding && this.rideReady) {
      const ty = this.jumpHeld ? 80 : 190;
      p.y += (ty - p.y) * Math.min(1, 3 * dt);
      p.body.setVelocityY(0);
    }

    let pose;
    if (this.riding) pose = 'sit';
    else if (now < this.hurtPoseUntil) pose = 'hurt';
    else if (now < this.fartPoseUntil) pose = 'fart';
    else if (!onGround) pose = 'jump';
    else pose = 'run';
    if (pose === 'run') p.play(`run_${this.skin}`, true);
    else {
      p.anims.stop();
      p.setFrame(pose);
    }
    p.setFlipX(pose === 'fart');
    p.setAlpha(now < this.invulnUntil && !this.riding ? (Math.floor(now / 80) % 2 ? 0.35 : 1) : 1);

    if (now < this.stunUntil) {
      this.stars.setVisible(true).setPosition(p.x, p.y - 44).setRotation(Math.sin(now / 90) * 0.4);
    } else this.stars.setVisible(false);

    if (p.y > GAME_H + 80 && !this.riding) this.fellInPit(now);
  }

  // ---------- farting ----------
  fartCost(f) {
    if (f.id === 'shart' && this.weapon === 'cannon') return 3;
    return f.cost;
  }

  // Auto-fire only when something is there to hit, so beans aren't spent on empty air.
  autoTarget() {
    const p = this.player;
    if (this.boss && this.bossState === 'fight' && this.boss.x - p.x < GAME_W) return true;
    const y = p.y + 14;
    return alive(this.enemies).some((e) => !e.dying && e.x > p.x && e.x - p.x < TUNING.autoFireRange && Math.abs(e.y - y) < 120);
  }

  tryFire(now, auto = false) {
    if (this.over || this.riding || now < this.stunUntil) return;
    let f = this.unlockedFarts[this.fartIdx];
    if (!f) return;
    // Auto-fire drops to the cheapest fart when the chosen one costs more beans than Mason has.
    if (auto && this.run.beans < this.fartCost(f)) {
      f = this.unlockedFarts.reduce((a, b) => (this.fartCost(b) < this.fartCost(a) ? b : a));
    }
    if (now < (this.cool[f.id] || 0)) return;
    const cost = this.fartCost(f);
    if (this.run.beans < cost) {
      this.cool[f.id] = now + 450;
      if (now - this.emptyMsgAt > (auto ? 5000 : 1400)) {
        this.emptyMsgAt = now;
        Sfx.fart('empty');
        bus.emit('toast', `Not enough beans! ${f.name} needs ${cost}.`);
      }
      return;
    }
    this.run.beans -= cost;
    this.cool[f.id] = now + f.cooldown;
    this.run.fartUses[f.id] = (this.run.fartUses[f.id] || 0) + 1;
    this.fireType(f.id);
    this.hudDirty = true;
  }

  firePose() {
    this.fartPoseUntil = this.clock + 240;
  }

  // During a boss fight, point puffs and bubbles at the boss (Flatulor hovers above
  // ground level) unless a ground enemy is in the way. Returns flight time in seconds.
  aimAtBoss(proj, vxRel) {
    const b = this.boss;
    if (!b || this.bossState !== 'fight') return 0;
    if (alive(this.enemies).some((e) => !e.dying && e.x > proj.x && e.x - proj.x < 520)) return 0;
    const t = Math.max(0.25, (b.x - proj.x) / vxRel);
    proj.body.setVelocityY((b.y - proj.y) / t);
    return t;
  }

  fireType(id) {
    const p = this.player;
    const x = p.x + 22;
    const y = p.y + 14;
    const now = this.clock;
    const mult = this.weapon === 'blaster' ? 1.4 : 1;
    this.firePose();
    if (id !== 'sbd') this.puffFx.explode(id === 'tooter' ? 4 : 7, p.x + 16, p.y + 20);
    switch (id) {
      case 'tooter': {
        const s = this.farts.create(x, y, 'puff');
        s.kind = 'tooter';
        s.dmg = 1;
        s.setDepth(9).setScale(1.1);
        s.body.setAllowGravity(false);
        s.body.setSize(36, 26);
        s.setVelocityX(this.speed + 540 * mult);
        s.born = now;
        const tAim = this.aimAtBoss(s, 540 * mult);
        s.life = now + (tAim ? tAim * 1000 + 250 : 620 * mult);
        Sfx.fart('tooter');
        break;
      }
      case 'bubbler': {
        const b = this.bubbles.create(x, y - 6, 'bubble');
        b.kind = 'bubbler';
        b.dmg = 2;
        b.setDepth(9);
        b.body.setCircle(12, 3, 3);
        b.setBounce(0.72);
        b.setVelocity(this.speed + 360 * mult, -300);
        b.life = now + 1900 * mult;
        if (this.aimAtBoss(b, 360 * mult)) b.body.setAllowGravity(false);
        b.nextGoo = 0;
        Sfx.fart('bubbler');
        break;
      }
      case 'thunder':
        this.fireThunder(x, y);
        Sfx.fart('thunder');
        break;
      case 'sbd':
        this.fireSbd(x, y);
        Sfx.fart('sbd');
        break;
      case 'shart':
        this.fireShart(x, y);
        Sfx.fart('shart');
        break;
      case 'mega':
        this.fireMega();
        break;
      default:
        break;
    }
  }

  fireThunder(x0, y0) {
    const g = this.add.graphics().setDepth(9);
    const hit = new Set();
    const start = this.clock;
    const dur = 520;
    const reach = 700;
    this.cameras.main.shake(260, 0.012);
    const colors = [0xffe14d, 0xffc23d, 0xff9f1a];
    this.effects.push({
      update: (now) => {
        const k = (now - start) / dur;
        if (k >= 1) {
          g.destroy();
          return false;
        }
        const ox = this.player.x + 20;
        const wx = ox + k * reach;
        g.clear();
        for (let i = 0; i < 3; i++) {
          const r = 40 + k * 110 - i * 14;
          if (r <= 0) continue;
          g.lineStyle(11 - i * 3, colors[i], (1 - k) * 0.95);
          g.beginPath();
          g.arc(wx - i * 26, y0, r, -0.85, 0.85, false);
          g.strokePath();
        }
        for (const e of alive(this.enemies)) {
          if (hit.has(e)) continue;
          if (e.x > ox - 10 && e.x < wx + 30 && Math.abs(e.y - y0) < 160) {
            hit.add(e);
            this.hitEnemy(e, 3, { knock: true });
          }
        }
        for (const s of alive(this.shots)) if (s.x > ox && s.x < wx + 30) this.popShot(s);
        if (this.boss && !hit.has(this.boss) && this.boss.x - 130 < wx) {
          hit.add(this.boss);
          this.hitBoss(3);
        }
        return true;
      },
    });
  }

  fireSbd(x0, y0, scaleMul = 1, durMul = 1) {
    const sneaker = this.weapon === 'sneaker';
    const dur = 3600 * (sneaker ? 2 : 1) * durMul;
    const sc = (sneaker ? 1.35 : 1) * scaleMul;
    const c = this.add.image(x0 + 30, y0 - 6, 'sbd').setDepth(8).setScale(0.3 * sc).setAlpha(0);
    this.tweens.add({ targets: c, scale: 1.25 * sc, alpha: 0.9, duration: 500, ease: 'Cubic.out' });
    const start = this.clock;
    let nextTick = start + 200;
    let ending = false;
    this.effects.push({
      update: (now, dt) => {
        if (!c.active) return false;
        // In a boss fight the cloud drifts toward the boss; otherwise it sinks to ground level.
        const boss = this.bossState === 'fight' ? this.boss : null;
        c.x += (this.speed + (boss ? 150 : 70)) * dt;
        c.y += ((boss ? boss.y + 40 : GROUND_Y - 55) - c.y) * Math.min(1, 1.5 * dt);
        c.rotation = Math.sin((now - start) / 500) * 0.08;
        if (!ending && now > nextTick) {
          nextTick = now + 380;
          const rx = 80 * sc;
          const ry = 60 * sc;
          for (const e of alive(this.enemies)) {
            const dx = (e.x - c.x) / rx;
            const dy = (e.y - c.y) / ry;
            if (dx * dx + dy * dy < 1.4) {
              this.hitEnemy(e, 1, { quiet: true });
              e.slowUntil = now + 700;
            }
          }
          if (this.boss && Math.abs(this.boss.x - c.x) < 170 * sc && Math.abs(this.boss.y - c.y) < 220) this.hitBoss(1);
          this.greenFx.explode(2, c.x + Phaser.Math.Between(-50, 50) * sc, c.y + Phaser.Math.Between(-30, 30) * sc);
        }
        if (!ending && now - start > dur) {
          ending = true;
          this.tweens.add({ targets: c, alpha: 0, duration: 450, onComplete: () => c.destroy() });
        }
        return true;
      },
    });
  }

  fireShart(x0, y0) {
    const cam = this.cameras.main;
    const now = this.clock;
    cam.shake(450, 0.022);
    cam.flash(240, 150, 95, 35);
    this.brownFx.explode(40, x0 + 10, y0);
    const ring = this.add.circle(x0, y0, 20).setStrokeStyle(14, 0x7a4a1e).setDepth(9);
    this.tweens.add({ targets: ring, scale: 16, alpha: 0, duration: 520, ease: 'Cubic.out', onComplete: () => ring.destroy() });
    const left = cam.scrollX - 20;
    const right = cam.scrollX + GAME_W + 40;
    for (const e of alive(this.enemies)) {
      if (e.x > left && e.x < right) {
        this.hitEnemy(e, 5, { knock: true });
        if (e.active) e.stunUntil = now + 2200;
      }
    }
    for (const s of alive(this.shots)) this.popShot(s);
    if (this.boss) {
      this.hitBoss(5);
      if (this.boss) this.stunBoss(now + 1800);
    }
    bus.emit('splat');
  }

  fireMega() {
    const seq = ['tooter', 'bubbler', 'thunder', 'sbd', 'shart'];
    bus.emit('toast', '💫 MEGA BEANSTORM!');
    seq.forEach((id, i) => {
      this.time.delayedCall(i * 320, () => {
        if (this.over) return;
        this.fireType(id);
        if (id === 'sbd') Sfx.fart('tooter');
        const cam = this.cameras.main;
        for (let j = 0; j < 2; j++) {
          this.rainbowFx.explode(26, cam.scrollX + 260 + Math.random() * 600, 60 + Math.random() * 170);
        }
        cam.flash(120, ...[[255, 120, 120], [255, 200, 90], [255, 240, 120], [120, 230, 140], [140, 190, 255]][i]);
      });
    });
  }

  bubbleBounce(b) {
    const now = this.clock;
    if (now < b.nextGoo) return;
    b.nextGoo = now + 220;
    const g = this.goos.create(b.x, b.y + 12, 'goo');
    g.setDepth(3);
    g.body.setAllowGravity(false);
    g.body.setSize(56, 14);
    g.life = now + 3000;
  }

  puffHit(proj, e) {
    if (!proj.active || proj.hitDone || !e.active || e.dying) return;
    proj.hitDone = true;
    this.hitEnemy(e, proj.dmg);
    if (proj.kind === 'bubbler') {
      this.bubbleBounce(proj);
      Sfx.play('splat');
    }
    this.puffFx.explode(5, proj.x, proj.y);
    proj.destroy();
  }

  puffHitBoss(proj) {
    if (!proj.active || proj.hitDone) return;
    proj.hitDone = true;
    this.hitBoss(proj.dmg);
    this.puffFx.explode(5, proj.x, proj.y);
    proj.destroy();
  }

  // ---------- enemies ----------
  spawnEnemy(kind, x, y = GROUND_Y - 50) {
    const cfg = ENEMIES[kind];
    const e = this.enemies.create(x, y, `en_${kind}`, '0');
    Object.assign(e, { kind, hp: cfg.hp, slowUntil: 0, stunUntil: 0, knockUntil: 0, nextHop: 0, nextThrow: 0, burped: false, charging: false, dying: false });
    e.setDepth(6);
    const [bw, bh] = cfg.body;
    e.body.setSize(bw, bh).setOffset((e.width - bw) / 2, FOOT[kind] - bh);
    e.play(`walk_${kind}`);
    return e;
  }

  updateEnemies(now) {
    const px = this.player.x;
    for (const e of alive(this.enemies)) {
      if (e.dying) continue;
      const cfg = ENEMIES[e.kind];
      const dx = e.x - px;
      if (now < e.knockUntil) continue;
      if (now < e.stunUntil) {
        e.setVelocityX(0);
        e.anims.pause();
        continue;
      }
      if (e.anims.isPaused) e.anims.resume();
      if (dx > GAME_W * 0.85) {
        e.setVelocityX(0);
        continue;
      }
      const slow = now < e.slowUntil ? 0.35 : 1;
      const grounded = e.body.blocked.down || e.body.touching.down;
      switch (e.kind) {
        case 'minion':
          e.setVelocityX(-cfg.speed * slow);
          if (grounded && now > e.nextHop) {
            e.setVelocityY(-360);
            e.nextHop = now + 900 + Math.random() * 900;
          }
          break;
        case 'goat':
          if (!e.charging && dx < 430 && dx > 0) {
            e.charging = true;
            Sfx.play('goat');
            e.anims.timeScale = 2;
          }
          e.setVelocityX(-(e.charging ? cfg.charge : cfg.speed) * slow);
          break;
        case 'bully':
          e.setVelocityX(-cfg.speed * slow);
          if (!e.burped && dx < 520 && dx > 220) {
            e.burped = true;
            this.spawnBurp(e.x - 30, GROUND_Y - 38, 1);
          }
          break;
        case 'skunklet':
          e.setVelocityX(-cfg.speed * slow);
          if (grounded && now > e.nextHop) {
            e.setVelocityY(-260);
            e.nextHop = now + 700 + Math.random() * 700;
          }
          break;
        case 'lunchlady':
          e.setVelocityX(0);
          if (dx < 650 && dx > 90 && now > e.nextThrow) {
            e.nextThrow = now + 1700;
            this.throwSlop(e);
          }
          break;
        default:
          break;
      }
    }
  }

  spawnBurp(x, y, scale) {
    const s = this.shots.create(x, y, 'burp');
    s.kind = 'burp';
    s.setDepth(8).setScale(scale);
    s.body.setAllowGravity(false);
    s.body.setSize(28, 58);
    s.setVelocityX(scale > 1 ? -300 : -340);
    Sfx.play('burp');
    this.floatText(x, y - 50, 'BURRRP!', '#ffe14d', 22);
  }

  throwSlop(e) {
    const s = this.shots.create(e.x - 22, e.y - 30, 'slop');
    s.kind = 'slop';
    s.setDepth(8);
    s.body.setSize(16, 14);
    const flight = 0.85;
    const targetX = this.player.x + this.speed * flight;
    const vx = (targetX - s.x) / flight;
    const vy = (GROUND_Y - 30 - s.y - 0.5 * TUNING.gravity * flight * flight) / flight;
    s.setVelocity(vx, vy);
    Sfx.play('slop');
  }

  shotLanded(s) {
    if (!s.active) return;
    if (s.kind === 'gas') {
      // Skunk spray settles into a stinky cloud on the ground.
      this.addCloud(s.x, GROUND_Y - 44, false).fromBoss = true;
      this.greenFx.explode(8, s.x, GROUND_Y - 30);
      Sfx.play('splat');
      s.destroy();
      return;
    }
    this.greenFx.explode(4, s.x, s.y);
    Sfx.play('splat');
    s.destroy();
  }

  popShot(s) {
    if (!s.active) return;
    this.puffFx.explode(4, s.x, s.y);
    s.destroy();
  }

  hitEnemy(e, dmg, opts = {}) {
    if (!e.active || e.dying) return;
    e.hp -= dmg;
    this.floatText(e.x, e.y - 34, `-${dmg}`, '#fff35a', 20);
    e.setTintFill(0xffffff);
    this.time.delayedCall(70, () => e.active && e.clearTint());
    if (!opts.quiet) Sfx.play('hit');
    if (opts.knock && e.hp > 0) {
      e.setVelocity(240, -280);
      e.knockUntil = this.clock + 350;
    }
    if (e.hp <= 0) this.killEnemy(e);
  }

  killEnemy(e) {
    const cfg = ENEMIES[e.kind];
    e.dying = true;
    this.run.score += cfg.score;
    this.run.kills++;
    Sfx.play('pop');
    this.greenFx.explode(6, e.x, e.y);
    this.sparkFx.explode(6, e.x, e.y);
    this.floatText(e.x, e.y - 50, `+${cfg.score}`, '#ffffff', 22);
    for (let i = 0; i < cfg.drop; i++) {
      const b = this.addBean(e.x - 10 + i * 16, e.y - 10);
      this.tweens.add({ targets: b, baseY: e.y - 60 - Math.random() * 50, duration: 300, ease: 'Quad.out' });
    }
    e.destroy();
    this.hudDirty = true;
  }

  touchEnemy(e) {
    if (!e.active || e.dying || this.over) return;
    const pb = this.player.body;
    if (pb.velocity.y > 50 && pb.bottom <= e.body.top + 22) {
      this.player.setVelocityY(-560);
      this.boostAvail = true;
      this.jumpedSinceGround = true;
      Sfx.play('stomp');
      this.hitEnemy(e, 2, { quiet: true });
      return;
    }
    if (this.riding || this.clock < e.stunUntil) return;
    this.hurt();
  }

  touchShot(s) {
    if (!s.active || this.over || this.riding) return;
    if (s.kind === 'slop') {
      this.popShot(s);
      this.hurt();
    } else if (s.kind === 'burp') {
      if (this.clock < this.invulnUntil) return;
      this.popShot(s);
      if (this.gadgets.headphones > 0) this.useGadget('headphones', '🎧 Headphones blocked the BURP!');
      else {
        this.stunUntil = this.clock + TUNING.stunMs;
        Sfx.play('dizzy');
        bus.emit('toast', 'Dizzy! Headphones would block that.');
      }
    } else if (s.kind === 'wave') {
      if (this.clock < this.invulnUntil) return;
      this.popShot(s);
      this.hurt();
    } else if (s.kind === 'gas') {
      this.popShot(s);
      this.stinkPlayer();
    }
  }

  // ---------- clouds, fog, gadgets ----------
  touchCloud(c) {
    if (c.used || this.over) return;
    if (c.good) {
      c.used = true;
      const pts = 100 * (this.riding ? 2 : 1);
      this.run.score += pts;
      Sfx.play('trumpet');
      this.noteFx.explode(8, c.x, c.y - 10);
      this.floatText(c.x, c.y - 40, `PRRRP! +${pts}`, '#ffe14d', 22);
      this.tweens.add({ targets: c, scale: 1.25, alpha: 0.35, duration: 350 });
    } else {
      if (this.riding) return;
      c.used = true;
      this.tweens.add({ targets: c, alpha: 0.4, duration: 300 });
      this.stinkPlayer();
    }
    this.hudDirty = true;
  }

  // A whiff of stink costs beans, unless a Nose Peg blocks it.
  stinkPlayer() {
    if (this.gadgets.nosepeg > 0) {
      this.useGadget('nosepeg', '👃 Nose Peg saved your beans!');
      return;
    }
    const loss = Math.min(this.run.beans, TUNING.stinkyLoss);
    this.run.beans -= loss;
    Sfx.play('cough');
    this.cameras.main.flash(220, 130, 170, 40);
    this.greenFx.explode(8, this.player.x, this.player.y);
    this.floatText(this.player.x, this.player.y - 50, loss ? `PEE-YEW! -${loss} beans` : 'PEE-YEW!', '#b6e05a', 20);
    this.hudDirty = true;
  }

  touchFog(f) {
    if (f.used || this.over || this.riding) return;
    f.used = true;
    if (this.gadgets.goggles > 0) {
      this.useGadget('goggles', '🥽 Goggles on! The fog can\'t get you.');
      return;
    }
    Sfx.play('cough');
    bus.emit('fog', 3500);
  }

  useGadget(id, msg) {
    this.gadgets[id] = Math.max(0, (this.gadgets[id] || 0) - 1);
    Save.update((s) => {
      s.gadgets[id] = Math.max(0, (s.gadgets[id] || 0) - 1);
    });
    bus.emit('toast', msg);
    Sfx.play('magic');
    this.hudDirty = true;
  }

  // ---------- beans ----------
  addBean(x, y, gold = false) {
    const b = this.beans.create(x, y, gold ? 'bean_gold' : 'bean');
    b.gold = gold;
    b.baseY = y;
    b.setDepth(5);
    b.body.setAllowGravity(false);
    b.body.setSize(gold ? 30 : 24, gold ? 24 : 20);
    return b;
  }

  beanLine(x, y, n, gap = 42) {
    for (let i = 0; i < n; i++) this.addBean(x + i * gap, y);
  }

  beanArc(x0, x1, peakY, n) {
    const base = GROUND_Y - 40;
    for (let i = 0; i < n; i++) {
      const t = n === 1 ? 0.5 : i / (n - 1);
      this.addBean(lerp(x0, x1, t), base - (base - peakY) * 4 * t * (1 - t));
    }
  }

  collectBean(b) {
    if (!b.active || this.over) return;
    const now = this.clock;
    const v = b.gold ? 5 : 1;
    const mult = this.riding ? (this.fartimalId === 'unicorn' ? 4 : 2) : 1;
    this.run.beans += v;
    this.run.beansCollected += v;
    this.run.score += 10 * v * mult;
    this.run.combo = now < this.run.comboUntil ? this.run.combo + 1 : 0;
    this.run.comboUntil = now + 450;
    Sfx.play(b.gold ? 'gold' : 'bean', this.run.combo);
    this.sparkFx.explode(b.gold ? 8 : 3, b.x, b.y);
    b.destroy();
    this.hudDirty = true;
  }

  updateBeans(now, dt) {
    const p = this.player;
    const radius = this.riding ? 420 : this.fartimalId === 'clover' ? TUNING.magnetClover : TUNING.magnet;
    const r2 = radius * radius;
    for (const b of alive(this.beans)) {
      const dx = p.x - b.x;
      const dy = p.y - b.y;
      if (b.magnet || dx * dx + dy * dy < r2) {
        b.magnet = true;
        const k = Math.min(1, 12 * dt);
        b.x += dx * k;
        b.y += dy * k;
      } else {
        b.y = b.baseY + Math.sin(now / 300 + b.x * 0.05) * 3;
      }
    }
  }

  // ---------- hearts ----------
  hurt() {
    const now = this.clock;
    if (this.over || this.riding || now < this.invulnUntil) return;
    if (this.run.shield > 0) {
      this.run.shield--;
      this.invulnUntil = now + 1000;
      Sfx.play('bark');
      bus.emit('toast', '🐕 Doug took the hit! Good boy!');
      this.hudDirty = true;
      return;
    }
    this.run.hearts--;
    this.invulnUntil = now + TUNING.invulnMs;
    this.hurtPoseUntil = now + 380;
    this.player.setVelocityY(-380);
    Sfx.play('hurt');
    this.cameras.main.shake(200, 0.01);
    this.hudDirty = true;
    if (this.run.hearts <= 0) this.fail();
  }

  fellInPit(now) {
    if (this.over) return;
    if (now >= this.safeFallUntil) {
      this.run.hearts--;
      Sfx.play('hurt');
      this.hudDirty = true;
      if (this.run.hearts <= 0) {
        this.fail();
        return;
      }
      bus.emit('toast', 'Oops! Mind the gaps.');
    }
    const px = this.player.x;
    let target = null;
    for (const s of this.segments) {
      if (s.x1 - Math.max(s.x0, px) >= 240) {
        target = Math.max(s.x0 + 60, px);
        break;
      }
    }
    if (target == null) target = px + 200;
    this.player.body.reset(target, GROUND_Y - 260);
    this.player.setVelocity(this.speed, 0);
    this.invulnUntil = now + 2000;
    this.boostAvail = true;
    this.jumpedSinceGround = true;
  }

  // ---------- level generation ----------
  addGround(x0, x1) {
    const ts = this.add.tileSprite(x0, GROUND_Y, x1 - x0, GAME_H - GROUND_Y + 40, `ground_${this.theme}`).setOrigin(0, 0).setDepth(2);
    ts.tilePositionX = x0;
    this.ground.add(ts);
    this.segments.push({ x0, x1 });
  }

  addPlatform(x, y, w) {
    const ts = this.add.tileSprite(x, y, w, 24, `plat_${this.theme}`).setOrigin(0, 0).setDepth(2);
    this.platforms.add(ts);
    const cc = ts.body.checkCollision;
    cc.down = false;
    cc.left = false;
    cc.right = false;
  }

  addCloud(x, y, good) {
    const c = this.clouds.create(x, y, good ? 'goodcloud' : 'stinkcloud');
    c.good = good;
    c.setDepth(good ? 4 : 7);
    c.body.setAllowGravity(false);
    c.body.setSize(good ? 96 : 78, good ? 56 : 44);
    this.tweens.add({ targets: c, y: y - 6, duration: 900 + Math.random() * 400, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    return c;
  }

  genChunk() {
    const d = this.def;
    const r = this.rng;
    const x = this.genX;
    if (x === 0) {
      this.addGround(0, 1100);
      this.beanLine(520, GROUND_Y - 40, 8, 44);
      this.genX = 1100;
      return;
    }
    if (this.bossState === 'done' || (!d.boss && !d.endless && x >= d.length)) {
      this.genFinale();
      return;
    }
    if (d.boss && x >= d.length) {
      this.genArena();
      return;
    }
    const prog = d.endless ? Math.min(1, x / 40000) : x / d.length;

    // Teach by doing: every level opens with a happy cloud, then one easy enemy.
    this.chunkCount++;
    if (this.chunkCount === 1) {
      this.addGround(x, x + 620);
      this.addCloud(x + 320, GROUND_Y - 66, true);
      this.beanLine(x + 80, GROUND_Y - 40, 4, 42);
      this.genX = x + 620;
      return;
    }
    if (this.chunkCount === 2) {
      this.addGround(x, x + 700);
      this.spawnEnemy(d.enemies[0], x + 460);
      this.beanLine(x + 430, GROUND_Y - 150, 3, 30);
      this.genX = x + 700;
      this.lastChunk = 'enemy';
      return;
    }

    const uniChance = this.fartimalId === 'unicorn' ? TUNING.unicornChanceBoost : TUNING.unicornChance;
    const uniWindow = d.endless
      ? x > 3000 && this.clock - this.lastUnicornAt > 40000
      : !this.unicornDone && prog > 0.22 && prog < 0.8;
    if (uniWindow && this.unicornPendingX == null && !this.unicorn && !this.riding && Math.random() < uniChance) {
      this.unicornPendingX = x;
    }

    const weights = [
      ['flat', 0.55],
      ['gap', d.gapRate * (0.8 + prog * 0.6) * (this.lastChunk === 'gap' ? 0.3 : 1)],
      ['enemy', d.enemyRate * (0.7 + prog * 0.6)],
      ['clouds', d.cloudRate],
      ['plats', d.platRate],
      ['fog', d.fogRate],
    ];
    const total = weights.reduce((s, w) => s + w[1], 0);
    let roll = r() * total;
    let type = 'flat';
    for (const [name, w] of weights) {
      roll -= w;
      if (roll <= 0) {
        type = name;
        break;
      }
    }
    this.lastChunk = type;
    const enemyKind = () => d.enemies[Math.floor(r() * d.enemies.length)];

    switch (type) {
      case 'gap': {
        const gw = Math.round(lerp(d.gapMin, d.gapMax, Math.min(1, prog * 0.8 + r() * 0.4)));
        const land = x + gw;
        this.addGround(land, land + 520);
        this.beanArc(x - 50, land + 50, GROUND_Y - 165, 6);
        this.genX = land + 520;
        break;
      }
      case 'enemy': {
        // A pack of enemies that grows toward d.pack[1] as the level goes on.
        const [lo, hi] = d.pack || [1, 2];
        const n = Math.min(hi, lo + Math.floor((hi - lo + 1) * (prog * 0.6 + r() * 0.5)));
        let ex = x + 400;
        for (let i = 0; i < n; i++) {
          this.spawnEnemy(enemyKind(), ex);
          ex += 150 + Math.round(r() * 60);
        }
        const len = ex - x + 120;
        this.addGround(x, x + len);
        this.beanLine(x + 370, GROUND_Y - 150, 2 + n, 36);
        this.genX = x + len;
        break;
      }
      case 'clouds': {
        const len = 640;
        this.addGround(x, x + len);
        if (r() < 0.5) {
          this.addCloud(x + 300, GROUND_Y - 44, false);
          this.addCloud(x + 330, GROUND_Y - 220, true);
        } else {
          this.addCloud(x + 230, GROUND_Y - 66, true);
          this.addCloud(x + 470, GROUND_Y - 185, false);
          this.beanLine(x + 420, GROUND_Y - 40, 4, 34);
        }
        this.genX = x + len;
        break;
      }
      case 'plats': {
        const len = 780;
        this.addGround(x, x + len);
        this.addPlatform(x + 140, GROUND_Y - 120, 192);
        this.beanLine(x + 165, GROUND_Y - 150, 4, 44);
        this.addPlatform(x + 420, GROUND_Y - 215, 192);
        this.beanLine(x + 445, GROUND_Y - 245, 3, 44);
        this.addBean(x + 600, GROUND_Y - 248, true);
        this.genX = x + len;
        break;
      }
      case 'fog': {
        const len = 640;
        this.addGround(x, x + len);
        const f = this.fogs.create(x + 380, GROUND_Y - 110, 'fog');
        f.setDepth(13).setAlpha(0.85);
        f.body.setAllowGravity(false);
        f.body.setSize(150, 200);
        this.beanLine(x + 300, GROUND_Y - 40, 5, 40);
        this.genX = x + len;
        break;
      }
      default: {
        const len = Math.round(520 + r() * 260);
        this.addGround(x, x + len);
        const roll2 = r();
        if (roll2 < 0.45) this.beanLine(x + 80, GROUND_Y - 40, 6 + Math.floor(r() * 4), 42);
        else if (roll2 < 0.8) this.beanArc(x + 100, x + 360, GROUND_Y - 170, 7);
        else this.addCloud(x + len / 2, GROUND_Y - 70, true);
        if (r() < TUNING.flatEnemyChance) this.spawnEnemy(enemyKind(), x + len - 120);
        this.genX = x + len;
      }
    }
  }

  genArena() {
    const x = this.genX;
    const len = 700;
    this.addGround(x, x + len);
    this.beanLine(x + 60, GROUND_Y - 40, 8, 70);
    if (this.rng() < 0.5) {
      this.addPlatform(x + 260, GROUND_Y - 140, 192);
      this.beanLine(x + 285, GROUND_Y - 170, 4, 44);
    }
    this.genX = x + len;
  }

  genFinale() {
    const x = this.genX;
    this.addGround(x, x + 1600);
    this.beanLine(x + 100, GROUND_Y - 40, 10, 50);
    const t = this.physics.add.sprite(x + 800, GROUND_Y - 63, 'toilet');
    t.setDepth(4);
    t.body.setAllowGravity(false);
    t.body.setImmovable(true);
    t.body.setSize(70, 420).setOffset(15, 126 - 420);
    this.tweens.add({ targets: t, scale: 1.06, duration: 600, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    this.toilet = t;
    this.physics.add.overlap(this.player, t, () => this.win());
    this.levelEndX = x + 800;
    this.finaleGenerated = true;
    this.genX = x + 1600;
  }

  // ---------- unicorn ride ----------
  updateUnicorn(now, dt) {
    const p = this.player;
    if (this.unicornPendingX != null && !this.unicorn && !this.riding && p.x >= this.unicornPendingX - 300) {
      this.spawnUnicorn();
    }
    const u = this.unicorn;
    if (!u) return;
    if (this.riding) {
      u.setPosition(p.x - 2, p.y + 34);
      if (now > this.rideUntil) this.endRide();
      return;
    }
    if (u.leaving) return;
    u.setVelocityX(this.speed - 150);
    u.y = 205 + Math.sin(now / 260) * 14;
    if (u.x < this.cameras.main.scrollX - 170) {
      this.removeUnicorn();
      this.unicornPendingX = null;
    }
  }

  spawnUnicorn() {
    const cam = this.cameras.main;
    const u = this.physics.add.sprite(cam.scrollX + GAME_W + 90, 205, 'unicorn', '0');
    u.body.setAllowGravity(false);
    u.body.setSize(110, 90);
    u.setDepth(9.5);
    u.play('unicorn_fly');
    this.unicorn = u;
    this.trailFx.startFollow(u, -56, 6);
    this.trailFx.start();
    this.unicornCollider = this.physics.add.overlap(this.player, u, () => this.startRide());
    Sfx.play('chime');
    bus.emit('toast', '🦄 A wild Unicorn! Double-jump to catch it!');
  }

  removeUnicorn() {
    if (this.unicornCollider) this.unicornCollider.destroy();
    this.unicornCollider = null;
    this.trailFx.stop();
    this.trailFx.stopFollow();
    if (this.unicorn) this.unicorn.destroy();
    this.unicorn = null;
  }

  startRide() {
    if (this.riding || this.over || !this.unicorn) return;
    const now = this.clock;
    const p = this.player;
    this.riding = true;
    this.rideReady = false;
    this.unicornDone = true;
    this.unicornPendingX = null;
    this.lastUnicornAt = now;
    this.rideUntil = now + TUNING.rideMs;
    this.unicorn.setVelocity(0, 0);
    if (this.unicornCollider) this.unicornCollider.destroy();
    this.unicornCollider = null;
    p.body.setAllowGravity(false);
    p.setVelocityY(0);
    this.tweens.add({ targets: p, y: 140, duration: 700, ease: 'Sine.out', onComplete: () => { this.rideReady = true; } });
    this.carpet.setVisible(true).setY(GAME_H);
    this.tweens.add({ targets: this.carpet, y: GAME_H - 190, duration: 900, ease: 'Sine.out' });
    const first = !Save.get().fartimals.includes('unicorn');
    Save.update((s) => {
      s.unicornRides++;
      if (first) s.fartimals.push('unicorn');
    });
    Sfx.play('chime');
    Music.play('unicorn');
    bus.emit('banner', 'UNICORN RIDE!', first ? 'New Fartimal unlocked: Rainbow-Farting Unicorn!' : 'Hold JUMP to fly up. Vacuum the beans!');
    const startX = p.x + 260;
    const endX = p.x + this.speed * (TUNING.rideMs / 1000) - 120;
    for (let bx = startX, i = 0; bx < endX; bx += 55, i++) this.addBean(bx, 135 + Math.sin(i * 0.45) * 55, i % 8 === 7);
    this.hudDirty = true;
  }

  endRide() {
    const now = this.clock;
    this.riding = false;
    this.rideReady = false;
    this.player.body.setAllowGravity(true);
    this.safeFallUntil = now + 3500;
    this.invulnUntil = now + 1600;
    this.boostAvail = true;
    this.jumpedSinceGround = true;
    this.tweens.add({ targets: this.carpet, y: GAME_H, duration: 700, ease: 'Sine.in', onComplete: () => this.carpet.setVisible(false) });
    const u = this.unicorn;
    if (u) {
      u.leaving = true;
      u.setVelocity(this.speed + 260, -220);
      this.time.delayedCall(1500, () => this.removeUnicorn());
    }
    bus.emit('toast', 'Bye bye, unicorn! 🌈');
    if (!this.over) Music.play(this.bossState === 'fight' ? this.bossDef.music : this.def.music);
    this.hudDirty = true;
  }

  // ---------- boss ----------
  bossLive(b) {
    return this.boss === b && this.bossState === 'fight' && !this.over;
  }

  spawnBoss() {
    const def = this.bossDef;
    this.bossState = 'fight';
    const b = def.id === 'skunk' ? this.makeSkunk() : this.makeFlatulor();
    Object.assign(b, { hp: def.hp, stunUntil: 0, weakUntil: 0, busy: false, attackId: 0, attackTweens: [] });
    this.boss = b;
    this.bossAttackIdx = 0;
    this.bossNextAttack = this.clock + 2800;
    this.weakHintShown = false;
    this.bossColliders = [
      this.physics.add.overlap(b, this.farts, (_b, f) => this.puffHitBoss(f)),
      this.physics.add.overlap(b, this.bubbles, (_b, f) => this.puffHitBoss(f)),
    ];
    Sfx.play('roar');
    this.cameras.main.shake(900, 0.01);
    Music.play(def.music);
    bus.emit('banner', def.name.toUpperCase(), def.intro);
    bus.emit('boss', { name: def.name, hp: b.hp, max: def.hp });
  }

  makeFlatulor() {
    const b = this.physics.add.sprite(this.player.x + GAME_W, 175, 'flatulor', '0');
    b.body.setAllowGravity(false);
    b.body.setSize(210, 180).setOffset(45, 35);
    b.setDepth(7);
    b.screenX = GAME_W + 220;
    b.play('flatulor_talk');
    this.tweens.add({ targets: b, screenX: 720, duration: 2000, ease: 'Sine.out' });
    return b;
  }

  // Skunkzilla stomps along the ground ahead of Mason, so ground-level farts reach him.
  makeSkunk() {
    const b = this.physics.add.sprite(this.player.x + GAME_W, SKUNK_Y, 'skunkzilla', 'walk0');
    b.body.setAllowGravity(false);
    b.body.setSize(190, 140).setOffset(45, 80);
    b.setDepth(7);
    b.screenX = GAME_W + 200;
    b.hopY = 0;
    b.play('skunk_walk');
    this.tweens.add({ targets: b, screenX: 690, duration: 2200, ease: 'Sine.out' });
    return b;
  }

  updateBoss(now) {
    const b = this.boss;
    if (!b || this.bossState !== 'fight') return;
    const def = this.bossDef;
    const stunned = now < b.stunUntil;
    const base = this.player.x - TUNING.heroX + b.screenX;
    if (def.id === 'skunk') {
      b.x = base + (b.busy ? 0 : Math.sin(now / 900) * 14);
      b.y = SKUNK_Y + b.hopY;
      if (stunned) b.anims.pause();
      else if (b.anims.isPaused) b.anims.resume();
      else if (!b.busy && !b.anims.isPlaying) b.play('skunk_walk');
    } else {
      b.x = base + Math.sin(now / 700) * 30;
      b.y = 175 + Math.sin(now / 450) * (stunned ? 4 : 22);
    }
    if (!stunned && !b.busy && now > this.bossNextAttack && b.screenX < 820) {
      const busyMs = def.id === 'skunk' ? this.skunkAttack() : this.flatulorAttack();
      this.bossNextAttack = now + busyMs + 1500 + 900 * (b.hp / def.hp);
    }
  }

  bossFog(x, y) {
    const f = this.fogs.create(x, y, 'fog');
    f.setDepth(13).setAlpha(0.9);
    f.body.setAllowGravity(false);
    f.body.setSize(150, 200);
    f.setVelocityX(this.speed - 240);
  }

  flatulorAttack() {
    const b = this.boss;
    const kinds = ['minions', 'burp', 'rain', 'fog'];
    const k = kinds[this.bossAttackIdx++ % kinds.length];
    switch (k) {
      case 'minions':
        for (let i = 0; i < 2; i++) {
          const e = this.spawnEnemy('minion', b.x - 60 + i * 60, b.y + 60);
          e.setVelocity(-60 - i * 60, -150);
        }
        Sfx.play('roar');
        break;
      case 'burp':
        this.spawnBurp(b.x - 110, GROUND_Y - 52, 1.4);
        break;
      case 'rain':
        for (let i = 0; i < 3; i++) {
          const s = this.shots.create(b.x - 60, b.y + 50, 'slop');
          s.kind = 'slop';
          s.setDepth(8);
          s.body.setSize(16, 14);
          s.setVelocity(this.speed - 220 - i * 110, -120);
        }
        Sfx.play('slop');
        break;
      default:
        this.bossFog(b.x - 120, GROUND_Y - 120);
        Sfx.play('whoosh');
        break;
    }
    return 200;
  }

  // Returns how long the attack keeps Skunkzilla busy (ms).
  skunkAttack() {
    const b = this.boss;
    const kinds = ['babies', 'stomp', 'spray', 'fog', 'stomp', 'spray'];
    const k = kinds[this.bossAttackIdx++ % kinds.length];
    const angry = b.hp < this.bossDef.hp * 0.5;
    // Each attack gets an id; stunning the boss bumps it, which cancels the attack's
    // pending steps (see stunBoss).
    const id = ++b.attackId;
    const live = () => this.bossLive(b) && b.attackId === id;
    b.attackTweens = [];
    const tween = (cfg) => b.attackTweens.push(this.tweens.add(cfg));
    switch (k) {
      case 'babies': {
        const n = angry ? 3 : 2;
        for (let i = 0; i < n; i++) {
          this.time.delayedCall(i * 380, () => {
            if (!live()) return;
            const e = this.spawnEnemy('skunklet', b.x - 80, GROUND_Y - 40);
            e.setVelocity(-140, -320);
            Sfx.play('squeak');
          });
        }
        return n * 380;
      }
      case 'stomp':
        // Crouch (warning), hop, then slam: a mud shockwave rolls along the ground. Jump it!
        b.busy = true;
        b.anims.stop();
        b.setFrame('crouch');
        this.floatText(b.x - 20, b.y - 150, '!', '#ff5a4a', 44);
        this.time.delayedCall(550, () => {
          if (!live()) return;
          b.setFrame('jump');
          Sfx.play('boing');
          tween({
            targets: b, hopY: -170, duration: 300, ease: 'Quad.out',
            onComplete: () => tween({ targets: b, hopY: 0, duration: 260, ease: 'Quad.in', onComplete: () => this.skunkSlam(b, angry, live) }),
          });
        });
        return 1250;
      case 'spray':
        // Turns round and wiggles (weak spot: double damage), then sprays stink balls.
        b.busy = true;
        b.anims.stop();
        b.setFrame('tailup').setFlipX(true);
        b.weakUntil = this.clock + 1900;
        Sfx.play('boing');
        this.floatText(b.x, b.y - 150, 'WIGGLE WIGGLE!', '#ffe14d', 26);
        if (!this.weakHintShown) {
          this.weakHintShown = true;
          bus.emit('toast', 'Blast its wiggly bottom for DOUBLE damage!');
        }
        tween({ targets: b, angle: { from: -6, to: 6 }, duration: 110, yoyo: true, repeat: 7 });
        this.time.delayedCall(900, () => {
          if (live()) this.skunkSpray(b, angry);
        });
        this.time.delayedCall(1900, () => {
          if (!live()) return;
          b.setFlipX(false).setAngle(0);
          b.play('skunk_walk');
          b.busy = false;
        });
        return 1900;
      default:
        this.bossFog(b.x - 140, GROUND_Y - 120);
        Sfx.play('spray');
        return 300;
    }
  }

  skunkSlam(b, angry, live) {
    if (!live()) return;
    b.setFrame('crouch');
    this.cameras.main.shake(320, 0.016);
    Sfx.play('slam');
    this.dustFx.explode(14, b.x - 60, GROUND_Y - 6);
    this.spawnWave(b.x - 120);
    if (angry) {
      this.time.delayedCall(750, () => {
        if (live()) this.spawnWave(b.x - 120);
      });
    }
    this.time.delayedCall(250, () => {
      if (!live()) return;
      b.play('skunk_walk');
      b.busy = false;
    });
  }

  spawnWave(x) {
    const s = this.shots.create(x, GROUND_Y - 29, 'wave');
    s.kind = 'wave';
    s.setDepth(8).setScale(1.3);
    s.body.setAllowGravity(false);
    s.body.setSize(40, 30).setOffset(6, 12);
    s.setVelocityX(this.speed - 320);
  }

  skunkSpray(b, angry) {
    Sfx.play('spray');
    // The sprite is flipped, so the tail is on Skunkzilla's left, facing Mason.
    const tx = b.x - 90;
    const ty = b.y - 60;
    this.greenFx.explode(26, tx, ty);
    this.cameras.main.flash(160, 120, 200, 60);
    const flight = 0.9;
    // Where each stink ball lands, as a screen x at the moment it lands.
    const landAt = angry ? [430, 560] : [450];
    for (const sx of landAt) this.lobGas(tx, ty, this.player.x + this.speed * flight + sx - TUNING.heroX, flight);
  }

  lobGas(x, y, landX, flight) {
    const s = this.shots.create(x, y, 'gasball');
    s.kind = 'gas';
    s.setDepth(8);
    s.body.setSize(28, 24).setOffset(8, 6);
    const vy = (GROUND_Y - 24 - y - 0.5 * TUNING.gravity * flight * flight) / flight;
    s.setVelocity((landX - x) / flight, vy);
    s.setAngularVelocity(-240);
  }

  // SHART stun. A stunned Skunkzilla drops whatever attack it was winding up.
  stunBoss(until) {
    const b = this.boss;
    b.stunUntil = until;
    if (this.bossDef.id !== 'skunk') return;
    b.attackId++;
    b.attackTweens.forEach((t) => t.stop());
    b.attackTweens = [];
    b.busy = false;
    b.weakUntil = 0;
    b.anims.stop();
    b.setFlipX(false).setAngle(0).setFrame('hurt');
    if (b.hopY) this.tweens.add({ targets: b, hopY: 0, duration: 220, ease: 'Quad.in' });
    this.bossNextAttack = Math.max(this.bossNextAttack, until + 700);
  }

  hitBoss(dmg) {
    const b = this.boss;
    if (!b || this.bossState !== 'fight') return;
    const def = this.bossDef;
    const weak = def.weakMult && this.clock < b.weakUntil;
    const d = weak ? dmg * def.weakMult : dmg;
    b.hp -= d;
    Sfx.play('bossHit');
    b.setTintFill(0xffffff);
    this.time.delayedCall(80, () => b.active && b.clearTint());
    this.floatText(b.x, b.y - 100, weak ? `BUTT SHOT! -${d}` : `-${d}`, weak ? '#7dff3a' : '#fff35a', weak ? 30 : 28);
    bus.emit('boss', { name: def.name, hp: Math.max(0, b.hp), max: def.hp });
    if (b.hp <= 0) this.defeatBoss();
  }

  defeatBoss() {
    const b = this.boss;
    const def = this.bossDef;
    this.bossState = 'done';
    this.bossColliders.forEach((c) => c.destroy());
    this.bossColliders = [];
    this.boss = null;
    this.tweens.killTweensOf(b);
    this.run.score += def.score;
    Sfx.fart('boss');
    Music.stop();
    this.time.delayedCall(1300, () => Sfx.play('fanfare'));
    this.time.delayedCall(2800, () => {
      if (!this.over && !this.riding) Music.play(this.def.music);
    });
    this.cameras.main.shake(1200, 0.02);
    for (let i = 0; i < 5; i++) {
      this.time.delayedCall(i * 220, () => this.rainbowFx.explode(40, b.x + Phaser.Math.Between(-80, 80), b.y + Phaser.Math.Between(-60, 60)));
    }
    b.anims.stop();
    if (def.id === 'skunk') {
      // Deflates like a balloon and whizzes off.
      b.setFlipX(false).setAngle(0).setFrame('hurt');
      this.tweens.add({ targets: b, x: b.x + 260, y: b.y - 320, scale: 0.15, alpha: 0, angle: -900, duration: 1800, ease: 'Cubic.in', onComplete: () => b.destroy() });
    } else {
      this.tweens.add({ targets: b, scale: 0.1, alpha: 0, angle: 540, duration: 1600, ease: 'Cubic.in', onComplete: () => b.destroy() });
    }
    // Everything the boss threw vanishes with it, so a beaten boss can't still cost a heart.
    for (const s of alive(this.shots)) this.popShot(s);
    for (const e of alive(this.enemies)) if (!e.dying) this.killEnemy(e);
    for (const o of [...alive(this.fogs), ...alive(this.clouds).filter((c) => c.fromBoss)]) {
      this.tweens.killTweensOf(o);
      this.greenFx.explode(4, o.x, o.y);
      o.destroy();
    }
    for (let i = 0; i < def.drop; i++) this.addBean(this.player.x + 220 + i * 34, GROUND_Y - 50 - (i % 3) * 34, i % 10 === 9);
    bus.emit('boss', null);
    bus.emit('banner', `${def.name} is defeated!`, 'Now run to the Golden Throne!');
    this.hudDirty = true;
  }

  // ---------- fartimal ----------
  updatePal(now, dt) {
    const pal = this.pal;
    if (!pal) return;
    const p = this.player;
    const tx = p.x - 64;
    const groundY = GROUND_Y - 21;
    let ty;
    if (this.riding) ty = p.y + 44;
    else ty = Math.min(groundY, p.y + 22) - Math.abs(Math.sin(now / 140)) * 6;
    pal.x += (tx - pal.x) * Math.min(1, 10 * dt);
    pal.y += (ty - pal.y) * Math.min(1, 8 * dt);
    if (this.fartimalId === 'stinky' && !this.over && !this.riding && now > this.palNextPuff) {
      const target = alive(this.enemies).find((e) => e.x > p.x && e.x - p.x < 560 && !e.dying);
      if (target) {
        this.palNextPuff = now + 6000;
        this.fireSbd(pal.x + 30, pal.y, 0.65, 0.5);
        Sfx.fart('sbd');
        this.floatText(pal.x, pal.y - 30, 'pfft!', '#b6e05a', 16);
      }
    }
  }

  // ---------- effects & cleanup ----------
  updateEffects(now, dt) {
    for (const s of alive(this.farts)) {
      const k = (now - s.born) / (s.life - s.born);
      s.setScale(1.1 + k * 0.5).setAlpha(1 - k * 0.5);
      if (now > s.life) s.destroy();
    }
    for (const b of alive(this.bubbles)) {
      if (now > b.life) {
        this.puffFx.explode(3, b.x, b.y);
        b.destroy();
      }
    }
    for (const g of alive(this.goos)) if (now > g.life) g.destroy();
    this.effects = this.effects.filter((e) => e.update(now, dt));
  }

  cleanup() {
    const left = this.cameras.main.scrollX - 320;
    for (const g of [this.ground, this.platforms]) {
      for (const o of alive(g)) if (o.x + o.width < left) o.destroy();
    }
    for (const g of [this.beans, this.enemies, this.clouds, this.fogs, this.shots, this.farts, this.bubbles, this.goos]) {
      for (const o of alive(g)) {
        if (o.x < left || o.y > GAME_H + 220) {
          this.tweens.killTweensOf(o);
          o.destroy();
        }
      }
    }
    this.segments = this.segments.filter((s) => s.x1 >= left);
  }

  floatText(x, y, str, color = '#ffffff', size = 22) {
    const t = this.add.text(x, y, str, {
      fontFamily: FONT, fontSize: `${size}px`, color, stroke: '#1d1820', strokeThickness: 5,
    }).setOrigin(0.5).setDepth(20);
    this.tweens.add({ targets: t, y: y - 50, alpha: 0, duration: 950, ease: 'Cubic.out', onComplete: () => t.destroy() });
  }

  emitHud() {
    this.hudDirty = false;
    const d = this.def;
    const r = this.run;
    bus.emit('hud', {
      hearts: r.hearts,
      maxHearts: TUNING.hearts,
      shield: r.shield,
      beans: r.beans,
      score: r.score,
      endless: !!d.endless,
      distance: Math.floor(this.player.x / 10),
      progress: d.endless ? 0 : Math.min(1, this.player.x / this.levelEndX),
      fartIdx: this.fartIdx,
      farts: this.unlockedFarts.map((f) => ({ id: f.id, emoji: f.emoji, name: f.name, cost: this.fartCost(f) })),
      gadgets: { ...this.gadgets },
      riding: this.riding,
    });
  }

  // ---------- end of level ----------
  win() {
    if (this.over) return;
    this.over = true;
    Music.stop();
    this.won = true;
    const p = this.player;
    const t = this.toilet;
    p.body.setVelocity(0, 0);
    p.body.setAllowGravity(false);
    p.body.enable = false;
    p.anims.stop();
    p.setFlipX(false).setAlpha(1).setFrame('sit');
    this.stars.setVisible(false);
    this.tweens.add({ targets: p, x: t.x + 2, y: t.y - 19, duration: 520, ease: 'Back.out' });
    Sfx.play('victory');
    for (let i = 0; i < 4; i++) {
      this.time.delayedCall(i * 250, () => this.rainbowFx.explode(30, t.x + Phaser.Math.Between(-60, 60), t.y - 80));
    }
    this.sparkFx.explode(20, t.x, t.y - 40);
    this.emitHud();
    this.time.delayedCall(2400, () => this.finish(true));
  }

  fail() {
    if (this.over) return;
    this.over = true;
    Music.stop();
    this.won = false;
    const p = this.player;
    p.anims.stop();
    p.setFrame('hurt').setAlpha(1).setFlipX(false);
    p.body.enable = false;
    this.stars.setVisible(false);
    if (p.y < GAME_H) {
      this.tweens.add({
        targets: p, y: p.y - 80, duration: 320, ease: 'Quad.out',
        onComplete: () => this.tweens.add({ targets: p, y: GAME_H + 140, duration: 700, ease: 'Quad.in' }),
      });
    }
    Sfx.play('sad');
    this.emitHud();
    this.time.delayedCall(1900, () => this.finish(false));
  }

  finish(won) {
    const d = this.def;
    const r = this.run;
    const save = Save.get();
    const distance = Math.floor(this.player.x / 10);
    let banked;
    if (d.endless) banked = r.beans;
    else if (won) banked = r.beans + TUNING.winBonus + r.hearts * 5;
    else banked = Math.floor(r.beans * TUNING.failBankRatio);
    const score = r.score + (won ? r.hearts * 500 : 0) + (d.endless ? distance : 0);
    const prevBest = save.best[d.id] || 0;
    const newBest = score > prevBest;
    const last = LEVELS.length;
    const unlockedNext = won && d.num > 0 && d.num < last && save.levelsUnlocked <= d.num;
    const unlockedEndless = won && d.num === 1 && !save.endlessUnlocked;
    const selected = this.unlockedFarts[this.fartIdx]?.id || 'tooter';
    Save.update((s) => {
      s.wallet += banked;
      if (newBest) s.best[d.id] = score;
      for (const [k, v] of Object.entries(r.fartUses)) s.fartUses[k] = (s.fartUses[k] || 0) + v;
      if (won && d.num > 0) s.levelsUnlocked = Math.max(s.levelsUnlocked, Math.min(last, d.num + 1));
      if (won && d.num === 1) s.endlessUnlocked = true;
      s.runs++;
      s.selectedFart = selected;
    });
    bus.emit('levelEnd', {
      won, levelId: d.id, num: d.num, endless: !!d.endless, name: d.name, score,
      best: Math.max(prevBest, score), newBest, banked, kills: r.kills, distance, hearts: r.hearts,
      beansCollected: r.beansCollected, unlockedNext, unlockedEndless, finalLevel: won && d.num === last,
    });
  }
}
