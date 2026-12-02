import Phaser from 'phaser';

/** World-space joint positions and look of a stick figure at the moment it dies. */
export interface RagSnapshot {
  points: Record<JointName, [number, number]>;
  color: number;
  thickness: number; // already scaled
  headR: number; // already scaled
  weapon: boolean;
  depth: number;
}

export type JointName = 'hip' | 'sh' | 'head' | 'elB' | 'hdB' | 'elF' | 'hdF' | 'knB' | 'ftB' | 'knF' | 'ftF' | 'wTip';

const JOINTS: JointName[] = ['hip', 'sh', 'head', 'elB', 'hdB', 'elF', 'hdF', 'knB', 'ftB', 'knF', 'ftF', 'wTip'];

/** Bones (distance constraints). The last ones are invisible braces that keep the torso from folding flat. */
const BONES: [JointName, JointName, boolean][] = [
  ['hip', 'sh', true],
  ['sh', 'head', true],
  ['sh', 'elB', true],
  ['elB', 'hdB', true],
  ['sh', 'elF', true],
  ['elF', 'hdF', true],
  ['hip', 'knB', true],
  ['knB', 'ftB', true],
  ['hip', 'knF', true],
  ['knF', 'ftF', true],
  ['hdF', 'wTip', true],
  ['hip', 'head', false], // brace: keeps the neck from snapping backwards
];

/** A tone lighter and greyer than `color`: the far arm and leg, for depth. */
export function backTone(color: number): number {
  const r = (color >> 16) & 255;
  const g = (color >> 8) & 255;
  const b = color & 255;
  const grey = (r + g + b) / 3 + 38;
  const m = (v: number) => Math.min(255, Math.round(v + (grey - v) * 0.45));
  return (m(r) << 16) | (m(g) << 8) | m(b);
}

/**
 * Brush-style limb: a convex quad that tapers from width `wa` at `a` to `wb` at `b`
 * (no round caps, no translucent overlap). Fill style must be set by the caller.
 */
export function limbQuad(g: Phaser.GameObjects.Graphics, ax: number, ay: number, bx: number, by: number, wa: number, wb: number): void {
  const dx = bx - ax;
  const dy = by - ay;
  const d = Math.hypot(dx, dy) || 1;
  const nx = -dy / d;
  const ny = dx / d;
  const ha = wa / 2;
  const hb = wb / 2;
  g.fillTriangle(ax + nx * ha, ay + ny * ha, ax - nx * ha, ay - ny * ha, bx + nx * hb, by + ny * hb);
  g.fillTriangle(ax - nx * ha, ay - ny * ha, bx - nx * hb, by - ny * hb, bx + nx * hb, by + ny * hb);
}

/** Start / end width of each visible bone as a fraction of the limb thickness: ends at about 2/3 of the start. */
const BONE_W: Partial<Record<JointName, [number, number]>> = {
  elB: [1, 0.84], hdB: [0.84, 0.67], elF: [1, 0.84], hdF: [0.84, 0.67],
  knB: [1, 0.84], ftB: [0.84, 0.67], knF: [1, 0.84], ftF: [0.84, 0.67],
};

const BACK_BONES = new Set(['elB', 'hdB', 'knB', 'ftB']);

const GRAVITY = 2100; // px/s²
const STEP = 1 / 120; // fixed physics step for stability
const ITER = 4;
const BOUNCE = 0.35;
const GROUND_FRICTION = 0.75;
const AIR_DAMP = 0.995;
const LIFE = 1.9; // seconds before fading
const FADE = 0.35;

interface P {
  x: number;
  y: number;
  ox: number;
  oy: number;
}

/**
 * Verlet ragdoll: each joint is a point mass, bones are distance constraints.
 * Launched with the hit's velocity plus spin, it tumbles, slams into the ground,
 * bounces and settles — far more convincing than a scripted arc.
 */
export class Ragdoll {
  private g: Phaser.GameObjects.Graphics;
  private p: Record<JointName, P>;
  private len: number[];
  private acc = 0;
  private age = 0;
  private landed = false;
  done = false;

  constructor(
    scene: Phaser.Scene,
    private snap: RagSnapshot,
    vx: number,
    vy: number,
    spin: number,
    private groundY: number,
    private walls: [number, number],
    private onLand: (x: number, y: number, speed: number) => void,
  ) {
    this.g = scene.add.graphics().setDepth(snap.depth);
    const hip = snap.points.hip;
    this.p = {} as Record<JointName, P>;
    for (const n of JOINTS) {
      const [x, y] = snap.points[n];
      // initial velocity = launch + rotation around the hip; verlet stores it as (pos - old)
      const svx = vx - spin * (y - hip[1]);
      const svy = vy + spin * (x - hip[0]);
      this.p[n] = { x, y, ox: x - svx * STEP, oy: y - svy * STEP };
    }
    this.len = BONES.map(([a, b]) => {
      const pa = snap.points[a];
      const pb = snap.points[b];
      return Math.hypot(pa[0] - pb[0], pa[1] - pb[1]);
    });
    this.draw();
  }

