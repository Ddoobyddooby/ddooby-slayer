import Phaser from 'phaser';
import { backTone, limbQuad, type JointName, type RagSnapshot } from './ragdoll';

const GHOST_RING_SIZE = 16;
const GHOST_RINGS = new WeakMap<
  Phaser.Scene,
  { items: { c: Phaser.GameObjects.Container; inner: Phaser.GameObjects.Graphics }[]; next: number }
>();

/**
 * Procedural stick figure: a joint rig drawn with lines every frame.
 *
 * Angles are degrees in the figure's own frame: 0 = straight down,
 * 90 = pointing forward (toward `facing`), 180 = straight up.
 * Elbow/knee/weapon values are relative to the parent segment.
 */
export interface Pose {
  lean: number; // torso tilt forward
  hipY: number; // crouch (px, + = lower)
  aB: number; // back arm: shoulder
  eB: number; //           elbow (relative)
  aF: number; // front (weapon) arm: shoulder
  eF: number; //           elbow (relative)
  lB: number; // back leg: hip
  kB: number; //           knee (relative)
  lF: number; // front leg: hip
  kF: number; //           knee (relative)
  w: number; // weapon, relative to front forearm
}

export type WeaponKind = 'sword' | 'katana' | 'kunai' | 'kanabo' | 'club' | 'spear' | 'axe' | 'staff' | 'claw' | 'none';
export type HeadKind = 'hood' | 'mask' | 'jingasa' | 'kabuto' | 'scarf' | 'plain' | 'spiky' | 'horns';
export type Mode = 'idle' | 'run' | 'ko';

export interface StickStyle {
  color: number;
  facing: 1 | -1;
  weapon: WeaponKind;
  head: HeadKind;
  thickness?: number;
  /** Swing-trail / blade glow colour. */
  glow?: number;
  /** Cape colour (the boss's yellow cloak); omitted = no cape. */
  cape?: number;
}

const UL = 22; // upper leg
const LL = 22; // lower leg
const TORSO = 34;
const UA = 18; // upper arm
const LA = 17; // lower arm
const HEAD_R = 12.5; // bigger head like the sheets; NECK shrinks so the head centre (NECK + HEAD_R) stays put
const NECK = 1.5;
/** Limb/torso thickness multiplier: StickStyle.thickness (5 / 6) x BODY gives the sheets' chunky limbs. */
const BODY = 1.45;
const CAPE_N = 8; // cape centre-line segments
const MUF_N = 7; // muffler centre-line segments
/** Waist sash colour per head kind. */
const SASH: Partial<Record<HeadKind, number>> = { hood: 0xff5a5f, mask: 0x55b9ad, jingasa: 0xc98a45, kabuto: 0x8d84c4, horns: 0xff7a50 };
const HIP_H = UL + LL - 2; // hip height above feet when standing
const D2R = Math.PI / 180;
const TRAIL_MS = 130;

const KEYS = ['lean', 'hipY', 'aB', 'eB', 'aF', 'eF', 'lB', 'kB', 'lF', 'kF', 'w'] as const;

export function pose(p: Partial<Pose>): Pose {
  return { lean: 6, hipY: 0, aB: -20, eB: 25, aF: 35, eF: 55, lB: -14, kB: -8, lF: 18, kF: -14, w: 45, ...p };
}

function lerpPose(a: Pose, b: Pose, t: number): Pose {
  const out = { ...a };
  for (const k of KEYS) out[k] = a[k] + (b[k] - a[k]) * t;
  return out;
}

const easeOut = (t: number) => 1 - (1 - t) * (1 - t);

// ---------- shared poses ----------

export const POSES = {
  idle: pose({}),
  hurt: pose({ lean: -22, hipY: 2, aB: -70, eB: 40, aF: -20, eF: 70, lF: 30, kF: -30, lB: -5 }),
  ko: pose({ lean: -10, hipY: 4, aB: 150, eB: 30, aF: 120, eF: -40, lB: 60, kB: -70, lF: 100, kF: -20, w: 80 }),
  // enemy attack: raise then smash
  raise: pose({ lean: -12, aF: 165, eF: 15, w: 10, lF: 26, kF: -10, lB: -24 }),
  smash: pose({ lean: 26, hipY: 4, aF: 70, eF: 10, w: 10, lF: 40, kF: -25, lB: -32, kB: -10 }),
  // charger: braced low behind the shield (warning), then shoulder-first rush
  brace: pose({ lean: 16, hipY: 12, aF: 88, eF: 0, aB: 55, eB: 20, w: 0, lF: 46, kF: -34, lB: -36, kB: -14 }),
  rush: pose({ lean: 36, hipY: 8, aF: 98, eF: 0, aB: 60, eB: 15, w: 0, lF: 54, kF: -26, lB: -46, kB: -8 }),
  // whirlwind: arms out
  whirl: pose({ lean: 0, hipY: 6, aB: -95, eB: 0, aF: 95, eF: 0, w: 0, lF: 32, kF: -20, lB: -32, kB: -20 }),
};

/** Hero sword combos: [windup, strike, follow-through]. Cycled for variety. */
export const HERO_SWINGS: Pose[][] = [
  // overhead chop
  [
    pose({ lean: -8, aF: 195, eF: 15, w: 20, lF: 24, lB: -22 }),
    pose({ lean: 28, hipY: 6, aF: 75, eF: 5, w: 5, lF: 46, kF: -20, lB: -38, kB: -12 }),
    pose({ lean: 20, hipY: 5, aF: 35, eF: 5, w: 0, lF: 44, kF: -20, lB: -36, kB: -12 }),
  ],
  // horizontal sweep
  [
    pose({ lean: -6, aF: -55, eF: 40, w: -40, aB: 40, lF: 26, lB: -24 }),
    pose({ lean: 24, hipY: 4, aF: 100, eF: 0, w: 5, aB: -60, lF: 44, kF: -15, lB: -36 }),
    pose({ lean: 18, hipY: 4, aF: 140, eF: -10, w: 10, aB: -70, lF: 42, kF: -15, lB: -34 }),
  ],
  // rising uppercut
  [
    pose({ lean: 18, hipY: 10, aF: 15, eF: 0, w: -10, lF: 50, kF: -60, lB: -30, kB: -30 }),
    pose({ lean: -6, hipY: -4, aF: 175, eF: 5, w: 10, aB: -40, lF: 20, kF: 0, lB: -20, kB: 0 }),
    pose({ lean: -4, hipY: -2, aF: 200, eF: 5, w: 15, aB: -40, lF: 22, kF: -5, lB: -22 }),
  ],
];

