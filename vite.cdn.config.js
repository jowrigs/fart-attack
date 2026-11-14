// Build for hosts that only allow scripts from public CDNs (e.g. a claude.ai artifact page):
// Phaser loads from cdnjs as a global instead of being bundled, and the game code stays
// readable (no minify). `npm run build:web` runs this, then scripts/build-web.mjs turns the
// output into one page in dist-web/.
import { defineConfig } from 'vite';

export const PHASER_CDN = 'https://cdnjs.cloudflare.com/ajax/libs/phaser/3.90.0/phaser.min.js';

export default defineConfig({
  base: './',
  plugins: [
    {
      name: 'phaser-from-cdn',
      enforce: 'pre',
      resolveId(id) {
        if (id === 'phaser') return '\0phaser-global';
        return null;
      },
      load(id) {
        if (id === '\0phaser-global') return 'export default window.Phaser;';
        return null;
      },
    },
  ],
  build: {
    outDir: 'dist-web',
    minify: false,
    modulePreload: { polyfill: false },
    chunkSizeWarningLimit: 2000,
  },
});
