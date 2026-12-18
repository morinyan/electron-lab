import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { constants } from 'node:fs';
import {
  access,
  mkdir,
  mkdtemp,
  readFile,
  realpath,
  rm,
  stat,
  unlink,
  writeFile,
} from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { pathToFileURL } from 'node:url';
import { chromium } from '@playwright/test';
import semver from 'semver';

const help = String.raw`Usage: node scripts/verify-upgrade.mjs \
  --old-app '/absolute/path/v1.0.2/Electron Lab.app' \
  --new-app '/absolute/path/v1.1.0/Electron Lab.app' \
  [--from 1.0.2] [--to 1.1.0] [--output .runtime/upgrade-evidence]

Run only on macOS, after verifying both downloaded Release archives.
The target version must already be a public stable GitHub Release.
This checks manual replacement and local data retention in a temporary profile.
It does not download installers or change system security settings.
--output is an evidence directory; the temporary profile is removed on exit.`;

export function parseOptions(args) {
  const { values } = parseArgs({
    args,
    strict: true,
    allowPositionals: false,
    options: {
      'old-app': { type: 'string' },
      'new-app': { type: 'string' },
      from: { type: 'string', default: '1.0.2' },
      to: { type: 'string', default: '1.1.0' },
      output: { type: 'string' },
      help: { type: 'boolean', short: 'h', default: false },
    },
  });
  if (values.help) return { help: true };
  for (const name of ['old-app', 'new-app']) {
    if (!values[name] || !path.isAbsolute(values[name]) || !values[name].endsWith('.app'))
      throw new Error('--' + name + ' must be an absolute path to a verified .app directory.');
  }
  for (const name of ['from', 'to']) {
    if (semver.valid(values[name]) !== values[name] || semver.prerelease(values[name]))
      throw new Error('--' + name + ' must be a stable semantic version, without a v prefix.');
  }
  if (!semver.gt(values.to, values.from)) throw new Error('--to must be newer than --from.');
  return {
    oldApp: values['old-app'],
    newApp: values['new-app'],
    from: values.from,
    to: values.to,
    output: path.resolve(
      values.output ||
        path.join('.runtime', 'upgrade-' + new Date().toISOString().replace(/[:.]/g, '-')),
    ),
  };
}

function redact(value) {
  if (typeof value === 'string')
    return value
      .replace(/https?:\/\/[^\s"<>]+/g, (raw) => {
        try {
          const url = new URL(raw);
          url.username = '';
          url.password = '';
          url.search = '';
          url.hash = '';
          return url.toString();
        } catch {
          return '[URL]';
        }
      })
      .slice(0, 20_000);
  if (Array.isArray(value)) return value.map(redact);
  if (value && typeof value === 'object')
    return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, redact(item)]));
  return value;
}
const pause = (milliseconds) => new Promise((resolve) => setTimeout(resolve, milliseconds));
async function timed(operation, milliseconds, description) {
  let timer;
  try {
    return await Promise.race([
      operation,
      new Promise((_, reject) => {
        timer = setTimeout(() => reject(new Error(description + ' timed out.')), milliseconds);
      }),
    ]);
  } finally {
    clearTimeout(timer);
  }
}
const alive = (child) => child.exitCode === null && child.signalCode === null;
function trustedPage(page) {
  try {
    const url = new URL(page.url());
    return (
      url.protocol === 'lab:' &&
      url.hostname === 'app' &&
      !url.port &&
      url.pathname === '/index.html'
    );
  } catch {
    return false;
  }
}
async function releasePolicy(appPath) {
  const text = await readFile(path.join(appPath, 'Contents/Resources/release-policy.json'), 'utf8');
  assert.ok(Buffer.byteLength(text) <= 4096, 'Release policy must fit its packaged size limit');
  const policy = JSON.parse(text);
  assert.equal(policy.schemaVersion, 1);
  assert.equal(policy.channel, 'stable');
  assert.match(policy.owner, /^[A-Za-z0-9][A-Za-z0-9-]{0,38}$/);
  assert.match(policy.repo, /^[A-Za-z0-9][A-Za-z0-9_.-]{0,99}$/);
  return policy;
}

