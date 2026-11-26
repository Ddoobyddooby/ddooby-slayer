import Phaser from 'phaser';
import { Big } from '../core/bignum';
import { SKILLS, STAGE, type SkillId } from '../core/balance';
import { bossFailed, bossKilled, bossReady, heroDied, mobKilled, tickPassive } from '../core/actions';
import { rollAttack, skillDamage, skillDef, stageInfo } from '../core/formulas';
import { store } from '../game/store';
import { paletteFor } from './BootScene';

export const VIEW_W = 720;
export const VIEW_H = 600;
const GROUND_Y = 470;
const HERO_X = 190;
const ENGAGE_GAP = 92;
const MOB_SPACING = 64;
const RUN_SPEED = 260; // px/s world scroll while no enemy is engaged
const MOB_ATTACK_INTERVAL = 1.4;
const BOSS_ATTACK_INTERVAL = 1.8;

interface Enemy {
  root: Phaser.GameObjects.Container;
  body: Phaser.GameObjects.Image;
  shadow: Phaser.GameObjects.Image;
  hpBar: Phaser.GameObjects.Graphics;
  hp: Big;
  maxHp: Big;
  atk: Big;
  boss: boolean;
  dead: boolean;
  attackTimer: number;
  slot: number;
}

export class BattleScene extends Phaser.Scene {
  private sky!: Phaser.GameObjects.Graphics;
  private hills!: Phaser.GameObjects.TileSprite;
  private hills2!: Phaser.GameObjects.TileSprite;
  private ground!: Phaser.GameObjects.TileSprite;
  private hero!: Phaser.GameObjects.Container;
  private heroBody!: Phaser.GameObjects.Image;
  private sword!: Phaser.GameObjects.Image;
  private rageAura!: Phaser.GameObjects.Ellipse;
  private sparks!: Phaser.GameObjects.Particles.ParticleEmitter;
  private coins!: Phaser.GameObjects.Particles.ParticleEmitter;

  private enemies: Enemy[] = [];
  private heroHp: Big = Big.ONE;
  private lastMaxHp: Big | null = null;
  private passiveAcc = 0;
  private heroDead = false;
  private attackCd = 0.4;
  private hitstopMs = 0;
  private bossTimer = 0;
  private bossActive = false;
  private spawnCd = 0.3;
  private skillCd: Record<SkillId, number> = { slash: 1, whirl: 2, thunder: 3, rage: 4 };
  private rageLeft = 0;
  private paletteChapter = 0;
  private rng = Math.random;

  constructor() {
    super('battle');
  }

  create(): void {
    this.sky = this.add.graphics();
    this.hills2 = this.add.tileSprite(0, GROUND_Y - 230, VIEW_W, 200, 'hills').setOrigin(0, 0).setAlpha(0.55);
    this.hills = this.add.tileSprite(0, GROUND_Y - 170, VIEW_W, 200, 'hills').setOrigin(0, 0);
    this.ground = this.add.tileSprite(0, GROUND_Y, VIEW_W, VIEW_H - GROUND_Y, 'ground').setOrigin(0, 0);
    this.applyPalette();

    this.rageAura = this.add.ellipse(HERO_X, GROUND_Y - 40, 120, 130, 0xff3b3b, 0.0);
    this.hero = this.add.container(HERO_X, GROUND_Y);
    const shadow = this.add.image(0, 2, 'shadow').setScale(0.8, 1);
    this.heroBody = this.add.image(0, -40, 'hero');
    this.sword = this.add.image(18, -36, 'sword').setOrigin(0.5, 0.92).setAngle(-30);
    this.hero.add([shadow, this.heroBody, this.sword]);
    this.hero.setScale(1.15);

    this.sparks = this.add.particles(0, 0, 'spark', {
      speed: { min: 120, max: 420 },
      angle: { min: -160, max: 20 },
      scale: { start: 1, end: 0 },
      lifespan: { min: 200, max: 420 },
      gravityY: 600,
      tint: [0xffffff, 0xfff3b0, 0xffd166],
      emitting: false,
    });
    this.coins = this.add.particles(0, 0, 'coin', {
      speed: { min: 160, max: 320 },
      angle: { min: -130, max: -50 },
      gravityY: 900,
      lifespan: 700,
      scale: { start: 1, end: 0.6 },
      emitting: false,
    });
    this.sparks.setDepth(20);
    this.coins.setDepth(19);

    this.heroHp = store.stats().maxHp;
    this.scale.on('resize', () => this.cameras.main.setSize(VIEW_W, VIEW_H));
  }

