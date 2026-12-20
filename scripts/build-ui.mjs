/**
 * Build the Custom UI bundle that `forge deploy` uploads.
 * Usage: node scripts/build-ui.mjs
 */
import { build } from 'esbuild';
import { copyFile, mkdir } from 'node:fs/promises';

const outdir = 'static';

await mkdir(outdir, { recursive: true });
await copyFile('ui/styles.css', `${outdir}/styles.css`);

const result = await build({
  entryPoints: ['ui/main.js'],
  bundle: true,
  minify: true,
  format: 'esm',
  target: 'es2022',
  outfile: `${outdir}/main.js`,
  metafile: true,
  logLevel: 'warning'
});

const bytes = Object.values(result.metafile.outputs)[0]?.bytes ?? 0;
console.log(`built ${outdir}/main.js (${(bytes / 1024).toFixed(1)} KB)`);
