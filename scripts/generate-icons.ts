/**
 * Renders the manifest PNG icons (16/32/48/128) from the single vector
 * source of truth, public/icon/icon.svg (mirrored by BrandLogo.vue).
 *
 * Invoked automatically by wxt.config.ts on every build; the PNGs are
 * build output and not tracked by git. Manual run: pnpm generate:icons
 */

import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { Resvg } from '@resvg/resvg-js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const sizes = [16, 32, 48, 128];

export function renderIcons(): void {
  const svg = readFileSync(join(root, 'public', 'icon', 'icon.svg'), 'utf8');
  for (const size of sizes) {
    const resvg = new Resvg(svg, {
      fitTo: { mode: 'width', value: size },
      // Transparent pixels outside the artwork stay untouched.
      background: 'rgba(255, 255, 255, 0)',
    });
    writeFileSync(join(root, 'public', 'icon', `${size}.png`), resvg.render().asPng());
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  renderIcons();
  console.log(`rendered ${sizes.length} icons from public/icon/icon.svg`);
}
