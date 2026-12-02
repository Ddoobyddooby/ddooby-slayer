import Phaser from 'phaser';

/**
 * Per-texture pool for short-lived effect images (streaks, rings, smoke, sparks, shurikens).
 * `acquire` hands out a fully reset image; `release` hides it and takes it back exactly once.
 */
export class FxPool {
  private free = new Map<string, Phaser.GameObjects.Image[]>();
  /** Images currently handed out; guards against double release. */
  private live = new Set<Phaser.GameObjects.Image>();

  constructor(private readonly scene: Phaser.Scene) {}

  acquire(x: number, y: number, key: string, frame?: string): Phaser.GameObjects.Image {
    const pk = frame ? `${key}:${frame}` : key;
    const stack = this.free.get(pk);
    let img = stack?.pop();
    while (img && !img.scene) img = stack?.pop(); // skip anything destroyed behind our back (inactive != destroyed)
    if (img) {
      this.scene.tweens.killTweensOf(img);
      img.setPosition(x, y).setScale(1).setAngle(0).setFlip(false, false).setAlpha(1).clearTint().setDepth(0).setVisible(true).setActive(true);
    } else {
      img = this.scene.add.image(x, y, key, frame);
    }
    this.live.add(img);
    return img;
  }

  release(img: Phaser.GameObjects.Image): void {
    if (!this.live.delete(img)) return; // already returned
    this.scene.tweens.killTweensOf(img);
    img.setVisible(false).setActive(false);
    const fn = img.frame.name;
    const key = fn === '__BASE' ? img.texture.key : `${img.texture.key}:${fn}`;
    const stack = this.free.get(key);
    if (stack) stack.push(img);
    else this.free.set(key, [img]);
  }
}