/** Light-swing sets per hero weapon family: [windup, strike, follow-through] x 3 (same keyframe timing for all). */
const STAFF_SWINGS: Pose[][] = [
  // wide sweep
  [
    pose({ lean: -4, aF: -45, eF: 60, w: -15, lF: 28, kF: -14, lB: -26 }),
    pose({ lean: 22, hipY: 5, aF: 100, eF: 0, w: 40, lF: 46, kF: -22, lB: -38, kB: -12 }),
    pose({ lean: 16, hipY: 4, aF: 125, eF: -10, w: 60, lF: 44, kF: -20, lB: -36, kB: -12 }),
  ],
  // spin in front of the body
  [
    pose({ lean: -6, aF: 150, eF: 0, w: -25, lF: 24, lB: -22 }),
    pose({ lean: 18, hipY: 4, aF: 55, eF: 25, w: -15, lF: 42, kF: -18, lB: -34, kB: -10 }),
    pose({ lean: 12, hipY: 4, aF: 25, eF: 30, w: 10, lF: 40, kF: -18, lB: -32, kB: -10 }),
  ],
  // two-handed straight thrust
  [
    pose({ lean: -14, hipY: 6, aF: -20, eF: 110, w: 0, lF: 34, kF: -30, lB: -30, kB: -14 }),
    pose({ lean: 34, hipY: 8, aF: 85, eF: 5, w: 0, lF: 62, kF: -18, lB: -48, kB: -4 }),
    pose({ lean: 26, hipY: 6, aF: 80, eF: 10, w: 0, lF: 58, kF: -20, lB: -44, kB: -6 }),
  ],
];

const CLAW_SWINGS: Pose[][] = [
  // front-hand rake
  [
    pose({ lean: -6, aF: -35, eF: 75, w: -20, aB: -30, eB: 70, lF: 26, lB: -24 }),
    pose({ lean: 24, hipY: 4, aF: 105, eF: 10, w: 35, aB: -50, eB: 60, lF: 44, kF: -16, lB: -36 }),
    pose({ lean: 18, hipY: 4, aF: 125, eF: 0, w: 50, aB: -50, eB: 60, lF: 42, kF: -16, lB: -34 }),
  ],
  // back-hand cross
  [
    pose({ lean: -8, aF: 10, eF: 100, w: 0, aB: -40, eB: 80, lF: 28, lB: -26 }),
    pose({ lean: 22, hipY: 4, aF: -20, eF: 100, w: 0, aB: 100, eB: 10, lF: 44, kF: -16, lB: -36 }),
    pose({ lean: 16, hipY: 4, aF: -20, eF: 100, w: 0, aB: 125, eB: 0, lF: 42, kF: -16, lB: -34 }),
  ],
  // both hands cross to finish
  [
    pose({ lean: -12, hipY: 5, aF: -30, eF: 90, w: -10, aB: -40, eB: 90, lF: 32, kF: -24, lB: -30 }),
    pose({ lean: 30, hipY: 7, aF: 95, eF: 20, w: 20, aB: 85, eB: 25, lF: 58, kF: -20, lB: -44 }),
    pose({ lean: 24, hipY: 6, aF: 110, eF: 15, w: 25, aB: 100, eB: 15, lF: 54, kF: -20, lB: -42 }),
  ],
];

export type HeroFamily = 'sword' | 'staff' | 'claw';
export const FAMILY_SWINGS: Record<HeroFamily, Pose[][]> = { sword: HERO_SWINGS, staff: STAFF_SWINGS, claw: CLAW_SWINGS };
export const FAMILY_WEAPON: Record<HeroFamily, WeaponKind> = { sword: 'sword', staff: 'staff', claw: 'claw' };

export type HeavyMove = 'jump' | 'thrust' | 'kick' | 'rise';

/**
 * Heavy finishers that close a light-light-HEAVY combo: [anticipation, strike, follow-through].
 * Anticipation poses are deliberately exaggerated (coiled, tucked, pulled back).
 */
export const HEAVY_MOVES: Record<HeavyMove, Pose[]> = {
  // leap up with the blade overhead, slam down
  jump: [
    pose({ lean: -8, hipY: -4, aF: 205, eF: 20, w: 25, aB: -125, eB: 30, lF: 70, kF: -100, lB: -10, kB: -95 }),
    pose({ lean: 34, hipY: 12, aF: 70, eF: 0, w: 0, aB: -70, eB: 20, lF: 58, kF: -50, lB: -42, kB: -30 }),
    pose({ lean: 28, hipY: 14, aF: 28, eF: 0, w: -5, aB: -60, lF: 56, kF: -55, lB: -44, kB: -35 }),
  ],
  // pull the blade back to the hip, then a full-body lunge
  thrust: [
    pose({ lean: -16, hipY: 8, aF: -45, eF: 135, w: 0, aB: 70, eB: 40, lF: 34, kF: -40, lB: -30, kB: -20 }),
    pose({ lean: 36, hipY: 8, aF: 92, eF: 0, w: 0, aB: -75, eB: 10, lF: 66, kF: -18, lB: -50, kB: -4 }),
    pose({ lean: 26, hipY: 6, aF: 85, eF: 15, w: 0, aB: -60, eB: 20, lF: 60, kF: -22, lB: -46, kB: -6 }),
  ],
  // chamber the knee, snap a kick
  kick: [
    pose({ lean: -12, aF: -60, eF: 60, w: -50, aB: 45, eB: 30, lF: 45, kF: -120, lB: -8, kB: -4 }),
    pose({ lean: -32, hipY: -2, aF: -85, eF: 40, w: -60, aB: 75, eB: 20, lF: 104, kF: 0, lB: -14, kB: -4 }),
    pose({ lean: -18, aF: -70, eF: 50, w: -55, aB: 50, lF: 70, kF: -45, lB: -14 }),
  ],
  // deep crouch, explosive rising slash that pops the target into the air
  rise: [
    pose({ lean: 26, hipY: 14, aF: 5, eF: 0, w: -15, aB: 40, lF: 58, kF: -75, lB: -36, kB: -40 }),
    pose({ lean: -10, hipY: -8, aF: 185, eF: 5, w: 10, aB: -50, lF: 18, kF: 0, lB: -18, kB: 0 }),
    pose({ lean: -6, hipY: -4, aF: 205, eF: 5, w: 15, aB: -45, lF: 20, kF: -6, lB: -20 }),
  ],
};

/**
 * Finishing strike per weapon family, played instead of the heavy move when the blow ends the wave:
 * [gather, strike, recover], same keyframe timing as HEAVY_MOVES.
 */
export const FAMILY_FINISHERS: Record<HeroFamily, Pose[]> = {
  // iaido flash: blade pulled to the hip, one flat stroke, low recovery
  sword: [
    pose({ lean: -16, hipY: 9, aF: -42, eF: 125, w: 0, aB: 62, eB: 40, lF: 36, kF: -40, lB: -30, kB: -18 }),
    pose({ lean: 38, hipY: 11, aF: 98, eF: 0, w: 0, aB: -85, eB: 10, lF: 66, kF: -18, lB: -52, kB: -4 }),
    pose({ lean: 26, hipY: 14, aF: 30, eF: 5, w: -5, aB: -60, eB: 20, lF: 60, kF: -24, lB: -46, kB: -8 }),
  ],
  // rising spin: staff wound behind the back, big low-to-high arc, held upright
  staff: [
    pose({ lean: 24, hipY: 12, aF: -75, eF: 55, w: -50, aB: -55, eB: 70, lF: 56, kF: -60, lB: -34, kB: -36 }),
    pose({ lean: -14, hipY: -8, aF: 172, eF: 0, w: 20, aB: 150, eB: 10, lF: 16, kF: 0, lB: -16, kB: 0 }),
    pose({ lean: -4, hipY: -2, aF: 182, eF: 8, w: 10, aB: 160, eB: 15, lF: 22, kF: -6, lB: -22 }),
  ],
  // cross slash: both hands gathered low, then crossing through the target
  claw: [
    pose({ lean: 22, hipY: 11, aF: 15, eF: 105, w: -10, aB: 15, eB: 105, lF: 54, kF: -50, lB: -34, kB: -26 }),
    pose({ lean: 34, hipY: 8, aF: 118, eF: 5, w: 45, aB: 62, eB: 8, lF: 62, kF: -20, lB: -48, kB: -6 }),
    pose({ lean: 26, hipY: 7, aF: 126, eF: 0, w: 55, aB: 70, eB: 5, lF: 56, kF: -22, lB: -44, kB: -8 }),
  ],
};

