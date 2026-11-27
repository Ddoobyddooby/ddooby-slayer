import Phaser from 'phaser';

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

export type WeaponKind = 'sword' | 'club' | 'spear' | 'axe' | 'none';
export type HeadKind = 'scarf' | 'plain' | 'spiky' | 'horns';
export type Mode = 'idle' | 'run' | 'ko';

export interface StickStyle {
  color: number;
  facing: 1 | -1;
  weapon: WeaponKind;
  head: HeadKind;
  thickness?: number;
  /** Swing-trail / blade glow colour. */
  glow?: number;
}

const UL = 22; // upper leg
const LL = 22; // lower leg
const TORSO = 34;
const UA = 18; // upper arm
const LA = 17; // lower arm
const HEAD_R = 11;
const NECK = 3;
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
}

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

  constructor(scene: Phaser.Scene, x: number, y: number, style: StickStyle) {
    this.style = { thickness: 5, glow: 0x9ad1ff, ...style };
    this.root = scene.add.container(x, y);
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

  /** Play keyframes `[pose, ms]` from the current pose; replaces any running sequence. */
  play(frames: [Pose, number][], opts: { trail?: boolean } = {}): void {
    this.seq = frames.map(([p, dur]) => ({ pose: p, dur: Math.max(1, dur) }));
    this.segFrom = this.cur;
    this.segT = 0;
    this.blendFrom = null;
    this.trailOn = !!opts.trail;
  }

  flash(color: number, ms: number): void {
    this.flashColor = color;
    this.flashMs = ms;
  }

  /** World position of the weapon tip (for effects). */
  weaponTip(): { x: number; y: number } {
    const j = this.joints(this.cur);
    const m = this.g.getWorldTransformMatrix();
    return { x: m.getX(j.wTip[0], j.wTip[1]), y: m.getY(j.wTip[0], j.wTip[1]) };
  }

  update(dtMs: number): void {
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
    return { hip, sh, head, elB, hdB, elF, hdF, knB, ftB, knF, ftF, wTip, wAng };
  }

  private weaponLen(): number {
    switch (this.style.weapon) {
      case 'sword':
        return 50;
      case 'club':
        return 30;
      case 'spear':
        return 62;
      case 'axe':
        return 46;
      default:
        return 0;
    }
  }

  private draw(): void {
    const g = this.g;
    const st = this.style;
    const p = this.cur;
    const j = this.joints(p);
    const th = st.thickness;
    const flashing = this.flashMs > 0;
    const col = flashing ? this.flashColor : (this.tint ?? st.color);
    const back = flashing ? col : Phaser.Display.Color.ValueToColor(col).darken(18).color;
    g.clear();
    g.y = -HIP_H + p.hipY;

    // swing trail (behind the body)
    if (this.trail.length > 1) {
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

    const seg = (c: number, w: number, a: [number, number], b: [number, number]) => {
      g.lineStyle(w, c, 1);
      g.lineBetween(a[0], a[1], b[0], b[1]);
      g.fillStyle(c, 1);
      g.fillCircle(b[0], b[1], w / 2);
    };
    const dot = (c: number, w: number, a: [number, number]) => {
      g.fillStyle(c, 1);
      g.fillCircle(a[0], a[1], w / 2);
    };

    // back limbs first (slightly darker = depth)
    dot(back, th, j.hip);
    seg(back, th, j.hip, j.knB);
    seg(back, th, j.knB, j.ftB);
    dot(back, th, j.sh);
    seg(back, th, j.sh, j.elB);
    seg(back, th, j.elB, j.hdB);

    // torso + head
    seg(col, th + 1, j.hip, j.sh);
    dot(col, th + 1, j.hip);
    g.fillStyle(col, 1);
    g.fillCircle(j.head[0], j.head[1], HEAD_R);
    this.drawHeadgear(j, col);

    // front leg
    seg(col, th, j.hip, j.knF);
    seg(col, th, j.knF, j.ftF);

    // weapon, then the front arm over its grip
    this.drawWeapon(j, flashing ? col : undefined);
    seg(col, th, j.sh, j.elF);
    seg(col, th, j.elF, j.hdF);
  }

  private drawHeadgear(j: Joints, col: number): void {
    const g = this.g;
    const f = this.style.facing;
    const [hx, hy] = j.head;
    switch (this.style.head) {
      case 'scarf': {
        // headband + two tails streaming behind
        const red = this.flashMs > 0 ? col : 0xe63946;
        g.lineStyle(4, red, 1);
        g.lineBetween(hx - HEAD_R * 0.95, hy - 3, hx + HEAD_R * 0.95, hy - 3);
        const run = this.mode === 'run' ? 1 : 0.55;
        const bx = hx - f * HEAD_R * 0.9;
        const wave = Math.sin(this.clock / 70);
        g.lineStyle(3.5, red, 1);
        g.lineBetween(bx, hy - 3, bx - f * 22 * run, hy - 2 + wave * 5);
        g.lineBetween(bx, hy - 2, bx - f * 17 * run, hy + 5 - wave * 4);
        break;
      }
      case 'spiky': {
        g.fillStyle(col, 1);
        for (const a of [-40, 0, 40]) {
          const r = (a - 90) * D2R;
          const cx = hx + Math.cos(r) * HEAD_R;
          const cy = hy + Math.sin(r) * HEAD_R;
          const tx = hx + Math.cos(r) * (HEAD_R + 8);
          const ty = hy + Math.sin(r) * (HEAD_R + 8);
          const px = -Math.sin(r) * 4;
          const py = Math.cos(r) * 4;
          g.fillTriangle(cx + px, cy + py, cx - px, cy - py, tx, ty);
        }
        break;
      }
      case 'horns': {
        g.fillStyle(0xf1e3c8, 1);
        g.fillTriangle(hx - 8, hy - 6, hx - 2, hy - 9, hx - 14, hy - 24);
        g.fillTriangle(hx + 8, hy - 6, hx + 2, hy - 9, hx + 14, hy - 24);
        // glowing eye
        g.fillStyle(0xff2d2d, 1);
        g.fillCircle(hx + f * 5, hy - 1, 2.6);
        break;
      }
      default:
        break;
    }
  }

  private drawWeapon(j: Joints, override?: number): void {
    const g = this.g;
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
      case 'sword': {
        g.lineStyle(9, override ?? st.glow, 0.35);
        g.lineBetween(bx, by, tx, ty);
        g.lineStyle(4, override ?? 0xf4f8ff, 1);
        g.lineBetween(bx, by, tx, ty);
        // cross-guard
        const gx = bx + (tx - bx) * 0.12;
        const gy = by + (ty - by) * 0.12;
        g.lineStyle(4, override ?? 0x2b2d42, 1);
        g.lineBetween(gx + px * 7, gy + py * 7, gx - px * 7, gy - py * 7);
        break;
      }
      case 'club':
        g.lineStyle(7, override ?? 0x7a4a2a, 1);
        g.lineBetween(bx, by, tx, ty);
        g.fillStyle(override ?? 0x7a4a2a, 1);
        g.fillCircle(tx, ty, 7);
        break;
      case 'spear': {
        g.lineStyle(3, override ?? 0x8d6e63, 1);
        g.lineBetween(bx, by, tx, ty);
        const ux = (tx - bx) / 62;
        const uy = (ty - by) / 62;
        g.fillStyle(override ?? 0xdfe6ee, 1);
        g.fillTriangle(tx + ux * 14, ty + uy * 14, tx + px * 5, ty + py * 5, tx - px * 5, ty - py * 5);
        break;
      }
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
    this.root.destroy();
  }
}
