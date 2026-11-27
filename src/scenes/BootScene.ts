import Phaser from 'phaser';

export type MidLayer = 'mid-town' | 'mid-castle' | 'mid-shrine' | 'near-bamboo';
export type NearLayer = 'near-bamboo' | 'near-sakura' | 'near-pine';
export type Ambient = 'leaf' | 'petal' | 'ember' | 'firefly' | 'snow';

/**
 * A battle backdrop. Layers back to front: sky gradient → sun/moon → far mountains
 * → mid silhouettes (town, castle, shrine) → near trees → ground, plus drifting particles.
 * Kept fairly light so the dark stick figures and the big numbers stay readable.
 */
export interface Theme {
  name: string;
  sky: [number, number];
  orb: { color: number; x: number; y: number; r: number };
  far: number;
  mid: { key: MidLayer; color: number };
  near: { key: NearLayer; color: number };
  ground: number;
  mob: number;
  ambient: { kind: Ambient; tint: number[] };
}

export const CHAPTER_THEMES: readonly Theme[] = [
  {
    name: '대나무 숲',
    sky: [0xcfe8d0, 0xf6f3dc],
    orb: { color: 0xfff7d6, x: 560, y: 150, r: 46 },
    far: 0xa3c29d,
    mid: { key: 'near-bamboo', color: 0x9cc296 },
    near: { key: 'near-bamboo', color: 0x5f8a5a },
    ground: 0x6b5a3e,
    mob: 0xb5172b,
    ambient: { kind: 'leaf', tint: [0x7fb069, 0xa7c957, 0x6a994e] },
  },
  {
    name: '벚꽃 마을',
    sky: [0xf9d5e0, 0xfff3ee],
    orb: { color: 0xffffff, x: 170, y: 140, r: 40 },
    far: 0xdcb0bd,
    mid: { key: 'mid-town', color: 0xb98a98 },
    near: { key: 'near-sakura', color: 0xe58fab },
    ground: 0x7a5b52,
    mob: 0x3d348b,
    ambient: { kind: 'petal', tint: [0xffc2d4, 0xffe0ea, 0xff9fbf] },
  },
  {
    name: '석양 성곽',
    sky: [0xf4a06c, 0xfde3c4],
    orb: { color: 0xffd08a, x: 520, y: 235, r: 72 },
    far: 0xd98a5f,
    mid: { key: 'mid-castle', color: 0xb06548 },
    near: { key: 'near-pine', color: 0x7a3f2b },
    ground: 0x5a3424,
    mob: 0x1d6f6a,
    ambient: { kind: 'ember', tint: [0xffb347, 0xffd27a, 0xff8c42] },
  },
  {
    name: '달밤 신사',
    sky: [0x948bc9, 0xdcd5f2],
    orb: { color: 0xfffbe8, x: 180, y: 140, r: 56 },
    far: 0x8076b4,
    mid: { key: 'mid-shrine', color: 0x6c60a6 },
    near: { key: 'near-pine', color: 0x4d437f },
    ground: 0x3f3763,
    mob: 0xe85d04,
    ambient: { kind: 'firefly', tint: [0xfff3a0, 0xd4ff9a] },
  },
  {
    name: '설산',
    sky: [0xc6d9ee, 0xf4f8fc],
    orb: { color: 0xffffff, x: 560, y: 130, r: 38 },
    far: 0xaabed6,
    mid: { key: 'mid-town', color: 0x8ea4bf },
    near: { key: 'near-pine', color: 0x5d7590 },
    ground: 0xdfe7f0,
    mob: 0x7b2cbf,
    ambient: { kind: 'snow', tint: [0xffffff] },
  },
];

/** Dungeon backdrops. */
export const DUNGEON_THEMES: Record<'gold' | 'gem', Theme> = {
  gold: {
    name: '황금 창고',
    sky: [0xf5d77a, 0xfff4d1],
    orb: { color: 0xfff1b8, x: 540, y: 160, r: 60 },
    far: 0xd6a840,
    mid: { key: 'mid-castle', color: 0xc0902e },
    near: { key: 'near-pine', color: 0x8a6418 },
    ground: 0x6e4c12,
    mob: 0x8f5d00, // dark amber: gold mobs on a gold backdrop would vanish
    ambient: { kind: 'ember', tint: [0xffe066, 0xfff3b0] },
  },
  gem: {
    name: '수정 동굴',
    sky: [0xa8e6f5, 0xeafbff],
    orb: { color: 0xeafcff, x: 180, y: 150, r: 50 },
    far: 0x7ec7dd,
    mid: { key: 'mid-shrine', color: 0x4f9fb8 },
    near: { key: 'near-bamboo', color: 0x2f7f97 },
    ground: 0x234e63,
    mob: 0x0096c7,
    ambient: { kind: 'firefly', tint: [0xbdf6ff, 0xffffff] },
  },
};