interface TrailSample {
  bx: number;
  by: number;
  tx: number;
  ty: number;
  age: number;
}

interface Joints {
  hip: [number, number];
  sh: [number, number];
  head: [number, number];
  elB: [number, number];
  hdB: [number, number];
  elF: [number, number];
  hdF: [number, number];
  knB: [number, number];
  ftB: [number, number];
  knF: [number, number];
  ftF: [number, number];
  wTip: [number, number];
  wAng: number;
  wAngB: number;
}

/** A timeline event attached to a keyframe of `Stickman.play`. */
export interface HitMark {
  cb: () => void;
  /** ms after the frame starts (default: the frame's duration). */
  at?: number;
}

interface Mark {
  delay: number;
  elapsed: number;
  cb: () => void;
  owner: { destroyed: boolean };
}

/**
 * One queue per scene, one `preupdate` listener. Marks count like scene timers (`elapsed` grows by the raw step delta
 * times the Clock's timeScale, no 100ms cap, starting the step AFTER scheduling, so float sums equal the Clock's) and
 * those due in the same step run in the order they were scheduled, as the Clock runs its timers. Firing in `preupdate`
 * puts them ahead of the tween manager, so a tween or projectile a mark starts moves on the same step.
 */
class MarkQueue {
  private marks: Mark[] = [];
  private due: Mark[] = [];

  constructor(private readonly scene: Phaser.Scene) {
    scene.events.on('preupdate', this.tick, this);
    scene.events.once('shutdown', this.release, this);
    scene.events.once('destroy', this.release, this);
  }

  add(delay: number, cb: () => void, owner: { destroyed: boolean }): void {
    this.marks.push({ delay, elapsed: 0, cb, owner });
  }

  drop(owner: { destroyed: boolean }): void {
    let n = 0;
    for (const m of this.marks) if (m.owner !== owner) this.marks[n++] = m;
    this.marks.length = n;
  }

  private tick(_time: number, delta: number): void {
    const marks = this.marks;
    if (marks.length === 0) return;
    const d = delta * this.scene.time.timeScale;
    let n = 0;
    for (const m of marks) {
      m.elapsed += d;
      if (m.elapsed >= m.delay) this.due.push(m);
      else marks[n++] = m;
    }
    marks.length = n;
    // callbacks may schedule or destroy: they only touch `marks`, never `due`
    for (let i = 0; i < this.due.length; i++) {
      const m = this.due[i];
      if (!m.owner.destroyed) m.cb();
    }
    this.due.length = 0;
  }

  private release(): void {
    this.scene.events.off('preupdate', this.tick, this);
    this.scene.events.off('shutdown', this.release, this);
    this.scene.events.off('destroy', this.release, this);
    this.marks.length = 0;
    this.due.length = 0;
    queues.delete(this.scene);
  }
}

const queues = new WeakMap<Phaser.Scene, MarkQueue>();
const queueOf = (scene: Phaser.Scene): MarkQueue => {
  let q = queues.get(scene);
  if (!q) queues.set(scene, (q = new MarkQueue(scene)));
  return q;
};

export class Stickman {
  readonly root: Phaser.GameObjects.Container;
  readonly shadow: Phaser.GameObjects.Image;
  private g: Phaser.GameObjects.Graphics;
  private style: Required<StickStyle>;
  mode: Mode = 'idle';
  /** Optional override colour (e.g. rage). */
  tint: number | null = null;
  /** Spin speed in deg/s around the hip (whirlwind). */
  spin = 0;
  private spinAngle = 0;

  private cur: Pose = POSES.idle;
  private seq: { pose: Pose; dur: number }[] = [];
  private segFrom: Pose = POSES.idle;
  private segT = 0;
  private blendFrom: Pose | null = null;
  private blendT = 0;
  private clock = Math.random() * 1000;
  private flashMs = 0;
  private flashColor = 0xffffff;
  private trailOn = false;
  private trail: TrailSample[] = [];
  private prevPose: Pose | null = null;
  private koSeed = Math.random() * 10;
  private blade = false;
  /** Local hitstop: while > 0 the rig holds its pose and trembles. */
  private freezeMs = 0;
  // head-space axes, refreshed each draw (see hX / hY)
  private hx = 0;
  private hy = 0;
  private ux = 0;
  private uy = -1;
  private fx = 1;
  private fy = 0;

  constructor(scene: Phaser.Scene, x: number, y: number, style: StickStyle) {
    this.style = { thickness: 5, glow: 0x9ad1ff, cape: -1, ...style };
    this.scene = scene;
    this.root = scene.add.container(x, y);
    // also covers a scene shutdown, which destroys the container without calling `destroy()`
    this.root.once('destroy', () => {
      this.destroyed = true;
      queues.get(scene)?.drop(this);
    });
    this.shadow = scene.add.image(0, 2, 'shadow').setScale(0.75, 0.9);
    this.g = scene.add.graphics();
    this.root.add([this.shadow, this.g]);
    this.draw();
  }

  get busy(): boolean {
    return this.seq.length > 0;
  }

  setColor(color: number): void {
    this.style.color = color;
  }

  setGlow(color: number): void {
    this.style.glow = color;
  }

  get facing(): 1 | -1 {
    return this.style.facing;
  }

  /** Turn around. Trail samples are in local space, so drop them to avoid a mirrored smear. */
  setFacing(f: 1 | -1): void {
    if (f === this.style.facing) return;
    this.style.facing = f;
    this.trail = [];
  }

  /** Play keyframes `[pose, ms]` from the current pose; replaces any running sequence. */
  /** Fires once when the sequence passed to `play` has fully played, or as soon as another `play` replaces it. */
  private onEnd: (() => void) | null = null;

  /** Set by `destroy` (or the container being destroyed): marks of a dead figure never fire. */
  destroyed = false;
  private scene: Phaser.Scene;

  /**
   * Run `cb` `ms` from now on the scene's clock, the same moment `scene.time.delayedCall(ms, cb)` would fire:
   * it slows with the scene hitstop's time scale, runs through a figure's local `freeze` and is not capped by
   * the game's 100ms step limit. Events belong to the action, not the pose: a later `play` (a flinch, the next
   * strike) does NOT cancel them, so a scheduled hit is neither lost nor doubled. Callbacks must re-check
   * their own validity (target dead, hero dead). `destroy` drops them.
   */
  after(ms: number, cb: () => void): void {
    queueOf(this.scene).add(ms, cb, this);
  }

