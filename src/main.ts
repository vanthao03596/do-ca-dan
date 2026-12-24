import './style.css'
import Phaser from 'phaser'
import { Game } from './scenes/Game.ts'

const game = new Phaser.Game({
  type: Phaser.AUTO,
  backgroundColor: '#1d1d1d',
  disableContextMenu: true,
  scale: {
    parent: 'game-container',
    width: 720,
    height: 1120,
    mode: Phaser.Scale.EXPAND,
  },
  // Two thumbs and a palm that rests on the screen.
  input: { activePointers: 3 },
  scene: [Game],
})

game.events.once(Phaser.Core.Events.READY, () => document.getElementById('loading')?.remove())

// Vite hot reload: destroy the old game when this module is replaced
if (import.meta.hot) {
  import.meta.hot.dispose(() => game.destroy(true))
}
