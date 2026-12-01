import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const rootDir = process.cwd();
const workRoot = path.join(os.tmpdir(), `whizid-pkg-${Date.now()}`);
const stageDir = path.join(workRoot, 'stage');
const tempOutDir = path.join(workRoot, 'out');
const finalOutDir = path.join(rootDir, 'dist-app');

// Ensure builder-util preserves Windows system environment (SystemRoot, PATH) when child env overrides are passed
// This prevents Windows spawn UNKNOWN (ERROR_ELEVATION_REQUIRED or missing SystemRoot) during NSIS uninstaller generation.
const builderUtilPath = path.join(rootDir, 'node_modules', 'builder-util', 'out', 'util.js');
if (fs.existsSync(builderUtilPath)) {
  try {
    let content = fs.readFileSync(builderUtilPath, 'utf-8');
    if (content.includes('return env == null ? undefined : env;')) {
      content = content.replace(
        'return env == null ? undefined : env;',
        'return env == null ? undefined : { ...process.env, ...env };'
      );
      fs.writeFileSync(builderUtilPath, content, 'utf-8');
      console.log('[build:exe] Patched builder-util Windows process env preservation.');
    }
  } catch {
    // non-fatal patch
  }
}

// Ensure build tools cache permanently inside the project directory (build-cache/electron-builder)
// so clearing Windows/browser caches or temp directories never forces re-downloading NSIS or tools.
const projectCacheDir = path.join(rootDir, 'build-cache', 'electron-builder');
fs.mkdirSync(projectCacheDir, { recursive: true });
process.env.ELECTRON_BUILDER_CACHE = projectCacheDir;

const sysCacheDir = process.env.LOCALAPPDATA
  ? path.join(process.env.LOCALAPPDATA, 'electron-builder', 'Cache')
  : null;
if (sysCacheDir && fs.existsSync(sysCacheDir)) {
  try {
    for (const item of fs.readdirSync(sysCacheDir)) {
      const target = path.join(projectCacheDir, item);
      if (!fs.existsSync(target)) {
        fs.cpSync(path.join(sysCacheDir, item), target, { recursive: true });
      }
    }
  } catch {
    // non-fatal cache sync
  }
}

fs.mkdirSync(stageDir, { recursive: true });
fs.mkdirSync(tempOutDir, { recursive: true });
fs.mkdirSync(finalOutDir, { recursive: true });

try {
  const rootPkg = JSON.parse(fs.readFileSync(path.join(rootDir, 'package.json'), 'utf-8'));
  const electronPkgPath = path.join(rootDir, 'node_modules', 'electron', 'package.json');
  const electronVersion = fs.existsSync(electronPkgPath)
    ? JSON.parse(fs.readFileSync(electronPkgPath, 'utf-8')).version
    : '44.4.5';

  // Ensure high-resolution modern NSIS installer graphics are generated
  const sidebarPath = path.join(rootDir, 'build', 'installerSidebar.bmp');
  const headerPath = path.join(rootDir, 'build', 'installerHeader.bmp');
  if (!fs.existsSync(sidebarPath) || !fs.existsSync(headerPath)) {
    execFileSync('node', [path.join(rootDir, 'scripts', 'generate-installer-graphics.mjs')], { stdio: 'inherit' });
  }

  console.log(`[build:exe] Staging compiled application (Electron ${electronVersion})...`);
  fs.cpSync(path.join(rootDir, 'dist'), path.join(stageDir, 'dist'), { recursive: true });
  fs.cpSync(path.join(rootDir, 'dist-electron'), path.join(stageDir, 'dist-electron'), { recursive: true });
  fs.cpSync(path.join(rootDir, 'public'), path.join(stageDir, 'public'), { recursive: true });
  fs.cpSync(path.join(rootDir, 'build'), path.join(stageDir, 'build'), { recursive: true });

  const stagedPkg = {
    name: rootPkg.name,
    version: rootPkg.version,
    private: true,
    main: rootPkg.main,
    author: rootPkg.author,
    description: rootPkg.description,
    type: rootPkg.type,
    devDependencies: {
      electron: electronVersion,
    },
    build: {
      ...rootPkg.build,
      electronVersion: electronVersion,
      electronDist: path.join(rootDir, 'node_modules', 'electron', 'dist'),
      npmRebuild: false,
      directories: {
        output: tempOutDir,
        buildResources: path.join(stageDir, 'build'),
      },
    },
  };

  fs.writeFileSync(path.join(stageDir, 'package.json'), JSON.stringify(stagedPkg, null, 2), 'utf-8');

  const ebBin = path.join(
    rootDir,
    'node_modules',
    '.bin',
    process.platform === 'win32' ? 'electron-builder.cmd' : 'electron-builder'
  );

  console.log('[build:exe] Packaging maximum-compression NSIS installer...');
  console.log(`[build:exe] Using offline local build tool cache: ${projectCacheDir}`);
  execFileSync(ebBin, ['--win', 'nsis', '--config.npmRebuild=false'], {
    cwd: stageDir,
    stdio: 'inherit',
    shell: process.platform === 'win32',
    env: {
      ...process.env,
      ELECTRON_BUILDER_CACHE: projectCacheDir,
    },
  });

  const produced = fs.readdirSync(tempOutDir).filter((f) => f.toLowerCase().endsWith('.exe'));
  for (const exeFile of produced) {
    const src = path.join(tempOutDir, exeFile);
    const dest = path.join(finalOutDir, exeFile);
    fs.copyFileSync(src, dest);
    const mb = (fs.statSync(dest).size / (1024 * 1024)).toFixed(2);
    console.log(`[build:exe] Created installer: ${dest} (${mb} MB)`);
  }
} finally {
  try {
    fs.rmSync(workRoot, { recursive: true, force: true, maxRetries: 3, retryDelay: 500 });
  } catch {
    // non-fatal temp cleanup
  }
}