  /**
   * Play keyframes `[pose, ms, mark?]`. A frame's `mark` fires `at` ms after that frame starts (default: the
   * moment its pose is reached, i.e. its full duration; may be negative or exceed the frame to land anywhere on the sequence).
   */
  play(frames: [Pose, number, HitMark?][], opts: { trail?: boolean; onEnd?: () => void } = {}): void {
    const prev = this.onEnd;
    this.onEnd = opts.onEnd ?? null;
    let start = 0;
    for (const [, ms, mark] of frames) {
      const dur = Math.max(1, ms);
      if (mark) this.after(start + (mark.at ?? dur), mark.cb);
      start += dur;
    }
    this.seq = frames.map(([p, dur]) => ({ pose: p, dur: Math.max(1, dur) }));
    this.segFrom = this.cur;
    this.segT = 0;
    this.blendFrom = null;
    this.trailOn = !!opts.trail;
    prev?.();
  }

  flash(color: number, ms: number): void {
    this.flashColor = color;
    this.flashMs = ms;
  }

  /**
   * Local hitstop: hold the current pose for `ms` and tremble. Only this figure
   * stops, so hits can freeze on every blow without stuttering the whole scene.
   */
  freeze(ms: number): void {
    this.freezeMs = Math.max(this.freezeMs, ms);
  }

  get frozen(): boolean {
    return this.freezeMs > 0;
  }

  /** Afterimage: a one-colour copy of the current pose that fades out (recycled from a fixed ring). */
  ghost(scene: Phaser.Scene, color: number, alpha = 0.45, ms = 200): void {
    let ring = GHOST_RINGS.get(scene);
    if (!ring) GHOST_RINGS.set(scene, (ring = { items: [], next: 0 }));
    let slot: { c: Phaser.GameObjects.Container; inner: Phaser.GameObjects.Graphics } | undefined = ring.items[ring.next];
    if (slot && !slot.c.active) slot = undefined; // destroyed with the scene: rebuild
    if (!slot) {
      const inner = scene.add.graphics();
      slot = { c: scene.add.container(0, 0, [inner]), inner };
      ring.items[ring.next] = slot;
    }
    ring.next = (ring.next + 1) % GHOST_RING_SIZE;
    const { c, inner } = slot;
    scene.tweens.killTweensOf(c); // oldest ghost may still be fading: cut it short and reuse
    inner.clear();
    this.draw(inner, color);
    c.setPosition(this.root.x, this.root.y)
      .setScale(this.root.scaleX, this.root.scaleY)
      .setDepth(this.root.depth - 1)
      .setAlpha(alpha)
      .setVisible(true);
    scene.tweens.add({ targets: c, alpha: 0, duration: ms, ease: 'Quad.In', onComplete: () => c.setVisible(false) });
  }

  /** Current joint positions in world space + look, for handing the body over to a ragdoll. */
  ragdollSnapshot(): RagSnapshot {
    const j = this.joints(this.cur);
    const m = this.g.getWorldTransformMatrix();
    const names: JointName[] = ['hip', 'sh', 'head', 'elB', 'hdB', 'elF', 'hdF', 'knB', 'ftB', 'knF', 'ftF', 'wTip'];
    const points = {} as Record<JointName, [number, number]>;
    for (const n of names) {
      const [x, y] = j[n] as [number, number];
      points[n] = [m.getX(x, y), m.getY(x, y)];
    }
    const sc = Math.abs(this.root.scaleX);
    return {
      points,
      color: this.tint ?? this.style.color,
      thickness: this.style.thickness * BODY * sc,
      headR: HEAD_R * sc,
      weapon: this.style.weapon !== 'none',
      depth: this.root.depth,
    };
  }

  /** World position of the weapon tip (for effects). */
  weaponTip(): { x: number; y: number } {
    const j = this.joints(this.cur);
    const m = this.g.getWorldTransformMatrix();
    return { x: m.getX(j.wTip[0], j.wTip[1]), y: m.getY(j.wTip[0], j.wTip[1]) };
  }

  update(dtMs: number): void {
    if (this.freezeMs > 0) {
      // hold the pose, tremble in place
      this.freezeMs -= dtMs;
      if (this.flashMs > 0) this.flashMs -= dtMs;
      this.g.x = this.freezeMs > 0 ? (Math.random() - 0.5) * 5 : 0;
      this.draw();
      return;
    }
    this.clock += dtMs;
    if (this.flashMs > 0) this.flashMs -= dtMs;
    this.prevPose = this.cur;

    if (this.seq.length > 0) {
      const seg = this.seq[0];
      this.segT += dtMs;
      const t = Math.min(1, this.segT / seg.dur);
      this.cur = lerpPose(this.segFrom, seg.pose, easeOut(t));
      if (t >= 1) {
        this.seq.shift();
        this.segFrom = seg.pose;
        this.segT = 0;
        if (this.seq.length === 0) {
          this.blendFrom = seg.pose;
          this.blendT = 0;
          this.trailOn = false;
          const done = this.onEnd;
          this.onEnd = null;
          done?.();
        }
      }
    } else {
      const target = this.modePose();
      if (this.blendFrom) {
        this.blendT += dtMs;
        const t = Math.min(1, this.blendT / 140);
        this.cur = lerpPose(this.blendFrom, target, easeOut(t));
        if (t >= 1) this.blendFrom = null;
      } else {
        this.cur = target;
      }
    }

    this.spinAngle = this.spin ? (this.spinAngle + this.spin * (dtMs / 1000)) % 360 : 0;
    this.g.setAngle(this.spinAngle);

    for (const s of this.trail) s.age += dtMs;
    this.trail = this.trail.filter((s) => s.age < TRAIL_MS);
    if (this.trailOn && this.style.weapon !== 'none' && this.prevPose) {
      // sub-sample between frames so a fast swing still leaves a smooth arc
      for (let k = 1; k <= 3; k++) {
        const j = this.joints(lerpPose(this.prevPose, this.cur, k / 3));
        const bx = j.hdF[0] + (j.wTip[0] - j.hdF[0]) * 0.3;
        const by = j.hdF[1] + (j.wTip[1] - j.hdF[1]) * 0.3;
        this.trail.push({ bx, by, tx: j.wTip[0], ty: j.wTip[1], age: ((3 - k) / 3) * dtMs });
      }
      if (this.trail.length > 30) this.trail.splice(0, this.trail.length - 30);
    }
    this.draw();
  }

  private modePose(): Pose {
    const c = this.clock;
    if (this.mode === 'run') {
      const p = c / 85;
      const s = Math.sin(p);
      return pose({
        lean: 22,
        hipY: -Math.abs(Math.cos(p)) * 4 + 2,
        lF: 38 * s,
        kF: -10 - 55 * Math.max(0, -s),
        lB: -38 * s,
        kB: -10 - 55 * Math.max(0, s),
        aB: 40 * s - 10,
        eB: 70,
        aF: -45,
        eF: 25,
        w: -55,
      });
    }
    if (this.mode === 'ko') {
      const k = this.koSeed + c / 120;
      return pose({
        ...POSES.ko,
        aB: 150 + Math.sin(k) * 40,
        aF: 120 + Math.cos(k * 1.3) * 50,
        lF: 100 + Math.sin(k * 0.9) * 30,
        lB: 60 + Math.cos(k) * 30,
      });
    }
    const b = Math.sin(c / 380);
    if (this.style.weapon === 'staff') return pose({ lean: 8, hipY: b * 1.5 + 2, aF: 30 + b * 3, eF: 60, w: 30, lF: 24, kF: -16, lB: -20, kB: -8 });
    if (this.style.weapon === 'claw') return pose({ lean: 8, hipY: b * 1.5 + 2, aB: -30 + b * 4, eB: 70, aF: 40 + b * 3, eF: 60, w: 0, lF: 24, kF: -16, lB: -20, kB: -8 });
    return pose({ hipY: b * 1.5 + 1, aB: -20 + b * 4, aF: 35 + b * 3, lean: 6 + b * 1.5 });
  }