  update(dtMs: number): void {
    if (this.done) return;
    const dt = Math.min(dtMs, 50) / 1000;
    this.age += dt;
    this.acc += dt;
    while (this.acc >= STEP) {
      this.step();
      this.acc -= STEP;
    }
    if (this.age > LIFE) this.g.setAlpha(Math.max(0, 1 - (this.age - LIFE) / FADE));
    if (this.age > LIFE + FADE) this.destroy();
    else this.draw();
  }

  private step(): void {
    const floor = this.groundY;
    for (const n of JOINTS) {
      const q = this.p[n];
      const vx = (q.x - q.ox) * AIR_DAMP;
      const vy = (q.y - q.oy) * AIR_DAMP;
      q.ox = q.x;
      q.oy = q.y;
      q.x += vx;
      q.y += vy + GRAVITY * STEP * STEP;
    }
    for (let it = 0; it < ITER; it++) {
      BONES.forEach(([a, b], i) => {
        const pa = this.p[a];
        const pb = this.p[b];
        const dx = pb.x - pa.x;
        const dy = pb.y - pa.y;
        const d = Math.hypot(dx, dy) || 0.0001;
        const diff = (d - this.len[i]) / d / 2;
        pa.x += dx * diff;
        pa.y += dy * diff;
        pb.x -= dx * diff;
        pb.y -= dy * diff;
      });
      this.collide(floor);
    }
  }

  private collide(floor: number): void {
    const [left, right] = this.walls;
    for (const n of JOINTS) {
      const q = this.p[n];
      const r = n === 'head' ? this.snap.headR : this.snap.thickness / 2;
      if (q.y > floor - r) {
        const vy = q.y - q.oy;
        if (!this.landed && n === 'hip' && vy > 2) {
          this.landed = true;
          this.onLand(q.x, floor, vy / STEP);
        }
        q.y = floor - r;
        q.oy = q.y + vy * BOUNCE; // reflect vertical velocity
        q.ox = q.x - (q.x - q.ox) * GROUND_FRICTION; // scrape along the ground
      }
      if (q.x < left || q.x > right) {
        const vx = q.x - q.ox;
        q.x = Phaser.Math.Clamp(q.x, left, right);
        q.ox = q.x + vx * BOUNCE;
      }
    }
  }

  private draw(): void {
    const g = this.g;
    const s = this.snap;
    const p = this.p;
    g.clear();
    if (s.weapon) {
      g.lineStyle(Math.max(2, s.thickness * 0.6), 0x55555f, 1);
      g.lineBetween(p.hdF.x, p.hdF.y, p.wTip.x, p.wTip.y);
    }
    const th = s.thickness;
    // far limbs first in the lighter tone, then the body and near limbs
    for (const pass of [0, 1]) {
      const c = pass === 0 ? backTone(s.color) : s.color;
      g.fillStyle(c, 1);
      for (const [a, b, visible] of BONES) {
        const w = BONE_W[b];
        if (!visible || !w || BACK_BONES.has(b) !== (pass === 0)) continue;
        limbQuad(g, p[a].x, p[a].y, p[b].x, p[b].y, th * w[0], th * w[1]);
        if (a !== 'sh' && a !== 'hip') g.fillCircle(p[a].x, p[a].y, (th * w[0]) / 2); // elbow / knee
        if (b === 'hdB' || b === 'hdF' || b === 'ftB' || b === 'ftF') g.fillEllipse(p[b].x, p[b].y, th * 0.85, th * 0.7);
      }
    }
    g.fillStyle(s.color, 1);
    limbQuad(g, p.hip.x, p.hip.y, p.sh.x, p.sh.y, th + 2, th * 0.9);
    limbQuad(g, p.sh.x, p.sh.y, p.head.x, p.head.y, th * 0.75, th * 0.6);
    g.fillCircle(p.hip.x, p.hip.y, (th + 2) / 2);
    g.fillCircle(p.sh.x, p.sh.y, th / 2 + 0.5);
    g.fillCircle(p.head.x, p.head.y, s.headR);
  }

  destroy(): void {
    this.done = true;
    this.g.destroy();
  }
}
