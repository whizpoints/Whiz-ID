import { rolldown } from 'rolldown';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const rootDir = process.cwd();
const tmpDir = path.join(rootDir, '.tmp-test');
const outfile = path.join(tmpDir, 'services.test.mjs');

fs.mkdirSync(tmpDir, { recursive: true });

try {
  const bundle = await rolldown({
    input: path.join(rootDir, 'tests', 'services.test.ts'),
    platform: 'node',
    external: (id) => id.startsWith('node:') || id === 'xlsx',
    resolve: {
      alias: {
        '@': path.join(rootDir, 'src'),
      },
    },
    moduleTypes: {
      '.png': 'dataurl',
    },
  });

  await bundle.write({
    file: outfile,
    format: 'esm',
    banner: [
      'globalThis.localStorage ??= {',
      '  getItem: () => null,',
      '  setItem: () => {},',
      '  removeItem: () => {},',
      '  clear: () => {},',
      '  key: () => null,',
      '  length: 0,',
      '};',
    ].join('\n'),
  });
  await bundle.close();

  execFileSync(process.execPath, ['--test', outfile], { stdio: 'inherit' });
} finally {
  fs.rmSync(tmpDir, { recursive: true, force: true });
}
