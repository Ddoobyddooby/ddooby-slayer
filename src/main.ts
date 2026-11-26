import Phaser from 'phaser';
import './style.css';
import { BootScene } from './scenes/BootScene';
import { BattleScene, VIEW_H, VIEW_W } from './scenes/BattleScene';
import { mountHud, showSettings } from './ui/hud';
import { startAutosave, store } from './game/store';

const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  width: VIEW_W,
  height: VIEW_H,
  backgroundColor: '#11131f',
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
  render: { antialias: true, roundPixels: false },
  scene: [BootScene, BattleScene],
});

mountHud({
  onChallengeBoss: () => (game.scene.getScene('battle') as BattleScene).challengeBoss(),
});
document.querySelector('#settings')?.addEventListener('click', showSettings);
startAutosave();

// debug handle for manual testing in the console
(window as unknown as { ddooby: unknown }).ddooby = { game, store };
