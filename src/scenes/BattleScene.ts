import Phaser from 'phaser';
import { Big } from '../core/bignum';
import { BOSS_PATTERNS, ENEMY_KINDS, SKILLS, STAGE, type EnemyKind, type SkillId } from '../core/balance';
import { bossFailed, bossKilled, bossReady, heroDied, mobKilled, tickPassive } from '../core/actions';
import { bossPatternsAt, rollAttack, rollDodge, shouldEnrage, skillDamage, skillDef, stageInfo, summonCount, waveKinds } from '../core/formulas';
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
import { tryParseGearId } from '../core/state';
import { store } from '../game/store';
import { PLACES, placeFor, type Ambient, type Place } from './BootScene';
import { Backdrop } from './backdrop';
import { FAMILY_FINISHERS, FAMILY_SWINGS, FAMILY_WEAPON, HEAVY_MOVES, HERO_SWINGS, POSES, Stickman, type HeadKind, type HeavyMove, type HeroFamily, type WeaponKind } from './stickman';
import { Ragdoll } from './ragdoll';
import { FxPool } from './fxPool';

export const VIEW_W = 720;
export const VIEW_H = 600;
const GROUND_Y = 495; // the hero's baseline; fighters spread over the ground band around it
/** Depth lanes are a foot-y offset from GROUND_Y (negative = further away); size does not change with depth. */
/** Draw order by foot y (nearer = in front); characters stay inside depth 9..11, below effects. */
/** Speed lines sit above every lane's characters. */
const SPEEDLINE_DEPTH = 12;
const depthOf = (y: number): number => 10 + (y - GROUND_Y) * 0.03;
const HERO_X = VIEW_W / 2; // centre: enemies come from both sides
const HERO_SCALE = 1.23; // = the mean mob scale: hero, mobs and boss share one size
/** Boss cloak colours, cycled per stage (or dungeon level): orange, yellow, green, blue, indigo, purple. */
const BOSS_CAPES = [0xf28c28, 0xf2c230, 0x3fa34d, 0x2f7fd8, 0x3a4a9e, 0x8a4fc6];
const HK = HERO_SCALE / 1.55; // hero-relative heights below were tuned at 1.55
const ENGAGE_GAP = 90;
const MOB_SPACING = 60;
/**
 * Where each enemy slot (counted outward from the hero, per side) stands: distance from the hero and
 * depth lane. The first three surround the hero together (near / far / near-front); the 4th waits behind.
 */
const SLOTS: { dx: number; dy: number }[] = [
  { dx: ENGAGE_GAP, dy: 6 },
  { dx: 124, dy: -28 },
  { dx: 152, dy: 10 },
  { dx: 184, dy: -12 },
];
/** Does the segment (ax,ay)-(bx,by) touch the box? (Liang-Barsky clip.) */
const segHitsBox = (ax: number, ay: number, bx: number, by: number, x0: number, y0: number, x1: number, y1: number): boolean => {
  const dx = bx - ax;
  const dy = by - ay;
  let t0 = 0;
  let t1 = 1;
  // one slab per axis, scalars only (no per-call arrays)
  if (dx === 0) {
    if (ax < x0 || ax > x1) return false;
  } else {
    const ra = (x0 - ax) / dx;
    const rb = (x1 - ax) / dx;
    t0 = Math.max(t0, Math.min(ra, rb));
    t1 = Math.min(t1, Math.max(ra, rb));
    if (t0 > t1) return false;
  }
  if (dy === 0) {
    if (ay < y0 || ay > y1) return false;
  } else {
    const ra = (y0 - ay) / dy;
    const rb = (y1 - ay) / dy;
    t0 = Math.max(t0, Math.min(ra, rb));
    t1 = Math.min(t1, Math.max(ra, rb));
    if (t0 > t1) return false;
  }
  return true;
};
/** Stand distance / depth lane of a slot: melee fill the ring, ranged keep to their own back rows. */
const slotDxOf = (kind: EnemyKind, slot: number): number =>
  kind === 'ranged' ? RANGED_SLOTS[Math.min(slot, RANGED_SLOTS.length - 1)].dx : SLOTS[Math.min(slot, SLOTS.length - 1)].dx;
const slotDyOf = (kind: EnemyKind, slot: number): number =>
  kind === 'ranged' ? RANGED_SLOTS[Math.min(slot, RANGED_SLOTS.length - 1)].dy : SLOTS[Math.min(slot, SLOTS.length - 1)].dy;
/** Enemies per side that attack at once (the rest wait their turn). */
const ATTACKERS_PER_SIDE = 3;
const RUN_SPEED = 280; // px/s world scroll while no enemy is engaged
const MOB_ATTACK_INTERVAL = 1.4;
const BOSS_ATTACK_INTERVAL = 1.8;
const HERO_COLOR = 0x182236; // deep indigo from the character sheet
/** Enemy body colours by kind, taken from the enemy sheet. */
const ENEMY_COLOR = { jingasa: 0x403331, mask: 0x223b40, kabuto: 0x312f47, oni: 0x492e3d, ranged: 0x1b5757, charger: 0x5a4126 } as const;
/** Ranged enemies stand behind the melee ring, not in its slots: distance from the hero and depth lane per rank (0 = first). */
const RANGED_SLOTS: { dx: number; dy: number }[] = [
  { dx: 236, dy: -12 },
  { dx: 268, dy: -30 },
];
/** Thrown star: scene px/s along a straight line, how close (px, x only) the hero must still stand to the aim point on arrival, and the spin. */
const RANGED_SPEED = 520;
const RANGED_HIT_HALF = 30;
const RANGED_SPIN = 1100; // deg/s
/** Charger: how far from the hero it stops after the shield rush, and the rush time. */
const CHARGE_STOP = 54;
const CHARGE_RUSH_MS = 170;
/**
 * Boss patterns (stage bosses only): seconds after the boss has first taken its place before the first slam / summon.
 * Short so that even a quick boss fight shows each pattern once; a pattern that comes due while another is
 * telegraphing waits for it (the slam goes first).
 */
const SLAM_FIRST_DELAY = 1.5;
const SUMMON_FIRST_DELAY = 3;
/** The slam circle is drawn as a ground ellipse this much flatter than wide (the same ellipse decides who is hit). */
const SLAM_SQUASH = 0.38;
/** Seal glows this long before the minion steps out; the enrage crouch lasts this long. */
const SEAL_MS = 700;
const ENRAGE_MS = 650;
const ENRAGE_TINT = 0x4a0d14; // body only, the cape keeps its colour
const DODGE_COLOR = '#7fe0d0'; // 회피: pale jade, apart from the grey 빗나감
const HERO_GLOW = 0xeaf6ff; // pale katana trail
/** Swing-trail colour per weapon family (sword blue-grey, staff pale teal, claw rust). */
const FAMILY_GLOW: Record<HeroFamily, number> = { sword: HERO_GLOW, staff: 0xb4e3d2, claw: 0xe6a79b };
const AURA_SCALE = 1.9 * (1.23 / 1.55); // killing-intent flame stamp (128 px frame) around the hero
/** Keeps a basic-attack sequence's weapon drawn until its last scheduled hit has landed AND its last pose has ended (or been replaced). */
interface LookHold {
  look: WeaponLook;
  hit: boolean;
  pose: boolean;
}

interface WeaponLook {
  family: HeroFamily;
  rarity: number;
}
// strike-mark stamp options, built once (no per-hit allocation)
// one pre-composed stamp per family hit (frames baked in BootScene.makeInk)
const STAFF_SMALL = { s: 0.6, sy: 0.3, to: 0.7, a: 0.7, dur: 240, depth: 22 };
const STAFF_BIG = { s: 0.85, sy: 0.3, to: 1, a: 0.7, dur: 240, depth: 22 };
const CLAW_SMALL = { s: 2, sy: 0.8, to: 2.5, a: 0.85, dur: 220, depth: 22 };
const CLAW_BIG = { s: 2.6, sy: 0.8, to: 3.2, a: 0.85, dur: 220, depth: 22 };
const INK = 0x1c1a22; // brush-stroke ink
const RAGE_COLOR = 0x5c0012; // killing intent: blood-dark body
const RAGE_GLOW = 0xff5a5a;
const COMBO_RESET_SEC = 1.6;
/** Skill colours: one source for casting and for the damage-text prewarm pool. */
const SKILL_COL = {
  slash: { css: '#cfe3ff', hex: 0xcfe3ff },
  whirl: { css: '#d0a8ff', hex: 0xb388ff },
  thunder: { css: '#ffffff', hex: 0xffffff },
} as const;
/** After a hitstop, ignore small new ones for this long so freezes never chain into stutter. */
const HITSTOP_COOLDOWN_MS = 220;
/** Minimum spacing between auto-cast skills, so they don't all fire on the first frame of a fight. */
const SKILL_GAP_SEC = 0.6;
/** At most this many enemies per side. */
const MAX_PER_SIDE = 4;
/** Hero dashes out to strike anything this far beyond the normal engage line. */
const DASH_REACH = 184;
/**
 * An enemy swing only connects while the hero has not gone further than this many px past the hero's home
 * spot away from that enemy. Slots stand 90..152px out, so a hero standing at HERO_X is always inside (0px),
 * a thrust-dash to the far side (~14px) still counts, but a normal strike on a far-side slot-0 enemy
 * (dest = enemy - STRIKE_DIST, 36px over) or a kick (46px) or a slot-1/2 dash (70px+) is out of reach.
 */
const ENEMY_HIT_SLACK = 24;
/**
 * ...and the swing's real reach: the enemy's own slot distance plus this. The lunge (26px, boss 40) brings the
 * enemy closer, so a hero at HERO_X is inside by at least that much; a dash that lands beside a nearer enemy
 * (STRIKE_DIST 54 away from it) stays inside, while an ichimonji run out to x~650 (200px+ away) is out.
 */
const ENEMY_HIT_REACH_EXTRA = 40;
/** Distance the hero stops in front of a target when dashing in. */
const STRIKE_DIST = 54;
/** Battle camera is zoomed in a little so the fighters read bigger on a phone. */
const BASE_ZOOM = 1.12;
const CAM_CENTER_Y = 340; // looks a little lower so the front depth lane clears the skill bar
const HERO_GHOST = 0x2b2140; // shadow-clone afterimages
/** Natural spacing of strikes inside one combo before attack-speed compression (ms). */
const LIGHT_GAP = 150;
const HEAVY_GAP = 300;
const HEAVY_ORDER: HeavyMove[] = ['jump', 'thrust', 'rise', 'kick'];

const FONT = 'Jua, "Arial Rounded MT Bold", sans-serif';

type DmgKind = 'normal' | 'heavy' | 'crit' | 'skill' | 'hurt' | 'gold' | 'miss' | 'dodge';

/** How a hit moves its victim: shove distance, pop into the air, and launch strength if it kills. */
/** Finisher knock-back per weapon family (visual only, the target is the last one standing). */
const FINISHER_HITFX: Record<HeroFamily, HitFx> = {
  sword: { push: 46, launch: { vx: 1.3, vy: 0.5 } },
  staff: { push: 18, lift: true, launch: { vx: 0.4, vy: 1.5 } },
  claw: { push: 30, launch: { vx: 0.9, vy: 0.7 } },
};

interface HitFx {
  push?: number;
  lift?: boolean;
  launch?: { vx: number; vy: number };
}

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
  /** The y tween of a pop into the air while it lasts: it owns y, so the lane walk waits. */
  liftTween: Phaser.Tweens.Tween | null;
  /** Game-loop time of its last attack (the side's attack turn goes to whoever waited longest). */
  lastAtk: number;
  slot: number;
  /** +1 = came from the right (faces left), -1 = came from the left. */
  side: 1 | -1;
  /** Launch velocity multiplier set by the blow that kills it (kick = flat & far, uppercut = high). */
  launch?: { vx: number; vy: number };
  scale: number;
  /** Foot y of the lane it is walking to / standing in. */
  laneY: number;
  color: number;
  kind: EnemyKind;
  /** Summoned by a boss: no kill credit, no gold. */
  minion?: boolean;
  /** Boss only: busy with a pattern (slam telegraph, enrage), so it takes no normal attack turn meanwhile. */
  casting?: boolean;
  enraged?: boolean;
  /** Charger only: the ground warning fan while it lasts, and whether a charge is under way (blocks a second one). */
  fan?: Phaser.GameObjects.Graphics;
  charging?: boolean;
}

