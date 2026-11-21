// Build for the Higgsfield game project (https://fart-attack.higgsfield.app).
// higgsfield-site/ is that project's git repo (cloned via `higgsfield website repo-access`,
// ignored here). Its app/public/ is served as static files, so this build replaces it with
// the game, adds the og:* tags the marketplace card needs, and ships the thumbnail (made with Codex).
// Then: commit + push in higgsfield-site/, `higgsfield website deploy <id>`.
import { readFileSync } from 'node:fs';
import { defineConfig } from 'vite';

const SITE = 'https://fart-attack.higgsfield.app';
const TITLE = 'Fart Attack!';
const DESCRIPTION =
  'A flatulence-fuelled side-scrolling runner for kids. Blast farts, collect beans, beat Skunkzilla and Lord Flatulor, and reach the Golden Throne.';

export default defineConfig({
  base: './',
  plugins: [
    {
      name: 'higgsfield-meta',
      transformIndexHtml() {
        const meta = {
          'og:title': TITLE,
          'og:description': DESCRIPTION,
          'og:image': `${SITE}/thumbnail.jpg`,
          'og:url': SITE,
          'og:type': 'website',
        };
        return [
          ...Object.entries(meta).map(([property, content]) => ({
            tag: 'meta',
            attrs: { property, content },
            injectTo: 'head',
          })),
          // Higgsfield adds a fixed "Made in Higgsfield" link in the bottom-right corner
          // (about 40px tall) that sits over the FART button; lift the button clear of it.
          { tag: 'style', children: '#hud #btn-fart { margin-bottom: 40px; }', injectTo: 'head' },
        ];
      },
      generateBundle() {
        this.emitFile({
          type: 'asset',
          fileName: 'thumbnail.jpg',
          source: readFileSync(new URL('./previews/higgsfield-thumbnail.jpg', import.meta.url)),
        });
      },
    },
  ],
  build: {
    outDir: 'higgsfield-site/app/public',
    emptyOutDir: true,
    chunkSizeWarningLimit: 2000,
    rollupOptions: {
      output: {
        entryFileNames: 'game.js',
        chunkFileNames: 'assets/[name]-[hash].js',
        assetFileNames: 'assets/[name]-[hash][extname]',
      },
    },
  },
});