  // ---------- visuals ----------

  private applyPalette(): void {
    const chapter = stageInfo(store.state.stage).chapter;
    if (chapter === this.paletteChapter) return;
    this.paletteChapter = chapter;
    const [top, bottom, hill, ground] = paletteFor(chapter);
    this.sky.clear();
    this.sky.fillGradientStyle(top, top, bottom, bottom, 1);
    this.sky.fillRect(0, 0, VIEW_W, GROUND_Y);
    this.hills.setTint(hill);
    this.hills2.setTint(Phaser.Display.Color.ValueToColor(hill).lighten(12).color);
    this.ground.setTint(ground);
  }

  private damageText(x: number, y: number, amount: Big, crit: boolean, color?: string): void {
    const txt = this.add
      .text(x + Phaser.Math.Between(-14, 14), y, amount.format() + (crit ? '!' : ''), {
        fontFamily: 'Jua, "Arial Rounded MT Bold", sans-serif',
        fontSize: crit ? '40px' : '28px',
        color: color ?? (crit ? '#ffd23f' : '#ffffff'),
        stroke: crit ? '#b3261e' : '#1b1b2f',
        strokeThickness: crit ? 7 : 5,
      })
      .setOrigin(0.5)
      .setDepth(30);
    if (crit) txt.setScale(1.6);
    this.tweens.add({ targets: txt, scale: 1, duration: 140, ease: 'Back.Out' });
    this.tweens.add({
      targets: txt,
      y: y - 70,
      alpha: 0,
      delay: 260,
      duration: 520,
      ease: 'Cubic.In',
      onComplete: () => txt.destroy(),
    });
  }

  private hitstop(ms: number): void {
    this.hitstopMs = Math.max(this.hitstopMs, ms);
  }

  private flash(e: Enemy): void {
    e.body.setTint(0xffffff).setTintMode(Phaser.TintModes.FILL);
    this.time.delayedCall(70, () => {
      if (!e.dead) e.body.clearTint().setTintMode(Phaser.TintModes.MULTIPLY);
      this.tintEnemy(e);
    });
  }

  private tintEnemy(e: Enemy): void {
    if (e.dead) return;
    const mobColor = paletteFor(stageInfo(store.state.stage).chapter)[4];
    e.body.setTint(e.boss ? Phaser.Display.Color.ValueToColor(mobColor).darken(25).color : mobColor);
  }

  // ---------- enemies ----------

  private spawnEnemy(boss: boolean, slot: number): void {
    const info = stageInfo(store.state.stage);
    const key = boss ? 'boss' : 'mob';
    const root = this.add.container(VIEW_W + 80 + slot * MOB_SPACING, GROUND_Y);
    const shadow = this.add.image(0, 2, 'shadow').setScale(boss ? 2 : 0.95, boss ? 1.4 : 1);
    const body = this.add.image(0, 0, key).setOrigin(0.5, 1);
    const hpBar = this.add.graphics();
    root.add([shadow, body, hpBar]);
    root.setDepth(10 - slot);
    const e: Enemy = {
      root,
      body,
      shadow,
      hpBar,
      hp: boss ? info.bossHp : info.mobHp,
      maxHp: boss ? info.bossHp : info.mobHp,
      atk: boss ? info.bossAtk : info.mobAtk,
      boss,
      dead: false,
      attackTimer: (boss ? BOSS_ATTACK_INTERVAL : MOB_ATTACK_INTERVAL) * (0.6 + this.rng() * 0.6),
      slot,
    };
    this.tintEnemy(e);
    // idle squash loop
    this.tweens.add({
      targets: body,
      scaleY: 0.92,
      scaleX: 1.06,
      yoyo: true,
      repeat: -1,
      duration: 380 + this.rng() * 120,
      ease: 'Sine.InOut',
    });
    if (boss) {
      root.setScale(0.2);
      this.tweens.add({ targets: root, scale: 1, duration: 500, ease: 'Back.Out' });
      this.cameras.main.shake(300, 0.008);
    }
    this.enemies.push(e);
    this.drawHpBar(e);
  }

