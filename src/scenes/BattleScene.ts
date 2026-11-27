import Phaser from 'phaser';
import { Big } from '../core/bignum';
import { SKILLS, STAGE, type SkillId } from '../core/balance';
import { bossFailed, bossKilled, bossReady, heroDied, mobKilled, tickPassive } from '../core/actions';
import { rollAttack, skillDamage, skillDef, stageInfo } from '../core/formulas';
import {
  DUNGEON,
  canEnter,
  enterGold,
  finishGem,
  finishGold,
  gemDungeonInfo,
  goldDungeonInfo,
  type DungeonKind,
} from '../core/dungeon';
import { rollDaily } from '../core/quests';
import { store } from '../game/store';
import { DUNGEON_PALETTES, paletteFor } from './BootScene';
import { HERO_SWINGS, POSES, Stickman, type HeadKind, type WeaponKind } from './stickman';

export const VIEW_W = 720;
export const VIEW_H = 600;
const GROUND_Y = 500;
const HERO_X = 170;
const HERO_SCALE = 1.55;
const BOSS_SCALE = 2.4;
const ENGAGE_GAP = 104;
const MOB_SPACING = 60;
const RUN_SPEED = 280; // px/s world scroll while no enemy is engaged
const MOB_ATTACK_INTERVAL = 1.4;
const BOSS_ATTACK_INTERVAL = 1.8;
const HERO_COLOR = 0x16161d;
const HERO_GLOW = 0x8fd3ff;
const RAGE_COLOR = 0x8a0014;
const RAGE_GLOW = 0xff5a5a;
const COMBO_RESET_SEC = 1.6;

const FONT = 'Jua, "Arial Rounded MT Bold", sans-serif';

type DmgKind = 'normal' | 'crit' | 'skill' | 'hurt' | 'gold';

/** What the HUD shows when a dungeon run ends. */
export type DungeonResult =
  | { kind: 'gold'; kills: number; gold: string }
  | { kind: 'gem'; level: number; cleared: boolean; gems: number };

interface DungeonRun {
  kind: DungeonKind;
  level: number;
  timeLeft: number;
  kills: number;
  bossSpawned: boolean;
}

interface Enemy {
  stick: Stickman;
  root: Phaser.GameObjects.Container;
  hpBar: Phaser.GameObjects.Graphics;
  hp: Big;
  maxHp: Big;
  atk: Big;
  boss: boolean;
  dead: boolean;
  attackTimer: number;
  slot: number;
  scale: number;
  color: number;
}

export class BattleScene extends Phaser.Scene {
  private sky!: Phaser.GameObjects.Graphics;
  private hills!: Phaser.GameObjects.TileSprite;
  private hills2!: Phaser.GameObjects.TileSprite;
  private ground!: Phaser.GameObjects.TileSprite;
  private groundLine!: Phaser.GameObjects.Graphics;
  private hero!: Stickman;
  private rageAura!: Phaser.GameObjects.Ellipse;
  private sparks!: Phaser.GameObjects.Particles.ParticleEmitter;
  private coins!: Phaser.GameObjects.Particles.ParticleEmitter;
  private comboBox!: Phaser.GameObjects.Container;
  private comboNum!: Phaser.GameObjects.Text;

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
  private paletteKey = '';
  private palette: readonly number[] = paletteFor(1);
  private dungeon: DungeonRun | null = null;
  private swingIdx = 0;
  private combo = 0;
  private comboTimer = 0;
  private rng = Math.random;

  constructor() {
    super('battle');
  }