export function themeFor(chapter: number): Theme {
  return CHAPTER_THEMES[(chapter - 1) % CHAPTER_THEMES.length];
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
    this.makeShadow();
    this.makeHills();
    this.makeGround();
    this.makeStreak();
    this.makeRing();
    this.makeCut();
    this.makeShuriken();
    this.makeSmoke();
    this.makeOrb();
    this.makeAmbient();
    this.makeTown();
    this.makeCastle();
    this.makeShrine();
    this.makeBamboo();
    this.makeSakura();
    this.makePine();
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

  /** Far mountain range: two overlapping jagged ridges. */
  private makeHills(): void {
    const g = this.g();
    const w = 720;
    g.fillStyle(0xffffff, 1);
    g.beginPath();
    g.moveTo(0, 200);
    for (let x = 0; x <= w; x += 6) {
      const t = (x / w) * Math.PI * 2;
      const y = 120 - Math.abs(Math.sin(t * 2)) * 70 - Math.sin(t * 7) * 10 - Math.max(0, Math.sin(t * 3 + 1)) * 30;
      g.lineTo(x, y);
    }
    g.lineTo(w, 200);
    g.closePath();
    g.fillPath();
    this.bake(g, 'hills', w, 200);
  }

  /** Flagstone path. */
  private makeGround(): void {
    const g = this.g();
    g.fillStyle(0xffffff, 1);
    g.fillRect(0, 0, 240, 140);
    g.fillStyle(0x000000, 0.1);
    const rows = [6, 34, 64, 98];
    rows.forEach((y, r) => {
      for (let x = (r % 2) * -30; x < 240; x += 60) g.fillRoundedRect(x + 3, y, 54, r === 0 ? 22 : 26, 6);
    });
    g.fillStyle(0xffffff, 0.12);
    g.fillRect(0, 0, 240, 4);
    this.bake(g, 'ground', 240, 140);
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

  /** Sun/moon disc with a halo. */
  private makeOrb(): void {
    const g = this.g();
    for (let i = 6; i >= 1; i--) {
      g.fillStyle(0xffffff, 0.06);
      g.fillCircle(100, 100, 60 + i * 6);
    }
    g.fillStyle(0xffffff, 1);
    g.fillCircle(100, 100, 60);
    this.bake(g, 'orb', 200, 200);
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

  /** Village: tiled-roof houses with a five-tier pagoda. */
  private makeTown(): void {
    const g = this.g();
    const H = 240;
    g.fillStyle(0xffffff, 1);
    const house = (x: number, w: number, h: number) => {
      g.fillRect(x, H - h, w, h);
      // curved-eave roof
      g.fillTriangle(x - 14, H - h + 4, x + w / 2, H - h - 26, x + w + 14, H - h + 4);
      g.fillRect(x - 14, H - h, w + 28, 6);
    };
    const pagoda = (cx: number) => {
      g.fillRect(cx - 4, H - 230, 8, 30); // spire
      for (let i = 0; i < 5; i++) {
        const y = H - 40 - i * 38;
        const w = 86 - i * 12;
        g.fillRect(cx - w / 2 + 10, y, w - 20, 38);
        g.fillTriangle(cx - w / 2 - 10, y + 4, cx, y - 16, cx + w / 2 + 10, y + 4);
        g.fillRect(cx - w / 2 - 10, y, w + 20, 6);
      }
    };
    house(20, 90, 60);
    house(140, 70, 46);
    pagoda(300);
    house(400, 110, 70);
    house(540, 80, 50);
    house(650, 60, 40);
    this.bake(g, 'mid-town', 720, H);
  }

  /** Castle keep on a stone base with walls. */
  private makeCastle(): void {
    const g = this.g();
    const H = 260;
    g.fillStyle(0xffffff, 1);
    // walls with merlons
    g.fillRect(0, H - 40, 720, 40);
    for (let x = 0; x < 720; x += 24) g.fillRect(x, H - 52, 14, 12);
    // keep
    const cx = 360;
    g.fillTriangle(cx - 130, H - 40, cx - 100, H - 110, cx + 100, H - 110); // sloped stone base
    g.fillTriangle(cx - 130, H - 40, cx + 100, H - 110, cx + 130, H - 40);
    for (let i = 0; i < 4; i++) {
      const y = H - 110 - i * 34;
      const w = 190 - i * 36;
      g.fillRect(cx - w / 2 + 12, y - 34, w - 24, 34);
      g.fillTriangle(cx - w / 2 - 12, y - 30, cx, y - 58, cx + w / 2 + 12, y - 30);
      g.fillRect(cx - w / 2 - 12, y - 34, w + 24, 6);
    }
    // corner turrets
    g.fillRect(70, H - 100, 50, 60);
    g.fillTriangle(56, H - 96, 95, H - 126, 134, H - 96);
    g.fillRect(600, H - 92, 46, 52);
    g.fillTriangle(586, H - 88, 623, H - 116, 660, H - 88);
    this.bake(g, 'mid-castle', 720, H);
  }

  /** Torii gates, stone lanterns and a small shrine. */
  private makeShrine(): void {
    const g = this.g();
    const H = 220;
    g.fillStyle(0xffffff, 1);
    const torii = (cx: number, s: number) => {
      const w = 150 * s;
      const h = 150 * s;
      g.fillRect(cx - w * 0.36, H - h, 12 * s, h); // pillars
      g.fillRect(cx + w * 0.36 - 12 * s, H - h, 12 * s, h);
      g.fillRect(cx - w * 0.42, H - h + 26 * s, w * 0.84, 9 * s); // nuki
      g.fillTriangle(cx - w * 0.58, H - h - 4 * s, cx - w * 0.5, H - h + 12 * s, cx + w * 0.5, H - h + 12 * s);
      g.fillTriangle(cx + w * 0.58, H - h - 4 * s, cx - w * 0.5, H - h + 12 * s, cx + w * 0.5, H - h + 12 * s);
      g.fillRect(cx - w * 0.5, H - h - 2 * s, w, 14 * s); // kasagi
    };
    const lantern = (cx: number) => {
      g.fillRect(cx - 4, H - 50, 8, 50);
      g.fillRect(cx - 14, H - 72, 28, 22);
      g.fillTriangle(cx - 20, H - 72, cx, H - 90, cx + 20, H - 72);
    };
    const shrine = (cx: number) => {
      g.fillRect(cx - 60, H - 70, 120, 70);
      g.fillTriangle(cx - 86, H - 66, cx, H - 120, cx + 86, H - 66);
    };
    torii(130, 1);
    lantern(250);
    shrine(380);
    lantern(510);
    torii(630, 0.8);
    this.bake(g, 'mid-shrine', 720, H);
  }

  /** Bamboo grove: tall segmented stalks with leaf sprays. Bottom = ground. */
  private makeBamboo(): void {
    const g = this.g();
    const H = 480;
    const stalks = [30, 52, 160, 300, 322, 470, 610, 640];
    g.fillStyle(0xffffff, 1);
    stalks.forEach((x, i) => {
      const w = 9 + (i % 3) * 3;
      const top = 10 + (i % 4) * 30;
      for (let y = top; y < H; y += 46) g.fillRect(x, y, w, 42); // segments with node gaps
      // leaves
      for (let k = 0; k < 3; k++) {
        const ly = top + 40 + k * 70 + (i % 2) * 20;
        const dir = k % 2 ? 1 : -1;
        g.fillTriangle(x + w / 2, ly, x + w / 2 + dir * 46, ly - 10, x + w / 2 + dir * 40, ly + 2);
        g.fillTriangle(x + w / 2, ly + 6, x + w / 2 + dir * 38, ly + 14, x + w / 2 + dir * 30, ly + 20);
      }
    });
    this.bake(g, 'near-bamboo', 720, H);
  }

  /** Cherry trees: dark trunks under round blossom clouds (blossoms are the tinted part). */
  private makeSakura(): void {
    const g = this.g();
    const H = 320;
    g.fillStyle(0xffffff, 1);
    const tree = (cx: number, s: number) => {
      const blobs: [number, number, number][] = [
        [0, -170, 54],
        [-50, -150, 42],
        [52, -146, 44],
        [-24, -205, 40],
        [30, -200, 38],
      ];
      for (const [dx, dy, r] of blobs) g.fillCircle(cx + dx * s, H + dy * s, r * s);
      g.fillRect(cx - 6 * s, H - 140 * s, 12 * s, 140 * s);
      g.fillTriangle(cx, H - 120 * s, cx - 40 * s, H - 160 * s, cx - 30 * s, H - 165 * s);
    };
    tree(90, 1);
    tree(400, 0.85);
    tree(620, 1.05);
    this.bake(g, 'near-sakura', 720, H);
  }

  /** Japanese black pines: leaning trunks with flat, layered canopies. */
  private makePine(): void {
    const g = this.g();
    const H = 340;
    g.fillStyle(0xffffff, 1);
    const pine = (cx: number, s: number, lean: number) => {
      const top = H - 230 * s;
      g.fillTriangle(cx - 9 * s, H, cx + 9 * s, H, cx + lean, top);
      const pads: [number, number, number][] = [
        [lean, top, 70],
        [lean - 50 * s, top + 40 * s, 50],
        [lean + 46 * s, top + 70 * s, 56],
        [lean - 20 * s, top + 110 * s, 44],
      ];
      for (const [dx, y, w] of pads) {
        g.fillEllipse(cx + dx, y, w * 2 * s, 26 * s);
        g.fillEllipse(cx + dx + 10 * s, y - 10 * s, w * 1.4 * s, 18 * s);
      }
    };
    pine(110, 1, 30);
    pine(470, 0.8, -24);
    pine(660, 1.1, 18);
    this.bake(g, 'near-pine', 720, H);
  }
}