  private drawHpBar(e: Enemy): void {
    e.hpBar.clear();
    if (e.boss || e.dead) return; // boss HP lives in the HUD
    const w = 56;
    const r = Math.max(0, Math.min(1, e.hp.ratio(e.maxHp)));
    e.hpBar.fillStyle(0x000000, 0.55).fillRoundedRect(-w / 2 - 2, -76, w + 4, 9, 3);
    e.hpBar.fillStyle(0xff4d6d, 1).fillRoundedRect(-w / 2, -74, w * r, 5, 2);
  }

  private aliveEnemies(): Enemy[] {
    return this.enemies.filter((e) => !e.dead);
  }

  private frontEnemy(): Enemy | undefined {
    let best: Enemy | undefined;
    for (const e of this.enemies) if (!e.dead && (!best || e.root.x < best.root.x)) best = e;
    return best;
  }

  private engaged(e: Enemy): boolean {
    return e.root.x <= HERO_X + ENGAGE_GAP + e.slot * MOB_SPACING + (e.boss ? 50 : 0) + 1;
  }

  private damageEnemy(e: Enemy, dmg: Big, crit: boolean, color?: string): void {
    if (e.dead) return;
    e.hp = e.hp.sub(dmg);
    this.damageText(e.root.x, e.root.y - (e.boss ? 150 : 90), dmg, crit, color);
    this.flash(e);
    this.sparks.explode(crit ? 16 : 8, e.root.x - 20, e.root.y - (e.boss ? 70 : 34));
    // knockback (bosses barely move)
    const push = e.boss ? 6 : crit ? 34 : 18;
    this.tweens.add({ targets: e.root, x: e.root.x + push, duration: 70, yoyo: true, ease: 'Quad.Out' });
    if (e.hp.cmp(Big.ZERO) <= 0) this.killEnemy(e);
    else this.drawHpBar(e);
  }

  private killEnemy(e: Enemy): void {
    e.dead = true;
    e.hpBar.clear();
    this.tweens.killTweensOf(e.body);
    // ragdoll-ish launch
    this.tweens.add({
      targets: e.root,
      x: e.root.x + Phaser.Math.Between(180, 320),
      y: e.root.y - Phaser.Math.Between(120, 220),
      angle: Phaser.Math.Between(240, 520),
      alpha: 0,
      duration: 620,
      ease: 'Quad.Out',
      onComplete: () => e.root.destroy(),
    });
    this.coins.explode(e.boss ? 24 : 4, e.root.x, e.root.y - 30);
    if (e.boss) {
      this.bossActive = false;
      bossKilled(store.state);
      this.hitstop(160);
      this.cameras.main.shake(380, 0.014);
      this.cameras.main.flash(180, 255, 240, 200);
      this.applyPalette();
    } else {
      mobKilled(store.state);
    }
    store.changed();
  }

  private clearEnemies(): void {
    for (const e of this.enemies) {
      if (!e.dead) {
        e.dead = true;
        this.tweens.add({ targets: e.root, alpha: 0, duration: 250, onComplete: () => e.root.destroy() });
      }
    }
    this.enemies = [];
  }

  // ---------- hero ----------