  create(): void {
    this.sky = this.add.graphics();
    this.hills2 = this.add.tileSprite(0, GROUND_Y - 230, VIEW_W, 200, 'hills').setOrigin(0, 0);
    this.hills = this.add.tileSprite(0, GROUND_Y - 170, VIEW_W, 200, 'hills').setOrigin(0, 0);
    this.ground = this.add.tileSprite(0, GROUND_Y, VIEW_W, VIEW_H - GROUND_Y, 'ground').setOrigin(0, 0);
    this.groundLine = this.add.graphics();
    this.applyPalette();

    this.rageAura = this.add.ellipse(HERO_X, GROUND_Y - 80, 160, 220, 0xff3b3b, 0).setDepth(11);
    this.hero = new Stickman(this, HERO_X, GROUND_Y, {
      color: HERO_COLOR,
      facing: 1,
      weapon: 'sword',
      head: 'scarf',
      thickness: 5,
      glow: HERO_GLOW,
    });
    this.hero.root.setScale(HERO_SCALE).setDepth(12);

    this.sparks = this.add.particles(0, 0, 'spark', {
      speed: { min: 140, max: 460 },
      angle: { min: -170, max: 10 },
      scale: { start: 0.9, end: 0 },
      lifespan: { min: 200, max: 420 },
      gravityY: 700,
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
    this.sparks.setDepth(22);
    this.coins.setDepth(19);

    this.comboNum = this.add
      .text(0, 0, '0', { fontFamily: FONT, fontSize: '64px', color: '#ffffff', stroke: '#16161d', strokeThickness: 9 })
      .setOrigin(1, 0.5);
    const comboLabel = this.add
      .text(0, 38, 'COMBO', { fontFamily: FONT, fontSize: '24px', color: '#ffd23f', stroke: '#16161d', strokeThickness: 6 })
      .setOrigin(1, 0.5);
    this.comboBox = this.add.container(VIEW_W - 22, 120, [this.comboNum, comboLabel]).setDepth(40).setAlpha(0);

    this.heroHp = store.stats().maxHp;
    this.scale.on('resize', () => this.cameras.main.setSize(VIEW_W, VIEW_H));
  }

  // ---------- visuals ----------

  private applyPalette(): void {
    const chapter = stageInfo(store.state.stage).chapter;
    const key = this.dungeon ? `d-${this.dungeon.kind}` : `c-${chapter}`;
    if (key === this.paletteKey) return;
    this.paletteKey = key;
    this.palette = this.dungeon ? DUNGEON_PALETTES[this.dungeon.kind] : paletteFor(chapter);
    const [top, bottom, hill, ground] = this.palette;
    this.sky.clear();
    this.sky.fillGradientStyle(top, top, bottom, bottom, 1);
    this.sky.fillRect(0, 0, VIEW_W, GROUND_Y);
    this.hills.setTint(hill);
    this.hills2.setTint(Phaser.Display.Color.ValueToColor(hill).lighten(14).color);
    this.ground.setTint(ground);
    this.groundLine.clear();
    this.groundLine.fillStyle(Phaser.Display.Color.ValueToColor(ground).darken(30).color, 1);
    this.groundLine.fillRect(0, GROUND_Y - 2, VIEW_W, 4);
  }

  /**
   * Punchy damage number: pops in oversized, settles, drifts up and fades.
   * Numbers deliberately pile up on top of each other — a burst of overlapping
   * hits reads as more impact than a tidy column.
   */
  private damageText(x: number, y: number, text: string, kind: DmgKind, color?: string): void {
    const st = {
      normal: { size: 38, fill: '#ffffff', stroke: '#16161d', sw: 8, pop: 2.1 },
      crit: { size: 60, fill: '#ffd23f', stroke: '#a3001b', sw: 10, pop: 3 },
      skill: { size: 42, fill: color ?? '#90e0ef', stroke: '#16161d', sw: 9, pop: 2.4 },
      hurt: { size: 30, fill: '#ff4d4d', stroke: '#ffffff', sw: 6, pop: 1.6 },
      gold: { size: 30, fill: '#ffd23f', stroke: '#5a3d00', sw: 7, pop: 1.8 },
    }[kind];
    y += Phaser.Math.Between(-10, 10);

    const txt = this.add
      .text(0, 0, text, {
        fontFamily: FONT,
        fontSize: `${st.size}px`,
        color: st.fill,
        stroke: st.stroke,
        strokeThickness: st.sw,
      })
      .setOrigin(0.5);
    const parts: Phaser.GameObjects.GameObject[] = [txt];
    if (kind === 'crit') {
      parts.unshift(
        this.add
          .text(0, -42, 'CRITICAL', {
            fontFamily: FONT,
            fontSize: '22px',
            color: '#ff3b3b',
            stroke: '#ffffff',
            strokeThickness: 6,
          })
          .setOrigin(0.5),
      );
    }
    const jitter = kind === 'skill' ? 22 : 16;
    const c = this.add.container(x + Phaser.Math.Between(-jitter, jitter), y, parts).setDepth(kind === 'crit' ? 32 : 30);
    c.setScale(st.pop);
    if (kind === 'crit') c.setAngle(Phaser.Math.Between(-12, 12));
    this.tweens.add({ targets: c, scale: 1, angle: 0, duration: 140, ease: 'Back.Out' });
    if (kind === 'crit') {
      this.tweens.add({ targets: txt, x: { from: -5, to: 5 }, duration: 35, yoyo: true, repeat: 3, delay: 140 });
    }
    this.tweens.add({
      targets: c,
      x: c.x + Phaser.Math.Between(-18, 36),
      y: y - (kind === 'crit' ? 95 : 65),
      duration: 700,
      delay: 60,
      ease: 'Cubic.Out',
    });
    this.tweens.add({
      targets: c,
      alpha: 0,
      delay: kind === 'crit' ? 560 : 440,
      duration: 240,
      onComplete: () => c.destroy(),
    });
  }

  /** Radial streaks + an expanding ring at the impact point. */
  private impactBurst(x: number, y: number, big: boolean, color = 0xffffff): void {
    const n = big ? 10 : 6;
    for (let i = 0; i < n; i++) {
      const a = this.rng() * Math.PI * 2;
      const d = (big ? 80 : 50) * (0.6 + this.rng() * 0.6);
      const s = this.add
        .image(x, y, 'streak')
        .setDepth(21)
        .setRotation(a)
        .setTint(color)
        .setScale(big ? 1.3 : 0.9, big ? 1.1 : 0.8);
      this.tweens.add({
        targets: s,
        x: x + Math.cos(a) * d,
        y: y + Math.sin(a) * d,
        scaleX: 0.1,
        alpha: 0,
        duration: 190,
        ease: 'Quad.Out',
        onComplete: () => s.destroy(),
      });
    }
    const ring = this.add.image(x, y, 'ring').setDepth(21).setScale(0.15).setTint(color).setAlpha(0.9);
    this.tweens.add({
      targets: ring,
      scale: big ? 1.15 : 0.7,
      alpha: 0,
      duration: 210,
      ease: 'Quad.Out',
      onComplete: () => ring.destroy(),
    });
  }

  /** A razor line slicing across the target. */
  private cutLine(x: number, y: number, big: boolean, color = 0xffffff): void {
    const cut = this.add
      .image(x, y, 'cut')
      .setDepth(23)
      .setAngle(Phaser.Math.Between(-40, 40) + (this.rng() < 0.5 ? 0 : 180))
      .setTint(color)
      .setScale(0, big ? 1.4 : 1);
    this.tweens.add({ targets: cut, scaleX: big ? 1.3 : 0.85, duration: 60, ease: 'Expo.Out' });
    this.tweens.add({ targets: cut, scaleY: 0, alpha: 0, delay: 70, duration: 150, onComplete: () => cut.destroy() });
  }

  private speedLines(): void {
    for (let i = 0; i < 3; i++) {
      const y = GROUND_Y - 40 - this.rng() * 110;
      const l = this.add
        .image(HERO_X - 20 - i * 16, y, 'streak')
        .setDepth(11)
        .setScale(2.2, 0.5)
        .setAlpha(0.8);
      this.tweens.add({ targets: l, x: l.x - 60, alpha: 0, duration: 170, onComplete: () => l.destroy() });
    }
  }

  private bumpCombo(): void {
    this.combo++;
    this.comboTimer = COMBO_RESET_SEC;
    if (this.combo < 3) return;
    this.comboNum.setText(String(this.combo));
    this.comboNum.setColor(this.combo >= 100 ? '#ff3b3b' : this.combo >= 30 ? '#ffb703' : '#ffffff');
    this.comboBox.setAlpha(1);
    this.tweens.killTweensOf(this.comboBox);
    this.comboBox.setScale(1.35);
    this.tweens.add({ targets: this.comboBox, scale: 1, duration: 110, ease: 'Back.Out' });
  }

  private stamp(text: string, color: string): void {
    const t = this.add
      .text(VIEW_W / 2, GROUND_Y - 250, text, {
        fontFamily: FONT,
        fontSize: '96px',
        color,
        stroke: '#16161d',
        strokeThickness: 14,
      })
      .setOrigin(0.5)
      .setDepth(45)
      .setScale(3)
      .setAngle(-8);
    this.tweens.add({ targets: t, scale: 1, angle: -4, duration: 200, ease: 'Back.Out' });
    this.tweens.add({ targets: t, alpha: 0, y: t.y - 30, delay: 900, duration: 350, onComplete: () => t.destroy() });
  }

  private hitstop(ms: number): void {
    this.hitstopMs = Math.max(this.hitstopMs, ms);
  }

  // ---------- enemies ----------

  /** HP/ATK for a new enemy: dungeon numbers while in a run, stage numbers otherwise. */
  private enemyNumbers(boss: boolean): { hp: Big; atk: Big } {
    const s = store.state;
    if (this.dungeon?.kind === 'gold') {
      const g = goldDungeonInfo(s);
      return { hp: g.mobHp, atk: g.mobAtk };
    }
    if (this.dungeon?.kind === 'gem') {
      const g = gemDungeonInfo(this.dungeon.level);
      return { hp: g.bossHp, atk: g.bossAtk };
    }
    const info = stageInfo(s.stage);
    return boss ? { hp: info.bossHp, atk: info.bossAtk } : { hp: info.mobHp, atk: info.mobAtk };
  }

  private spawnEnemy(boss: boolean, slot: number): void {
    const nums = this.enemyNumbers(boss);
    const base = this.palette[4];
    const color = boss ? Phaser.Display.Color.ValueToColor(base).darken(20).color : base;
    const weapons: WeaponKind[] = ['club', 'spear', 'none', 'club'];
    const heads: HeadKind[] = ['plain', 'spiky', 'plain'];
    const stick = new Stickman(this, VIEW_W + 60 + slot * MOB_SPACING, GROUND_Y, {
      color,
      facing: -1,
      weapon: boss ? 'axe' : weapons[Math.floor(this.rng() * weapons.length)],
      head: boss ? 'horns' : heads[Math.floor(this.rng() * heads.length)],
      thickness: boss ? 6 : 5,
      glow: 0xffffff,
    });
    const scale = boss ? BOSS_SCALE : 1.15 + this.rng() * 0.16;
    const root = stick.root.setScale(scale).setDepth(10 - slot);
    stick.mode = 'run';
    const hpBar = this.add.graphics();
    root.add(hpBar);
    const e: Enemy = {
      stick,
      root,
      hpBar,
      hp: nums.hp,
      maxHp: nums.hp,
      atk: nums.atk,
      boss,
      dead: false,
      attackTimer: (boss ? BOSS_ATTACK_INTERVAL : MOB_ATTACK_INTERVAL) * (0.6 + this.rng() * 0.6),
      slot,
      scale,
      color,
    };
    if (boss) {
      root.setScale(0.3);
      this.tweens.add({ targets: root, scale, duration: 500, ease: 'Back.Out' });
      this.cameras.main.shake(320, 0.009);
      if (!this.dungeon) this.stamp('BOSS!', '#ff4d4d');
    }
    this.enemies.push(e);
    this.drawHpBar(e);
  }

  private drawHpBar(e: Enemy): void {
    e.hpBar.clear();
    if (e.boss || e.dead) return; // boss HP lives in the HUD
    const w = 50;
    const r = Math.max(0, Math.min(1, e.hp.ratio(e.maxHp)));
    e.hpBar.fillStyle(0x16161d, 0.8).fillRoundedRect(-w / 2 - 2, -124, w + 4, 9, 3);
    e.hpBar.fillStyle(0xff4d6d, 1).fillRoundedRect(-w / 2, -122, w * r, 5, 2);
  }

  private aliveEnemies(): Enemy[] {
    return this.enemies.filter((e) => !e.dead);
  }

  private frontEnemy(): Enemy | undefined {
    let best: Enemy | undefined;
    for (const e of this.enemies) if (!e.dead && (!best || e.root.x < best.root.x)) best = e;
    return best;
  }

  private stopX(e: Enemy): number {
    return HERO_X + ENGAGE_GAP + e.slot * MOB_SPACING + (e.boss ? 60 : 0);
  }

  private engaged(e: Enemy): boolean {
    return e.root.x <= this.stopX(e) + 1;
  }

  private chest(e: Enemy): { x: number; y: number } {
    return { x: e.root.x - 6 * e.scale, y: e.root.y - 68 * e.scale };
  }

  private damageEnemy(e: Enemy, dmg: Big, kind: DmgKind, color?: { css: string; hex: number }): void {
    if (e.dead) return;
    e.hp = e.hp.sub(dmg);
    const big = kind !== 'normal';
    const c = this.chest(e);
    this.damageText(e.root.x, e.root.y - 128 * e.scale - 10, dmg.format(), kind, color?.css);
    e.stick.flash(0xffffff, 60);
    if (!e.boss || kind === 'crit') {
      e.stick.play([
        [POSES.hurt, 40],
        [POSES.idle, 170],
      ]);
    }
    this.impactBurst(c.x, c.y, big, color?.hex ?? (kind === 'crit' ? 0xffd23f : 0xffffff));
    this.sparks.explode(big ? 14 : 6, c.x, c.y);
    this.bumpCombo();
    // knockback (bosses barely move)
    const push = e.boss ? 6 : kind === 'crit' ? 38 : 20;
    this.tweens.add({ targets: e.root, x: e.root.x + push, duration: 70, yoyo: true, ease: 'Quad.Out' });
    if (e.hp.cmp(Big.ZERO) <= 0) this.killEnemy(e);
    else this.drawHpBar(e);
  }

  private killEnemy(e: Enemy): void {
    e.dead = true;
    e.hpBar.clear();
    e.stick.mode = 'ko';
    e.stick.play([]);
    e.stick.flash(0xffffff, 90);
    const c = this.chest(e);
    this.impactBurst(c.x, c.y, true, e.color);
    // ragdoll launch: tumble up and away
    this.tweens.add({
      targets: e.root,
      x: e.root.x + Phaser.Math.Between(200, 340),
      y: e.root.y - Phaser.Math.Between(140, 260),
      angle: Phaser.Math.Between(300, 620),
      duration: 640,
      ease: 'Quad.Out',
    });
    this.tweens.add({ targets: e.root, alpha: 0, delay: 380, duration: 260, onComplete: () => e.stick.destroy() });
    const run = this.dungeon;
    this.coins.explode(run?.kind === 'gold' ? 12 : e.boss ? 26 : 4, e.root.x, e.root.y - 40);
    if (run) {
      store.state.counters.kills += 1;
      if (run.kind === 'gold') {
        run.kills += 1;
        this.damageText(e.root.x, e.root.y - 170, `+${goldDungeonInfo(store.state).goldPerKill.format()}`, 'gold');
      } else if (e.boss) {
        this.finisher('CLEAR!', '#7df9ff');
        this.endDungeon(true);
      }
    } else if (e.boss) {
      this.bossActive = false;
      bossKilled(store.state);
      this.finisher('K.O.!', '#ffd23f');
      this.applyPalette();
    } else {
      mobKilled(store.state);
    }
    store.changed();
  }

  /** Slow-mo + zoom punch + stamp for a boss going down. */
  private finisher(text: string, color: string): void {
    this.hitstop(260);
    const cam = this.cameras.main;
    cam.shake(420, 0.016);
    cam.flash(200, 255, 245, 210);
    this.tweens.add({ targets: cam, zoom: 1.12, duration: 120, yoyo: true, hold: 220, ease: 'Quad.Out' });
    this.stamp(text, color);
  }

  private clearEnemies(): void {
    for (const e of this.enemies) {
      if (!e.dead) {
        e.dead = true;
        this.tweens.add({ targets: e.root, alpha: 0, duration: 250, onComplete: () => e.stick.destroy() });
      }
    }
    this.enemies = [];
  }

  // ---------- hero ----------

  private heroAttack(target: Enemy): void {
    const h = store.stats();
    const roll = rollAttack(h, this.rng);
    // compress the swing when attack speed outruns the default animation
    const k = Math.min(1, 1 / h.aspd / 0.42);
    const gap = Math.max(90, 150 * k);
    this.speedLines();
    for (let i = 0; i < roll.hits; i++) {
      this.time.delayedCall(i * gap, () => {
        if (this.heroDead) return;
        const sw = HERO_SWINGS[this.swingIdx++ % HERO_SWINGS.length];
        this.hero.play(
          [
            [sw[0], 65 * k],
            [sw[1], 55 * k],
            [sw[2], 120 * k],
          ],
          { trail: true },
        );
        this.tweens.add({ targets: this.hero.root, x: HERO_X + 30, duration: 70, yoyo: true, ease: 'Quad.Out' });
        this.time.delayedCall(95 * k, () => {
          const t = target.dead ? this.frontEnemy() : target;
          if (!t || !this.engaged(t)) return;
          const c = this.chest(t);
          this.cutLine(c.x, c.y, roll.crit, roll.crit ? 0xffd23f : 0xffffff);
          this.damageEnemy(t, roll.damage, roll.crit ? 'crit' : 'normal');
          if (roll.crit) {
            this.hitstop(60);
            this.cameras.main.shake(100, 0.007);
          } else {
            this.hitstop(18);
          }
        });
      });
    }
  }

  private enemyAttack(e: Enemy): void {
    e.stick.play([
      [POSES.raise, e.boss ? 160 : 110],
      [POSES.smash, 70],
      [POSES.idle, 220],
    ]);
    const windup = e.boss ? 230 : 180;
    this.tweens.add({ targets: e.root, x: e.root.x - (e.boss ? 40 : 26), duration: 90, delay: windup - 90, yoyo: true, ease: 'Quad.In' });
    this.time.delayedCall(windup, () => {
      if (e.dead || this.heroDead) return;
      this.heroHp = this.heroHp.sub(e.atk);
      this.hero.flash(0xff3b3b, 90);
      if (!this.hero.busy) {
        this.hero.play([
          [POSES.hurt, 50],
          [POSES.idle, 160],
        ]);
      }
      this.damageText(HERO_X, GROUND_Y - 200, e.atk.format(), 'hurt');
      if (e.boss) this.cameras.main.shake(140, 0.007);
      if (this.heroHp.cmp(Big.ZERO) <= 0) this.onHeroDeath();
    });
  }

  private onHeroDeath(): void {
    this.heroDead = true;
    this.heroHp = Big.ZERO;
    if (this.dungeon) this.endDungeon(false); // dying in a dungeon just ends the run
    else if (this.bossActive) bossFailed(store.state);
    else heroDied(store.state);
    this.bossActive = false;
    store.changed();
    this.hero.mode = 'ko';
    this.hero.play([]);
    this.hero.spin = 0;
    this.tweens.add({ targets: this.hero.root, angle: -80, alpha: 0.4, y: GROUND_Y + 6, duration: 420, ease: 'Quad.In' });
    this.cameras.main.shake(260, 0.011);
    this.time.delayedCall(1300, () => {
      this.clearEnemies();
      this.applyPalette();
      this.hero.root.setAngle(0).setAlpha(1).setY(GROUND_Y).setX(HERO_X);
      this.hero.mode = 'idle';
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
      this.hero.tint = RAGE_COLOR;
      this.hero.setGlow(RAGE_GLOW);
      this.rageAura.setAlpha(0.25);
      this.tweens.add({ targets: this.rageAura, scale: { from: 0.6, to: 1 }, duration: 260, ease: 'Back.Out' });
      this.cameras.main.flash(120, 255, 80, 80);
      this.impactBurst(HERO_X, GROUND_Y - 90, true, 0xff3b3b);
      return true;
    }
    const targets = this.aliveEnemies().filter((e) => e.root.x < VIEW_W - 20);
    if (!front || targets.length === 0) return false;
    const dmg = skillDamage(store.state, h, id);

    if (id === 'slash') {
      const col = { css: '#90e0ef', hex: 0x90e0ef };
      this.hero.play(
        [
          [HERO_SWINGS[1][0], 70],
          [HERO_SWINGS[1][1], 60],
          [HERO_SWINGS[1][2], 160],
        ],
        { trail: true },
      );
      const wave = this.add.image(HERO_X + 60, GROUND_Y - 80, 'wave').setDepth(16).setScale(1.1);
      const hit = new Set<Enemy>();
      this.tweens.add({
        targets: wave,
        x: VIEW_W + 100,
        delay: 110,
        duration: 420,
        ease: 'Quad.In',
        onUpdate: () => {
          for (const e of this.aliveEnemies()) {
            if (!hit.has(e) && Math.abs(e.root.x - wave.x) < 50) {
              hit.add(e);
              const c = this.chest(e);
              this.cutLine(c.x, c.y, true, col.hex);
              this.damageEnemy(e, dmg, 'skill', col);
              this.hitstop(35);
            }
          }
        },
        onComplete: () => wave.destroy(),
      });
    } else if (id === 'whirl') {
      const d = skillDef('whirl');
      const col = { css: '#e0aaff', hex: 0xc77dff };
      const total = d.hits * 110;
      this.hero.play(
        [
          [POSES.whirl, 60],
          [POSES.whirl, total],
        ],
        { trail: true },
      );
      this.hero.spin = 1600;
      this.time.delayedCall(total + 60, () => (this.hero.spin = 0));
      for (let i = 0; i < d.hits; i++) {
        this.time.delayedCall(60 + i * 110, () => {
          const ring = this.add.image(HERO_X + 20, GROUND_Y - 80, 'slash').setScale(1.5).setAlpha(0.8).setDepth(15);
          ring.setAngle(i * 72).setTint(col.hex);
          this.tweens.add({ targets: ring, alpha: 0, scale: 1.6, duration: 160, onComplete: () => ring.destroy() });
          for (const e of this.aliveEnemies()) if (e.root.x < HERO_X + 320) this.damageEnemy(e, dmg, 'skill', col);
          this.cameras.main.shake(60, 0.004);
        });
      }
    } else if (id === 'thunder') {
      const col = { css: '#ffe066', hex: 0xffe066 };
      this.hero.play([
        [HERO_SWINGS[2][1], 90],
        [HERO_SWINGS[2][2], 300],
      ]);
      this.cameras.main.flash(140, 255, 255, 210);
      targets.forEach((e, i) => {
        this.time.delayedCall(80 + i * 55, () => {
          const bolt = this.add.image(e.root.x, e.root.y - 6, 'bolt').setOrigin(0.5, 1).setDepth(18).setScale(1, 0.1);
          this.tweens.add({ targets: bolt, scaleY: 1.1, duration: 70, ease: 'Expo.Out' });
          this.tweens.add({ targets: bolt, alpha: 0, delay: 140, duration: 200, onComplete: () => bolt.destroy() });
          this.damageEnemy(e, dmg, 'skill', col);
        });
      });
      this.hitstop(90);
      this.cameras.main.shake(280, 0.013);
    }
    return true;
  }

  // ---------- loop ----------

  update(_time: number, deltaMs: number): void {
    if (this.hitstopMs > 0) {
      // freeze-frame: figures stop dead, tweens crawl
      this.hitstopMs -= deltaMs;
      this.tweens.timeScale = 0.08;
      this.time.timeScale = 0.08;
      this.publish();
      return;
    }
    this.tweens.timeScale = 1;
    this.time.timeScale = 1;
    const dtMs = Math.min(deltaMs, 100);
    const dt = dtMs / 1000;
    const s = store.state;
    const h = store.stats();

    // passive income: settle once per second so the HUD ticks visibly
    this.passiveAcc += dt;
    if (this.passiveAcc >= 1) {
      const secs = Math.floor(this.passiveAcc);
      this.passiveAcc -= secs;
      const gained = tickPassive(s, secs);
      rollDaily(s, Date.now());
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
          this.hero.tint = null;
          this.hero.setGlow(HERO_GLOW);
          this.tweens.add({ targets: this.rageAura, alpha: 0, duration: 200 });
        }
      }
    }

    // combo decay
    if (this.combo > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) {
        this.combo = 0;
        this.tweens.add({ targets: this.comboBox, alpha: 0, duration: 250 });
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
        if (this.dungeon) {
          if (this.dungeon.kind === 'gold') {
            for (let i = 0; i < STAGE.waveSize; i++) this.spawnEnemy(false, i);
          } else if (!this.dungeon.bossSpawned) {
            this.dungeon.bossSpawned = true;
            this.spawnEnemy(true, 0);
          }
        } else if (bossReady(s) && s.autoBoss) {
          this.bossActive = true;
          this.bossTimer = STAGE.bossTimeSec;
          this.spawnEnemy(true, 0);
        } else {
          const remaining = STAGE.mobsPerStage - s.stageKills;
          const n = remaining > 0 ? Math.min(STAGE.waveSize, remaining) : STAGE.waveSize; // farming once quota is met
          for (let i = 0; i < n; i++) this.spawnEnemy(false, i);
        }
        this.spawnCd = this.dungeon ? 0.12 : 0.25;
      }
    }

    // movement: enemies run in; world scrolls while nobody is engaged
    const anyEngaged = alive.some((e) => this.engaged(e));
    if (!this.heroDead) this.hero.mode = anyEngaged ? 'idle' : 'run';
    if (!anyEngaged && !this.heroDead) {
      const scroll = RUN_SPEED * dt;
      this.ground.tilePositionX += scroll;
      this.hills.tilePositionX += scroll * 0.35;
      this.hills2.tilePositionX += scroll * 0.15;
    }
    for (const e of alive) {
      const stop = this.stopX(e);
      if (e.root.x > stop) {
        e.root.x = Math.max(stop, e.root.x - (RUN_SPEED + 80) * dt);
        // knockback nudges them back a little; only show running when truly approaching
        e.stick.mode = e.root.x > stop + 45 ? 'run' : 'idle';
      } else {
        e.stick.mode = 'idle';
        if (!this.heroDead) {
          e.attackTimer -= dt;
          if (e.attackTimer <= 0 && (e.slot === 0 || e.boss)) {
            this.enemyAttack(e);
            e.attackTimer = e.boss ? BOSS_ATTACK_INTERVAL : MOB_ATTACK_INTERVAL;
          }
        }
      }
    }

    // animate rigs (dead ones keep flailing while they fly)
    this.hero.update(dtMs);
    for (const e of this.enemies) if (e.root.active) e.stick.update(dtMs);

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

    // dungeon timer
    if (this.dungeon && !this.heroDead) {
      this.dungeon.timeLeft -= dt;
      if (this.dungeon.timeLeft <= 0) this.endDungeon(this.dungeon.kind === 'gold');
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

    this.rageAura.setPosition(this.hero.root.x, GROUND_Y - 80);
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
    const run = this.dungeon;
    b.dungeon = run
      ? {
          title: run.kind === 'gold' ? `💰 황금 동굴 · ${run.kills}처치` : `💎 보석 광산 Lv.${run.level}`,
          timeLeft: Math.max(0, run.timeLeft),
          hpRatio: run.kind === 'gem' ? b.bossHpRatio : null,
        }
      : null;
    for (const def of SKILLS) b.skillCooldowns[def.id] = this.skillCd[def.id] / def.cooldown;
  }

  /** Called by the HUD's dungeon tab. Returns false when entry isn't possible. */
  startDungeon(kind: DungeonKind): boolean {
    if (this.dungeon || this.heroDead) return false;
    const s = store.state;
    if (kind === 'gold' ? !enterGold(s) : !canEnter(s, 'gem')) return false;
    this.bossActive = false; // an ongoing stage boss attempt is abandoned (quota is kept)
    this.clearEnemies();
    this.dungeon = { kind, level: s.gemDungeonLevel, timeLeft: DUNGEON.durationSec, kills: 0, bossSpawned: false };
    this.heroHp = store.stats().maxHp;
    this.applyPalette();
    this.spawnCd = 0.5;
    this.cameras.main.flash(250, 255, 255, 255);
    this.stamp(kind === 'gold' ? 'GOLD RUSH!' : `광산 Lv.${s.gemDungeonLevel}`, kind === 'gold' ? '#ffd23f' : '#7df9ff');
    store.changed();
    return true;
  }

  get inDungeon(): boolean {
    return this.dungeon !== null;
  }

  private endDungeon(cleared: boolean): void {
    const run = this.dungeon;
    if (!run) return;
    this.dungeon = null;
    const s = store.state;
    const result: DungeonResult =
      run.kind === 'gold'
        ? { kind: 'gold', kills: run.kills, gold: finishGold(s, run.kills).format() }
        : { kind: 'gem', level: run.level, cleared, gems: finishGem(s, cleared) };
    store.changed();
    window.dispatchEvent(new CustomEvent<DungeonResult>('dungeon-end', { detail: result }));
    // let the last blow play out, then return to the stage
    this.spawnCd = 2;
    this.time.delayedCall(cleared ? 700 : 300, () => {
      if (this.dungeon) return;
      this.clearEnemies();
      this.applyPalette();
      this.spawnCd = 0.6;
    });
  }

  /** Called by the HUD when the player taps "boss challenge". */
  challengeBoss(): void {
    store.state.autoBoss = true;
    store.changed();
  }
}
