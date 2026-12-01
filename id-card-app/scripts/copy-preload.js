import { rolldown } from 'rolldown';
import fs from 'node:fs';
import path from 'node:path';

const rootDir = process.cwd();
const preloadSrc = path.resolve(rootDir, 'electron/preload.cjs');
const preloadDest = path.resolve(rootDir, 'dist-electron/preload.cjs');

if (fs.existsSync(preloadSrc)) {
  fs.mkdirSync(path.dirname(preloadDest), { recursive: true });
  fs.copyFileSync(preloadSrc, preloadDest);
  console.log('[build] Copied electron/preload.cjs -> dist-electron/preload.cjs');
}

const mainEntry = path.resolve(rootDir, 'dist-electron/main.js');
if (fs.existsSync(mainEntry)) {
  const nodeBuiltins = new Set([
    'electron',
    'path',
    'fs',
    'http',
    'https',
    'os',
    'crypto',
    'url',
    'stream',
    'util',
    'events',
    'buffer',
    'child_process',
    'zlib',
  ]);
  const bundle = await rolldown({
    input: mainEntry,
    platform: 'node',
    external: (id) => id.startsWith('node:') || nodeBuiltins.has(id),
  });
  await bundle.write({
    file: mainEntry,
    format: 'esm',
  });
  await bundle.close();
  console.log('[build] Bundled dist-electron/main.js (inlined fflate, zero external npm deps)');
}