/** A summon seal burning on the ground: ms left until the minion steps out, and where. */
interface Seal {
  g: Phaser.GameObjects.Graphics;
  left: number;
  side: 1 | -1;
  x: number;
  y: number;
}

/** A thrown star in flight: aimed at where the hero stood when it left the hand. */
interface Shot {
  img: Phaser.GameObjects.Image;
  e: Enemy;
  x0: number;
  y0: number;
  tx: number;
  ty: number;
  /** Where it was before this step (the swept segment is tested against the hero's current spot). */
  px: number;
  py: number;
  /** Seconds in flight and seconds until it reaches the aim point. */
  t: number;
  T: number;
}

interface DmgText {
  c: Phaser.GameObjects.Container;
  txt: Phaser.GameObjects.Text;
}

export class BattleScene extends Phaser.Scene {
  private backdrop!: Backdrop;
  private hero!: Stickman;
  private rageAura!: Phaser.GameObjects.Image;
  private sparks!: Phaser.GameObjects.Particles.ParticleEmitter;
  private coins!: Phaser.GameObjects.Particles.ParticleEmitter;
  private comboBox!: Phaser.GameObjects.Container;
  private comboNum!: Phaser.GameObjects.Text;

  private enemies: Enemy[] = [];
  private shots: Shot[] = [];
  /** Boss pattern state: cooldown timers (s), the live slam circle and the summon seals. */
  private bossFx = { slamCd: 0, summonCd: 0, enrageLeft: 0, placed: false };
  /** `bossPatternsAt` for the current boss, looked up once when it appears. */
  private bossPat = { slam: false, summon: false, enrage: false };
  /** Pattern timers run on the update step (ms left), not on the scene Clock: a hitstop holds them until it is over. */
  private slam: { g: Phaser.GameObjects.Graphics; left: number; cx: number; cy: number } | null = null;
  private seals: Seal[] = [];
  /** A dungeon run just ended and its clean-up is pending: nothing may still hurt the hero (the clean-up timer runs after hit marks). */
  private endingRun = false;
  /** Generation of the latest dungeon end/start: an older clean-up callback must not touch what came after it. */
  private runGen = 0;
  private heroHp: Big = Big.ONE;
  private lastMaxHp: Big | null = null;
  private passiveAcc = 0;
  private heroDead = false;
  /** Hero depth lane (foot-y offset), the y it currently stands at, and a jump offset on top. */
  private heroLane = 0;
  private heroFootY = GROUND_Y;
  private jump = { v: 0 };
  /** Per-side attack budget timer (seconds; NaN = disarmed). One attack per side per tick, whoever is in place. */
  private sideTimer: Record<1 | -1, number> = { [1]: NaN, [-1]: NaN };
  private heroDepth = 0;
  private attackCd = 0.4;
  private hitstopMs = 0;
  private bossTimer = 0;
  private bossActive = false;
  private spawnCd = 0.3;
  private skillCd: Record<SkillId, number> = { slash: 1, whirl: 2, thunder: 3, rage: 4 };
  private rageLeft = 0;
  private paletteKey = '';
  private place: Place = placeFor(1);
  private ambient = new Map<Ambient, Phaser.GameObjects.Particles.ParticleEmitter>();
  private dungeon: DungeonRun | null = null;
  private swingIdx = 0;
  /** Weapon look shown now (so a re-apply only touches the rig when it changed). */
  private shownLook: WeaponLook | null = null;
  /** Look of the basic-attack sequence in progress (dash start..follow-through end); skills must not redraw the weapon meanwhile. */
  private seqHold: LookHold | null = null;
  /** The hold ended while the hero was frozen (hitstop): redraw the equipped weapon once the freeze lifts. */
  private lookDirty = false;
  private combo = 0;
  private comboTimer = 0;
  private rng = Math.random;
  private hitstopReadyAt = 0;
  private ragdolls: Ragdoll[] = [];
  private castingUntil = 0;
  private dark!: Phaser.GameObjects.Rectangle;
  private heavyIdx = 0;
  private dust!: Phaser.GameObjects.Particles.ParticleEmitter;
  private attackSeq = 0;
  private zoomTween: Phaser.Tweens.Tween | null = null;
  private heroBar!: Phaser.GameObjects.Graphics;
  private skillGap = 0;
  /** Damage-number pools keyed by style, so a burst reuses Text objects instead of allocating canvases. */
  private dmgPool = new Map<string, DmgText[]>();
  /** Reused effect images (impact streaks/rings, cuts, smoke, sparks, shurikens). */
  private fx!: FxPool;

  constructor() {
    super('battle');
  }

  create(): void {
    this.fx = new FxPool(this);
    this.shots = [];
    this.slam = null;
    this.seals = [];
    this.endingRun = false;
    // backdrop: fixed sky, then far / mid / near / ground strips (the opening place is preloaded by BootScene)
    this.place = placeFor(stageInfo(store.state.stage).chapter);
    this.backdrop = new Backdrop(this, this.place, VIEW_W, VIEW_H);
    this.makeAmbient();
    this.applyPalette();

    this.rageAura = this.add.image(HERO_X, this.heroFootY - 80 * HK, this.tinted('ink', 'aura', 0xb3001b).key, this.tinted('ink', 'aura', 0xb3001b).frame).setTint(0xb3001b).setScale(AURA_SCALE).setAlpha(0).setDepth(11);
    this.hero = new Stickman(this, HERO_X, GROUND_Y, {
      color: HERO_COLOR,
      facing: 1,
      weapon: 'sword',
      head: 'hood',
      thickness: 5,
      glow: HERO_GLOW,
    });
    this.hero.root.setScale(HERO_SCALE).setDepth(depthOf(GROUND_Y) + 0.005);
    this.shownLook = null; // a restarted scene builds a fresh sword hero: redraw the equipped weapon
    this.seqHold = null;
    this.lookDirty = false;
    this.applyLook(this.equippedLook());

    this.sparks = this.add.particles(0, 0, 'spark', {
      speed: { min: 140, max: 460 },
      angle: { min: -170, max: 10 },
      scale: { start: 0.9, end: 0 },
      lifespan: { min: 200, max: 420 },
      gravityY: 700,
      tint: [0xffffff, 0xfff3b0, 0xffd166],
      emitting: false,
    });
    this.dust = this.add.particles(0, 0, 'spark', {
      speed: { min: 60, max: 220 },
      angle: { min: 190, max: 350 },
      scale: { start: 1.1, end: 0 },
      alpha: { start: 0.7, end: 0 },
      lifespan: { min: 260, max: 480 },
      gravityY: 300,
      tint: 0xe8e0d0,
      emitting: false,
    });
    this.dust.setDepth(18);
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
    this.comboBox = this.add.container(VIEW_W - 60, 120, [this.comboNum, comboLabel]).setDepth(40).setAlpha(0);

    this.prewarmDmgText();
    this.cameras.main.setZoom(BASE_ZOOM).centerOn(VIEW_W / 2, CAM_CENTER_Y);
    this.heroBar = this.add.graphics().setDepth(13);
    this.dark = this.add.rectangle(VIEW_W / 2, VIEW_H / 2, VIEW_W * 1.4, VIEW_H * 1.4, 0x05040a, 0).setDepth(21);
    this.heroHp = store.stats().maxHp;
    this.scale.on('resize', () => this.cameras.main.setSize(VIEW_W, VIEW_H).centerOn(VIEW_W / 2, CAM_CENTER_Y));
  }

  // ---------- visuals ----------

  /** One emitter per weather kind; applyPalette() runs only the current theme's. */
  private makeAmbient(): void {
    const across = { min: 0, max: VIEW_W + 120 };
    const cfgs: Record<Ambient, Phaser.Types.GameObjects.Particles.ParticleEmitterConfig & { texture: string }> = {
      leaf: { texture: 'leaf', x: across, y: -10, speedX: { min: -90, max: -30 }, speedY: { min: 40, max: 90 }, rotate: { min: 0, max: 360 }, scale: { min: 0.7, max: 1.3 }, lifespan: 7000, frequency: 260, alpha: 0.85 },
      petal: { texture: 'petal', x: across, y: -10, speedX: { min: -80, max: -20 }, speedY: { min: 30, max: 70 }, rotate: { min: 0, max: 360 }, scale: { min: 0.6, max: 1.2 }, lifespan: 8000, frequency: 140, alpha: 0.9 },
      ember: { texture: 'glow', x: across, y: GROUND_Y + 10, speedX: { min: -40, max: 10 }, speedY: { min: -70, max: -30 }, scale: { start: 0.8, end: 0.1 }, lifespan: 4500, frequency: 180, alpha: { start: 0.9, end: 0 }, blendMode: 'ADD' },
      firefly: { texture: 'glow', x: across, y: { min: 120, max: GROUND_Y - 20 }, speed: { min: 8, max: 30 }, scale: { min: 0.5, max: 1 }, lifespan: 3000, frequency: 220, alpha: { start: 0, end: 1, ease: 'Sine.InOut' }, blendMode: 'ADD' },
      snow: { texture: 'dot', x: across, y: -10, speedX: { min: -40, max: 0 }, speedY: { min: 40, max: 90 }, scale: { min: 0.6, max: 1.4 }, lifespan: 9000, frequency: 70, alpha: 0.9 },
    };
    for (const [kind, { texture, ...cfg }] of Object.entries(cfgs) as [Ambient, (typeof cfgs)[Ambient]][]) {
      const em = this.add.particles(0, 0, texture, { ...cfg, emitting: false });
      em.setDepth(kind === 'firefly' || kind === 'ember' ? 9 : 26);
      this.ambient.set(kind, em);
    }
  }

  private applyPalette(): void {
    const chapter = stageInfo(store.state.stage).chapter;
    const key = this.dungeon ? `d-${this.dungeon.kind}` : `c-${chapter}`;
    if (key === this.paletteKey) return;
    this.paletteKey = key;
    const place = (this.place = this.dungeon ? this.dungeon.kind : placeFor(chapter));
    this.backdrop.show(place);
    const amb = PLACES[place].ambient;
    for (const [kind, em] of this.ambient) {
      if (kind === amb.kind) {
        em.setParticleTint(amb.tint).setAlpha(amb.alpha).setBlendMode(amb.add ? Phaser.BlendModes.ADD : Phaser.BlendModes.NORMAL);
        em.start();
      } else em.stop();
    }
  }

  /**
   * Punchy damage number: pops in oversized, settles, drifts up and fades.
   * Numbers deliberately pile up on top of each other — a burst of overlapping
   * hits reads as more impact than a tidy column.
   */
  private dmgStyle(kind: DmgKind, color?: string) {
    return {
      normal: { size: 38, fill: '#ffffff', stroke: '#16161d', sw: 8, pop: 2.1 },
      crit: { size: 60, fill: '#ffd23f', stroke: '#a3001b', sw: 10, pop: 3 },
      skill: { size: 42, fill: color ?? '#90e0ef', stroke: '#16161d', sw: 9, pop: 2.4 },
      heavy: { size: 48, fill: '#ffffff', stroke: '#e85d04', sw: 9, pop: 2.6 },
      hurt: { size: 30, fill: '#ff4d4d', stroke: '#ffffff', sw: 6, pop: 1.6 },
      gold: { size: 30, fill: '#ffd23f', stroke: '#5a3d00', sw: 7, pop: 1.8 },
      miss: { size: 22, fill: '#9aa0a6', stroke: '#16161d', sw: 5, pop: 1 },
      dodge: { size: 22, fill: DODGE_COLOR, stroke: '#0f2a28', sw: 5, pop: 1 },
    }[kind];
  }

  private makeDmgText(kind: DmgKind, color?: string): DmgText {
    const st = this.dmgStyle(kind, color);
    const txt = this.add
      .text(0, 0, '0', { fontFamily: FONT, fontSize: `${st.size}px`, color: st.fill, stroke: st.stroke, strokeThickness: st.sw })
      .setOrigin(0.5);
    const parts: Phaser.GameObjects.GameObject[] = [txt];
    if (kind === 'crit') {
      parts.unshift(
        this.add
          .text(0, -42, 'CRITICAL', { fontFamily: FONT, fontSize: '22px', color: '#ff3b3b', stroke: '#ffffff', strokeThickness: 6 })
          .setOrigin(0.5),
      );
    }
    return { c: this.add.container(0, 0, parts).setVisible(false), txt };
  }