  private heroAttack(target: Enemy): void {
    const h = store.stats();
    const roll = rollAttack(h, this.rng);
    const lungeX = HERO_X + 26;
    this.tweens.add({ targets: this.hero, x: lungeX, duration: 70, yoyo: true, ease: 'Quad.Out' });
    this.tweens.add({
      targets: this.sword,
      angle: { from: -110, to: 95 },
      duration: 110,
      ease: 'Cubic.Out',
      onComplete: () => this.tweens.add({ targets: this.sword, angle: -30, duration: 160, ease: 'Sine.Out' }),
    });
    const slash = this.add
      .image(HERO_X + 70, GROUND_Y - 50, 'slash')
      .setScale(roll.crit ? 0.95 : 0.7)
      .setAlpha(0.95)
      .setDepth(15)
      .setAngle(Phaser.Math.Between(-20, 20));
    if (roll.crit) slash.setTint(0xffd166);
    this.tweens.add({ targets: slash, alpha: 0, scale: slash.scale * 1.25, duration: 180, onComplete: () => slash.destroy() });

    for (let i = 0; i < roll.hits; i++) {
      this.time.delayedCall(60 + i * 120, () => {
        const t = target.dead ? this.frontEnemy() : target;
        if (!t || !this.engaged(t)) return;
        this.damageEnemy(t, roll.damage, roll.crit);
        if (roll.crit) {
          this.hitstop(55);
          this.cameras.main.shake(90, 0.006);
        }
      });
    }
  }

  private enemyAttack(e: Enemy): void {
    this.tweens.add({ targets: e.root, x: e.root.x - (e.boss ? 40 : 26), duration: 90, yoyo: true, ease: 'Quad.In' });
    this.time.delayedCall(90, () => {
      if (e.dead || this.heroDead) return;
      this.heroHp = this.heroHp.sub(e.atk);
      this.heroBody.setTint(0xff6b6b);
      this.time.delayedCall(90, () => this.heroBody.clearTint());
      this.damageText(HERO_X, GROUND_Y - 110, e.atk, false, '#ff6b6b');
      if (e.boss) this.cameras.main.shake(120, 0.006);
      if (this.heroHp.cmp(Big.ZERO) <= 0) this.onHeroDeath();
    });
  }

  private onHeroDeath(): void {
    this.heroDead = true;
    this.heroHp = Big.ZERO;
    if (this.bossActive) bossFailed(store.state);
    else heroDied(store.state);
    this.bossActive = false;
    store.changed();
    this.tweens.add({ targets: this.hero, angle: -80, alpha: 0.3, y: GROUND_Y + 10, duration: 400, ease: 'Quad.In' });
    this.cameras.main.shake(250, 0.01);
    this.time.delayedCall(1300, () => {
      this.clearEnemies();
      this.applyPalette();
      this.hero.setAngle(0).setAlpha(1).setY(GROUND_Y);
      this.heroHp = store.stats().maxHp;
      this.heroDead = false;
      this.spawnCd = 0.6;
    });
  }

  // ---------- skills ----------

