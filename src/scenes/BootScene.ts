import Phaser from 'phaser';

/** Chapter palettes: [sky top, sky bottom, far hills, near ground, mob body]. */
export const CHAPTER_PALETTES: readonly (readonly number[])[] = [
  [0x1d2b53, 0x7e5ca8, 0x3b3f6b, 0x4a3b2a, 0x6fd36a], // dusk meadow
  [0x10263a, 0x2f7a8a, 0x1f4e5a, 0x3a4a3a, 0x4fc3f7], // misty lake
  [0x2a1424, 0xb3503d, 0x5a2a2e, 0x4b2a22, 0xff8a50], // ember canyon
  [0x0b1020, 0x3a3f8f, 0x24274d, 0x2c2c3a, 0xb388ff], // star ruins
  [0x1a0f0f, 0x6b1f1f, 0x3a1414, 0x2a1a1a, 0xff5c7a], // blood keep
];

export function paletteFor(chapter: number): readonly number[] {
  return CHAPTER_PALETTES[(chapter - 1) % CHAPTER_PALETTES.length];
}

/** Generates every texture procedurally — no external art files. */
export class BootScene extends Phaser.Scene {
  constructor() {
    super('boot');
  }

  create(): void {
    this.makeHero();
    this.makeSword();
    this.makeBlob('mob', 76, 60, 0xffffff, false);
    this.makeBlob('boss', 170, 140, 0xffffff, true);
    this.makeCircle('spark', 6, 0xffffff);
    this.makeCircle('dot', 3, 0xffffff);
    this.makeCoin();
    this.makeSlashArc();
    this.makeWave();
    this.makeBolt();
    this.makeShadow();
    this.makeHills();
    this.makeGround();
    this.scene.start('battle');
  }

  private g(): Phaser.GameObjects.Graphics {
    return this.make.graphics({ x: 0, y: 0 }, false);
  }

  private makeHero(): void {
    const g = this.g();
    // cape
    g.fillStyle(0xd94a4a, 1);
    g.fillTriangle(14, 34, 34, 34, 8, 74);
    // legs
    g.fillStyle(0x2b2d42, 1);
    g.fillRoundedRect(20, 60, 9, 18, 3);
    g.fillRoundedRect(33, 60, 9, 18, 3);
    // body armor
    g.fillStyle(0x8d99ae, 1);
    g.fillRoundedRect(16, 34, 30, 30, 8);
    g.fillStyle(0xedf2f4, 1);
    g.fillRoundedRect(20, 38, 22, 6, 3);
    // head
    g.fillStyle(0xffe0bd, 1);
    g.fillCircle(32, 22, 17);
    // bandana
    g.fillStyle(0x3a86ff, 1);
    g.fillRect(15, 10, 34, 8);
    g.fillTriangle(15, 12, 4, 6, 6, 20);
    // eyes
    g.fillStyle(0x1b1b1b, 1);
    g.fillCircle(37, 24, 2.6);
    g.fillCircle(45, 24, 2.6);
    g.fillStyle(0xff8fa3, 0.8);
    g.fillCircle(46, 31, 3);
    g.generateTexture('hero', 64, 80);
    g.destroy();
  }

  private makeSword(): void {
    const g = this.g();
    g.fillStyle(0xe9f1ff, 1);
    g.fillTriangle(8, 0, 2, 12, 14, 12);
    g.fillRect(3, 12, 10, 46);
    g.fillStyle(0xa8c5ff, 1);
    g.fillRect(7, 12, 2, 46);
    g.fillStyle(0xffc845, 1);
    g.fillRoundedRect(0, 56, 16, 5, 2);
    g.fillStyle(0x6b4226, 1);
    g.fillRect(5, 61, 6, 11);
    g.generateTexture('sword', 16, 72);
    g.destroy();
  }

  private makeBlob(key: string, w: number, h: number, color: number, boss: boolean): void {
    const g = this.g();
    const top = boss ? 26 : 6;
    const bh = h - top;
    if (boss) {
      g.fillStyle(0xf1e3c8, 1);
      g.fillTriangle(w * 0.22, top + 18, w * 0.12, 0, w * 0.36, top + 8);
      g.fillTriangle(w * 0.78, top + 18, w * 0.88, 0, w * 0.64, top + 8);
    }
    g.fillStyle(color, 1);
    g.fillEllipse(w / 2, top + bh * 0.58, w, bh * 0.84);
    g.fillCircle(w / 2, top + bh * 0.42, bh * 0.4);
    // shading
    g.fillStyle(0x000000, 0.12);
    g.fillEllipse(w / 2, top + bh * 0.82, w * 0.8, bh * 0.26);
    g.fillStyle(0xffffff, 0.35);
    g.fillEllipse(w * 0.36, top + bh * 0.3, w * 0.18, bh * 0.14);
    // eyes look left (toward hero)
    const ey = top + bh * 0.5;
    const er = boss ? 9 : 5;
    g.fillStyle(0xffffff, 1);
    g.fillCircle(w * 0.3, ey, er + 3);
    g.fillCircle(w * 0.52, ey, er + 3);
    g.fillStyle(0x111111, 1);
    g.fillCircle(w * 0.28, ey + 1, er);
    g.fillCircle(w * 0.5, ey + 1, er);
    if (boss) {
      g.lineStyle(5, 0x111111, 1);
      g.lineBetween(w * 0.18, ey - 18, w * 0.36, ey - 10);
      g.lineBetween(w * 0.62, ey - 18, w * 0.44, ey - 10);
    }
    g.generateTexture(key, w, h);
    g.destroy();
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
