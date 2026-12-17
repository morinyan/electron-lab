import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_RELEASE_POLICY,
  UpdateController,
  UpdateFailure,
  classifyUpdateError,
  installModeFor,
  normalizeUpdateSource,
  parseGitHubRelease,
  readReleasePolicy,
  releaseTagUrl,
  releasesUrl,
  type DownloadProgress,
  type ReleaseMetadata,
  type UpdateDependencies,
  type UpdateRuntime,
  type UpdateState,
} from '../electron/update-policy';

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason: unknown) => void;
  const promise = new Promise<T>((yes, no) => {
    resolve = yes;
    reject = no;
  });
  return { promise, resolve, reject };
}
function setup(overrides: Partial<UpdateRuntime> = {}) {
  const runtime: UpdateRuntime = {
    packaged: true,
    platform: 'win32',
    arch: 'x64',
    currentVersion: '1.0.0',
    releasePolicy: { ...DEFAULT_RELEASE_POLICY },
    ...overrides,
  };
  let feed = '';
  let checks = 0,
    downloads = 0,
    installs = 0,
    cancels = 0,
    reads = 0;
  const published: UpdateState[] = [],
    opened: string[] = [];
  let metadata: ReleaseMetadata | null = {
    version: '1.1.0',
    releaseUrl: releaseTagUrl(runtime.releasePolicy, 'v1.1.0'),
    assets: [],
  };
  const timers = new Map<number, () => void>();
  let timerId = 0;
  const dependencies: UpdateDependencies = {
    runtime,
    getFeed: () => feed,
    driver: {
      async check() {
        checks++;
        return metadata;
      },
      async download(onProgress) {
        downloads++;
        onProgress({ percent: 5, total: 100, transferred: 5, bytesPerSecond: 2 });
        onProgress({ percent: 2, total: 100, transferred: 2, bytesPerSecond: 2 });
        onProgress({ percent: 100, total: 100, transferred: 100, bytesPerSecond: 2 });
      },
      install() {
        installs++;
      },
      cancel() {
        cancels++;
      },
    },
    async readGitHubRelease() {
      reads++;
      return metadata;
    },
    async confirm() {
      return true;
    },
    publish: (state) => published.push(state),
    async openExternal(url) {
      opened.push(url);
    },
    now: () => '2026-12-17T00:00:00.000Z',
    schedule(callback) {
      const id = ++timerId;
      timers.set(id, callback);
      return id;
    },
    unschedule(handle) {
      timers.delete(handle as number);
    },
  };
  const controller = new UpdateController(dependencies);
  const drainTimers = () => {
    let remaining = 50;
    while (timers.size && remaining-- > 0) {
      const [id, callback] = timers.entries().next().value!;
      timers.delete(id);
      callback();
    }
    if (!remaining) throw new Error('Timer loop did not stop');
  };
  return {
    controller,
    dependencies,
    published,
    opened,
    timers,
    drainTimers,
    setFeed: (value: string) => {
      feed = value;
    },
    setMetadata: (value: ReleaseMetadata | null) => {
      metadata = value;
    },
    calls: () => ({ checks, downloads, installs, cancels, reads }),
  };
}

test('public GitHub is the default source, fork identities are validated, and token-bearing feeds are rejected', () => {
  assert.equal(
    normalizeUpdateSource('', DEFAULT_RELEASE_POLICY).key,
    'github:morinyan/electron-lab',
  );
  assert.equal(
    normalizeUpdateSource('https://updates.example.org/stable/', DEFAULT_RELEASE_POLICY).kind,
    'custom',
  );
  assert.throws(() =>
    normalizeUpdateSource('https://updates.example.org/?token=secret', DEFAULT_RELEASE_POLICY),
  );
  assert.throws(() =>
    normalizeUpdateSource('http://external.example.org/', DEFAULT_RELEASE_POLICY),
  );
  assert.throws(() =>
    normalizeUpdateSource('https://user:pass@updates.example.org/', DEFAULT_RELEASE_POLICY),
  );
  assert.equal(
    releasesUrl({ owner: 'another-owner', repo: 'learning-fork' }),
    'https://github.com/another-owner/learning-fork/releases',
  );
  assert.throws(() => releasesUrl({ owner: '../evil', repo: 'repo' }));
});

