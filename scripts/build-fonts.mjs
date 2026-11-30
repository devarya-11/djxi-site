// Builds the two small Archivo files the pages load first, from the
// Fontsource variable fonts (width and weight axes kept):
//
//   archivo-core.woff2   the characters the site's copy uses, preloaded
//   archivo-rupee.woff2  just ₹, so one glyph doesn't pull in the 84 KB
//                        latin-ext file
//
// fonts.css still declares the full Fontsource latin and latin-ext files
// before these, so any other character renders in Archivo too; it just
// downloads the bigger file when it first appears. If new copy brings in a
// character you see often (é, say), add it to CORE and run `pnpm fonts`.

import { readFile, writeFile, mkdir } from 'node:fs/promises';
import subsetFont from 'subset-font';

const SRC = 'node_modules/@fontsource-variable/archivo/files/';
const OUT = 'src/assets/fonts/';

const ascii = Array.from({ length: 95 }, (_, i) => String.fromCharCode(32 + i)).join('');
// Keep in step with the unicode-range of the core face in src/styles/fonts.css.
export const CORE = ascii + ' ©×–—‘’“”•…';

await mkdir(OUT, { recursive: true });
const latin = await readFile(SRC + 'archivo-latin-wdth-normal.woff2');
const latinExt = await readFile(SRC + 'archivo-latin-ext-wdth-normal.woff2');
const core = await subsetFont(latin, CORE, { targetFormat: 'woff2' });
const rupee = await subsetFont(latinExt, '₹', { targetFormat: 'woff2' });
await writeFile(OUT + 'archivo-core.woff2', core);
await writeFile(OUT + 'archivo-rupee.woff2', rupee);
console.log(
  `archivo-core.woff2 ${(core.length / 1024).toFixed(1)} KB, archivo-rupee.woff2 ${(rupee.length / 1024).toFixed(1)} KB`,
);
