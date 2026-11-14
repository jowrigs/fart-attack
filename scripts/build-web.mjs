// Turns the CDN build (dist-web/) into a single hostable page, dist-web/fart-attack.html:
// the page body with the CSS and game code inlined and Phaser from cdnjs. Hosts that wrap
// pages in their own <html>/<head>/<body> (claude.ai artifacts) take this file as-is; the
// intro comic images are served next to it from assets/prelude/.
import fs from 'node:fs';
import path from 'node:path';
import { PHASER_CDN } from '../vite.cdn.config.js';

const dir = 'dist-web';
const html = fs.readFileSync(path.join(dir, 'index.html'), 'utf8');
const assetPath = (re) => {
  const m = re.exec(html);
  if (!m) throw new Error(`Not found in built index.html: ${re}`);
  return path.join(dir, m[1].replace(/^\.\//, ''));
};
const js = fs.readFileSync(assetPath(/<script type="module" crossorigin src="([^"]+)"/), 'utf8');
const css = fs.readFileSync(assetPath(/<link rel="stylesheet" crossorigin href="([^"]+)"/), 'utf8');
if (/<\/script/i.test(js) || /<\/style/i.test(css)) throw new Error('Inlined code contains a closing tag');

const fonts = html.match(/<link href="https:\/\/fonts\.googleapis\.com[^>]+>/)[0];
const body = html
  .slice(html.indexOf('<body>') + 6, html.indexOf('</body>'))
  .replace(/\s*<script[^>]*><\/script>/g, '')
  .trim();

const page = `<title>Fart Attack!</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
${fonts}
<style>
:root { color-scheme: dark; }
${css}
</style>
${body}
<script src="${PHASER_CDN}"></script>
<script type="module">
${js}
</script>
`;
fs.writeFileSync(path.join(dir, 'fart-attack.html'), page);
console.log(`dist-web/fart-attack.html: ${(page.length / 1024).toFixed(0)} KB (Phaser from ${PHASER_CDN})`);