test('malformed build policy never grants signed macOS privileges', () => {
  for (const value of [
    null,
    {},
    { ...DEFAULT_RELEASE_POLICY, macSigned: 'true' },
    { ...DEFAULT_RELEASE_POLICY, owner: 'owner/other', macSigned: true },
    { ...DEFAULT_RELEASE_POLICY, channel: 'beta', macSigned: true },
    { ...DEFAULT_RELEASE_POLICY, schemaVersion: 2, macSigned: true },
  ])
    assert.equal(readReleasePolicy(value).macSigned, false);
  const policy = readReleasePolicy({
    ...DEFAULT_RELEASE_POLICY,
    owner: 'example',
    repo: 'fork',
    macSigned: true,
  });
  assert.equal(policy.owner, 'example');
  assert.equal(policy.repo, 'fork');
  assert.equal(policy.macSigned, true);
});

test('installation policy distinguishes development, ad hoc macOS, signed macOS and real AppImage', () => {
  const runtime = setup().dependencies.runtime;
  assert.equal(installModeFor({ ...runtime, packaged: false }), 'unavailable');
  assert.equal(installModeFor({ ...runtime, platform: 'darwin' }), 'manual');
  assert.equal(
    installModeFor({
      ...runtime,
      platform: 'darwin',
      releasePolicy: { ...DEFAULT_RELEASE_POLICY, macSigned: true },
    }),
    'automatic',
  );
  assert.equal(installModeFor(runtime), 'automatic');
  assert.equal(installModeFor({ ...runtime, platform: 'linux' }), 'manual');
  assert.equal(
    installModeFor({ ...runtime, platform: 'linux', appImage: '/opt/Electron-Lab.AppImage' }),
    'automatic',
  );
  assert.equal(
    installModeFor({ ...runtime, platform: 'linux', appImage: 'relative.AppImage' }),
    'manual',
  );
});

test('GitHub release metadata accepts stable installer assets only from this repository and architecture', () => {
  const identity = DEFAULT_RELEASE_POLICY;
  const valid = {
    draft: false,
    prerelease: false,
    tag_name: 'v1.1.0',
    html_url: releaseTagUrl(identity, 'v1.1.0'),
    body: 'Release notes',
    assets: [
      {
        name: 'Electron-Lab-1.1.0-mac-arm64.dmg',
        browser_download_url:
          releasesUrl(identity) + '/download/v1.1.0/Electron-Lab-1.1.0-mac-arm64.dmg',
        size: 12345,
      },
      {
        name: 'Electron-Lab-1.1.0-mac-x64.dmg',
        browser_download_url:
          releasesUrl(identity) + '/download/v1.1.0/Electron-Lab-1.1.0-mac-x64.dmg',
        size: 12345,
      },
      {
        name: 'Electron-Lab-1.1.0-mac-arm64.zip',
        browser_download_url: 'https://attacker.example.org/payload.zip',
        size: 12345,
      },
    ],
  };
  const parsed = parseGitHubRelease(valid, identity, 'darwin', 'arm64');
  assert.equal(parsed.version, '1.1.0');
  assert.equal(parsed.assets?.length, 1);
  assert.equal(parsed.assets?.[0].name, valid.assets[0].name);
  assert.throws(() => parseGitHubRelease({ ...valid, draft: true }, identity, 'darwin', 'arm64'));
  assert.throws(() =>
    parseGitHubRelease({ ...valid, prerelease: true }, identity, 'darwin', 'arm64'),
  );
  assert.throws(() =>
    parseGitHubRelease({ ...valid, tag_name: 'v1.1.0-beta.1' }, identity, 'darwin', 'arm64'),
  );
  assert.throws(() =>
    parseGitHubRelease(
      { ...valid, html_url: 'https://github.com/other/repo/releases/tag/v1.1.0' },
      identity,
      'darwin',
      'arm64',
    ),
  );
});

test('development check reports the default repository without making a network request', async () => {
  const lab = setup({ packaged: false });
  const result = await lab.controller.check();
  assert.equal(result.mode, 'real');
  assert.equal(result.source, 'github');
  assert.equal(result.status, 'unsupported');
  assert.equal(result.installMode, 'unavailable');
  assert.deepEqual(lab.calls(), { checks: 0, downloads: 0, installs: 0, cancels: 0, reads: 0 });
});

test('ad hoc macOS checks real metadata and opens a validated Release but never downloads or installs', async () => {
  const lab = setup({ platform: 'darwin' });
  const result = await lab.controller.check();
  assert.equal(result.status, 'available');
  assert.equal(result.installMode, 'manual');
  assert.equal(result.canDownload, false);
  assert.equal(result.canInstall, false);
  assert.equal(lab.calls().checks, 0);
  assert.equal(lab.calls().reads, 1);
  await lab.controller.openRelease();
  assert.equal(lab.opened[0], releaseTagUrl(DEFAULT_RELEASE_POLICY, 'v1.1.0'));
  await assert.rejects(lab.controller.download(), /手动更新/);
  await assert.rejects(lab.controller.install(), /不支持自动替换/);
  assert.equal(lab.calls().downloads, 0);
  assert.equal(lab.calls().installs, 0);
});

