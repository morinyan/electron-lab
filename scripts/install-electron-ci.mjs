import { spawn } from 'node:child_process';
import { constants } from 'node:fs';
import { access, readFile, stat } from 'node:fs/promises';
import path from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';

// Bound the entire official installation, including download and extraction.
// The installer keeps Electron's bundled checksum verification and cache behavior.
const root = fileURLToPath(new URL('../', import.meta.url));
const directory = path.join(root, 'node_modules', 'electron');
const installScript = path.join(directory, 'install.js');
const timeoutMilliseconds = 3 * 60 * 1000;
const maximumAttempts = 3;
let activeChild;
let interrupted = false;
const interrupt = () => {
  interrupted = true;
  activeChild?.kill('SIGKILL');
};

async function install(attempt) {
  const started = Date.now();
  console.log(
    '[electron-ci] Attempt ' +
      attempt +
      '/' +
      maximumAttempts +
      ': official install.js, 180-second limit.',
  );
  return new Promise((resolve) => {
    const child = spawn(process.execPath, [installScript], {
      cwd: root,
      env: { ...process.env, DEBUG: process.env.DEBUG || '@electron/get*' },
      stdio: 'inherit',
      windowsHide: true,
    });
    activeChild = child;
    let timedOut = false;
    let settled = false;
    const timer = setTimeout(() => {
      timedOut = true;
      console.error(
        '[electron-ci] Attempt ' +
          attempt +
          ' exceeded 180 seconds; stopping owned installer PID ' +
          child.pid +
          '.',
      );
      child.kill('SIGKILL');
    }, timeoutMilliseconds);
    const finish = (result) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      activeChild = undefined;
      resolve({ ...result, timedOut, seconds: ((Date.now() - started) / 1000).toFixed(1) });
    };
    child.once('error', (error) => finish({ error: error.message }));
    child.once('close', (code, signal) => finish({ code, signal }));
  });
}

async function verifyRuntime(version) {
  const installedVersion = (await readFile(path.join(directory, 'dist/version'), 'utf8'))
    .trim()
    .replace(/^v/, '');
  if (installedVersion !== version)
    throw new Error('Installed runtime version does not match electron/package.json.');
  const relativeExecutable = (await readFile(path.join(directory, 'path.txt'), 'utf8')).trim();
  if (!relativeExecutable) throw new Error('Official installer did not record an executable path.');
  if (path.isAbsolute(relativeExecutable))
    throw new Error('Official installer executable path must be relative to dist.');
  const dist = path.join(directory, 'dist');
  const executable = path.resolve(dist, relativeExecutable);
  const relative = path.relative(dist, executable);
  if (
    !relative ||
    relative === '..' ||
    relative.startsWith('..' + path.sep) ||
    path.isAbsolute(relative)
  )
    throw new Error('Official installer executable path must remain inside dist.');
  if (!(await stat(executable)).isFile()) throw new Error('Electron executable is missing.');
  await access(executable, constants.X_OK);
}

async function main() {
  await access(installScript);
  const { version } = JSON.parse(await readFile(path.join(directory, 'package.json'), 'utf8'));
  process.on('SIGINT', interrupt);
  process.on('SIGTERM', interrupt);
  try {
    for (let attempt = 1; attempt <= maximumAttempts; attempt++) {
      if (interrupted) throw new Error('Electron CI installation was interrupted.');
      const result = await install(attempt);
      if (interrupted) throw new Error('Electron CI installation was interrupted.');
      if (!result.timedOut && result.code === 0 && !result.error) {
        try {
          await verifyRuntime(version);
          console.log(
            '[electron-ci] Electron ' +
              version +
              ' is installed; runtime version and executable verified (' +
              result.seconds +
              's, attempt ' +
              attempt +
              ').',
          );
          return;
        } catch (error) {
          result.error = error.message;
        }
      }
      console.error(
        '[electron-ci] Attempt ' +
          attempt +
          ' failed after ' +
          result.seconds +
          's: ' +
          (result.error ||
            (result.timedOut
              ? 'timeout'
              : 'exit code ' + result.code + ', signal ' + (result.signal || 'none'))) +
          '.',
      );
      if (attempt < maximumAttempts) {
        console.log('[electron-ci] Retrying the official installer in 2 seconds.');
        await delay(2_000);
      }
    }
    throw new Error('Official Electron installation failed after all 3 attempts.');
  } finally {
    process.removeListener('SIGINT', interrupt);
    process.removeListener('SIGTERM', interrupt);
  }
}

main().catch((error) => {
  console.error('[electron-ci] ' + error.message);
  process.exitCode = 1;
});
