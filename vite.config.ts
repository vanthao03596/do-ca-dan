import { defineConfig } from 'vite'
import { offline } from './offline.ts'

export default defineConfig({
  // Relative, because GitHub Pages serves the game under /do-ca-dan/ and not at the root.
  base: './',
  // Pictures stay files of their own: as text inside the script they would be larger and could not be cached apart.
  build: { assetsInlineLimit: 0 },
  plugins: [offline()],
})
