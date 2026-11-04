import fs from 'node:fs';
import path from 'node:path';

const src = path.resolve(process.cwd(), 'electron/preload.cjs');
const dest = path.resolve(process.cwd(), 'dist-electron/preload.cjs');

if (fs.existsSync(src)) {
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.copyFileSync(src, dest);
  console.log('[build] Copied electron/preload.cjs -> dist-electron/preload.cjs');
}
