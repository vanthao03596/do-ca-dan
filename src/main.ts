import './style.css'
import Phaser from 'phaser'
import { Game } from './scenes/Game.ts'

const game = new Phaser.Game({
  type: Phaser.AUTO,
  backgroundColor: '#1d1d1d',
  scale: {
    parent: 'game-container',
    width: 1024,
    height: 768,
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
  },
  scene: [Game],
})

// Vite hot reload: destroy the old game when this module is replaced
if (import.meta.hot) {
  import.meta.hot.dispose(() => game.destroy(true))
}
