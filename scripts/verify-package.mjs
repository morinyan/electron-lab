import { chromium } from '@playwright/test';
import { spawn } from 'node:child_process';
import { access, mkdir, mkdtemp, readFile, realpath, unlink, rm } from 'node:fs/promises';
import { createRequire } from 'node:module';
import os from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';
const require = createRequire(import.meta.url);
const { getCurrentFuseWire, FuseV1Options } = require('@electron/fuses');
const root = process.cwd();
const packageVersion = JSON.parse(await readFile('package.json', 'utf8')).version;
if (process.platform !== 'darwin')
  throw new Error('当前脚本验证 macOS arm64 教学包；其他平台请使用对应系统。');
const appPath = path.join(root, 'release/mac-arm64/Electron Lab.app');
const executablePath = path.join(appPath, 'Contents/MacOS/Electron Lab');
await access(executablePath);
const fuses = await getCurrentFuseWire(appPath);
assert.equal(fuses[FuseV1Options.RunAsNode], 48, 'Packaged RunAsNode must be disabled');
assert.equal(
  fuses[FuseV1Options.EnableNodeCliInspectArguments],
  48,
  'Main inspector must be disabled',
);
assert.equal(fuses[FuseV1Options.OnlyLoadAppFromAsar], 49, 'Packaged application must load ASAR');
const env = { ...process.env };
delete env.ELECTRON_RUN_AS_NODE;
delete env.ELECTRON_RENDERER_URL;
delete env.NODE_OPTIONS;
const profile = await realpath(await mkdtemp(path.join(os.tmpdir(), 'electron-lab-package-')));
let owned, browser;
const stop = async () => {
  if (browser) {
    await browser.close().catch(() => {});
    browser = undefined;
  }
  if (owned && owned.exitCode === null) {
    owned.kill('SIGTERM');
    await new Promise((resolve) => {
      owned.once('exit', resolve);
      setTimeout(() => {
        if (owned?.exitCode === null) owned.kill('SIGKILL');
        resolve();
      }, 3000).unref();
    });
  }
  owned = undefined;
};
const launch = async () => {
  await unlink(path.join(profile, 'DevToolsActivePort')).catch(() => {});
  owned = spawn(
    executablePath,
    [
      '--user-data-dir=' + profile,
      '--remote-debugging-port=0',
      '--remote-debugging-address=127.0.0.1',
    ],
    { cwd: os.tmpdir(), env, stdio: ['ignore', 'pipe', 'pipe'] },
  );
  let stderr = '';
  owned.stderr.on('data', (data) => {
    stderr += data.toString();
  });
  let port;
  for (let i = 0; i < 100; i++) {
    if (owned.exitCode !== null)
      throw new Error('Package exited: ' + owned.exitCode + ' ' + stderr);
    try {
      const raw = await readFile(path.join(profile, 'DevToolsActivePort'), 'utf8');
      const candidate = Number(raw.split(String.fromCharCode(10))[0]);
      if (candidate > 0) {
        port = candidate;
        break;
      }
    } catch {}
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  if (!port)
    throw new Error('Package did not publish a loopback Chromium debugging port: ' + stderr);
  browser = await chromium.connectOverCDP('http://127.0.0.1:' + port);
  let page;
  for (let i = 0; i < 100; i++) {
    page = browser
      .contexts()
      .flatMap((context) => context.pages())
      .find((item) => item.url().startsWith('lab://app/'));
    if (page) break;
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  if (!page) throw new Error('Package did not create the trusted renderer');
  await page.waitForSelector('.hero-card', { timeout: 20000 });
  return page;
};
const invoke = (page, action, payload = {}) =>
  page.evaluate(async ({ action, payload }) => window.electronLab.invoke(action, payload), {
    action,
    payload,
  });
try {
  let page = await launch();
  const info = await invoke(page, 'app.info');
  assert.equal(info.ok, true);
  assert.equal(info.data.packaged, true);
  assert.equal(info.data.version, packageVersion);
  assert.match(info.data.appPath, /app[.]asar$/);
  assert.equal(info.data.userData, profile);
  await invoke(page, 'settings.update', { settings: { theme: 'dark' } });
  await page.waitForFunction(() => document.documentElement.dataset.theme === 'dark');
  const workspace = await invoke(page, 'workspace.get');
  const originalNotes = workspace.data.notes.length;
  const note = {
    id: 'packaged-acceptance',
    title: '打包版运行验证',
    body: '独立于项目工作目录，资源从 ASAR 加载。',
    tags: ['打包'],
    updatedAt: new Date().toISOString(),
  };
  const save = await invoke(page, 'notes.upsert', { note, mode: 'create' });
  assert.equal(save.ok, true, save.error);
  const utility = await invoke(page, 'worker.run', { mechanism: 'utility', iterations: 200000 });
  assert.equal(utility.ok, true, utility.error);
  const hybridStatus = await invoke(page, 'hybrid.status');
  assert.equal(hybridStatus.ok, true, hybridStatus.error);
  assert.equal(hybridStatus.data.runtimes.sqlite.state, 'available');
  const indexed = await invoke(page, 'hybrid.sqlite.index');
  assert.equal(indexed.ok, true, indexed.error);
  assert.ok(indexed.data.dbPath.startsWith(path.join(profile, 'hybrid') + path.sep));
  const searched = await invoke(page, 'hybrid.sqlite.search', { query: '打包版运行验证' });
  assert.equal(searched.ok, true, searched.error);
  assert.ok(searched.data.hits.some((item) => item.id === note.id));
  const nativeCompute = await invoke(page, 'hybrid.native.run', { values: [1, 2, 3, 4, 5] });
  assert.equal(nativeCompute.ok, true, nativeCompute.error);
  assert.equal(nativeCompute.data.verified, true);
  assert.equal(nativeCompute.data.summary.sum, 15);
  assert.notEqual(nativeCompute.data.processId, info.data.pid);
  assert.ok(
    nativeCompute.data.nativePath.startsWith(
      path.join(appPath, 'Contents', 'Resources', 'hybrid') + path.sep,
    ),
  );
  const wasmCompute = await invoke(page, 'hybrid.wasm.run', { values: [1, 2, 3, 4, 5] });
  assert.equal(wasmCompute.ok, true, wasmCompute.error);
  assert.equal(wasmCompute.data.verified, true);
  await page.getByRole('button', { name: '技术融合', exact: true }).click();
  await page.locator('.hybrid-catalog button').filter({ hasText: 'WebAssembly' }).click();
  await page.getByRole('button', { name: '在渲染进程运行 WASM', exact: true }).click();
  await page.waitForFunction(
    () =>
      document
        .querySelector('[data-testid="hybrid-result"]')
        ?.textContent.includes('Chromium WebAssembly renderer') &&
      document
        .querySelector('[data-testid="hybrid-result"]')
        ?.textContent.includes('"verified": true'),
  );
  await page.screenshot({
    path: path.join(root, '.runtime', 'hybrid-packaged.png'),
    fullPage: true,
    animations: 'disabled',
  });
  await page.getByRole('button', { name: '学习概览', exact: true }).click();
  const update = await invoke(page, 'update.check');
  assert.equal(update.data.mode, 'real');
  assert.equal(update.data.source, 'github');
  assert.equal(update.data.installMode, 'manual');
  assert.ok(['not-available', 'available', 'error'].includes(update.data.status));
  await mkdir(path.join(root, '.runtime', 'screenshots'), { recursive: true });
  await page.screenshot({
    path: path.join(root, '.runtime', 'screenshots', 'packaged-dashboard.png'),
  });
  await stop();
  await new Promise((resolve) => setTimeout(resolve, 200));
  page = await launch();
  const restored = await invoke(page, 'workspace.get');
  assert.equal(restored.data.notes.length, originalNotes + 1);
  assert.ok(restored.data.notes.some((item) => item.id === note.id && item.body === note.body));
  const persisted = JSON.parse(await readFile(path.join(profile, 'workspace.json'), 'utf8'));
  assert.ok(persisted.notes.some((item) => item.id === note.id));
  console.log(
    JSON.stringify({
      ok: true,
      packaged: info.data.packaged,
      version: info.data.version,
      asar: info.data.appPath,
      userData: info.data.userData,
      cwd: os.tmpdir(),
      utility: utility.data,
      notesPersistedAcrossRestart: true,
      secureFuses: true,
      update: update.data.mode,
      hybrid: {
        sqlite: indexed.data.indexed,
        native: nativeCompute.data.verified,
        nativeProcessId: nativeCompute.data.processId,
        wasm: wasmCompute.data.verified,
        rendererWasm: true,
      },
      screenshot: '.runtime/screenshots/packaged-dashboard.png',
    }),
  );
} finally {
  await stop();
  await rm(profile, { recursive: true, force: true });
}
