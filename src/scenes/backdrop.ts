import Phaser from 'phaser';
import { BG_LAYERS, bgKey, bgUrl, type BgLayer, type Place } from './BootScene';

/** Parallax speed relative to the ground scroll. */
const PARALLAX: Record<Exclude<BgLayer, 'sky'>, number> = { far: 0.15, mid: 0.4, near: 0.85, ground: 1 };

/** Top y and height of each repeating strip (matches the ART-01b layer sheet). */
const STRIP: Record<Exclude<BgLayer, 'sky'>, { y: number; h: number }> = {
  far: { y: 200, h: 300 },
  mid: { y: 200, h: 300 },
  near: { y: 80, h: 420 },
  // the ground band reaches up and is stretched, so fighters can stand at several depths on it
  ground: { y: 440, h: 160 },
};

/** Vertical stretch of the 100px-tall ground texture over its 160px band. */
const GROUND_STRETCH = 1.6;

/**
 * Ink-wash backdrop: a fixed sky plus four horizontally tiling strips. Only the current
 * place's five textures stay in memory; switching streams the new five in, swaps them in
 * one step (the old backdrop stays up while loading) and then frees the old ones.
 */
export class Backdrop {
  private sky: Phaser.GameObjects.Image;
  private strips = {} as Record<Exclude<BgLayer, 'sky'>, Phaser.GameObjects.TileSprite>;
  private current: Place;
  private want: Place;
  private loading = false;

  /** `place` must already be loaded (BootScene preloads the opening one). */
  constructor(
    private readonly scene: Phaser.Scene,
    place: Place,
    width: number,
    height: number,
  ) {
    this.current = this.want = place;
    this.sky = scene.add.image(0, 0, bgKey(place, 'sky')).setOrigin(0, 0).setDisplaySize(width, height);
    for (const layer of ['far', 'mid', 'near', 'ground'] as const) {
      const { y, h } = STRIP[layer];
      this.strips[layer] = scene.add.tileSprite(0, y, width, h, bgKey(place, layer)).setOrigin(0, 0);
      if (layer === 'ground') this.strips[layer].setTileScale(1, GROUND_STRETCH);
    }
  }

  /** Switch to `place` (no-op if already shown or on its way). */
  show(place: Place): void {
    this.want = place;
    this.pump();
  }

  scroll(dx: number): void {
    for (const [layer, strip] of Object.entries(this.strips) as [keyof typeof PARALLAX, Phaser.GameObjects.TileSprite][]) {
      strip.tilePositionX += dx * PARALLAX[layer];
    }
  }

  /** Texture keys currently held for backdrops (for memory checks). */
  loadedKeys(): string[] {
    return this.scene.textures.getTextureKeys().filter((k) => k.startsWith('bg-'));
  }

  private has(place: Place): boolean {
    return BG_LAYERS.every((l) => this.scene.textures.exists(bgKey(place, l)));
  }

  private pump(): void {
    if (this.loading || this.want === this.current) return;
    const place = this.want;
    if (this.has(place)) return this.apply(place);
    this.loading = true;
    const load = this.scene.load;
    for (const l of BG_LAYERS) if (!this.scene.textures.exists(bgKey(place, l))) load.image(bgKey(place, l), bgUrl(place, l));
    load.once(Phaser.Loader.Events.COMPLETE, () => {
      this.loading = false;
      if (this.want !== place) {
        this.free(place); // the player moved on while this one was loading
      } else if (this.has(place)) {
        this.apply(place);
      } else {
        this.free(place);
        this.want = this.current; // a file failed: keep the old backdrop rather than retry forever
      }
      this.pump();
    });
    load.start();
  }

  private apply(place: Place): void {
    const old = this.current;
    this.current = place;
    this.sky.setTexture(bgKey(place, 'sky'));
    for (const [layer, strip] of Object.entries(this.strips) as [keyof typeof PARALLAX, Phaser.GameObjects.TileSprite][]) {
      strip.setTexture(bgKey(place, layer));
    }
    this.free(old);
  }

  private free(place: Place): void {
    if (place === this.current) return;
    for (const l of BG_LAYERS) {
      const key = bgKey(place, l);
      if (this.scene.textures.exists(key)) this.scene.textures.remove(key);
    }
  }
}