  /** Build the common damage-number objects up front so the first fight doesn't pay for them. */
  private prewarmDmgText(): void {
    const sets: [DmgKind, string | undefined, number][] = [
      ['normal', undefined, 8],
      ['crit', undefined, 6],
      ['skill', SKILL_COL.slash.css, 6],
      ['skill', SKILL_COL.whirl.css, 10],
      ['skill', SKILL_COL.thunder.css, 6],
      ['heavy', undefined, 6],
      ['hurt', undefined, 3],
      ['gold', undefined, 6],
    ];
    for (const [kind, color, n] of sets) {
      const key = `${kind}|${this.dmgStyle(kind, color).fill}`;
      const pool = this.dmgPool.get(key) ?? [];
      for (let i = 0; i < n; i++) pool.push(this.makeDmgText(kind, color));
      this.dmgPool.set(key, pool);
    }
  }

  private damageText(x: number, y: number, text: string, kind: DmgKind, color?: string): void {
    const st = this.dmgStyle(kind, color);
    y += Phaser.Math.Between(-10, 10);

    // one pool per visual style: reusing a Text only re-renders its string, never re-styles it
    const key = `${kind}|${st.fill}`;
    let pool = this.dmgPool.get(key);
    if (!pool) this.dmgPool.set(key, (pool = []));
    const item = pool.pop() ?? this.makeDmgText(kind, color);
    if (item.txt.text !== text) item.txt.setText(text);
    const { c, txt } = item;
    const done = item;
    this.tweens.killTweensOf([c, txt]);
    txt.x = 0;
    const jitter = kind === 'skill' ? 22 : 16;
    c.setPosition(x + Phaser.Math.Between(-jitter, jitter), y)
      .setDepth(kind === 'crit' ? 32 : 30)
      .setAlpha(1)
      .setVisible(true)
      .setScale(st.pop)
      .setAngle(kind === 'crit' ? Phaser.Math.Between(-12, 12) : 0);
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
      onComplete: () => {
        c.setVisible(false);
        pool!.push(done);
      },
    });
  }

  /** Separate RNG for visual variation, so effects never shift the combat rng sequence. */
  private fxRand(): number {
    // mulberry32: own state, seeded once, never touches Math.random or this.rng
    this.fxSeed = (this.fxSeed + 0x6d2b79f5) | 0;
    let t = this.fxSeed;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  private fxSeed = (Date.now() ^ 0x9e3779b9) | 0;

  /**
   * Texture/frame to draw `color` with. WebGL tints the white stamp; the Canvas renderer ignores tints,
   * so there a pre-coloured copy of the frame is baked once per colour and cached.
   */
  private tinted(key: string, frame: string | undefined, color: number): { key: string; frame?: string } {
    if (this.renderer.type === Phaser.WEBGL) return { key, frame };
    const name = `${key}-${frame ?? ''}-${color.toString(16)}`;
    if (!this.textures.exists(name)) {
      const f = this.textures.getFrame(key, frame);
      const c = this.textures.createCanvas(name, f.cutWidth, f.cutHeight);
      if (c) {
        const ctx = c.getContext();
        ctx.drawImage(f.source.image as CanvasImageSource, f.cutX, f.cutY, f.cutWidth, f.cutHeight, 0, 0, f.cutWidth, f.cutHeight);
        ctx.globalCompositeOperation = 'source-in';
        ctx.fillStyle = `#${color.toString(16).padStart(6, '0')}`;
        ctx.fillRect(0, 0, f.cutWidth, f.cutHeight);
        c.refresh();
      }
    }
    return { key: name };
  }

  /** One ink stamp from the 'ink' atlas: pops in, then fades (pooled). */
  private inkStamp(x: number, y: number, frame: string, tint: number, o: { s: number; to?: number; a?: number; ang?: number; dur?: number; sy?: number; depth?: number; flip?: boolean; spin?: number }, ang?: number): void {
    const t = this.tinted('ink', frame, tint);
    const img = this.fx
      .acquire(x, y, t.key, t.frame)
      .setDepth(o.depth ?? 20)
      .setTint(tint)
      .setAlpha(o.a ?? 0.9)
      .setAngle(ang ?? o.ang ?? 0)
      .setFlipY(!!o.flip)
      .setScale(o.s, o.sy ?? o.s);
    const to = o.to ?? o.s * 1.4;
    this.tweens.add({
      targets: img,
      scaleX: to,
      scaleY: o.sy !== undefined ? o.sy * (to / o.s) : to,
      alpha: 0,
      ...(o.spin ? { angle: img.angle + o.spin } : {}),
      duration: o.dur ?? 260,
      ease: 'Quad.Out',
      onComplete: () => this.fx.release(img),
    });
  }

  /** Radial streaks + an expanding ring at the impact point. */
  private impactBurst(x: number, y: number, big: boolean, color = 0xffffff): void {
    // ink splatter under the sparks (hit = small blot, big hit = wide blot)
    this.inkStamp(x, y, 'splash', INK, { s: big ? 0.7 : 0.45, to: big ? 1.7 : 1.1, a: 0.85, ang: this.fxRand() * 360, dur: big ? 300 : 230 });
    const n = big ? 10 : 6;
    for (let i = 0; i < n; i++) {
      const a = this.rng() * Math.PI * 2;
      const d = (big ? 80 : 50) * (0.6 + this.rng() * 0.6);
      const s = this.fx
        .acquire(x, y, 'streak')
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
        onComplete: () => this.fx.release(s),
      });
    }
    const ring = this.fx.acquire(x, y, 'ring').setDepth(21).setScale(0.15).setTint(color).setAlpha(0.9);
    this.tweens.add({
      targets: ring,
      scale: big ? 1.15 : 0.7,
      alpha: 0,
      duration: 210,
      ease: 'Quad.Out',
      onComplete: () => this.fx.release(ring),
    });
  }

  /** A razor line slicing across the target. */
  private cutLine(x: number, y: number, big: boolean, color = 0xffffff, angle?: number): void {
    const cut = this.fx
      .acquire(x, y, 'cut')
      .setDepth(23)
      .setAngle(angle ?? Phaser.Math.Between(-40, 40) + (this.rng() < 0.5 ? 0 : 180))
      .setTint(color)
      .setScale(0, big ? 1.4 : 1);
    // brush stroke under the bright edge: thin for a slash, wide with a splash at the end for a heavy blow
    const rot = cut.rotation;
    const reach = (big ? 0.9 : 0.62) * 128;
    this.inkStamp(x, y, 'sweep', INK, { s: big ? 0.95 : 0.6, sy: big ? 0.85 : 0.5, to: big ? 1.1 : 0.7, a: 0.85, ang: cut.angle, dur: big ? 260 : 200, depth: 22, flip: this.fxRand() < 0.5 });
    if (big) this.inkStamp(x + Math.cos(rot) * reach, y + Math.sin(rot) * reach, 'splash', INK, { s: 0.5, to: 1.2, a: 0.8, ang: this.fxRand() * 360, dur: 280 });
    this.tweens.add({ targets: cut, scaleX: big ? 1.3 : 0.85, duration: 60, ease: 'Expo.Out' });
    this.tweens.add({ targets: cut, scaleY: 0, alpha: 0, delay: 70, duration: 150, onComplete: () => this.fx.release(cut) });
  }

  private speedLines(): void {
    for (let i = 0; i < 3; i++) {
      const y = this.heroFootY - (40 + this.rng() * 110) * HK;
      const l = this.fx
        .acquire(this.hero.root.x - this.hero.facing * (20 + i * 16), y, 'streak')
        .setDepth(SPEEDLINE_DEPTH)
        .setScale(2.2, 0.5)
        .setAlpha(0.8);
      this.tweens.add({ targets: l, x: l.x - this.hero.facing * 60, alpha: 0, duration: 170, onComplete: () => this.fx.release(l) });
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

  /** Quick zoom-in that springs back: a little "thump" on every hit. */
  private punch(amount: number): void {
    const cam = this.cameras.main;
    this.zoomTween?.stop();
    cam.setZoom(BASE_ZOOM * (1 + amount));
    this.zoomTween = this.tweens.add({ targets: cam, zoom: BASE_ZOOM, duration: 140, ease: 'Quad.Out' });
  }

  private drawHeroBar(ratio: number): void {
    const g = this.heroBar;
    g.clear();
    if (this.heroDead) return;
    const w = 64;
    const x = this.hero.root.x - w / 2;
    const y = this.heroFootY - 186 * HK;
    g.fillStyle(0x16161d, 0.8).fillRoundedRect(x - 2, y - 2, w + 4, 11, 4);
    g.fillStyle(ratio > 0.3 ? 0x2ec4b6 : 0xff4d6d, 1).fillRoundedRect(x, y, w * ratio, 7, 3);
  }

  /**
   * Freeze-frame for impact. Small ones are rate-limited: back-to-back freezes
   * read as lag, not impact. `force` (boss kill) always applies.
   */
  private hitstop(ms: number, force = false): void {
    const now = this.game.loop.time;
    if (!force && now < this.hitstopReadyAt) return;
    this.hitstopMs = Math.max(this.hitstopMs, ms);
    this.hitstopReadyAt = now + ms + HITSTOP_COOLDOWN_MS;
  }

  // ---------- enemies ----------

  /** Spawn a wave split between both sides (right gets the extra one). */
  private spawnWave(n: number): void {
    const left = Math.min(MAX_PER_SIDE, Math.floor(n / 2) + (this.rng() < 0.3 && n > 2 ? -1 : 0));
    const right = Math.min(MAX_PER_SIDE, n - left);
    // the stage waves mix in other kinds once unlocked (before that no extra rng is drawn: waves stay as they were)
    const stage = store.state.stage;
    const kinds: EnemyKind[] =
      !this.dungeon && stage >= ENEMY_KINDS.ranged.unlockStage ? waveKinds(stage, right + left, this.rng) : [];
    let k = 0;
    const rank = { [1]: 0, [-1]: 0 };
    for (const [side, count] of [[1, right], [-1, left]] as const) {
      for (let i = 0; i < count; i++) {
        const kind = kinds[k++] ?? 'melee';
        // ranged ranks count only among themselves; the melee fill slots 0.. in order
        this.spawnEnemy(false, kind === 'ranged' ? rank[side]++ : i, side, kind);
      }
    }
  }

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

  private spawnEnemy(boss: boolean, slot: number, side: 1 | -1 = 1, kind: EnemyKind = 'melee', minion = false): void {
    const base = this.enemyNumbers(boss);
    const def = ENEMY_KINDS[kind];
    const nums = minion
      ? { hp: base.hp.mul(BOSS_PATTERNS.summon.minionHpMul), atk: base.atk.mul(BOSS_PATTERNS.summon.minionAtkMul) }
      : kind === 'melee'
        ? base
        : { hp: base.hp.mul(def.hpMul), atk: base.atk.mul(def.atkMul) };
    // enemy clan: straw-hat spearmen, masked ninja with kunai, helmeted samurai; the boss is a club-wielding oni
    const kinds: [HeadKind, WeaponKind][] =
      this.dungeon?.kind === 'gold'
        ? [['mask', 'kunai'], ['mask', 'kunai'], ['jingasa', 'katana']] // vault thieves
        : [['jingasa', 'spear'], ['mask', 'kunai'], ['kabuto', 'katana'], ['jingasa', 'spear'], ['mask', 'katana']];
    let [head, weapon] = kinds[Math.floor(this.rng() * kinds.length)];
    if (kind === 'ranged') [head, weapon] = ['jingasa', 'none']; // teal straw-hat thrower: hands free for stars
    else if (kind === 'charger') [head, weapon] = ['kabuto', 'none']; // shield bearer: the shield is drawn on the root
    const color = boss ? ENEMY_COLOR.oni : kind !== 'melee' ? ENEMY_COLOR[kind] : head === 'kabuto' ? ENEMY_COLOR.kabuto : head === 'mask' ? ENEMY_COLOR.mask : ENEMY_COLOR.jingasa;
    const startX = side > 0 ? VIEW_W + 60 + slot * MOB_SPACING : -60 - slot * MOB_SPACING;
    const laneY = GROUND_Y + slotDyOf(kind, slot);
    const stick = new Stickman(this, startX, laneY, {
      color,
      facing: side > 0 ? -1 : 1,
      weapon: boss ? 'kanabo' : weapon,
      head: boss ? 'horns' : head,
      thickness: 5,
      glow: 0xffffff,
      ...(boss ? { cape: BOSS_CAPES[(((this.dungeon ? this.dungeon.level : store.state.stage) - 1) % 6 + 6) % 6] } : {}),
    });
    const scale = 1.15 + this.rng() * 0.16;
    const root = stick.root.setScale(scale).setDepth(depthOf(laneY));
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
      liftTween: null,
      lastAtk: 0,
      slot,
      side,
      scale,
      laneY,
      color,
      kind,
      minion,
    };
    if (boss && !this.dungeon) {
      this.bossFx = { slamCd: SLAM_FIRST_DELAY, summonCd: SUMMON_FIRST_DELAY, enrageLeft: 0, placed: false };
      this.bossPat = bossPatternsAt(store.state.stage);
    }
    if (kind === 'charger') this.drawShield(e);
    if (boss) {
      root.setScale(0.3);
      this.tweens.add({ targets: root, scale, duration: 500, ease: 'Back.Out' });
      this.cameras.main.shake(320, 0.009);
      if (!this.dungeon) this.stamp('BOSS!', '#ff4d4d');
    }
    this.enemies.push(e);
    this.drawHpBar(e);
  }

  /** The charger's square shield, held out in front (toward the hero side). */
  private drawShield(e: Enemy): void {
    const g = this.add.graphics();
    const x = -e.side * 30;
    g.fillStyle(0x3b2a18, 1).fillRoundedRect(x - 9, -92, 18, 46, 3);
    g.fillStyle(0x8a6a3c, 1).fillRoundedRect(x - 6, -89, 12, 40, 2);
    g.fillStyle(0x3b2a18, 1).fillRect(x - 6, -72, 12, 3);
    e.stick.root.add(g);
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

  /** Nearest living enemy; ties go to the side the hero already faces. */
  private frontEnemy(): Enemy | undefined {
    let best: Enemy | undefined;
    let bestD = Infinity;
    for (const e of this.enemies) {
      if (e.dead) continue;
      const d = Math.abs(e.root.x - HERO_X) - (e.side === this.hero.facing ? 0.5 : 0);
      if (d < bestD) {
        best = e;
        bestD = d;
      }
    }
    return best;
  }

  private stopX(e: Enemy): number {
    return HERO_X + e.side * slotDxOf(e.kind, e.slot);
  }

  private engaged(e: Enemy): boolean {
    return e.side > 0 ? e.root.x <= this.stopX(e) + 1 : e.root.x >= this.stopX(e) - 1;
  }

  /** Close enough for the hero to dash out and hit (wider than where enemies stop). */
  private inReach(e: Enemy): boolean {
    return Math.abs(e.root.x - HERO_X) <= ENGAGE_GAP + DASH_REACH;
  }

  private chest(e: Enemy): { x: number; y: number } {
    return { x: e.root.x - e.side * 6 * e.scale, y: e.root.y - 68 * e.scale };
  }

  private damageEnemy(e: Enemy, dmg: Big, kind: DmgKind, color?: { css: string; hex: number }, fx: HitFx = {}): void {
    if (e.dead) return;
    e.hp = e.hp.sub(dmg);
    e.launch = fx.launch;
    const big = kind !== 'normal';
    const c = this.chest(e);
    this.damageText(e.root.x, e.root.y - 128 * e.scale - 10, dmg.format(), kind, color?.css);
    // local hitstop: the victim freezes and trembles, then reels — nobody else stops
    const hold = kind === 'crit' ? 95 : kind === 'heavy' ? 85 : kind === 'skill' ? 60 : 50;
    e.stick.flash(0xffffff, hold);
    e.stick.freeze(hold);
    if (!e.boss || kind === 'crit') {
      e.stick.play([
        [POSES.hurt, 40],
        [POSES.idle, 170],
      ]);
    }
    this.impactBurst(c.x, c.y, big, color?.hex ?? (kind === 'crit' ? 0xffd23f : 0xffffff));
    this.sparks.explode(big ? 14 : 6, c.x, c.y);
    this.bumpCombo();
    // knockback after the freeze (bosses barely move)
    const push = e.side * (e.boss ? 6 : (fx.push ?? (kind === 'crit' ? 38 : 20)));
    this.tweens.add({ targets: e.root, x: e.root.x + push, delay: hold, duration: 70, yoyo: true, ease: 'Quad.Out' });
    if (fx.lift && !e.boss) {
      // popped into the air, drops back down
      const lift = e.liftTween;
      if (!lift || lift.isDestroyed() || lift.isPendingRemove() || lift.isFinished()) {
        // (a second pop while still airborne would yoyo back to mid-air, so it is skipped)
        e.liftTween = this.tweens.add({
          targets: e.root,
          y: e.laneY - 70,
          delay: hold,
          duration: 180,
          yoyo: true,
          ease: 'Quad.Out',
          onComplete: () => (e.liftTween = null),
        });
      }
    }
    if (e.hp.cmp(Big.ZERO) <= 0) this.killEnemy(e);
    else this.drawHpBar(e);
  }

  private killEnemy(e: Enemy): void {
    e.dead = true;
    this.dropShots(e);
    this.clearFan(e);
    e.hpBar.clear();
    e.stick.mode = 'ko';
    e.stick.play([]);
    e.stick.flash(0xffffff, 90);
    const c = this.chest(e);
    this.impactBurst(c.x, c.y, true, e.color);
    // the silhouette dissolves into ink: tinted blots drift out from the body while the ragdoll flies
    for (let i = 0; i < 3; i++) {
      this.inkStamp(c.x + (this.fxRand() - 0.5) * 36, c.y + (this.fxRand() - 0.5) * 50, 'splash', i === 0 ? INK : e.color, {
        s: 0.4 + this.fxRand() * 0.3,
        to: 1.5 + this.fxRand() * 0.7,
        a: 0.8,
        ang: this.fxRand() * 360,
        dur: 420 + i * 90,
      });
    }
    this.tweens.killTweensOf(e.root);
    const hold = e.stick.frozen ? 80 : 0; // let the killing blow land before it flies
    this.time.delayedCall(hold, () => this.toRagdoll(e));
    const run = this.dungeon;
    if (!e.minion) this.coins.explode(run?.kind === 'gold' ? 12 : e.boss ? 26 : 4, e.root.x, e.root.y - 40);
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
      this.cancelBossPatterns();
      this.dismissMinions();
      bossKilled(store.state);
      this.finisher('K.O.!', '#ffd23f');
      this.applyPalette();
    } else if (!e.minion) {
      mobKilled(store.state); // (a summoned minion is no kill: no count, no gold, no quest progress)
    }
    store.changed();
  }

  /** Swap the dead enemy's rig for a physics ragdoll and throw it. */
  private toRagdoll(e: Enemy): void {
    if (!e.root.active) return;
    const snap = e.stick.ragdollSnapshot();
    e.stick.destroy();
    const m = e.launch ?? { vx: 1, vy: 1 };
    const vx = e.side * Phaser.Math.Between(260, 420) * m.vx;
    const vy = -Phaser.Math.Between(560, 780) * m.vy;
    const spin = e.side * Phaser.Math.FloatBetween(5, 11);
    const cam = this.cameras.main.worldView;
    const doll = new Ragdoll(this, snap, vx, vy, spin, e.laneY, [cam.x + 8, cam.right - 8], (x, y, speed) => {
      this.dust.explode(Math.min(14, 4 + Math.round(speed / 150)), x, y);
      if (e.boss || speed > 900) this.cameras.main.shake(90, e.boss ? 0.01 : 0.004);
    });
    this.ragdolls.push(doll);
    if (this.ragdolls.length > 14) this.ragdolls.shift()!.destroy();
  }

  /** Slow-mo + zoom punch + stamp for a boss going down. */
  private finisher(text: string, color: string): void {
    this.hitstop(260, true);
    const cam = this.cameras.main;
    cam.shake(420, 0.016);
    cam.flash(200, 255, 245, 210);
    this.zoomTween?.stop();
    this.zoomTween = this.tweens.add({ targets: cam, zoom: BASE_ZOOM * 1.14, duration: 120, yoyo: true, hold: 220, ease: 'Quad.Out' });
    this.stamp(text, color);
  }

  private clearEnemies(): void {
    this.closeHold();
    this.dropShots();
    this.cancelBossPatterns();
    for (const e of this.enemies) {
      this.clearFan(e);
      if (!e.dead) {
        e.dead = true;
        this.tweens.add({ targets: e.root, alpha: 0, duration: 250, onComplete: () => e.stick.destroy() });
      }
    }
    this.enemies = [];
  }

  // ---------- hero ----------

  /** First hit goes to `first`; extra hits (multi-shot) hop to other enemies in reach. */
  private pickTargets(first: Enemy, n: number): Enemy[] {
    const others = this.aliveEnemies()
      .filter((e) => e !== first && this.inReach(e))
      .sort((a, b) => Math.abs(a.root.x - first.root.x) - Math.abs(b.root.x - first.root.x));
    const out = [first];
    for (let i = 1; i < n; i++) out.push(others.length ? others[(i - 1) % others.length] : first);
    return out;
  }

  /**
   * One "attack" (one roll of the dice, one attack-speed tick) is shown as a short
   * combo: light, light, HEAVY. The roll's damage is split across the strikes, so
   * DPS is unchanged but the hero is almost never standing still.
   */
  private heroAttack(first: Enemy): void {
    const h = store.stats();
    const roll = rollAttack(h, this.rng);
    const targets = this.pickTargets(first, roll.hits);
    const chain = targets.length > 1 ? 2 : 3;
    const weights = chain === 3 ? [0.25, 0.25, 0.5] : [0.4, 0.6];
    const plan: { t: Enemy; dmg: Big; heavy: boolean }[] = [];
    for (const t of targets) {
      for (let c = 0; c < chain; c++) plan.push({ t, dmg: roll.damage.mul(weights[c]), heavy: c === chain - 1 });
    }
    // squeeze the whole combo into ~90% of the attack interval
    const natural = plan.reduce((a, p) => a + (p.heavy ? HEAVY_GAP : LIGHT_GAP), 0);
    const k = Math.min(1, ((1 / h.aspd) * 900) / natural);
    const seq = ++this.attackSeq;
    // this sequence keeps its look even if gear changes or a skill is cast meanwhile; only a hit still pending from the previous attack passes its look on
    const look = this.seqHold && !this.seqHold.hit ? this.seqHold.look : this.equippedLook();
    const hold: LookHold = { look, hit: false, pose: false };
    this.seqHold = hold;
    this.lookDirty = false;
    this.applyLook(look);
    let at = 0;
    plan.forEach((p, i) => {
      this.time.delayedCall(at, () => this.dashStrike(p.t, p.dmg, roll.crit, p.heavy, k, seq, i === plan.length - 1, look, hold));
      at += (p.heavy ? HEAVY_GAP : LIGHT_GAP) * k;
    });
  }

  private resetHeroBody(): void {
    const hero = this.hero.root;
    this.tweens.killTweensOf(hero);
    this.tweens.killTweensOf(this.jump);
    this.jump.v = 0;
    hero.setY(this.heroFootY).setScale(this.heroScale());
  }

  /** The hero's size at its current depth lane. */
  private heroScale(): number {
    return HERO_SCALE;
  }

  /** Walk an enemy toward its lane (foot y); draw order follows its y. */
  private settleLane(e: Enemy, dt: number): void {
    const lift = e.liftTween;
    if (lift) {
      if (!lift.isDestroyed() && !lift.isPendingRemove() && !lift.isFinished()) return; // popped into the air: that tween owns y
      e.liftTween = null;
    }
    const d = e.laneY - e.root.y;
    if (Math.abs(d) < 0.3) return;
    e.root.y += Math.sign(d) * Math.min(Math.abs(d), 120 * dt);
    e.root.setDepth(depthOf(e.root.y));
  }

  /** Squash & stretch on the hero's whole body. */
  private heroSquash(sx: number, sy: number, ms: number, back = 140): void {
    const hero = this.hero.root;
    this.tweens.add({
      targets: hero,
      scaleX: this.heroScale() * sx,
      scaleY: this.heroScale() * sy,
      duration: ms,
      ease: 'Quad.Out',
      onComplete: () => this.tweens.add({ targets: hero, scaleX: this.heroScale(), scaleY: this.heroScale(), duration: back, ease: 'Back.Out' }),
    });
  }

  /** Ninja smoke: a few grey puffs that swell and fade. */
  private smokePuff(x: number, y: number, n: number, tint = 0xd9d6e0): void {
    for (let i = 0; i < n; i++) {
      const p = this.fx
        .acquire(x + Phaser.Math.Between(-22, 22), y + Phaser.Math.Between(-30, 30), 'smoke')
        .setDepth(14)
        .setTint(tint)
        .setScale(0.5)
        .setAlpha(0.9);
      this.tweens.add({
        targets: p,
        scale: Phaser.Math.FloatBetween(1.3, 2),
        alpha: 0,
        y: p.y - 20,
        duration: Phaser.Math.Between(320, 520),
        ease: 'Quad.Out',
        onComplete: () => this.fx.release(p),
      });
    }
  }

  /** A glint on the blade at the top of the wind-up: "here it comes". */
  private glint(): void {
    const p = this.hero.weaponTip();
    const s = this.fx.acquire(p.x, p.y, 'spark').setDepth(24).setScale(0).setTint(0xfff6c2);
    this.tweens.add({ targets: s, scale: 2.2, angle: 90, duration: 90, yoyo: true, ease: 'Quad.Out', onComplete: () => this.fx.release(s) });
  }

  /** Family and rarity of the equipped weapon, parsed once (a sword when nothing valid is equipped). */
  private equippedLook(): WeaponLook {
    const id = store.state.equipped.weapon;
    const key = id ? tryParseGearId(id) : null;
    return { family: key?.type === 'weapon' ? (key.family ?? 'sword') : 'sword', rarity: key?.rarity ?? 0 };
  }

  /** One half of a hold is satisfied; when both are, the weapon goes back to the current gear (deferred while the hero is frozen). */
  private releaseHold(hold: LookHold, part: 'hit' | 'pose'): void {
    hold[part] = true;
    if (!hold.hit || !hold.pose || this.seqHold !== hold) return;
    this.seqHold = null;
    this.syncLook();
  }

  /** Cancelled sequence (hero died, enemies cleared): close the hold now so late callbacks do nothing. */
  private closeHold(): void {
    const h = this.seqHold;
    if (!h) return;
    h.hit = h.pose = true;
    this.seqHold = null;
    this.syncLook();
  }

  /** Redraw the equipped weapon unless a sequence holds the look; during hitstop wait for the freeze to lift. */
  private syncLook(): void {
    if (this.seqHold) return;
    if (this.hero.frozen) {
      this.lookDirty = true;
      return;
    }
    this.lookDirty = false;
    this.applyLook(this.equippedLook());
  }

  /** Show `look`'s weapon on the hero (and its trail colour unless raging). */
  private applyLook(look: WeaponLook): void {
    const cur = this.shownLook;
    if (!cur || cur.family !== look.family || cur.rarity !== look.rarity) {
      this.hero.setWeapon(FAMILY_WEAPON[look.family], look.family === 'staff' && look.rarity >= 4);
      this.shownLook = look;
    }
    if (this.rageLeft <= 0) this.hero.setGlow(FAMILY_GLOW[look.family]);
  }

  /** Family-specific strike marks on top of the shared slash: staff = double teal arc, claw = three rust lines. */
  private familyMark(x: number, y: number, family: HeroFamily, f: 1 | -1, big: boolean): void {
    const side = f > 0 ? 'R' : 'L';
    const size = big ? 'big' : 'small';
    if (family === 'staff') this.inkStamp(x, y, `mark-staff-${size}-${side}`, 0x7fb5a5, big ? STAFF_BIG : STAFF_SMALL, f * -8);
    else if (family === 'claw') this.inkStamp(x, y, `mark-claw-${size}-${side}`, 0xb5645a, big ? CLAW_BIG : CLAW_SMALL, f * 28);
  }

  /**
   * Finisher marks around the blow, per weapon family: sword = one flat ink stroke, staff = a rising spin arc,
   * claw = two crossing cuts. Each ends in an ink blot where it lands; only pooled stamps and cut sprites are used.
   */
  private finisherFx(x: number, y: number, family: HeroFamily, f: 1 | -1, color: number): void {
    this.rng(); // the plain cut draws one die for its angle: the finisher draws it too, so later rolls match
    if (family === 'sword') {
      this.cutLine(x, y, true, color, f > 0 ? -4 : 184);
      this.inkStamp(x, y, 'sweep', INK, { s: 1.05, sy: 0.4, to: 1.3, a: 0.9, ang: f > 0 ? 0 : 180, dur: 280, depth: 22 });
    } else if (family === 'staff') {
      this.inkStamp(x - f * 6, y + 10, 'sweep', 0x7fb5a5, { s: 1.15, sy: 0.55, to: 1.3, a: 0.8, ang: f * 70, spin: f * -150, dur: 300, depth: 22 });
      this.inkStamp(x, y, 'sweep', INK, { s: 0.9, sy: 0.35, to: 1.1, a: 0.85, ang: f * 90, dur: 260, depth: 22 });
      this.familyMark(x, y, 'staff', f, true);
    } else {
      this.cutLine(x, y, true, color, 38);
      this.cutLine(x, y, true, color, -38);
      this.inkStamp(x, y, 'sweep', 0xb5645a, { s: 1, sy: 0.4, to: 1.2, a: 0.85, ang: 38, dur: 250, depth: 22 });
      this.inkStamp(x, y, 'sweep', 0xb5645a, { s: 1, sy: 0.4, to: 1.2, a: 0.85, ang: -38, dur: 250, depth: 22 });
    }
    this.inkStamp(x, y, 'splash', INK, { s: 0.6, to: 1.5, a: 0.9, ang: this.fxRand() * 360, dur: 300 });
  }

  /**
   * Dash to the target leaving afterimages, then a light swing or a heavy move with
   * anticipation, squash & stretch and a bigger impact. The last strike walks home.
   */
  private dashStrike(target: Enemy, dmg: Big, crit: boolean, heavy: boolean, k: number, seq: number, last: boolean, look: WeaponLook, hold: LookHold): void {
    if (this.heroDead) {
      this.releaseHold(hold, 'hit');
      this.releaseHold(hold, 'pose');
      return;
    }
    if (hold.hit && hold.pose) {
      if (last) this.returnHome(seq);
      return;
    } // its sequence was closed (cleared field, dungeon switch, death): never redraw the old weapon
    this.applyLook(look); // a skill cast mid-combo may have swapped the drawn weapon: restore this sequence's
    const t = target.dead ? this.frontEnemy() : target;
    if (!t || !this.inReach(t)) {
      if (last) {
        this.returnHome(seq);
        this.releaseHold(hold, 'hit');
        this.releaseHold(hold, 'pose');
      }
      return;
    }
    const move: HeavyMove | null = heavy ? HEAVY_ORDER[this.heavyIdx++ % HEAVY_ORDER.length] : null; // still advances on a finisher: the next heavy move keeps its place
    // a heavy blow that should end the wave (last living non-minion enemy, boss included) gets the weapon family's finisher: looks only, the damage is rolled as usual
    const finisher = heavy && !t.minion && t.hp.cmp(dmg) <= 0 && !this.aliveEnemies().some((e) => e !== t && !e.minion);
    const hero = this.hero.root;
    const f: 1 | -1 = t.root.x >= hero.x ? 1 : -1;
    this.hero.setFacing(f);
    const reach = STRIKE_DIST + (move === 'thrust' ? 22 : move === 'kick' ? -10 : 0); // a finisher keeps the heavy move's stop distance: same dash, same rng draws
    const dest = t.root.x - f * reach;
    this.heroLane = t.laneY - GROUND_Y; // step into the target's depth lane
    const dist = Math.abs(dest - hero.x);
    const dashMs = dist < 14 ? 0 : Phaser.Math.Clamp(dist * 0.4, 45, 120) * k;
    this.resetHeroBody();

    // wind-up: light swings barely have one, heavy moves coil up first (anticipation)
    const windMs = move ? 120 * k : 0;
    const swings = FAMILY_SWINGS[look.family];
    const poses = finisher ? FAMILY_FINISHERS[look.family] : move ? HEAVY_MOVES[move] : swings[this.swingIdx++ % swings.length];
    // the blow lands on the strike pose's timeline mark (not a separate timer): impactAt after the sequence starts
    const impactAt = Math.max(dashMs, windMs) + (move ? 55 : 40) * k;
    const p0 = Math.max(35, dashMs, windMs) + 5 * k;
    this.hero.play(
      [
        [poses[0], p0],
        [poses[1], (move ? 60 : 45) * k, { at: impactAt - p0, cb: () => impact() }],
        [poses[2], (move ? 170 : 90) * k],
      ],
      { trail: finisher || move !== 'kick', onEnd: last ? () => this.releaseHold(hold, 'pose') : undefined }, // released only when the last pose ended/was replaced AND its hit landed
    );

    if (dashMs > 0) {
      this.speedLines();
      if (dist > 90) this.smokePuff(hero.x, this.heroFootY - 50 * HK, 2);
      let lastGhost = 0;
      this.tweens.add({
        targets: hero,
        x: dest,
        duration: dashMs,
        ease: 'Quad.Out',
        onUpdate: (tw) => {
          if (tw.elapsed - lastGhost >= 22) {
            lastGhost = tw.elapsed;
            this.hero.ghost(this, this.rageLeft > 0 ? RAGE_GLOW : HERO_GHOST, 0.4, 180);
          }
        },
      });
    }
    if (move) {
      // stretch tall while coiling; the jump actually leaves the ground
      this.heroSquash(0.92, 1.1, Math.max(windMs, dashMs), 60);
      this.time.delayedCall(Math.max(windMs, dashMs) * 0.6, () => this.glint());
      if (move === 'jump' && !finisher) {
        this.tweens.add({ targets: this.jump, v: -62 * HK, duration: Math.max(windMs, dashMs), ease: 'Quad.Out' });
        this.tweens.add({ targets: this.jump, v: 0, delay: Math.max(windMs, dashMs), duration: 55 * k, ease: 'Quad.In' });
      }
    }

    const impact = (): void => {
      const v = t.dead ? this.frontEnemy() : t;
      if (!v || this.heroDead) {
        if (last) {
          // hit cancelled (no target / hero dead): close the hold now, not when the old pose runs out
          this.releaseHold(hold, 'hit');
          this.releaseHold(hold, 'pose');
        }
        return;
      }
      const c = this.chest(v);
      const finishing = !!move && !v.boss && this.aliveEnemies().length === 1 && v.hp.cmp(dmg) <= 0;
      const cutColor = crit ? 0xffd23f : move ? 0xffb38a : 0xffffff;
      if (finisher) this.finisherFx(c.x, c.y, look.family, f, cutColor);
      else {
        this.cutLine(c.x, c.y, crit || !!move, cutColor);
        this.familyMark(c.x, c.y, look.family, f, crit || !!move);
      }
      const fx: HitFx = finisher
        ? FINISHER_HITFX[look.family]
        : !move
        ? {}
        : move === 'kick'
          ? { push: 70, launch: { vx: 1.7, vy: 0.6 } }
          : move === 'rise'
            ? { push: 16, lift: true, launch: { vx: 0.45, vy: 1.4 } }
            : move === 'jump'
              ? { push: 30, launch: { vx: 0.8, vy: 0.7 } }
              : { push: 55, launch: { vx: 1.4, vy: 0.9 } };
      this.damageEnemy(v, dmg, crit ? 'crit' : move ? 'heavy' : 'normal', undefined, fx);
      this.hero.freeze(move ? 90 : crit ? 70 : 40);
      if (move) {
        this.heroSquash(1.1, 0.9, 50, 160); // land the blow: squash
        this.cameras.main.shake(110, move === 'jump' ? 0.01 : 0.006);
        if (move === 'jump' && !finisher) this.dust.explode(10, hero.x + f * 20, this.heroFootY);
      }
      if (finishing) {
        // last enemy of the wave: a beat of slow motion
        this.hitstop(150, true);
        this.punch(0.07);
      } else {
        this.punch(move ? 0.03 : crit ? 0.035 : 0.012);
      }
      if (crit) this.cameras.main.shake(100, 0.007);
      if (last) this.releaseHold(hold, 'hit'); // hit landed (the freeze above defers the redraw)
    };
    if (last) this.time.delayedCall(impactAt + (move ? 260 : 200) * k, () => this.returnHome(seq));
  }

  /** Slide back to the centre unless a newer attack has taken over. */
  private returnHome(seq: number): void {
    if (seq !== this.attackSeq || this.heroDead) return;
    const hero = this.hero.root;
    this.heroLane = 0;
    if (Math.abs(hero.x - HERO_X) < 6) return;
    this.resetHeroBody();
    this.tweens.add({ targets: hero, x: HERO_X, duration: 170, ease: 'Quad.InOut' });
  }

  /**
   * Incoming damage budget: each side swings once per tick, exactly as the old single front enemy did
   * (interval x number of sides in contact), but the swing goes to whichever of the first three
   * enemies has waited longest. Only enemies fully in place (x and lane) take a turn; an expired
   * timer waits for one to arrive.
   */
  private enemyTurns(alive: Enemy[], dt: number): void {
    const ready = (e: Enemy) =>
      (e.slot < ATTACKERS_PER_SIDE || e.boss) && !e.casting && this.engaged(e) && Math.abs(e.root.y - e.laneY) < 2;
    const turns = { [1]: [] as Enemy[], [-1]: [] as Enemy[] };
    for (const e of alive) if (ready(e)) turns[e.side].push(e);
    const sides = (turns[1].length > 0 ? 1 : 0) + (turns[-1].length > 0 ? 1 : 0) || 1;
    for (const side of [1, -1] as const) {
      const list = turns[side];
      if (list.length === 0) {
        if (!alive.some((e) => e.side === side)) this.sideTimer[side] = NaN; // wave gone: next one starts fresh
        continue;
      }
      const boss = list.some((e) => e.boss);
      const raged = list.some((e) => e.boss && e.enraged);
      const interval = (boss ? BOSS_ATTACK_INTERVAL : MOB_ATTACK_INTERVAL) * (raged ? BOSS_PATTERNS.enrage.intervalMul : 1);
      if (Number.isNaN(this.sideTimer[side])) this.sideTimer[side] = interval * (0.6 + this.rng() * 0.6);
      this.sideTimer[side] -= dt;
      if (this.sideTimer[side] > 0) continue;
      const who = list.reduce((a, b) => (b.lastAtk < a.lastAtk ? b : a));
      who.lastAtk = this.game.loop.time;
      this.enemyAttack(who);
      this.sideTimer[side] = interval * sides * ENEMY_KINDS[who.kind].intervalMul;
    }
  }

  /** Can an enemy blow still hurt the hero? Not after the hero fell, nor once a dungeon run has ended (its clean-up only runs later). */
  private canHurt(e: Enemy): boolean {
    return !e.dead && !this.heroDead && !this.endingRun;
  }

  /** The hero is hit by a blow that already passed its position check: dodge first, then damage. */
  private strikeHero(e: Enemy, shake = 0, dmgMul = 1): void {
    const stats = store.stats();
    // (no rng draw at all while the stat is 0, so the combat sequence stays what it was before the stat)
    if (stats.dodge > 0 && rollDodge(stats, this.rng)) {
      this.damageText(this.hero.root.x, this.heroFootY - 110 * HK, '회피', 'dodge');
      return;
    }
    const dmg = dmgMul === 1 ? e.atk : e.atk.mul(dmgMul);
    this.heroHp = this.heroHp.sub(dmg);
    this.hero.flash(0xff3b3b, 90);
    if (!this.hero.busy) {
      this.hero.play([
        [POSES.hurt, 50],
        [POSES.idle, 160],
      ]);
    }
    this.damageText(this.hero.root.x, this.heroFootY - 200 * HK, dmg.format(), 'hurt');
    if (e.boss) this.cameras.main.shake(140, 0.007);
    else if (shake > 0) this.cameras.main.shake(140, shake);
    if (this.heroHp.cmp(Big.ZERO) <= 0) this.onHeroDeath();
  }

  private showMiss(): void {
    this.damageText(this.hero.root.x, this.heroFootY - 110 * HK, '빗나감', 'miss');
  }

  /** The hero is out of an enemy blow's reach: dashed to the far side, or too far from where the enemy struck. */
  private outOfReach(e: Enemy, reachDx: number): boolean {
    return (HERO_X - this.hero.root.x) * e.side > ENEMY_HIT_SLACK || Math.abs(e.root.x - this.hero.root.x) > reachDx + ENEMY_HIT_REACH_EXTRA;
  }

  private enemyAttack(e: Enemy): void {
    if (e.kind === 'ranged') return this.rangedAttack(e);
    if (e.kind === 'charger') return this.chargeAttack(e);
    // the swing lands when the smash pose is reached (110+70 = 180ms, boss 160+70 = 230ms), on the enemy's own timeline
    e.stick.play([
      [POSES.raise, e.boss ? 160 : 110],
      [POSES.smash, 70, { cb: () => land() }],
      [POSES.idle, 220],
    ]);
    const windup = e.boss ? 230 : 180;
    this.tweens.add({ targets: e.root, x: e.root.x - e.side * (e.boss ? 40 : 26), duration: 90, delay: windup - 90, yoyo: true, ease: 'Quad.In' });
    const land = (): void => {
      if (!this.canHurt(e)) return;
      // the swing lands where the hero was standing: if the hero dashed off to the far side, it whiffs (the turn is still spent)
      if (this.outOfReach(e, Math.abs(this.stopX(e) - HERO_X))) return this.showMiss();
      this.strikeHero(e);
    };
  }

  /** Back-row thrower: arm back, then a star flies straight at where the hero stands. */
  private rangedAttack(e: Enemy): void {
    e.stick.play([
      [POSES.raise, 150, { cb: () => this.throwShot(e) }],
      [POSES.smash, 70],
      [POSES.idle, 220],
    ]);
  }

  private throwShot(e: Enemy): void {
    if (!this.canHurt(e)) return;
    const x0 = e.root.x - e.side * 22 * e.scale;
    const y0 = e.root.y - 92 * e.scale;
    const tx = this.hero.root.x;
    const ty = this.heroFootY - 90 * HK;
    const T = Math.hypot(tx - x0, ty - y0) / RANGED_SPEED; // constant speed; the hit comes when it first touches the hit box
    const img = this.fx.acquire(x0, y0, 'shuriken').setDepth(16).setScale(0.8).setTint(0x2a8f86);
    this.shots.push({ img, e, x0, y0, tx, ty, px: x0, py: y0, t: 0, T });
  }

  private releaseShot(sh: Shot): void {
    this.fx.release(sh.img);
    const i = this.shots.indexOf(sh);
    if (i >= 0) this.shots.splice(i, 1);
  }

  /** Remove the stars of one enemy (it died) or of all (the field was cleared / the hero fell). */
  private dropShots(e?: Enemy): void {
    for (let i = this.shots.length - 1; i >= 0; i--) {
      const sh = this.shots[i];
      if (sh && (!e || sh.e === e)) this.releaseShot(sh);
    }
  }

  private updateShots(dtMs: number): void {
    if (this.shots.length === 0) return;
    const dt = dtMs / 1000;
    for (let i = this.shots.length - 1; i >= 0; i--) {
      const sh = this.shots[i];
      if (!sh) continue; // a hit that killed the hero cleared the list under us
      sh.px = sh.img.x;
      sh.py = sh.img.y;
      sh.t += dt;
      const k = Math.min(1, sh.t / sh.T);
      sh.img.setPosition(sh.x0 + (sh.tx - sh.x0) * k, sh.y0 + (sh.ty - sh.y0) * k).setAngle(sh.t * RANGED_SPIN);
      if (!this.canHurt(sh.e)) {
        this.releaseShot(sh);
        continue;
      }
      // one hit box (hero x +- RANGED_HIT_HALF, upper body) for the whole flight and for the aim point: did this
      // step's segment touch the box where the hero stands NOW? (a segment test, so a long step cannot skip over)
      const hx = this.hero.root.x;
      const arrived = sh.t >= sh.T;
      if (segHitsBox(sh.px, sh.py, sh.img.x, sh.img.y, hx - RANGED_HIT_HALF, this.heroFootY - 150 * HK, hx + RANGED_HIT_HALF, this.heroFootY - 20 * HK)) {
        this.releaseShot(sh);
        this.strikeHero(sh.e);
        continue;
      }
      if (arrived) {
        // it reached the aim point without ever touching the hero: gone at once
        this.releaseShot(sh);
        this.showMiss();
      }
    }
  }

  // ---------- boss patterns (stage bosses, ACT-A4) ----------

  /**
   * Cooldowns count from a pattern's own impact / appearance and keep running while the OTHER pattern is telegraphing;
   * a pattern that comes due while another is still telegraphing (or the boss is enraging) waits until it is over
   * (slam first if both are due). Everything counts the update step's dt, so a hitstop or a pause holds it all.
   */
  private tickBoss(dt: number): void {
    if (!this.bossActive || this.dungeon || this.heroDead) return;
    const boss = this.enemies.find((e) => e.boss && !e.dead);
    if (!boss) return;
    const fx = this.bossFx;
    // the first-pattern delays start once the boss has first stood in place; after that a shove from the hero never stops a clock
    if (!fx.placed) {
      if (!this.engaged(boss)) return;
      fx.placed = true;
    }
    const ms = dt * 1000;
    if (this.slam && (this.slam.left -= ms) <= 0) this.slamImpact(boss);
    for (let i = this.seals.length - 1; i >= 0; i--) {
      const seal = this.seals[i];
      if (seal && (seal.left -= ms) <= 0) this.sealOpens(boss, seal);
    }
    if (fx.enrageLeft > 0 && (fx.enrageLeft -= ms) <= 0) {
      boss.casting = false;
      boss.stick.play([[POSES.idle, 120]]);
    }
    if (this.bossPat.slam && !this.slam) fx.slamCd -= dt;
    if (this.bossPat.summon && this.seals.length === 0) fx.summonCd -= dt;
    // a new pattern needs the boss in place (not mid-shove) and nothing else telegraphing
    if (this.slam || this.seals.length > 0 || boss.casting || !this.engaged(boss)) return;
    if (this.bossPat.enrage && !boss.enraged && shouldEnrage(store.state.stage, boss.hp.ratio(boss.maxHp), false)) return this.enrageBoss(boss);
    if (this.bossPat.slam && fx.slamCd <= 0) return this.startSlam(boss);
    if (this.bossPat.summon && fx.summonCd <= 0) {
      const n = summonCount(store.state.stage, this.aliveEnemies().length);
      if (n > 0) this.startSummon(boss, n);
      else fx.summonCd = 1; // no room: look again soon
    }
  }

  /** Ink circle on the ground under the hero, darkening for telegraphMs, then the slam: hero centre inside it = hit. */
  private startSlam(boss: Enemy): void {
    const S = BOSS_PATTERNS.slam;
    const cx = this.hero.root.x;
    const cy = this.heroFootY;
    const R = S.radiusPx;
    const ry = R * SLAM_SQUASH;
    const g = this.add.graphics().setDepth(depthOf(cy) - 0.1);
    g.fillStyle(INK, 0.55).fillEllipse(cx, cy, R * 2, ry * 2);
    g.lineStyle(3, INK, 0.9).strokeEllipse(cx, cy, R * 2, ry * 2);
    g.setAlpha(0.25);
    this.tweens.add({ targets: g, alpha: 1, duration: S.telegraphMs });
    this.slam = { g, left: S.telegraphMs, cx, cy };
    boss.casting = true;
    boss.stick.play([
      [POSES.raise, S.telegraphMs - 70],
      [POSES.smash, 70],
    ]);
  }

  private slamImpact(boss: Enemy): void {
    const slam = this.slam;
    if (!slam) return;
    const S = BOSS_PATTERNS.slam;
    const { g, cx, cy } = slam;
    const R = S.radiusPx;
    const ry = R * SLAM_SQUASH;
    this.slam = null;
    boss.casting = false;
    this.bossFx.slamCd = S.cooldownSec; // the next one counts from this impact
    this.tweens.killTweensOf(g);
    g.setAlpha(1).clear().lineStyle(4, INK, 1).strokeEllipse(cx, cy, R * 2, ry * 2);
    this.tweens.add({ targets: g, alpha: 0, delay: 160, duration: 260, onComplete: () => g.destroy() });
    this.smokePuff(cx, cy - 8, 5, 0x5a5560);
    boss.stick.play([[POSES.idle, 200]]);
    if (!this.canHurt(boss)) return;
    const dx = (this.hero.root.x - cx) / R;
    const dy = (this.heroFootY - cy) / ry;
    // (the screen shake belongs to a blow that really lands: strikeHero adds it for the boss, a dodge shakes nothing)
    if (dx * dx + dy * dy <= 1) this.strikeHero(boss, 0, S.dmgMul);
  }

  /** Free melee slots on a side right now (alive melee, minions and the boss count; ranged keep their own rows). */
  private freeSlots(side: 1 | -1, reserved: number): number {
    let used = reserved;
    for (const e of this.enemies) if (!e.dead && e.kind !== 'ranged' && e.side === side) used++;
    return MAX_PER_SIDE - used;
  }

  /** Up to n ink seals on free ground (the boss's side first, then the other, alternating); none when both sides are full. */
  private startSummon(boss: Enemy, n: number): void {
    const reserved = { [1]: 0, [-1]: 0 };
    for (let i = 0; i < n; i++) {
      let side: 1 | -1 = i % 2 === 0 ? boss.side : (-boss.side as 1 | -1);
      if (this.freeSlots(side, reserved[side]) <= 0) side = (-side as 1 | -1);
      if (this.freeSlots(side, reserved[side]) <= 0) break; // both sides full: fewer minions this time
      const slot = MAX_PER_SIDE - this.freeSlots(side, reserved[side]);
      reserved[side]++;
      const x = HERO_X + side * slotDxOf('melee', slot);
      const y = GROUND_Y + slotDyOf('melee', slot);
      const g = this.add.graphics().setDepth(depthOf(y) - 0.1);
      g.lineStyle(3, INK, 0.95).strokeEllipse(x, y, 76, 30).strokeEllipse(x, y, 44, 17);
      g.fillStyle(0xa8301c, 0.7).fillRect(x - 6, y - 3, 12, 6);
      g.setAlpha(0.3);
      this.tweens.add({ targets: g, alpha: 1, duration: SEAL_MS });
      this.seals.push({ g, left: SEAL_MS, side, x, y });
    }
    if (this.seals.length === 0) {
      this.bossFx.summonCd = 1;
      return;
    }
    boss.stick.play([
      [POSES.raise, 300],
      [POSES.idle, 200],
    ]);
  }

  /** The seal burns out: smoke, and a minion steps out on a slot that is free NOW (never on top of someone). */
  private sealOpens(boss: Enemy, seal: Seal): void {
    this.seals.splice(this.seals.indexOf(seal), 1);
    this.tweens.killTweensOf(seal.g);
    seal.g.destroy();
    this.smokePuff(seal.x, seal.y - 40, 6, 0x3a3340);
    if (this.seals.length === 0) this.bossFx.summonCd = BOSS_PATTERNS.summon.cooldownSec; // the next one counts from this appearance
    if (!this.bossActive || boss.dead || summonCount(store.state.stage, this.aliveEnemies().length) <= 0) return;
    let side = seal.side;
    if (this.freeSlots(side, 0) <= 0) side = (-side as 1 | -1);
    if (this.freeSlots(side, 0) <= 0) return;
    const slot = MAX_PER_SIDE - this.freeSlots(side, 0);
    this.spawnEnemy(false, slot, side, 'melee', true);
    const m = this.enemies[this.enemies.length - 1];
    m.root.x = this.stopX(m);
    m.root.y = m.laneY;
    m.stick.mode = 'idle';
    m.root.setAlpha(0);
    this.tweens.add({ targets: m.root, alpha: 1, duration: 220 });
  }

  /** Once, when the boss is below the HP line: crouch, ink spreads from the feet, the body turns blood-dark. */
  private enrageBoss(boss: Enemy): void {
    boss.enraged = true;
    boss.casting = true;
    this.bossFx.enrageLeft = ENRAGE_MS;
    boss.atk = boss.atk.mul(BOSS_PATTERNS.enrage.atkMul);
    // the tint is part of the body: a ragdoll made from it keeps the enraged colour (the boss dies as it fought)
    boss.stick.tint = ENRAGE_TINT;
    boss.stick.play([[POSES.brace, ENRAGE_MS]]);
    this.inkStamp(boss.root.x, boss.laneY - 4, 'splash', INK, { s: 1.1, to: 2.4, a: 0.9, sy: 0.45, dur: ENRAGE_MS, ang: 0 });
    this.smokePuff(boss.root.x, boss.laneY - 30, 6, 0x2a1418);
    this.cameras.main.shake(220, 0.006);
    this.stamp('광폭화!', '#ff4d4d');
  }

  /** Drop every unfinished pattern effect at once (boss gone, hero down, field cleared, scene restart). */
  private cancelBossPatterns(): void {
    if (this.slam) {
      this.tweens.killTweensOf(this.slam.g);
      this.slam.g.destroy();
      this.slam = null;
    }
    for (const seal of this.seals) {
      this.tweens.killTweensOf(seal.g);
      seal.g.destroy();
    }
    this.seals.length = 0;
    this.bossFx.enrageLeft = 0;
    for (const e of this.enemies) e.casting = false;
  }

  /** The boss is gone: its minions leave with it, unrewarded. */
  private dismissMinions(): void {
    for (const e of this.enemies) {
      if (!e.minion || e.dead) continue;
      e.dead = true;
      this.dropShots(e);
      e.hpBar.clear();
      this.smokePuff(e.root.x, e.root.y - 50, 4, 0x3a3340);
      this.tweens.add({ targets: e.root, alpha: 0, duration: 250, onComplete: () => e.stick.destroy() });
    }
  }

  /** Shield bearer: braces low with a fan on the ground for ENEMY_KINDS.charger.telegraphMs, then shoves in. */
  private chargeAttack(e: Enemy): void {
    if (e.charging) return;
    e.charging = true;
    const warn = ENEMY_KINDS.charger.telegraphMs ?? 700;
    const fan = this.add.graphics().setDepth(depthOf(e.laneY) - 0.05);
    e.fan = fan;
    const ex = e.root.x;
    const ey = e.laneY;
    const dir = -e.side;
    const reach = Math.abs(ex - HERO_X) + 24;
    const half = 30; // ground is drawn squashed: a 30px spread at the far end reads as a wide fan
    const x1 = ex + dir * reach;
    fan.fillStyle(0xa8301c, 0.55).fillTriangle(ex, ey, x1, ey - half, x1, ey + half);
    fan.lineStyle(3, 0x5a1a10, 0.9).strokeTriangle(ex, ey, x1, ey - half, x1, ey + half);
    fan.setAlpha(0.35);
    this.tweens.add({ targets: fan, alpha: 1, duration: warn });
    e.stick.play([[POSES.brace, warn]]);
    const end = (): void => {
      e.charging = false;
      this.clearFan(e);
      // cancelled mid-rush: walk back to the post (a dead one is handled by its ragdoll)
      if (!e.dead && Math.abs(e.root.x - this.stopX(e)) > 1) {
        e.stick.play([[POSES.idle, 120]]);
        this.tweens.add({ targets: e.root, x: this.stopX(e), duration: 320, ease: 'Quad.Out' });
      }
    };
    e.stick.after(warn, () => {
      if (!this.canHurt(e)) return end();
      this.clearFan(e);
      e.stick.play([[POSES.rush, CHARGE_RUSH_MS + 200]]);
      const contact = HERO_X + e.side * CHARGE_STOP;
      this.tweens.add({ targets: e.root, x: contact, duration: CHARGE_RUSH_MS, ease: 'Quad.In' });
      e.stick.after(CHARGE_RUSH_MS, () => {
        if (!this.canHurt(e)) return end();
        if (this.outOfReach(e, CHARGE_STOP)) this.showMiss();
        else {
          this.strikeHero(e, 0.006);
          this.impactBurst(this.hero.root.x + e.side * 20, this.heroFootY - 60 * HK, true, 0xc98a4b);
        }
        // hold the shove a beat, then walk back to the post
        e.stick.after(260, () => {
          e.charging = false;
          if (e.dead) return;
          e.stick.play([[POSES.idle, 120]]);
          this.tweens.add({ targets: e.root, x: this.stopX(e), duration: 320, ease: 'Quad.Out' });
        });
      });
    });
  }

  private clearFan(e: Enemy): void {
    e.fan?.destroy();
    e.fan = undefined;
  }

  private onHeroDeath(): void {
    this.heroDead = true;
    this.heroHp = Big.ZERO;
    this.cancelBossPatterns();
    this.dismissMinions(); // no minion keeps fighting over a fallen hero
    this.dropShots(); // nothing in the air or on the ground warns of a blow that can no longer land
    for (const e of this.enemies) this.clearFan(e);
    if (this.dungeon) this.endDungeon(false); // dying in a dungeon just ends the run
    else if (this.bossActive) bossFailed(store.state);
    else heroDied(store.state);
    this.bossActive = false;
    store.changed();
    this.hero.mode = 'ko';
    this.closeHold();
    this.hero.play([]);
    this.hero.spin = 0;
    this.tweens.killTweensOf(this.hero.root);
    this.tweens.add({ targets: this.hero.root, angle: -80, alpha: 0.4, y: this.heroFootY + 6, duration: 420, ease: 'Quad.In' });
    this.cameras.main.shake(260, 0.011);
    this.time.delayedCall(1300, () => {
      this.clearEnemies();
      this.applyPalette();
      this.heroLane = 0;
      this.heroFootY = GROUND_Y;
      this.jump.v = 0;
      this.hero.root.setAngle(0).setAlpha(1).setY(GROUND_Y).setX(HERO_X).setScale(HERO_SCALE);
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
      this.rageAura.setAlpha(0.42);
      this.inkStamp(this.hero.root.x, this.heroFootY - 118 * HK, 'sweep', 0xc2182b, { s: 0.55, sy: 0.4, to: 0.7, a: 0.9, ang: -12, dur: 380, depth: 24 });
      this.smokePuff(this.hero.root.x, this.heroFootY - 70 * HK, 4, 0x5c0012);
      this.tweens.add({ targets: this.rageAura, scale: { from: 0.6 * AURA_SCALE, to: AURA_SCALE }, duration: 260, ease: 'Back.Out' });
      this.cameras.main.flash(120, 255, 80, 80);
      this.impactBurst(this.hero.root.x, this.heroFootY - 90 * HK, true, 0xff3b3b);
      return true;
    }
    const targets = this.aliveEnemies().filter((e) => e.root.x > 20 && e.root.x < VIEW_W - 20);
    if (!front || targets.length === 0) return false;
    this.syncLook(); // never swap the weapon under a swing in progress or a frozen pose
    const dmg = skillDamage(store.state, h, id);

    if (id === 'slash') {
      // 수리검 난무: three spinning stars that pierce everything in a line (damage split between them)
      const col = SKILL_COL.slash;
      // aim at the main target now (same-frame attacks may not have turned the hero yet)
      const aim = (from: number, fallback: 1 | -1): 1 | -1 =>
        front.dead || Math.abs(front.root.x - from) < 1 ? fallback : front.root.x > from ? 1 : -1;
      const f0 = aim(this.hero.root.x, this.hero.facing);
      this.hero.setFacing(f0);
      const per = dmg.mul(1 / 3);
      // the three throws are marks on the throw pose timeline: 60 / 130 / 200ms after the cast
      const throws: (() => void)[] = [];
      this.hero.play(
        [
          [HERO_SWINGS[1][0], 60, { cb: () => throws[0]() }],
          [HERO_SWINGS[1][1], 50, { at: 70, cb: () => throws[1]() }],
          [HERO_SWINGS[1][2], 200, { at: 90, cb: () => throws[2]() }],
        ],
        { trail: true },
      );
      [96, 70, 118].map((h) => this.heroFootY - h * HK).forEach((y, i) => {
        throws[i] = () => {
          // re-aim per shot from the hero's current x toward the locked target
          const f = aim(this.hero.root.x, f0);
          const star = this.fx.acquire(this.hero.root.x + 40 * f, y, 'shuriken').setDepth(16).setScale(0.9);
          const hit = new Set<Enemy>();
          // teal path behind the star: a thin stroke stretched from the throw point to the star
          const sx0 = star.x;
          const tt = this.tinted('cut', undefined, 0x2f8f86);
          const trail = this.fx.acquire(sx0, y, tt.key).setDepth(15).setTint(0x2f8f86).setAlpha(0.7).setScale(0, 0.35);
          this.tweens.add({ targets: trail, alpha: 0, delay: 380, duration: 160, onComplete: () => this.fx.release(trail) });
          this.tweens.add({ targets: star, angle: f * 1440, duration: 520 });
          this.tweens.add({
            targets: star,
            x: f > 0 ? VIEW_W + 60 : -60,
            duration: 520,
            ease: 'Linear',
            onUpdate: () => {
              trail.setPosition((sx0 + star.x) / 2, y).setScale(Math.abs(star.x - sx0) / 260, 0.35);
              for (const e of this.aliveEnemies()) {
                if (!hit.has(e) && Math.abs(e.root.x - star.x) < 34) {
                  hit.add(e);
                  this.damageEnemy(e, per, 'skill', col, { push: 14 });
                  if (i === 0 && hit.size === 1) this.punch(0.02);
                }
              }
            },
            onComplete: () => {
              this.fx.release(star);
            },
          });
        };
      });
    } else if (id === 'whirl') {
      // 그림자 난무: vanish into smoke, blink from enemy to enemy cutting everyone, reappear
      const d = skillDef('whirl');
      const col = SKILL_COL.whirl;
      const seq = ++this.attackSeq;
      const step = 120;
      this.castingUntil = this.game.loop.time + d.hits * step + 220;
      this.smokePuff(this.hero.root.x, this.heroFootY - 60 * HK, 5);
      this.hero.root.setAlpha(0.55);
      // each blink is a mark on the hero's own timeline, all queued now at 80ms + i*step (absolute, so no drift)
      const finish = (): void => {
        this.hero.root.setAlpha(1);
        this.smokePuff(this.hero.root.x, this.heroFootY - 60 * HK, 4);
        this.returnHome(seq);
      };
      const blink = (i: number): void => {
        if (this.heroDead) return;
        const pool = this.aliveEnemies().filter((e) => Math.abs(e.root.x - HERO_X) < 320);
        const tgt = pool[Math.floor(this.rng() * pool.length)];
        if (tgt) {
          const side: 1 | -1 = this.rng() < 0.5 ? 1 : -1;
          this.hero.ghost(this, HERO_GHOST, 0.45, 220);
          this.resetHeroBody();
          this.heroLane = tgt.laneY - GROUND_Y;
          this.heroFootY = tgt.laneY;
          this.hero.root.setX(tgt.root.x - side * STRIKE_DIST).setY(tgt.laneY).setAlpha(0.55).setScale(this.heroScale());
          this.hero.setFacing(side);
          const sw = HERO_SWINGS[i % HERO_SWINGS.length];
          this.hero.play(
            [
              [sw[0], 25],
              [sw[1], 35],
              [sw[2], 60],
            ],
            { trail: true },
          );
        }
        for (const e of pool) {
          const c = this.chest(e);
          this.cutLine(c.x, c.y, false, col.hex);
          this.inkStamp(c.x, c.y, 'sweep', 0x4a3a78, { s: 0.55, sy: 0.4, to: 0.8, a: 0.8, ang: this.fxRand() * 60 - 30, dur: 220, depth: 22 });
          this.damageEnemy(e, dmg, 'skill', col);
        }
        this.punch(0.015);
        this.cameras.main.shake(60, 0.004);
      };
      for (let i = 0; i < d.hits; i++) this.hero.after(80 + i * step, () => blink(i));
      this.hero.after(80 + d.hits * step, finish);
    } else if (id === 'thunder') {
      // 일섬: the world dims, a held breath, one dash across the screen… then everything is cut at once
      const col = SKILL_COL.thunder;
      const seq = ++this.attackSeq;
      const f = this.hero.facing;
      const hero = this.hero.root;
      this.castingUntil = this.game.loop.time + 1000;
      this.resetHeroBody();
      this.tweens.add({ targets: this.dark, alpha: 0.5, duration: 140 });
      // one sequence from the cast: the coil (220ms + a 40ms hold = 260), the dash (60ms, its mark starts the flash and run),
      // and the follow-through whose 290ms mark (260 + 60 + 290 = 610ms after the cast) splits the field
      this.hero.play([
        [HEAVY_MOVES.thrust[0], 220],
        [HEAVY_MOVES.thrust[0], 40, { cb: () => dash() }],
        [HEAVY_MOVES.thrust[1], 60],
        [HEAVY_MOVES.thrust[2], 400, { at: 290, cb: () => split() }],
      ]);
      this.time.delayedCall(170, () => this.glint());
      const dash = (): void => {
        if (this.heroDead) return;
        const fromX = hero.x;
        const toX = f > 0 ? VIEW_W - 70 : 70;
        let lastGhost = 0;
        this.tweens.add({
          targets: hero,
          x: toX,
          duration: 90,
          ease: 'Quad.In',
          onUpdate: (tw) => {
            if (tw.elapsed - lastGhost >= 15) {
              lastGhost = tw.elapsed;
              this.hero.ghost(this, 0xffffff, 0.5, 260);
            }
          },
        });
        // the flash line along the path
        const lx = (fromX + toX) / 2;
        const ly = this.heroFootY - 78 * HK;
        const full = Math.abs(toX - fromX) / 240;
        const flash = (tint: number, sy: number, depth: number) => {
          const line = this.add.image(lx, ly, this.tinted('cut', undefined, tint).key).setDepth(depth).setTint(tint).setScale(0, sy);
          this.tweens.add({ targets: line, scaleX: full, duration: 90, ease: 'Expo.Out' });
          this.tweens.add({ targets: line, scaleY: 0, alpha: 0, delay: 360, duration: 200, onComplete: () => line.destroy() });
        };
        flash(INK, 3.2, 23); // ink edge
        flash(0xd9a441, 1.7, 24); // gold body
        flash(0xffffff, 0.45, 25); // bright core
      };
      // …silence… then every enemy splits at once
      const split = (): void => {
        this.cameras.main.flash(160, 255, 255, 255);
        for (const e of this.aliveEnemies()) {
          if (e.root.x < 20 || e.root.x > VIEW_W - 20) continue;
          const c = this.chest(e);
          this.cutLine(c.x, c.y, true, col.hex);
          this.damageEnemy(e, dmg, 'skill', col, { push: 40, launch: { vx: 0.9, vy: 1.2 } });
        }
        this.hitstop(70);
        this.punch(0.05);
        this.cameras.main.shake(280, 0.013);
        this.tweens.add({ targets: this.dark, alpha: 0, duration: 260 });
      };
      this.time.delayedCall(1000, () => this.returnHome(seq));
    }
    return true;
  }

  // ---------- loop ----------

  update(_time: number, deltaMs: number): void {
    if (this.lookDirty) this.syncLook();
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
          this.hero.setGlow(FAMILY_GLOW[this.shownLook?.family ?? 'sword']);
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
    const alive = this.aliveEnemies().sort((a, b) => Math.abs(a.root.x - HERO_X) - Math.abs(b.root.x - HERO_X));
    const nextSlot = { [1]: 0, [-1]: 0 } as Record<1 | -1, number>;
    const nextBack = { [1]: 0, [-1]: 0 } as Record<1 | -1, number>;
    for (const e of alive) {
      const i = (e.kind === 'ranged' ? nextBack : nextSlot)[e.side]++; // slots count outward from the hero, per side
      if (e.slot !== i) {
        e.slot = i;
        e.laneY = GROUND_Y + slotDyOf(e.kind, i);
      }
    }

    // spawning
    if (!this.heroDead && alive.length === 0 && !this.bossActive) {
      this.spawnCd -= dt;
      if (this.spawnCd <= 0) {
        if (this.dungeon) {
          if (this.dungeon.kind === 'gold') {
            this.spawnWave(STAGE.waveSize);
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
          this.spawnWave(n);
        }
        this.spawnCd = this.dungeon ? 0.12 : 0.25;
      }
    }

    // movement: enemies run in; world scrolls while nobody is engaged
    const anyEngaged = alive.some((e) => this.inReach(e));
    if (!this.heroDead) {
      this.hero.mode = anyEngaged ? 'idle' : 'run';
      if (!anyEngaged) {
        this.hero.setFacing(1);
        this.heroLane = 0;
        // nothing left to hit: drift back to the centre
        if (Math.abs(this.hero.root.x - HERO_X) > 6 && !this.tweens.isTweening(this.hero.root)) this.returnHome(this.attackSeq);
      }
    }
    if (!anyEngaged && !this.heroDead) {
      const scroll = RUN_SPEED * dt;
      this.backdrop.scroll(scroll);
    }
    for (const e of alive) {
      this.settleLane(e, dt);
      const stop = this.stopX(e);
      const away = (e.root.x - stop) * e.side; // > 0 while still approaching
      if (away > 0) {
        e.root.x -= e.side * Math.min(away, (RUN_SPEED + 80) * dt);
        // knockback nudges them back a little; only show running when truly approaching
        e.stick.mode = away > 45 ? 'run' : 'idle';
      } else {
        e.stick.mode = 'idle';
      }
    }
    if (!this.heroDead) this.enemyTurns(alive, dt);
    this.updateShots(dtMs);
    this.tickBoss(dt);

    // hero follows its depth lane (fast), plus any jump offset; draw order by foot y
    if (!this.heroDead) {
      const want = GROUND_Y + this.heroLane;
      const dy = want - this.heroFootY;
      if (Math.abs(dy) > 0.3) this.heroFootY += Math.sign(dy) * Math.min(Math.abs(dy), 900 * dt);
      this.hero.root.y = this.heroFootY + this.jump.v;
      const depth = depthOf(this.heroFootY) + 0.005;
      if (depth !== this.heroDepth) {
        this.heroDepth = depth;
        this.hero.root.setDepth(depth);
        this.rageAura.setDepth(depth - 0.002);
      }
    }

    // animate rigs (dead ones keep flailing while they fly)
    this.hero.update(dtMs);
    for (const e of this.enemies) if (e.root.active) e.stick.update(dtMs);
    for (const d of this.ragdolls) d.update(dtMs);
    this.ragdolls = this.ragdolls.filter((d) => !d.done);

    // hero auto-attack
    if (!this.heroDead) {
      this.attackCd -= dt;
      const front = this.frontEnemy();
      const casting = this.game.loop.time < this.castingUntil;
      if (front && this.inReach(front) && this.attackCd <= 0 && !casting) {
        this.heroAttack(front);
        this.attackCd = 1 / h.aspd;
      }
      // skills auto-cast, at most one per SKILL_GAP_SEC so a fight doesn't open with all of them at once
      this.skillGap = Math.max(0, this.skillGap - dt);
      for (const def of SKILLS) {
        if (s.skillLevels[def.id] <= 0) continue;
        this.skillCd[def.id] = Math.max(0, this.skillCd[def.id] - dt);
        if (this.skillGap > 0) continue;
        if (this.skillCd[def.id] === 0 && front && this.inReach(front) && this.castSkill(def.id)) {
          this.skillCd[def.id] = def.cooldown;
          this.skillGap = SKILL_GAP_SEC;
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

    this.rageAura.setPosition(this.hero.root.x, this.heroFootY - 80 * HK);
    if (this.rageLeft > 0 && this.rageLeft < (skillDef('rage').buffDuration ?? 8) - 0.3) this.rageAura.setScale(AURA_SCALE * (1 + Math.sin(_time / 90) * 0.04), AURA_SCALE * (1 + Math.sin(_time / 65 + 1) * 0.07));
    this.publish();
  }

  private publish(): void {
    const b = store.battle;
    const h = store.stats();
    b.heroHpRatio = this.heroDead ? 0 : Math.max(0, Math.min(1, this.heroHp.ratio(h.maxHp)));
    this.drawHeroBar(b.heroHpRatio); // drawn in-scene so it follows the hero's dashes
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
    this.endingRun = false;
    this.runGen++;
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
    this.endingRun = true; // blows already in the air must not land before the clean-up below
    const gen = ++this.runGen;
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
      if (this.dungeon || gen !== this.runGen) return;
      this.clearEnemies();
      this.endingRun = false;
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