  private castSkill(id: SkillId): boolean {
    const front = this.frontEnemy();
    const h = store.stats();
    if (id === 'rage') {
      if (!front) return false;
      this.rageLeft = skillDef('rage').buffDuration ?? 8;
      store.battle.rageActive = true;
      this.rageAura.setAlpha(0.28);
      this.tweens.add({ targets: this.rageAura, scale: { from: 0.6, to: 1 }, duration: 260, ease: 'Back.Out' });
      this.cameras.main.flash(120, 255, 80, 80);
      return true;
    }
    const targets = this.aliveEnemies().filter((e) => e.root.x < VIEW_W - 20);
    if (!front || targets.length === 0) return false;
    const dmg = skillDamage(store.state, h, id);

    if (id === 'slash') {
      const wave = this.add.image(HERO_X + 40, GROUND_Y - 50, 'wave').setDepth(16).setScale(0.8);
      const hit = new Set<Enemy>();
      this.tweens.add({
        targets: wave,
        x: VIEW_W + 100,
        duration: 420,
        ease: 'Quad.In',
        onUpdate: () => {
          for (const e of this.aliveEnemies()) {
            if (!hit.has(e) && Math.abs(e.root.x - wave.x) < 50) {
              hit.add(e);
              this.damageEnemy(e, dmg, true, '#90e0ef');
              this.hitstop(40);
            }
          }
        },
        onComplete: () => wave.destroy(),
      });
    } else if (id === 'whirl') {
      const d = skillDef('whirl');
      this.tweens.add({ targets: this.sword, angle: '+=1800', duration: d.hits * 110, ease: 'Linear' });
      for (let i = 0; i < d.hits; i++) {
        this.time.delayedCall(i * 110, () => {
          const ring = this.add.image(HERO_X + 30, GROUND_Y - 46, 'slash').setScale(1.1).setAlpha(0.8).setDepth(15);
          ring.setAngle(i * 72).setTint(0xc77dff);
          this.tweens.add({ targets: ring, alpha: 0, scale: 1.5, duration: 160, onComplete: () => ring.destroy() });
          for (const e of this.aliveEnemies()) if (e.root.x < HERO_X + 260) this.damageEnemy(e, dmg, false, '#e0aaff');
          this.cameras.main.shake(60, 0.004);
        });
      }
    } else if (id === 'thunder') {
      this.cameras.main.flash(140, 255, 255, 210);
      targets.forEach((e, i) => {
        this.time.delayedCall(i * 60, () => {
          const bolt = this.add.image(e.root.x, e.root.y - 6, 'bolt').setOrigin(0.5, 1).setDepth(18).setScale(1, 0.1);
          this.tweens.add({ targets: bolt, scaleY: 1.1, duration: 70, ease: 'Expo.Out' });
          this.tweens.add({ targets: bolt, alpha: 0, delay: 140, duration: 200, onComplete: () => bolt.destroy() });
          this.damageEnemy(e, dmg, true, '#ffe066');
        });
      });
      this.hitstop(90);
      this.cameras.main.shake(260, 0.012);
    }
    return true;
  }

  // ---------- loop ----------

