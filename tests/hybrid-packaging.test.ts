import test, { type TestContext } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import { mkdir, mkdtemp, rm, unlink, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { Arch } from 'builder-util';
import { verifyNativeTarget } from '../scripts/verify-native-target.mjs';

const require = createRequire(import.meta.url);
const beforePack = require('../scripts/before-pack.cjs') as (context: {
  packager: { projectDir: string; config?: { electronVersion?: string } };
  electronPlatformName: string;
  arch: number;
}) => Promise<void>;
const hash = (bytes: Uint8Array | string) => createHash('sha256').update(bytes).digest('hex');

async function fixture(t: TestContext) {
  const root = await mkdtemp(path.join(os.tmpdir(), 'hybrid-packaging-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  const directory = path.join(root, 'resources', 'hybrid');
  const sourcePath = path.join(root, 'native', 'compute', 'compute.cc');
  const binaryPath = path.join(directory, 'compute.node');
  const metadataPath = path.join(directory, 'compute-build.json');
  await Promise.all([
    mkdir(directory, { recursive: true }),
    mkdir(path.dirname(sourcePath), { recursive: true }),
    mkdir(path.join(root, 'node_modules', 'electron'), { recursive: true }),
  ]);
  const binary = Buffer.from([0, 1, 2, 3, 128, 255]);
  const source = '// Fixture C++ source: no binary execution is involved.\n';
  const metadata = {
    schemaVersion: 1,
    platform: process.platform,
    arch: process.arch,
    nodeApiVersion: 8,
    electronTarget: '45.8.1',
    sourceSha256: hash(source),
    binarySha256: hash(binary),
  };
  const saveMetadata = (patch: Record<string, unknown> = {}) =>
    writeFile(metadataPath, JSON.stringify({ ...metadata, ...patch }));
  await Promise.all([
    writeFile(binaryPath, binary),
    writeFile(sourcePath, source),
    writeFile(
      path.join(root, 'node_modules', 'electron', 'package.json'),
      JSON.stringify({ version: '45.8.1' }),
    ),
    saveMetadata(),
  ]);
  return { root, binaryPath, sourcePath, metadataPath, metadata, saveMetadata };
}

test('native packaging verifies the target, current source and actual binary bytes', async (t) => {
  const files = await fixture(t);
  const result = await verifyNativeTarget({ root: files.root });
  assert.equal(result.platform, process.platform);
  assert.equal(result.arch, process.arch);
  assert.equal(result.binarySha256, files.metadata.binarySha256);
  assert.equal(result.sourceSha256, files.metadata.sourceSha256);
  const alias =
    process.platform === 'darwin' ? 'mac' : process.platform === 'win32' ? 'win' : 'linux';
  assert.equal(
    (await verifyNativeTarget({ root: files.root, platform: alias })).platform,
    process.platform,
  );
});

test('native packaging refuses a different target architecture and recorded platform', async (t) => {
  const files = await fixture(t);
  await assert.rejects(
    verifyNativeTarget({ root: files.root, arch: process.arch === 'arm64' ? 'x64' : 'arm64' }),
    /packaging requires/,
  );
  await files.saveMetadata({ platform: process.platform === 'linux' ? 'darwin' : 'linux' });
  await assert.rejects(verifyNativeTarget({ root: files.root }), /packaging requires/);
});

test('native packaging explicitly rejects cross-system and unsupported architecture targets', async (t) => {
  const files = await fixture(t);
  const foreign = process.platform === 'linux' ? 'darwin' : 'linux';
  await files.saveMetadata({ platform: foreign });
  await assert.rejects(
    verifyNativeTarget({ root: files.root, platform: foreign }),
    /Cross-platform native packaging is unsupported/,
  );
  for (const arch of ['ia32', 'armv7l', 'universal'])
    await assert.rejects(verifyNativeTarget({ root: files.root, arch }), /Supported targets/);
});

test('tampered binary bytes and stale C++ source cannot pass recorded digests', async (t) => {
  const files = await fixture(t);
  await writeFile(files.binaryPath, Buffer.from([7, 8, 9]));
  await assert.rejects(verifyNativeTarget({ root: files.root }), /binary SHA256/);
  await files.saveMetadata({ binarySha256: hash(Buffer.from([7, 8, 9])) });
  await writeFile(files.sourcePath, '// Modified after compilation');
  await assert.rejects(verifyNativeTarget({ root: files.root }), /source has changed/);
});

test('missing or nonregular native artifacts fail before packaging', async (t) => {
  const files = await fixture(t);
  await unlink(files.binaryPath);
  await assert.rejects(verifyNativeTarget({ root: files.root }), /compute.node is missing/);
  await mkdir(files.binaryPath);
  await assert.rejects(verifyNativeTarget({ root: files.root }), /regular file/);
  await unlink(files.metadataPath);
  await assert.rejects(verifyNativeTarget({ root: files.root }), /compute-build.json is missing/);
});

test('metadata schema, Node-API and configured Electron version must match the build', async (t) => {
  const files = await fixture(t);
  for (const patch of [{ schemaVersion: 2 }, { nodeApiVersion: 9 }, { binarySha256: 'invalid' }]) {
    await files.saveMetadata(patch);
    await assert.rejects(verifyNativeTarget({ root: files.root }), /metadata must declare/);
  }
  await files.saveMetadata({ electronTarget: '44.0.0' });
  await assert.rejects(verifyNativeTarget({ root: files.root }), /Electron target/);
  await files.saveMetadata();
  await assert.rejects(
    verifyNativeTarget({ root: files.root, electronVersion: '46.0.0' }),
    /Electron target/,
  );
});

test('CommonJS beforePack awaits the verifier using builder enum and project directory', async (t) => {
  const files = await fixture(t);
  const context = {
    packager: { projectDir: files.root },
    electronPlatformName: process.platform,
    arch: process.arch === 'arm64' ? Arch.arm64 : Arch.x64,
  };
  await beforePack(context);
  await assert.rejects(
    beforePack({ ...context, arch: process.arch === 'arm64' ? Arch.x64 : Arch.arm64 }),
    /packaging requires/,
  );
  await assert.rejects(beforePack({ ...context, arch: Arch.universal }), /Supported targets/);
  await writeFile(files.binaryPath, 'changed after the first hook invocation');
  await assert.rejects(beforePack(context), /binary SHA256/);
});