test('NSIS-style update state becomes installable only after the driver verifies the download', async () => {
  const lab = setup();
  const available = await lab.controller.check();
  assert.equal(available.status, 'available');
  assert.equal(available.canDownload, true);
  const downloaded = await lab.controller.download();
  assert.equal(downloaded.status, 'downloaded');
  assert.equal(downloaded.canInstall, true);
  const percentages = lab.published
    .filter((state) => state.progress)
    .map((state) => state.progress!.percent);
  assert.deepEqual(
    percentages,
    [...percentages].sort((a, b) => a - b),
  );
  const installed = await lab.controller.install();
  assert.equal(installed.installing, true);
  assert.deepEqual(lab.calls(), { checks: 1, downloads: 1, installs: 1, cancels: 0, reads: 0 });
});

test('failed verification blocks installation and produces actionable diagnostics', async () => {
  const lab = setup();
  lab.dependencies.driver.download = async () => {
    throw new UpdateFailure('bad SHA512', 'ERR_CHECKSUM_MISMATCH');
  };
  await lab.controller.check();
  const result = await lab.controller.download();
  assert.equal(result.status, 'error');
  assert.equal(result.canInstall, false);
  assert.match(result.message, /校验失败/);
  await assert.rejects(lab.controller.install(), /尚未下载/);
  assert.equal(lab.calls().installs, 0);
  assert.equal(
    classifyUpdateError({ code: 'ERR_UPDATER_INVALID_SIGNATURE', message: 'bad publisher' }).code,
    'ERR_UPDATER_INVALID_SIGNATURE',
  );
});

test('duplicate checks are coalesced and simulation cannot overwrite an in-flight real check', async () => {
  const lab = setup();
  const check = deferred<ReleaseMetadata>();
  let started = 0;
  lab.dependencies.driver.check = () => {
    started++;
    return check.promise;
  };
  const first = lab.controller.check();
  const duplicate = await lab.controller.check();
  assert.equal(started, 1);
  assert.equal(duplicate.status, 'checking');
  assert.match(duplicate.message, /已有更新操作/);
  assert.throws(() => lab.controller.simulate('available'), /真实更新操作/);
  check.resolve({ version: '1.2.0' });
  const result = await first;
  assert.equal(result.status, 'available');
  assert.equal(result.canDownload, true);
});

test('changing a source during a check discards the late result and requires a new check', async () => {
  const lab = setup();
  const check = deferred<ReleaseMetadata>();
  lab.dependencies.driver.check = () => check.promise;
  const pending = lab.controller.check();
  lab.setFeed('https://updates.example.org/new/');
  check.resolve({ version: '1.2.0' });
  const result = await pending;
  assert.equal(result.status, 'idle');
  assert.equal(result.source, 'custom');
  assert.equal(result.version, undefined);
  assert.equal(result.canDownload, false);
  assert.match(result.message, /之前的检查或下载结果已失效/);
  await assert.rejects(lab.controller.install(), /尚未下载/);
  assert.equal(lab.calls().installs, 0);
});

test('a download and its confirmation are locked against simulation and source changes', async () => {
  const lab = setup();
  await lab.controller.check();
  const confirmed = deferred<boolean>();
  lab.dependencies.confirm = () => confirmed.promise;
  const download = lab.controller.download();
  assert.throws(() => lab.controller.simulate('latest'), /真实更新操作/);
  lab.setFeed('https://updates.example.org/other/');
  confirmed.resolve(true);
  const result = await download;
  assert.equal(result.status, 'idle');
  assert.equal(result.canInstall, false);
  assert.equal(lab.calls().downloads, 0);
});

test('source change during progress cancels the download and can never install its old package', async () => {
  const lab = setup();
  await lab.controller.check();
  const download = deferred<void>();
  let progress!: (value: DownloadProgress) => void;
  lab.dependencies.driver.download = (callback) => {
    progress = callback;
    return download.promise;
  };
  const pending = lab.controller.download();
  await Promise.resolve();
  lab.setFeed('https://updates.example.org/changed/');
  progress({ percent: 50, total: 100, transferred: 50, bytesPerSecond: 1 });
  download.resolve();
  const result = await pending;
  assert.equal(result.status, 'idle');
  assert.equal(result.canInstall, false);
  assert.equal(lab.calls().cancels, 1);
  await assert.rejects(lab.controller.install(), /尚未下载/);
  assert.equal(lab.calls().installs, 0);
});