  private joints(p: Pose): Joints {
    const f = this.style.facing;
    const dir = (a: number, len: number, o: [number, number]): [number, number] => [
      o[0] + Math.sin(a * D2R) * f * len,
      o[1] + Math.cos(a * D2R) * len,
    ];
    const hip: [number, number] = [0, 0];
    const ta = 180 - p.lean;
    const sh = dir(ta, TORSO, hip);
    const head = dir(ta, NECK + HEAD_R, sh);
    const elB = dir(p.aB, UA, sh);
    const hdB = dir(p.aB + p.eB, LA, elB);
    const elF = dir(p.aF, UA, sh);
    const hdF = dir(p.aF + p.eF, LA, elF);
    const knB = dir(p.lB, UL, hip);
    const ftB = dir(p.lB + p.kB, LL, knB);
    const knF = dir(p.lF, UL, hip);
    const ftF = dir(p.lF + p.kF, LL, knF);
    const wAng = p.aF + p.eF + p.w;
    const wTip = dir(wAng, this.weaponLen(), hdF);
    if (this.style.weapon === 'staff') this.gripBack(sh, hdF, wTip, elB, hdB);
    return { hip, sh, head, elB, hdB, elF, hdF, knB, ftB, knF, ftF, wTip, wAng, wAngB: p.aB + p.eB + 15 };
  }

  /** Staff: the back hand rides the shaft (two-bone IK from the shoulder), so poses only drive the front arm. */
  private gripBack(sh: [number, number], hdF: [number, number], tip: [number, number], elB: [number, number], hdB: [number, number]): void {
    const ux = tip[0] - hdF[0];
    const uy = tip[1] - hdF[1];
    const ul = Math.hypot(ux, uy) || 1;
    const tx = hdF[0] - (ux / ul) * 26;
    const ty = hdF[1] - (uy / ul) * 26;
    const dx = tx - sh[0];
    const dy = ty - sh[1];
    const dist = Math.min(Math.max(Math.hypot(dx, dy), Math.abs(UA - LA) + 0.5), UA + LA - 0.5);
    const base = Math.atan2(dy, dx);
    const off = Math.acos(Math.max(-1, Math.min(1, (UA * UA + dist * dist - LA * LA) / (2 * UA * dist))));
    const y1 = Math.sin(base + off);
    const y2 = Math.sin(base - off);
    const a = y1 > y2 ? base + off : base - off; // elbow dips down
    elB[0] = sh[0] + Math.cos(a) * UA;
    elB[1] = sh[1] + Math.sin(a) * UA;
    const hx = tx - elB[0];
    const hy = ty - elB[1];
    const hl = Math.hypot(hx, hy) || 1;
    hdB[0] = elB[0] + (hx / hl) * LA;
    hdB[1] = elB[1] + (hy / hl) * LA;
  }

  /** Swap the hero's weapon drawing (family change takes effect on the next draw). `blade` = crescent head on a staff. */
  setWeapon(kind: WeaponKind, blade = false): void {
    this.style.weapon = kind;
    this.blade = blade;
  }

  private weaponLen(): number {
    switch (this.style.weapon) {
      case 'sword':
        return 54;
      case 'katana':
        return 46;
      case 'kunai':
        return 22;
      case 'kanabo':
        return 52;
      case 'club':
        return 30;
      case 'spear':
        return 62;
      case 'axe':
        return 46;
      case 'staff':
        return 60;
      case 'claw':
        return 18;
      default:
        return 0;
    }
  }

  private draw(g: Phaser.GameObjects.Graphics = this.g, solid?: number): void {
    const st = this.style;
    const p = this.cur;
    const j = this.joints(p);
    const th = st.thickness * BODY;
    const mono = solid !== undefined || this.flashMs > 0; // flash / ghost: whole figure in one colour
    const col = solid ?? (mono ? this.flashColor : (this.tint ?? st.color));
    const back = mono ? col : backTone(col);
    g.clear();
    g.y = -HIP_H + p.hipY;
    if (solid !== undefined) g.setAngle(this.g.angle);

    // head axes follow the torso lean: u = up the neck, f = toward facing
    const f = st.facing;
    const lr = p.lean * D2R;
    this.ux = f * Math.sin(lr);
    this.uy = -Math.cos(lr);
    this.fx = f * Math.cos(lr);
    this.fy = Math.sin(lr);
    this.hx = j.head[0];
    this.hy = j.head[1];

    // swing trail (behind the body)
    if (solid === undefined && this.trail.length > 1) {
      for (let i = 1; i < this.trail.length; i++) {
        const a = this.trail[i - 1];
        const b = this.trail[i];
        const alpha = (1 - b.age / TRAIL_MS) * 0.75;
        if (alpha <= 0) continue;
        g.fillStyle(st.glow, alpha);
        g.fillPoints(
          [
            new Phaser.Math.Vector2(a.bx, a.by),
            new Phaser.Math.Vector2(a.tx, a.ty),
            new Phaser.Math.Vector2(b.tx, b.ty),
            new Phaser.Math.Vector2(b.bx, b.by),
          ],
          true,
        );
      }
    }

    // brush limbs (ART-03 A): convex quads that taper to ~2/3, small joint circles, small oval hands/feet.
    // Every shape is opaque, so nothing overlaps translucently.
    const limb = (c: number, a: [number, number], b: [number, number], wa: number, wb: number) => {
      g.fillStyle(c, 1);
      limbQuad(g, a[0], a[1], b[0], b[1], wa, wb);
    };
    const joint = (c: number, w: number, a: [number, number]) => {
      g.fillStyle(c, 1);
      g.fillCircle(a[0], a[1], w / 2);
    };
    const end = (c: number, a: [number, number]) => {
      g.fillStyle(c, 1);
      g.fillEllipse(a[0], a[1], th * 0.85, th * 0.7);
    };
    /** Upper segment th -> .84 th, lower .84 th -> .67 th, circle on the middle joint. */
    const chain = (c: number, a: [number, number], m: [number, number], e: [number, number]) => {
      limb(c, a, m, th, th * 0.84);
      joint(c, th * 0.84, m);
      limb(c, m, e, th * 0.84, th * 0.67);
      end(c, e);
    };

    // back limbs first (a tone lighter and greyer = depth)
    chain(back, j.hip, j.knB, j.ftB);
    chain(back, j.sh, j.elB, j.hdB);
    if (st.weapon === 'claw') this.drawClaw(g, j.hdB, j.wAngB, mono ? col : undefined, true);

    if (st.cape >= 0) this.drawCape(g, j, mono, col);

    // the hero's broad muffler streams behind the torso
    if (st.head === 'hood') this.drawMuffler(g, j, mono, col);

    // torso + head
    limb(col, j.hip, j.sh, th + 2, th * 0.9);
    joint(col, th + 2, j.hip);
    joint(col, th + 1, j.sh);
    g.fillStyle(col, 1);
    g.fillCircle(j.head[0], j.head[1], HEAD_R);
    if (!mono) this.drawSash(g, j, th);
    this.drawHeadgear(g, mono, col);

    // front leg
    chain(col, j.hip, j.knF, j.ftF);

    // weapon, then the front arm over its grip
    this.drawWeapon(g, j, mono ? col : undefined);
    chain(col, j.sh, j.elF, j.hdF);
  }