async function verifyUpgrade(options) {
  assert.equal(process.platform, 'darwin', 'This verifier requires macOS.');
  const oldApp = await realpath(options.oldApp),
    newApp = await realpath(options.newApp);
  assert.notEqual(oldApp, newApp, 'Provide two separate downloaded application directories');
  for (const appPath of [oldApp, newApp]) {
    assert.ok((await stat(appPath)).isDirectory(), 'Application must be a directory');
    await access(path.join(appPath, 'Contents/MacOS/Electron Lab'), constants.X_OK);
    const relativeOutput = path.relative(appPath, options.output);
    assert.ok(
      relativeOutput === '..' ||
        relativeOutput.startsWith('..' + path.sep) ||
        path.isAbsolute(relativeOutput),
      'Evidence output must be outside the downloaded application',
    );
  }
  const oldPolicy = await releasePolicy(oldApp),
    newPolicy = await releasePolicy(newApp);
  assert.equal(oldPolicy.macSigned, false, 'Use the default ad hoc manual-update build');
  assert.equal(newPolicy.macSigned, false, 'Use the default ad hoc manual-update build');
  assert.equal(newPolicy.owner, oldPolicy.owner);
  assert.equal(newPolicy.repo, oldPolicy.repo);
  await mkdir(options.output, { recursive: true });
  await writeFile(path.join(options.output, 'upgrade.json'), '', { flag: 'wx', mode: 0o600 });
  const profile = await realpath(await mkdtemp(path.join(os.tmpdir(), 'electron-lab-upgrade-')));
  const evidence = {
    ok: false,
    startedAt: new Date().toISOString(),
    scope: 'public-release-manual-mac-upgrade',
    expected: { from: options.from, to: options.to },
    repository: { owner: oldPolicy.owner, repo: oldPolicy.repo },
    profile,
    output: options.output,
    preconditions:
      'Caller verified downloaded archives and their GitHub attestations before execution.',
    runs: [],
    checks: {},
  };
  const env = { ...process.env };
  for (const name of [
    'ELECTRON_RUN_AS_NODE',
    'ELECTRON_RENDERER_URL',
    'ELECTRON_LAB_DATA_DIR',
    'NODE_OPTIONS',
    'GH_TOKEN',
    'GITHUB_TOKEN',
  ])
    delete env[name];
  let running,
    interrupted = false;
  const interrupt = () => {
    interrupted = true;
    running?.child.kill('SIGTERM');
  };
  process.on('SIGINT', interrupt);
  process.on('SIGTERM', interrupt);
  const ensureRunning = (instance) => {
    if (interrupted) throw new Error('Upgrade verification was interrupted.');
    if (instance.spawnError) throw instance.spawnError;
    if (!alive(instance.child))
      throw new Error(
        'Application exited before verification: ' +
          instance.child.exitCode +
          ' ' +
          instance.stderr,
      );
  };
  const stop = async () => {
    const instance = running;
    if (!instance) return;
    if (instance.browser)
      await timed(instance.browser.close(), 5_000, 'CDP disconnect').catch(() => {});
    if (alive(instance.child)) instance.child.kill('SIGTERM');
    for (let count = 0; count < 50 && alive(instance.child); count++) await pause(100);
    if (alive(instance.child)) {
      instance.child.kill('SIGKILL');
      for (let count = 0; count < 30 && alive(instance.child); count++) await pause(100);
    }
    instance.record.stdout = redact(instance.stdout);
    instance.record.stderr = redact(instance.stderr);
    instance.record.exitCode = instance.child.exitCode;
    instance.record.signal = instance.child.signalCode;
    assert.ok(!alive(instance.child), 'Owned application process did not stop');
    running = undefined;
  };
  const invoke = async (page, action, payload = {}) => {
    const result = await timed(
      page.evaluate(({ action, payload }) => window.electronLab.invoke(action, payload), {
        action,
        payload,
      }),
      40_000,
      action,
    );
    assert.equal(result.ok, true, action + ': ' + redact(result.error || 'IPC request failed'));
    return result.data;
  };
  const launch = async (appPath, expectedVersion, label) => {
    if (interrupted) throw new Error('Upgrade verification was interrupted.');
    await unlink(path.join(profile, 'DevToolsActivePort')).catch((error) => {
      if (error.code !== 'ENOENT') throw error;
    });
    const record = { stage: label, appPath, expectedVersion };
    evidence.runs.push(record);
    const child = spawn(
      path.join(appPath, 'Contents/MacOS/Electron Lab'),
      [
        '--user-data-dir=' + profile,
        '--remote-debugging-port=0',
        '--remote-debugging-address=127.0.0.1',
      ],
      { cwd: os.tmpdir(), env, stdio: ['ignore', 'pipe', 'pipe'] },
    );
    const instance = {
      child,
      record,
      stdout: '',
      stderr: '',
      browser: undefined,
      spawnError: undefined,
    };
    running = instance;
    record.pid = child.pid;
    child.on('error', (error) => {
      instance.spawnError = error;
    });
    child.stdout.on('data', (chunk) => {
      instance.stdout = (instance.stdout + chunk.toString()).slice(-16_000);
    });
    child.stderr.on('data', (chunk) => {
      instance.stderr = (instance.stderr + chunk.toString()).slice(-16_000);
    });
    let port;
    for (let count = 0; count < 300; count++) {
      ensureRunning(instance);
      try {
        const text = await readFile(path.join(profile, 'DevToolsActivePort'), 'utf8');
        const candidate = Number(text.split(/\r?\n/)[0]);
        if (Number.isInteger(candidate) && candidate > 0 && candidate <= 65535) {
          port = candidate;
          break;
        }
      } catch (error) {
        if (error.code !== 'ENOENT') throw error;
      }
      await pause(100);
    }
    assert.ok(port, 'Owned application did not publish a loopback CDP port');
    instance.browser = await chromium.connectOverCDP('http://127.0.0.1:' + port, {
      timeout: 15_000,
    });
    let page;
    for (let count = 0; count < 200; count++) {
      ensureRunning(instance);
      page = instance.browser
        .contexts()
        .flatMap((context) => context.pages())
        .find(trustedPage);
      if (page) break;
      await pause(100);
    }
    assert.ok(page, 'Owned application did not create a trusted lab renderer');
    await page.waitForSelector('.hero-card', { timeout: 20_000 });
    await page.waitForFunction(() => typeof window.electronLab?.invoke === 'function', undefined, {
      timeout: 20_000,
    });
    const info = await invoke(page, 'app.info');
    assert.equal(info.pid, child.pid, 'CDP must attach to the process started by this script');
    assert.equal(info.packaged, true);
    assert.equal(info.platform, 'darwin');
    assert.equal(info.name, 'Electron Lab');
    assert.equal(info.version, expectedVersion);
    assert.equal(info.userData, profile, 'Only the isolated temporary profile may be used');
    assert.equal(info.appPath, path.join(appPath, 'Contents/Resources/app.asar'));
    record.info = info;
    return { page, info, record };
  };
  const snapshot = async (stage, workspace) => {
    await writeFile(
      path.join(options.output, stage + '-workspace.json'),
      JSON.stringify(workspace, null, 2) + '\n',
      { mode: 0o600 },
    );
    const persisted = JSON.parse(await readFile(path.join(profile, 'workspace.json'), 'utf8'));
    assert.deepEqual(persisted, workspace, stage + ': bridge workspace must match persisted data');
  };
  const capture = async (instance, filename) => {
    await instance.page.screenshot({
      path: path.join(options.output, filename),
      fullPage: true,
      animations: 'disabled',
    });
    instance.record.screenshot = filename;
    instance.record.body = redact(
      (await instance.page.locator('body').innerText()).slice(0, 8_000),
    );
  };
  try {
    console.log('Starting verified old application in an isolated profile.');
    const old = await launch(oldApp, options.from, 'old');
    const suffix = randomUUID();
    const note = {
      id: 'upgrade-note-' + suffix,
      title: '跨版本笔记保留验证',
      body:
        'Created in ' + options.from + '; retained after manual replacement by ' + options.to + '.',
      tags: ['升级验证'],
      updatedAt: new Date().toISOString(),
    };
    const task = {
      id: 'upgrade-task-' + suffix,
      title: '验证真实 Release 与跨版本数据保留',
      done: true,
      createdAt: new Date().toISOString(),
    };
    await invoke(old.page, 'notes.upsert', { note, mode: 'create' });
    const seeded = await invoke(old.page, 'workspace.get');
    await invoke(old.page, 'workspace.save', {
      patch: {
        tasks: [...seeded.tasks, task],
        completedLessons: [...new Set([...seeded.completedLessons, 'lifecycle'])],
        bookmarks: [...new Set([...seeded.bookmarks, 'ipc'])],
      },
    });
    await invoke(old.page, 'settings.update', {
      settings: { theme: 'dark', autoCheckUpdates: false, updateFeed: '' },
    });
    await old.page.waitForFunction(() => document.documentElement.dataset.theme === 'dark');
    const before = await invoke(old.page, 'workspace.get');
    assert.deepEqual(
      before.notes.find((item) => item.id === note.id),
      note,
    );
    assert.deepEqual(
      before.tasks.find((item) => item.id === task.id),
      task,
    );
    assert.ok(before.completedLessons.includes('lifecycle'));
    assert.ok(before.bookmarks.includes('ipc'));
    await snapshot('before', before);
    await old.page.getByRole('button', { name: '发布与更新', exact: true }).click();
    const update = await invoke(old.page, 'update.check');
    evidence.update = redact(update);
    await old.page.waitForFunction(
      (status) => document.querySelector('.update-state-icon')?.classList.contains(status),
      update.status,
      { timeout: 10_000 },
    );
    await capture(old, 'old-release-check.png');
    assert.equal(update.mode, 'real');
    assert.equal(update.source, 'github');
    assert.equal(update.currentVersion, options.from);
    assert.equal(update.installMode, 'manual');
    assert.equal(
      update.status,
      'available',
      'Publish the target stable Release before running: ' + redact(update.message),
    );
    assert.ok(semver.valid(update.version) && !semver.prerelease(update.version));
    assert.ok(
      semver.gte(update.version, options.to),
      'GitHub must advertise at least the target version',
    );
    assert.equal(
      update.releaseUrl,
      'https://github.com/' +
        oldPolicy.owner +
        '/' +
        oldPolicy.repo +
        '/releases/tag/v' +
        update.version,
    );
    assert.equal(update.canDownload, false);
    assert.equal(update.canInstall, false);
    assert.ok(
      update.assets?.some(
        (asset) =>
          asset.name === 'Electron-Lab-' + update.version + '-mac-' + old.info.arch + '.zip',
      ),
      'Public Release must include the matching macOS ZIP',
    );
    evidence.checks.publicStableUpdateAvailable = true;
    evidence.checks.manualUpdateMode = true;
    await stop();
    console.log('Starting verified new application with the same isolated profile.');
    const next = await launch(newApp, options.to, 'new');
    assert.equal(next.info.arch, old.info.arch, 'Use the same architecture for both versions');
    const after = await invoke(next.page, 'workspace.get');
    await snapshot('after', after);
    for (const item of before.notes)
      assert.deepEqual(
        after.notes.find((saved) => saved.id === item.id),
        item,
        'Note must survive: ' + item.id,
      );
    for (const item of before.tasks)
      assert.deepEqual(
        after.tasks.find((saved) => saved.id === item.id),
        item,
        'Task must survive: ' + item.id,
      );
    for (const [key, value] of Object.entries(before.settings))
      assert.deepEqual(after.settings[key], value, 'Setting must survive: ' + key);
    for (const id of before.completedLessons)
      assert.ok(after.completedLessons.includes(id), 'Completed lesson must survive: ' + id);
    for (const id of before.bookmarks)
      assert.ok(after.bookmarks.includes(id), 'Bookmark must survive: ' + id);
    await next.page.waitForFunction(() => document.documentElement.dataset.theme === 'dark');
    await capture(next, 'new-restored-workspace.png');
    evidence.preserved = {
      noteId: note.id,
      taskId: task.id,
      beforeNoteIds: before.notes.map((item) => item.id),
      afterNoteIds: after.notes.map((item) => item.id),
      beforeTaskIds: before.tasks.map((item) => item.id),
      afterTaskIds: after.tasks.map((item) => item.id),
      completedLessons: after.completedLessons,
      bookmarks: after.bookmarks,
      theme: after.settings.theme,
    };
    evidence.checks.notesRetained = true;
    evidence.checks.tasksRetained = true;
    evidence.checks.settingsRetained = true;
    evidence.checks.learningProgressRetained = true;
    evidence.checks.themeRestored = true;
    evidence.ok = true;
  } catch (error) {
    evidence.error = redact({ name: error.name, message: error.message, stack: error.stack });
  } finally {
    try {
      await stop();
    } catch (error) {
      evidence.ok = false;
      evidence.cleanupError = redact(error.message);
    }
    if (!running) {
      try {
        await rm(profile, { recursive: true, force: true });
        evidence.profileRemoved = true;
      } catch (error) {
        evidence.ok = false;
        evidence.profileRemoved = false;
        evidence.cleanupError = redact(error.message);
      }
    } else {
      evidence.profileRemoved = false;
    }
    process.removeListener('SIGINT', interrupt);
    process.removeListener('SIGTERM', interrupt);
    evidence.finishedAt = new Date().toISOString();
    await writeFile(
      path.join(options.output, 'upgrade.json'),
      JSON.stringify(redact(evidence), null, 2) + '\n',
      { mode: 0o600 },
    );
  }
  console.log(
    JSON.stringify({
      ok: evidence.ok,
      from: options.from,
      to: options.to,
      evidence: path.join(options.output, 'upgrade.json'),
      profileRemoved: evidence.profileRemoved,
      error: evidence.error?.message,
    }),
  );
  if (!evidence.ok) process.exitCode = 1;
}

async function main() {
  const options = parseOptions(process.argv.slice(2));
  if (options.help) console.log(help);
  else await verifyUpgrade(options);
}
if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href)
  main().catch((error) => {
    console.error(redact(error.message));
    process.exitCode = 1;
  });