test('source change while installation confirmation is open refuses the downloaded package', async () => {
  const lab = setup();
  await lab.controller.check();
  await lab.controller.download();
  const confirmed = deferred<boolean>();
  lab.dependencies.confirm = (kind) =>
    kind === 'install' ? confirmed.promise : Promise.resolve(true);
  const pending = lab.controller.install();
  lab.setFeed('https://updates.example.org/reconfigured/');
  confirmed.resolve(true);
  const result = await pending;
  assert.equal(result.status, 'idle');
  assert.equal(result.installing, undefined);
  assert.equal(lab.calls().installs, 0);
});

test('missing stable Releases and missing platform metadata are distinguished', async () => {
  const manual = setup({ platform: 'darwin' });
  manual.setMetadata(null);
  const unavailable = await manual.controller.check();
  assert.equal(unavailable.status, 'not-available');
  assert.equal(unavailable.errorCode, 'NO_PUBLISHED_RELEASE');
  assert.match(unavailable.message, /Draft/);
  const automatic = setup();
  automatic.dependencies.driver.check = async () => {
    throw new UpdateFailure('not found', 'ERR_UPDATER_CHANNEL_FILE_NOT_FOUND');
  };
  const missing = await automatic.controller.check();
  assert.equal(missing.status, 'error');
  assert.equal(missing.errorCode, 'MISSING_UPDATE_METADATA');
});

test('simulation remains observable but can never call the real driver or replace an application', async () => {
  const lab = setup();
  lab.controller.simulate('available');
  lab.drainTimers();
  assert.equal(lab.controller.getState().mode, 'simulation');
  assert.equal(lab.controller.getState().status, 'downloaded');
  assert.equal(lab.controller.getState().canInstall, false);
  const result = await lab.controller.install();
  assert.equal(result.mode, 'simulation');
  assert.equal(lab.calls().installs, 0);
  await lab.controller.download();
  assert.equal(lab.calls().downloads, 0);
  const publications = lab.published.length;
  lab.controller.simulate('error');
  lab.controller.dispose();
  lab.drainTimers();
  assert.equal(lab.published.length, publications + 1);
});

test('automatic startup check is opt-in and is canceled on shutdown', async () => {
  const lab = setup();
  lab.controller.scheduleAutomaticCheck(() => false);
  lab.drainTimers();
  assert.equal(lab.calls().checks, 0);
  lab.controller.scheduleAutomaticCheck(() => true);
  lab.controller.dispose();
  lab.drainTimers();
  assert.equal(lab.calls().checks, 0);
});

test('status reconciles settings immediately and invalidates a downloaded package from the former source', async () => {
  const lab = setup();
  await lab.controller.check();
  await lab.controller.download();
  assert.equal(lab.controller.getState().canInstall, true);
  lab.setFeed('https://updates.example.org/new/');
  const status = lab.controller.status();
  assert.equal(status.status, 'idle');
  assert.equal(status.source, 'custom');
  assert.equal(status.canInstall, false);
  assert.equal(status.version, undefined);
  assert.equal(lab.calls().cancels, 1);
  await assert.rejects(lab.controller.install(), /尚未下载/);
});

test('canceling confirmation keeps the existing version and does not invoke a downloader or installer', async () => {
  const lab = setup();
  await lab.controller.check();
  lab.dependencies.confirm = async () => false;
  const download = await lab.controller.download();
  assert.equal(download.canceled, true);
  assert.equal(download.status, 'available');
  assert.equal(download.canDownload, true);
  assert.equal(lab.calls().downloads, 0);
  lab.dependencies.confirm = async () => true;
  await lab.controller.download();
  lab.dependencies.confirm = async () => false;
  const install = await lab.controller.install();
  assert.equal(install.canceled, true);
  assert.equal(install.status, 'downloaded');
  assert.equal(lab.calls().installs, 0);
});

test('shutdown aborts pending work and ignores late metadata without publishing another state', async () => {
  const lab = setup();
  const wait = deferred<ReleaseMetadata>();
  lab.dependencies.driver.check = () => wait.promise;
  const pending = lab.controller.check();
  const count = lab.published.length;
  lab.controller.dispose();
  wait.resolve({ version: '1.9.0' });
  await pending;
  assert.equal(lab.calls().cancels, 1);
  assert.equal(lab.published.length, count);
  await lab.controller.download();
  await lab.controller.install();
  assert.equal(lab.calls().downloads, 0);
  assert.equal(lab.calls().installs, 0);
});