  /** Point in head space: a = toward facing, b = up the neck. */
  private hX(a: number, b: number): number {
    return this.hx + this.fx * a + this.ux * b;
  }
  private hY(a: number, b: number): number {
    return this.hy + this.fy * a + this.uy * b;
  }

  /** Quad in head space (clockwise a/b pairs), filled with the current fill style. */
  private hQuad(g: Phaser.GameObjects.Graphics, a0: number, b0: number, a1: number, b1: number, a2: number, b2: number, a3: number, b3: number): void {
    const x0 = this.hX(a0, b0);
    const y0 = this.hY(a0, b0);
    const x2 = this.hX(a2, b2);
    const y2 = this.hY(a2, b2);
    g.fillTriangle(x0, y0, this.hX(a1, b1), this.hY(a1, b1), x2, y2);
    g.fillTriangle(x0, y0, x2, y2, this.hX(a3, b3), this.hY(a3, b3));
  }

  /** Light eye band across the face with one bright glint. */
  private eyeBand(g: Phaser.GameObjects.Graphics, color: number): void {
    const R = HEAD_R;
    g.fillStyle(color, 1);
    this.hQuad(g, -R + 0.4, 4.6, R - 0.2, 3, R - 0.2, -2.6, -R + 0.4, -1.4);
    g.lineStyle(1.7, 0xfff6d8, 1);
    g.lineBetween(this.hX(3, 1.6), this.hY(3, 1.6), this.hX(7.6, 1.5), this.hY(7.6, 1.5));
  }

  /** Waist sash (and the hero's neck wrap) in the clan's accent colour. */
  private drawSash(g: Phaser.GameObjects.Graphics, j: Joints, th: number): void {
    const tx = (j.sh[0] - j.hip[0]) / TORSO;
    const ty = (j.sh[1] - j.hip[1]) / TORSO;
    const nx = -ty;
    const ny = tx;
    const half = (th + 2) / 2 + 0.8;
    const bx = j.hip[0] + tx * 6;
    const by = j.hip[1] + ty * 6;
    g.lineStyle(3.6, SASH[this.style.head] ?? 0x55555f, 1);
    g.lineBetween(bx - nx * half, by - ny * half, bx + nx * half, by + ny * half);
    if (this.style.head === 'hood') {
      const cx = j.sh[0] - tx * 2;
      const cy = j.sh[1] - ty * 2;
      const h2 = half + 1;
      g.lineStyle(5, 0xff4d58, 1);
      g.lineBetween(cx - nx * h2, cy - ny * h2, cx + nx * h2, cy + ny * h2);
    }
  }

  /**
   * Boss cloak: a wide two-tone sheet hanging from the shoulders to the knees, as a triangle
   * strip along a swaying centre line (CAPE_N + 1 points, 2 triangles each). Streams back at a run.
   */
  private drawCape(g: Phaser.GameObjects.Graphics, j: Joints, mono: boolean, col: number): void {
    const f = this.style.facing;
    const run = this.mode === 'run' ? 1 : 0;
    const t = this.clock / 95;
    const ox = j.sh[0] - f * 2;
    const oy = j.sh[1] - 2;
    const len = 58;
    const pts: number[] = [];
    for (let i = 0; i <= CAPE_N; i++) {
      const u = i / CAPE_N;
      const sway = Math.sin(t - u * 3 + 0.5) * (2 + run * 5) * u;
      const x = ox - f * ((6 + run * 34) * u + 4 * u * u + sway * 0.4);
      const y = oy + len * (1 - run * 0.45) * u + sway - run * 10 * u;
      pts.push(x, y);
    }
    const strip = (from: number, to: number, c: number) => {
      g.fillStyle(c, 1);
      for (let i = from; i < to; i++) {
        const [ax, ay, bx, by] = [pts[i * 2], pts[i * 2 + 1], pts[i * 2 + 2], pts[i * 2 + 3]];
        const dx = bx - ax;
        const dy = by - ay;
        const d = Math.hypot(dx, dy) || 1;
        const nx = -dy / d;
        const ny = dx / d;
        const wa = 9 + (i / CAPE_N) * 8;
        const wb = 9 + ((i + 1) / CAPE_N) * 8;
        g.fillTriangle(ax + nx * wa, ay + ny * wa, ax - nx * wa, ay - ny * wa, bx + nx * wb, by + ny * wb);
        g.fillTriangle(ax - nx * wa, ay - ny * wa, bx - nx * wb, by - ny * wb, bx + nx * wb, by + ny * wb);
      }
    };
    const cape = this.style.cape;
    strip(0, CAPE_N, mono ? col : cape);
    if (!mono) strip(CAPE_N - 3, CAPE_N, ((((cape >> 16) & 255) * 0.68) << 16) | ((((cape >> 8) & 255) * 0.68) << 8) | ((cape & 255) * 0.68));
  }

  /**
   * Hero muffler: two tapering ribbons (bright on top, dark underneath) built from
   * a short wavy centre line, drawn as triangle strips. Longer and wavier at a run.
   */
  private drawMuffler(g: Phaser.GameObjects.Graphics, j: Joints, mono: boolean, col: number): void {
    const f = this.style.facing;
    const run = this.mode === 'run' ? 1 : 0;
    const ox = j.sh[0] - f * 1;
    const oy = j.sh[1] - 4;
    const t = this.clock / 85;
    const layers: [number, number, number, number, number][] = [
      // colour, length, width, y offset, phase
      [0x8f2433, 40 + run * 22, 9, 4, 1.1],
      [0xd8303e, 52 + run * 26, 13, 0, 0],
    ];
    for (const [c, len, w, dy, ph] of layers) {
      g.fillStyle(mono ? col : c, 1);
      const amp = 3 + run * 4;
      let px = 0;
      let py = 0;
      let pw = w;
      for (let i = 0; i <= MUF_N; i++) {
        const u = i / MUF_N;
        const x = ox - f * len * u;
        const y = oy + dy - len * 0.2 * u + Math.sin(t - u * 3.4 + ph) * amp * u + 6 * u * u;
        const hw = (w * 0.5) * Math.pow(1 - u, 0.65);
        if (i > 0) {
          g.fillTriangle(px, py - pw, px, py + pw, x, y - hw);
          g.fillTriangle(px, py + pw, x, y + hw, x, y - hw);
        }
        px = x;
        py = y;
        pw = hw;
      }
    }
  }

