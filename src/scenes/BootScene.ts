import Phaser from 'phaser';

/**
 * Chapter palettes: [sky top, sky bottom, hills, ground, mob colour].
 * Light, flat backdrops so the dark stick figures and big numbers pop.
 */
export const CHAPTER_PALETTES: readonly (readonly number[])[] = [
  [0xa9d6ec, 0xfdf3dc, 0x93bf98, 0x56704f, 0xd62828], // meadow, red mobs
  [0xc6d6e6, 0xf1f5f9, 0x98abc0, 0x4e5d6c, 0x7b2cbf], // mist, purple mobs
  [0xf4b183, 0xfde6cc, 0xcf8a5b, 0x7a4a24, 0x147d73], // canyon, teal mobs
  [0xbfb3e6, 0xf2ecff, 0x9b88c7, 0x463a6e, 0xe85d04], // dusk ruins, orange mobs
  [0xeeaa9c, 0xfde3da, 0xc27666, 0x5a2626, 0x1d3557], // crimson keep, navy mobs
];

/** Dungeon backdrops (same layout as chapter palettes). */
export const DUNGEON_PALETTES = {
  gold: [0xf5d77a, 0xfff4d1, 0xd6a840, 0x6e4c12, 0x8f5d00], // gold cave, dark-amber goblins (gold on gold would vanish)
  gem: [0xa8e6f5, 0xeafbff, 0x6fbfd8, 0x234e63, 0x0096c7], // crystal mine, crystal golem
} as const;

export function paletteFor(chapter: number): readonly number[] {
  return CHAPTER_PALETTES[(chapter - 1) % CHAPTER_PALETTES.length];
}

/** Generates every texture procedurally — no external art files. */
export class BootScene extends Phaser.Scene {
  constructor() {
    super('boot');
  }

  create(): void {
    this.makeCircle('spark', 6, 0xffffff);
    this.makeCircle('dot', 3, 0xffffff);
    this.makeCoin();
    this.makeSlashArc();
    this.makeWave();
    this.makeBolt();
    this.makeShadow();
    this.makeHills();
    this.makeGround();
    this.makeStreak();
    this.makeRing();
    this.makeCut();
    this.scene.start('battle');
  }

  private g(): Phaser.GameObjects.Graphics {
    return this.make.graphics({ x: 0, y: 0 }, false);
  }

  private makeCircle(key: string, r: number, color: number): void {
    const g = this.g();
    g.fillStyle(color, 1);
    g.fillCircle(r, r, r);
    g.generateTexture(key, r * 2, r * 2);
    g.destroy();
  }

  private makeCoin(): void {
    const g = this.g();
    g.fillStyle(0xb7791f, 1);
    g.fillCircle(9, 9, 9);
    g.fillStyle(0xffd23f, 1);
    g.fillCircle(9, 8, 7.5);
    g.fillStyle(0xfff3b0, 1);
    g.fillRect(7, 4, 3, 8);
    g.generateTexture('coin', 18, 18);
    g.destroy();
  }

  private makeSlashArc(): void {
    const g = this.g();
    const c = 90;
    const layers: [number, number, number][] = [
      [26, 0x7fb2ff, 0.25],
      [16, 0xbfd8ff, 0.55],
      [7, 0xffffff, 1],
    ];
    for (const [w, col, a] of layers) {
      g.lineStyle(w, col, a);
      g.beginPath();
      g.arc(c, c, 70, Phaser.Math.DegToRad(-70), Phaser.Math.DegToRad(70));
      g.strokePath();
    }
    g.generateTexture('slash', 180, 180);
    g.destroy();
  }

  private makeWave(): void {
    const g = this.g();
    const layers: [number, number, number][] = [
      [30, 0x4cc9f0, 0.25],
      [18, 0x90e0ef, 0.6],
      [8, 0xffffff, 1],
    ];
    for (const [w, col, a] of layers) {
      g.lineStyle(w, col, a);
      g.beginPath();
      g.arc(20, 90, 80, Phaser.Math.DegToRad(-60), Phaser.Math.DegToRad(60));
      g.strokePath();
    }
    g.generateTexture('wave', 120, 180);
    g.destroy();
  }

  private makeBolt(): void {
    const g = this.g();
    const pts = [30, 0, 16, 90, 36, 100, 10, 200, 34, 210, 14, 320];
    const draw = (w: number, col: number, a: number) => {
      g.lineStyle(w, col, a);
      g.beginPath();
      g.moveTo(pts[0], pts[1]);
      for (let i = 2; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1]);
      g.strokePath();
    };
    draw(18, 0xffe066, 0.3);
    draw(9, 0xfff3b0, 0.8);
    draw(4, 0xffffff, 1);
    g.generateTexture('bolt', 48, 320);
    g.destroy();
  }

  /** Thin diamond for radial impact streaks. */
  private makeStreak(): void {
    const g = this.g();
    g.fillStyle(0xffffff, 1);
    g.fillTriangle(0, 4, 24, 0, 24, 8);
    g.fillTriangle(48, 4, 24, 0, 24, 8);
    g.generateTexture('streak', 48, 8);
    g.destroy();
  }

  private makeRing(): void {
    const g = this.g();
    g.lineStyle(6, 0xffffff, 1);
    g.strokeCircle(50, 50, 46);
    g.generateTexture('ring', 100, 100);
    g.destroy();
  }

  /** Long razor line drawn across a target on a hit. */
  private makeCut(): void {
    const g = this.g();
    g.fillStyle(0xffffff, 1);
    g.fillTriangle(0, 5, 130, 0, 130, 10);
    g.fillTriangle(260, 5, 130, 0, 130, 10);
    g.generateTexture('cut', 260, 10);
    g.destroy();
  }

  private makeShadow(): void {
    const g = this.g();
    g.fillStyle(0x000000, 0.35);
    g.fillEllipse(40, 10, 80, 20);
    g.generateTexture('shadow', 80, 20);
    g.destroy();
  }

  private makeHills(): void {
    const g = this.g();
    g.fillStyle(0xffffff, 1);
    const w = 720;
    g.beginPath();
    g.moveTo(0, 200);
    for (let x = 0; x <= w; x += 8) {
      const y = 110 + Math.sin((x / w) * Math.PI * 4) * 34 + Math.sin((x / w) * Math.PI * 10) * 12;
      g.lineTo(x, y);
    }
    g.lineTo(w, 200);
    g.closePath();
    g.fillPath();
    g.generateTexture('hills', w, 200);
    g.destroy();
  }

  private makeGround(): void {
    const g = this.g();
    g.fillStyle(0xffffff, 1);
    g.fillRect(0, 0, 240, 140);
    g.fillStyle(0x000000, 0.12);
    for (let i = 0; i < 6; i++) g.fillRoundedRect(i * 40 + 6, 26 + (i % 2) * 30, 22, 6, 3);
    g.fillStyle(0xffffff, 0.08);
    g.fillRect(0, 0, 240, 6);
    g.generateTexture('ground', 240, 140);
    g.destroy();
  }
}