  update(_time: number, deltaMs: number): void {
    if (this.hitstopMs > 0) {
      this.hitstopMs -= deltaMs;
      this.tweens.timeScale = 0.08;
      this.time.timeScale = 0.08;
      this.publish();
      return;
    }
    this.tweens.timeScale = 1;
    this.time.timeScale = 1;
    const dt = Math.min(deltaMs, 100) / 1000;
    const s = store.state;
    const h = store.stats();

    // passive income: settle once per second so the HUD ticks visibly
    this.passiveAcc += dt;
    if (this.passiveAcc >= 1) {
      const secs = Math.floor(this.passiveAcc);
      this.passiveAcc -= secs;
      const gained = tickPassive(s, secs);
      store.changed();
      window.dispatchEvent(new CustomEvent('passive-gold', { detail: gained.format() }));
    }

    // max HP grew (upgrade/gear): grant the difference so the bar keeps its ratio
    if (this.lastMaxHp && h.maxHp.cmp(this.lastMaxHp) > 0 && !this.heroDead) {
      this.heroHp = this.heroHp.add(h.maxHp.sub(this.lastMaxHp));
    }
    this.lastMaxHp = h.maxHp;

    // regen + rage
    if (!this.heroDead) {
      this.heroHp = this.heroHp.add(h.regen.mul(dt)).min(h.maxHp);
      if (this.rageLeft > 0) {
        this.rageLeft -= dt;
        if (this.rageLeft <= 0) {
          store.battle.rageActive = false;
          this.tweens.add({ targets: this.rageAura, alpha: 0, duration: 200 });
        }
      }
    }

    // drop finished corpses and close ranks so the next enemy steps up
    this.enemies = this.enemies.filter((e) => !e.dead || e.root.active);
    const alive = this.aliveEnemies().sort((a, b) => a.root.x - b.root.x);
    alive.forEach((e, i) => {
      if (e.slot !== i) {
        e.slot = i;
        e.root.setDepth(10 - i);
      }
    });

    // spawning
    if (!this.heroDead && alive.length === 0 && !this.bossActive) {
      this.spawnCd -= dt;
      if (this.spawnCd <= 0) {
        if (bossReady(s) && s.autoBoss) {
          this.bossActive = true;
          this.bossTimer = STAGE.bossTimeSec;
          this.spawnEnemy(true, 0);
        } else {
          const remaining = STAGE.mobsPerStage - s.stageKills;
          const n = remaining > 0 ? Math.min(3, remaining) : 3; // farming once quota is met
          for (let i = 0; i < n; i++) this.spawnEnemy(false, i);
        }
        this.spawnCd = 0.25;
      }
    }

    // movement: enemies walk in; world scrolls while nobody is engaged
    const anyEngaged = alive.some((e) => this.engaged(e));
    if (!anyEngaged && !this.heroDead) {
      const scroll = RUN_SPEED * dt;
      this.ground.tilePositionX += scroll;
      this.hills.tilePositionX += scroll * 0.35;
      this.hills2.tilePositionX += scroll * 0.15;
      this.heroBody.y = -40 + Math.sin(this.time.now / 70) * 3;
    } else {
      this.heroBody.y = -40;
    }
    for (const e of alive) {
      const stopX = HERO_X + ENGAGE_GAP + e.slot * MOB_SPACING + (e.boss ? 50 : 0);
      if (e.root.x > stopX) e.root.x = Math.max(stopX, e.root.x - (RUN_SPEED + 60) * dt);
      else if (!this.heroDead) {
        e.attackTimer -= dt;
        if (e.attackTimer <= 0 && (e.slot === 0 || e.boss)) {
          this.enemyAttack(e);
          e.attackTimer = e.boss ? BOSS_ATTACK_INTERVAL : MOB_ATTACK_INTERVAL;
        }
      }
    }

    // hero auto-attack
    if (!this.heroDead) {
      this.attackCd -= dt;
      const front = this.frontEnemy();
      if (front && this.engaged(front) && this.attackCd <= 0) {
        this.heroAttack(front);
        this.attackCd = 1 / h.aspd;
      }
      // skills auto-cast
      for (const def of SKILLS) {
        if (s.skillLevels[def.id] <= 0) continue;
        this.skillCd[def.id] = Math.max(0, this.skillCd[def.id] - dt);
        if (this.skillCd[def.id] === 0 && front && this.engaged(front) && this.castSkill(def.id)) {
          this.skillCd[def.id] = def.cooldown;
        }
      }
    }

    // boss timer
    if (this.bossActive && !this.heroDead) {
      this.bossTimer -= dt;
      if (this.bossTimer <= 0) {
        this.bossActive = false;
        bossFailed(s);
        store.changed();
        this.clearEnemies();
        this.spawnCd = 0.8;
      }
    }

    this.rageAura.setPosition(this.hero.x, GROUND_Y - 44);
    this.publish();
  }

  private publish(): void {
    const b = store.battle;
    const h = store.stats();
    b.heroHpRatio = this.heroDead ? 0 : Math.max(0, Math.min(1, this.heroHp.ratio(h.maxHp)));
    b.bossActive = this.bossActive;
    b.bossTimeLeft = Math.max(0, this.bossTimer);
    const boss = this.enemies.find((e) => e.boss && !e.dead);
    b.bossHpRatio = boss ? Math.max(0, boss.hp.ratio(boss.maxHp)) : 0;
    for (const def of SKILLS) b.skillCooldowns[def.id] = this.skillCd[def.id] / def.cooldown;
  }

  /** Called by the HUD when the player taps "boss challenge". */
  challengeBoss(): void {
    store.state.autoBoss = true;
    store.changed();
  }
}