  private drawHeadgear(g: Phaser.GameObjects.Graphics, mono: boolean, col: number): void {
    const R = HEAD_R;
    const c = (v: number) => (mono ? col : v);
    switch (this.style.head) {
      case 'hood':
        // round dark head, pale blue-grey eye band
        if (!mono) this.eyeBand(g, 0xa9bccb);
        break;
      case 'mask':
        if (!mono) this.eyeBand(g, 0x5cc7b9);
        break;
      case 'jingasa': {
        // wide ochre straw hat with a dark rim; a glint of eye under the shade
        g.fillStyle(c(0xc9985a), 1);
        g.fillTriangle(this.hX(-26, 5), this.hY(-26, 5), this.hX(26, 5), this.hY(26, 5), this.hX(0, 22), this.hY(0, 22));
        g.fillStyle(c(0xdcb273), 1);
        g.fillTriangle(this.hX(-14, 11), this.hY(-14, 11), this.hX(5, 13), this.hY(5, 13), this.hX(-2, 21), this.hY(-2, 21));
        g.lineStyle(3, c(0x3b2a22), 1);
        g.lineBetween(this.hX(-26, 5), this.hY(-26, 5), this.hX(26, 5), this.hY(26, 5));
        if (!mono) {
          g.lineStyle(1.8, 0xfff1cc, 1);
          g.lineBetween(this.hX(4, 0.5), this.hY(4, 0.5), this.hX(8.5, 0.5), this.hY(8.5, 0.5));
        }
        break;
      }
      case 'kabuto': {
        // indigo helmet with a flared neck guard and a golden crescent crest
        g.fillStyle(c(0x3e3c5c), 1);
        g.fillTriangle(this.hX(-6, 2), this.hY(-6, 2), this.hX(-19, -7), this.hY(-19, -7), this.hX(-4, -4), this.hY(-4, -4));
        g.fillStyle(c(0x56547c), 1);
        g.fillEllipse(this.hX(0, 5), this.hY(0, 5), R * 2.35, 20);
        g.lineStyle(3, c(0x3e3c5c), 1);
        g.lineBetween(this.hX(-15, 0), this.hY(-15, 0), this.hX(15, 0), this.hY(15, 0));
        if (!mono) this.eyeBand(g, 0xb6a8e0);
        g.lineStyle(3.2, c(0xe0b53a), 1);
        const px = [-12, -6.5, 0, 6.5, 12];
        const pb = [23, 16, 12.5, 16, 23];
        for (let i = 1; i < 5; i++) g.lineBetween(this.hX(px[i - 1], pb[i - 1]), this.hY(px[i - 1], pb[i - 1]), this.hX(px[i], pb[i]), this.hY(px[i], pb[i]));
        break;
      }
      case 'horns': {
        // oni: tall cream horns, orange eye band
        g.fillStyle(c(0xe9c590), 1);
        g.fillTriangle(this.hX(-9, 7), this.hY(-9, 7), this.hX(-2, 10), this.hY(-2, 10), this.hX(-14, 29), this.hY(-14, 29));
        g.fillTriangle(this.hX(9, 7), this.hY(9, 7), this.hX(2, 10), this.hY(2, 10), this.hX(15, 28), this.hY(15, 28));
        if (!mono) this.eyeBand(g, 0xff8a5c);
        break;
      }
      case 'scarf': {
        // headband + two tails streaming behind
        const red = c(0xe63946);
        const run = this.mode === 'run' ? 1 : 0.55;
        const wave = Math.sin(this.clock / 70);
        g.lineStyle(4, red, 1);
        g.lineBetween(this.hX(-R, 2), this.hY(-R, 2), this.hX(R, 2), this.hY(R, 2));
        g.lineStyle(3.5, red, 1);
        g.lineBetween(this.hX(-R, 2), this.hY(-R, 2), this.hX(-R - 22 * run, 2 + wave * 5), this.hY(-R - 22 * run, 2 + wave * 5));
        g.lineBetween(this.hX(-R, 1), this.hY(-R, 1), this.hX(-R - 17 * run, -5 - wave * 4), this.hY(-R - 17 * run, -5 - wave * 4));
        break;
      }
      case 'spiky': {
        g.fillStyle(col, 1);
        for (const a of [-40, 0, 40]) {
          const r = (a - 90) * D2R;
          const cx = this.hx + Math.cos(r) * R;
          const cy = this.hy + Math.sin(r) * R;
          const tx = this.hx + Math.cos(r) * (R + 8);
          const ty = this.hy + Math.sin(r) * (R + 8);
          const px = -Math.sin(r) * 4;
          const py = Math.cos(r) * 4;
          g.fillTriangle(cx + px, cy + py, cx - px, cy - py, tx, ty);
        }
        break;
      }
      default:
        break;
    }
  }

  /** Long curved blade as a filled strip: dark outline, pale steel, tapering to a point. */
  private drawBlade(g: Phaser.GameObjects.Graphics, gx: number, gy: number, tx: number, ty: number, px: number, py: number, w: number, curve: number, override?: number): void {
    const n = 5;
    for (const pass of [0, 1]) {
      const half = (pass === 0 ? w + 2.4 : w) / 2;
      g.fillStyle(pass === 0 ? (override ?? 0x2d3a44) : (override ?? 0xe8f0f4), 1);
      let ax = gx;
      let ay = gy;
      let aw = half;
      for (let i = 1; i <= n; i++) {
        const t = i / n;
        const x = gx + (tx - gx) * t + px * curve * t * t;
        const y = gy + (ty - gy) * t + py * curve * t * t;
        const bw = i === n ? 0.15 : half * (1 - 0.4 * t);
        g.fillTriangle(ax + px * aw, ay + py * aw, ax - px * aw, ay - py * aw, x + px * bw, y + py * bw);
        g.fillTriangle(ax - px * aw, ay - py * aw, x - px * bw, y - py * bw, x + px * bw, y + py * bw);
        ax = x;
        ay = y;
        aw = bw;
      }
    }
  }

  /** Crescent strip along (ux,uy) from (ox,oy): outer edge bulges `h` toward (px,py), inner edge `inner`*h. No allocations. */
  private crescent(g: Phaser.GameObjects.Graphics, ox: number, oy: number, ux: number, uy: number, px: number, py: number, len: number, h: number, inner: number, color: number): void {
    g.fillStyle(color, 1);
    const N = 6;
    let ax = ox;
    let ay = oy;
    let bx = ox;
    let by = oy;
    for (let i = 1; i <= N; i++) {
      const t = i / N;
      const w = Math.sin(Math.PI * t);
      const cx = ox + ux * len * t;
      const cy = oy + uy * len * t;
      const ox2 = cx + px * h * w;
      const oy2 = cy + py * h * w;
      const ix = cx + px * h * inner * w;
      const iy = cy + py * h * inner * w;
      g.fillTriangle(ax, ay, bx, by, ox2, oy2);
      g.fillTriangle(bx, by, ix, iy, ox2, oy2);
      ax = ox2;
      ay = oy2;
      bx = ix;
      by = iy;
    }
  }

  /** Wrist guard + three short steel prongs fanning out along `ang` (degrees, same frame as the poses). */
  private drawClaw(g: Phaser.GameObjects.Graphics, hand: [number, number], ang: number, override: number | undefined, back: boolean): void {
    const f = this.style.facing;
    const ux = Math.sin(ang * D2R) * f;
    const uy = Math.cos(ang * D2R);
    const px = -uy * f;
    const py = ux * f;
    g.fillStyle(override ?? 0x4a3a34, 1);
    g.fillCircle(hand[0], hand[1], 4.4);
    const steel = override ?? (back ? 0xaab4ba : 0xe1e8ec);
    g.fillStyle(steel, 1);
    for (let k = -1; k <= 1; k++) {
      const bx = hand[0] + px * k * 3.4 + ux * 2;
      const by = hand[1] + py * k * 3.4 + uy * 2;
      const len = k === 0 ? 20 : 17;
      const tx = bx + ux * len + px * k * 3;
      const ty = by + uy * len + py * k * 3;
      g.fillTriangle(bx + px * 1.4, by + py * 1.4, bx - px * 1.4, by - py * 1.4, tx, ty);
    }
  }

