import Phaser from 'phaser';
import { stageInfo } from '../core/formulas';
import { store } from '../game/store';

export type Ambient = 'leaf' | 'petal' | 'ember' | 'firefly' | 'snow';
export type Place = 'bamboo' | 'sakura' | 'castle' | 'shrine' | 'snow' | 'gold' | 'gem';
export const BG_LAYERS = ['sky', 'far', 'mid', 'near', 'ground'] as const;
export type BgLayer = (typeof BG_LAYERS)[number];

/** Drifting particles per place; `add` = additive glow (only reads on dark skies). */
export interface PlaceInfo {
  name: string;
  ambient: { kind: Ambient; tint: number; alpha: number; add: boolean };
}

export const PLACES: Record<Place, PlaceInfo> = {
  bamboo: { name: '대나무 숲', ambient: { kind: 'leaf', tint: 0x5f8f72, alpha: 0.6, add: false } },
  sakura: { name: '벚꽃 마을', ambient: { kind: 'petal', tint: 0xe9a3b6, alpha: 0.75, add: false } },
  castle: { name: '석양 성곽', ambient: { kind: 'ember', tint: 0xd8553a, alpha: 0.7, add: false } },
  shrine: { name: '달밤 신사', ambient: { kind: 'firefly', tint: 0xf3e6a6, alpha: 0.9, add: true } },
  snow: { name: '설산', ambient: { kind: 'snow', tint: 0xffffff, alpha: 0.85, add: false } },
  gold: { name: '황금 창고', ambient: { kind: 'ember', tint: 0xc98a1c, alpha: 0.7, add: false } },
  gem: { name: '수정 동굴', ambient: { kind: 'firefly', tint: 0x9fd9e6, alpha: 0.8, add: false } },
};

/** Chapters 1-5 walk through these; later chapters repeat the cycle. */
const CHAPTER_PLACES: readonly Place[] = ['bamboo', 'sakura', 'castle', 'shrine', 'snow'];

export function placeFor(chapter: number): Place {
  return CHAPTER_PLACES[(chapter - 1) % CHAPTER_PLACES.length];
}

export const bgKey = (place: Place, layer: BgLayer): string => `bg-${place}-${layer}`;

