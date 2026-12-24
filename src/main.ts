import './style.css'
import Phaser from 'phaser'
import { Game, SHOWN_EVENT } from './scenes/Game.ts'
import { pixelScale } from './view/pixelScale.ts'

const CONTAINER_ID = 'game-container'
const MAX_IDLE_WAIT_MS = 2000

const game = new Phaser.Game({
  type: Phaser.AUTO,
  backgroundColor: '#2b212d',
  disableContextMenu: true,
  pixelArt: true,
  scale: {
    parent: CONTAINER_ID,
    mode: Phaser.Scale.NONE,
    // Whole CSS points would make some art pixels wider than others.
    autoRound: false,
    ...currentScale(),
  },
  // Two thumbs and a palm that rests on the screen.
  input: { activePointers: 3 },
  scene: [Game],
})

window.addEventListener('resize', onResize)

// Browsers offer service workers only over HTTPS and on localhost.
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  // The worker downloads every file again, so on a slow line it must not compete with the game.
  game.events.once(SHOWN_EVENT, () => {
    // Safari may not have it.
    if ('requestIdleCallback' in window) requestIdleCallback(registerWorker, { timeout: MAX_IDLE_WAIT_MS })
    else setTimeout(registerWorker, MAX_IDLE_WAIT_MS)
  })
}

function registerWorker(): void {
  // Without the worker the game still plays, it only needs the network.
  navigator.serviceWorker.register('sw.js').catch(() => {})
}

function onResize(): void {
  const { width, height, zoom } = currentScale()
  const { scale } = game
  if (width === scale.width && height === scale.height && zoom === scale.zoom) return
  // In this order: `resize` alone can leave the old CSS size on the canvas, `setZoom` always writes it.
  scale.resize(width, height)
  scale.setZoom(zoom)
}

/** Measures the container and not the window, because the container is what cuts the canvas off. */
function currentScale() {
  const { width, height } = document.getElementById(CONTAINER_ID)!.getBoundingClientRect()
  return pixelScale(width, height, window.devicePixelRatio)
}

// Vite hot reload: destroy the old game when this module is replaced
if (import.meta.hot) {
  import.meta.hot.dispose(() => {
    window.removeEventListener('resize', onResize)
    game.destroy(true)
  })
}