  private drawWeapon(g: Phaser.GameObjects.Graphics, j: Joints, override?: number): void {
    const st = this.style;
    if (st.weapon === 'none') return;
    const [bx, by] = j.hdF;
    const [tx, ty] = j.wTip;
    const f = st.facing;
    const nx = -(ty - by);
    const ny = tx - bx;
    const nl = Math.hypot(nx, ny) || 1;
    const px = (nx / nl) * f;
    const py = (ny / nl) * f;
    switch (st.weapon) {
      case 'sword':
      case 'katana': {
        // katana: dark wrapped grip, gold tsuba, long curved pale blade (the hero's glows)
        const gx = bx + (tx - bx) * 0.2;
        const gy = by + (ty - by) * 0.2;
        const hero = st.weapon === 'sword';
        if (hero) {
          g.lineStyle(7, override ?? st.glow, 0.2);
          g.lineBetween(gx, gy, tx, ty);
        }
        g.lineStyle(4.6, override ?? 0x45352f, 1);
        g.lineBetween(bx - (tx - bx) * 0.1, by - (ty - by) * 0.1, gx, gy);
        this.drawBlade(g, gx, gy, tx, ty, px, py, hero ? 3.2 : 2.6, hero ? 6 : 5, override);
        g.lineStyle(3.4, override ?? 0xd9a441, 1);
        g.lineBetween(gx - px * 4.6, gy - py * 4.6, gx + px * 4.6, gy + py * 4.6);
        break;
      }
      case 'kunai': {
        // short leaf blade with a teal ring on the pommel
        const ux = (tx - bx) / 22;
        const uy = (ty - by) / 22;
        g.lineStyle(3.4, override ?? 0x2b2d42, 1);
        g.lineBetween(bx - ux * 6, by - uy * 6, bx + ux * 6, by + uy * 6);
        g.lineStyle(2.2, override ?? 0x5cc7b9, 1);
        g.strokeCircle(bx - ux * 9.5, by - uy * 9.5, 3.2);
        const mx = bx + ux * 13;
        const my = by + uy * 13;
        const sx = bx + ux * 6;
        const sy = by + uy * 6;
        g.fillStyle(override ?? 0x2d3a44, 1);
        g.fillTriangle(tx + ux * 3, ty + uy * 3, mx + px * 7.4, my + py * 7.4, sx, sy);
        g.fillTriangle(tx + ux * 3, ty + uy * 3, mx - px * 7.4, my - py * 7.4, sx, sy);
        g.fillStyle(override ?? 0xc5d6dc, 1);
        g.fillTriangle(tx, ty, mx + px * 5, my + py * 5, sx + ux, sy + uy);
        g.fillTriangle(tx, ty, mx - px * 5, my - py * 5, sx + ux, sy + uy);
        break;
      }
      case 'kanabo': {
        // oni's iron club: dark spiked head, brass studs, wooden grip
        g.lineStyle(4.4, override ?? 0x8a6a4a, 1);
        g.lineBetween(bx, by, bx + (tx - bx) * 0.32, by + (ty - by) * 0.32);
        g.lineStyle(13, override ?? 0x2c2f3f, 1);
        g.lineBetween(bx + (tx - bx) * 0.32, by + (ty - by) * 0.32, tx, ty);
        g.fillStyle(override ?? 0xb5b9c4, 1);
        for (let i = 0; i < 4; i++) {
          const t = 0.45 + i * 0.16;
          const sx = bx + (tx - bx) * t;
          const sy = by + (ty - by) * t;
          g.fillTriangle(sx + px * 5.5 - (tx - bx) * 0.03, sy + py * 5.5 - (ty - by) * 0.03, sx + px * 5.5 + (tx - bx) * 0.03, sy + py * 5.5 + (ty - by) * 0.03, sx + px * 11, sy + py * 11);
        }
        g.fillStyle(override ?? 0xe0a35e, 1);
        for (let i = 0; i < 4; i++) {
          const t = 0.45 + i * 0.16;
          g.fillCircle(bx + (tx - bx) * t, by + (ty - by) * t, 2.3);
        }
        break;
      }
      case 'club':
        g.lineStyle(7, override ?? 0x7a4a2a, 1);
        g.lineBetween(bx, by, tx, ty);
        g.fillStyle(override ?? 0x7a4a2a, 1);
        g.fillCircle(tx, ty, 7);
        break;
      case 'spear': {
        // long wooden shaft (sticks out behind the hand), pale leaf head with a dark edge
        const ux = (tx - bx) / 62;
        const uy = (ty - by) / 62;
        g.lineStyle(4.4, override ?? 0x7a5a3a, 1);
        g.lineBetween(bx - ux * 16, by - uy * 16, tx, ty);
        g.fillStyle(override ?? 0x2d3a44, 1);
        g.fillTriangle(tx + ux * 18, ty + uy * 18, tx + px * 6.4, ty + py * 6.4, tx - px * 6.4, ty - py * 6.4);
        g.fillStyle(override ?? 0xc5d6dc, 1);
        g.fillTriangle(tx + ux * 15, ty + uy * 15, tx + px * 4.2, ty + py * 4.2, tx - px * 4.2, ty - py * 4.2);
        break;
      }
      case 'staff': {
        // long two-handed shaft: ~44 behind the front hand, ~60 ahead; brass ferrules; legendary = crescent blade
        const ux = (tx - bx) / 60;
        const uy = (ty - by) / 60;
        g.lineStyle(4.2, override ?? 0x8a6a4a, 1);
        g.lineBetween(bx - ux * 44, by - uy * 44, tx, ty);
        g.fillStyle(override ?? 0x56806f, 1);
        g.fillCircle(bx - ux * 44, by - uy * 44, 2.6);
        g.fillCircle(tx, ty, 2.6);
        g.lineStyle(3, override ?? 0x56806f, 1);
        g.lineBetween(bx + ux * 4 - px * 2.5, by + uy * 4 - py * 2.5, bx + ux * 4 + px * 2.5, by + uy * 4 + py * 2.5);
        if (this.blade) {
          // curved half-moon head: a dark under-crescent, then pale steel on top
          this.crescent(g, tx - ux * 12, ty - uy * 12, ux, uy, px, py, 28, 21, 0.3, override ?? 0x2d3a44);
          this.crescent(g, tx - ux * 11, ty - uy * 11, ux, uy, px, py, 26, 18, 0.34, override ?? 0xe3ecef);
        }
        break;
      }
      case 'claw':
        this.drawClaw(g, j.hdF, j.wAng, override, false);
        break;
      case 'axe': {
        g.lineStyle(6, override ?? 0x4a2f1b, 1);
        g.lineBetween(bx, by, tx, ty);
        const hx = bx + (tx - bx) * 0.8;
        const hy = by + (ty - by) * 0.8;
        g.fillStyle(override ?? 0xcfd8e3, 1);
        g.fillTriangle(tx, ty, hx, hy, hx + (tx - hx) * 0.5 - px * 22, hy + (ty - hy) * 0.5 - py * 22);
        g.fillTriangle(tx, ty, hx, hy, hx - px * 18, hy - py * 18);
        break;
      }
    }
  }

  destroy(): void {
    this.destroyed = true;
    queues.get(this.scene)?.drop(this);
    this.root.destroy();
  }
}