const BG_URLS = import.meta.glob('../assets/bg/*.webp', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
export const bgUrl = (place: Place, layer: BgLayer): string => BG_URLS[`../assets/bg/${place}-${layer}.webp`];

/** Generates the small effect textures in code and loads the starting backdrop. */
export class BootScene extends Phaser.Scene {
  constructor() {
    super('boot');
  }

  preload(): void {
    // only the opening place; Backdrop streams the others in on demand
    const place = placeFor(stageInfo(store.state.stage).chapter);
    for (const layer of BG_LAYERS) this.load.image(bgKey(place, layer), bgUrl(place, layer));
  }

  create(): void {
    this.makeCircle('spark', 6, 0xffffff);
    this.makeCircle('dot', 3, 0xffffff);
    this.makeCoin();
    this.makeShadow();
    this.makeStreak();
    this.makeRing();
    this.makeCut();
    this.makeShuriken();
    this.makeSmoke();
    this.makeAmbient();
    this.makeInk();
    this.scene.start('battle');
  }

  private g(): Phaser.GameObjects.Graphics {
    return this.make.graphics({ x: 0, y: 0 }, false);
  }

  private bake(g: Phaser.GameObjects.Graphics, key: string, w: number, h: number): void {
    g.generateTexture(key, w, h);
    g.destroy();
  }

  private makeCircle(key: string, r: number, color: number): void {
    const g = this.g();
    g.fillStyle(color, 1);
    g.fillCircle(r, r, r);
    this.bake(g, key, r * 2, r * 2);
  }

  private makeCoin(): void {
    const g = this.g();
    g.fillStyle(0xb7791f, 1);
    g.fillCircle(9, 9, 9);
    g.fillStyle(0xffd23f, 1);
    g.fillCircle(9, 8, 7.5);
    g.fillStyle(0xfff3b0, 1);
    g.fillRect(7, 4, 3, 8);
    this.bake(g, 'coin', 18, 18);
  }

  private makeShadow(): void {
    const g = this.g();
    g.fillStyle(0x000000, 0.35);
    g.fillEllipse(40, 10, 80, 20);
    this.bake(g, 'shadow', 80, 20);
  }



  private makeStreak(): void {
    const g = this.g();
    g.fillStyle(0xffffff, 1);
    g.fillTriangle(0, 4, 24, 0, 24, 8);
    g.fillTriangle(48, 4, 24, 0, 24, 8);
    this.bake(g, 'streak', 48, 8);
  }

  private makeRing(): void {
    const g = this.g();
    g.lineStyle(6, 0xffffff, 1);
    g.strokeCircle(50, 50, 46);
    this.bake(g, 'ring', 100, 100);
  }

  private makeCut(): void {
    const g = this.g();
    g.fillStyle(0xffffff, 1);
    g.fillTriangle(0, 5, 130, 0, 130, 10);
    g.fillTriangle(260, 5, 130, 0, 130, 10);
    this.bake(g, 'cut', 260, 10);
  }

  /** Four-point throwing star with a centre hole. */
  private makeShuriken(): void {
    const g = this.g();
    const c = 24;
    g.fillStyle(0xdfe6ee, 1);
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2;
      const tip = [c + Math.cos(a) * 23, c + Math.sin(a) * 23];
      const l = [c + Math.cos(a + 0.9) * 7, c + Math.sin(a + 0.9) * 7];
      const r = [c + Math.cos(a - 0.35) * 7, c + Math.sin(a - 0.35) * 7];
      g.fillTriangle(tip[0], tip[1], l[0], l[1], r[0], r[1]);
    }
    g.fillCircle(c, c, 8);
    g.fillStyle(0x3a3f4a, 1);
    g.fillCircle(c, c, 3);
    this.bake(g, 'shuriken', 48, 48);
  }

  /** Soft smoke puff: stacked translucent circles. */
  private makeSmoke(): void {
    const g = this.g();
    for (let i = 8; i >= 1; i--) {
      g.fillStyle(0xffffff, 0.12);
      g.fillCircle(32, 32, i * 4);
    }
    this.bake(g, 'smoke', 64, 64);
  }


  private makeAmbient(): void {
    let g = this.g();
    g.fillStyle(0xffffff, 1);
    g.fillEllipse(6, 4, 12, 7);
    this.bake(g, 'petal', 12, 8);
    g = this.g();
    g.fillStyle(0xffffff, 1);
    g.fillTriangle(0, 3, 9, 0, 9, 6);
    g.fillTriangle(16, 3, 9, 0, 9, 6);
    this.bake(g, 'leaf', 16, 6);
    g = this.g();
    for (let i = 4; i >= 1; i--) {
      g.fillStyle(0xffffff, i === 1 ? 1 : 0.18);
      g.fillCircle(8, 8, i * 2);
    }
    this.bake(g, 'glow', 16, 16);
  }

  /**
   * Brush-stroke stamps (ART-03b), drawn once into a single white-on-alpha atlas ('ink') and tinted at use.
   * Procedural rather than PNG: ~16 KB of canvas work at boot, no extra asset requests, and the shapes stay tweakable.
   * Frames: sweep 256x96 (slash / heavy / sword mark), aura 128x128 (killing intent), splash 64x64 (hit / death ink),
   * fiber 64x16 (dry-brush streak), bleed 32x32 (soft round blot).
   */
  private makeInk(): void {
    const tex = this.textures.createCanvas('ink', 256, 960);
    if (!tex) return;
    const ctx = tex.getContext();
    let seed = 7;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    ctx.fillStyle = '#fff';
    ctx.strokeStyle = '#fff';

    // sweep (0,0,256,96): a crescent that swells in the middle and dries into a point, with a few fibre nicks and flecks
    ctx.beginPath();
    ctx.moveTo(4, 84);
    ctx.quadraticCurveTo(110, 8, 252, 14);
    ctx.quadraticCurveTo(120, 36, 4, 84);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(10, 86);
    ctx.quadraticCurveTo(80, 30, 160, 34);
    ctx.quadraticCurveTo(80, 52, 10, 86);
    ctx.fill();
    for (let i = 0; i < 16; i++) {
      const x = 130 + rnd() * 120;
      const y = 8 + rnd() * 34;
      ctx.globalAlpha = 0.35 + rnd() * 0.5;
      ctx.beginPath();
      ctx.arc(x, y, 0.8 + rnd() * 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // aura (0,96,128,128): a ragged flame silhouette (tinted flat red at use)
    ctx.beginPath();
    const cx = 64;
    const cy = 96 + 64;
    const pts = 14;
    for (let i = 0; i <= pts * 2; i++) {
      const t = (i / (pts * 2)) * Math.PI * 2;
      const spike = i % 2 === 0 ? 1 : 0.62;
      const up = Math.max(0, -Math.sin(t)); // flames lean upward
      const r = (26 + up * 16) * spike + rnd() * 3;
      const x = cx + Math.cos(t) * r;
      const y = cy + Math.sin(t) * r * 1.2 - 4;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fill();

    // splash (128,96,64,64): a blot with radial droplets
    ctx.beginPath();
    ctx.arc(160, 128, 11, 0, Math.PI * 2);
    ctx.fill();
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2 + rnd() * 0.4;
      const d = 12 + rnd() * 10;
      const r = 1.6 + rnd() * 3.2;
      ctx.beginPath();
      ctx.moveTo(160 + Math.cos(a - 0.2) * 10, 128 + Math.sin(a - 0.2) * 10);
      ctx.lineTo(160 + Math.cos(a) * d, 128 + Math.sin(a) * d);
      ctx.lineTo(160 + Math.cos(a + 0.2) * 10, 128 + Math.sin(a + 0.2) * 10);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(160 + Math.cos(a) * (d + 3), 128 + Math.sin(a) * (d + 3), r, 0, Math.PI * 2);
      ctx.fill();
    }

    // fiber (128,160,64,16): dry-brush streak, several thin strands of uneven length
    for (let i = 0; i < 6; i++) {
      const y = 162 + i * 2.3;
      const len = 30 + rnd() * 30;
      ctx.globalAlpha = 0.55 + rnd() * 0.45;
      ctx.fillRect(128 + rnd() * 6, y, len, 1.2 + rnd() * 0.8);
    }
    ctx.globalAlpha = 1;

    // bleed (192,96,32,32): soft round blot
    const grad = ctx.createRadialGradient(208, 112, 2, 208, 112, 15);
    grad.addColorStop(0, 'rgba(255,255,255,1)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(192, 96, 32, 32);

    tex.add('sweep', 0, 0, 0, 256, 96);
    tex.add('aura', 0, 0, 96, 128, 128);
    tex.add('splash', 0, 128, 96, 64, 64);
    tex.add('fiber', 0, 128, 160, 64, 16);
    tex.add('bleed', 0, 192, 96, 32, 32);

    // Family hit marks, pre-composed so one stamp replaces 2 (staff) / 3 (claw) separate ones. Each frame bakes the
    // per-line offsets through the stamp's inverse rotation and scale, so the rotated, scaled result matches the old trio.
    const merge = (name: string, src: [number, number, number, number], dxs: number[], dys: number[], flips: boolean[], sx: number, sy: number, deg: number, fx: number, fy: number, fw: number, fh: number): void => {
      const th = (deg * Math.PI) / 180;
      const c = Math.cos(th);
      const sn = Math.sin(th);
      for (let i = 0; i < dys.length; i++) {
        const lx = c * dxs[i] + sn * dys[i];
        const ly = -sn * dxs[i] + c * dys[i];
        ctx.save();
        ctx.translate(fx + fw / 2 + lx / sx, fy + fh / 2 + ly / sy);
        if (flips[i]) ctx.scale(1, -1);
        ctx.drawImage(ctx.canvas, src[0], src[1], src[2], src[3], -src[2] / 2, -src[3] / 2, src[2], src[3]);
        ctx.restore();
      }
      tex.add(name, 0, fx, fy, fw, fh);
    };
    let n = 0;
    for (const [size, sx] of [['small', 0.6], ['big', 0.85]] as const) {
      for (const [side, f] of [['R', 1], ['L', -1]] as const) {
        merge(`mark-staff-${size}-${side}`, [0, 0, 256, 96], [0, 0], [-9, 9], [true, false], sx, 0.3, f * -8, 0, 224 + 160 * n++, 256, 160);
      }
    }
    n = 0;
    for (const [size, sx] of [['small', 2], ['big', 2.6]] as const) {
      for (const [side, f] of [['R', 1], ['L', -1]] as const) {
        merge(`mark-claw-${size}-${side}`, [128, 160, 64, 16], [-3.2, 0, 3.2], [-8, 0, 8], [false, false, false], sx, 0.8, f * 28, 96 * (n % 2), 864 + 48 * Math.floor(n / 2), 80, 44);
        n++;
      }
    }
    tex.refresh();
  }
}
