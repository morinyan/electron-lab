import { createHash } from 'node:crypto';
import { lstat, readFile } from 'node:fs/promises';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { pathToFileURL } from 'node:url';

const platforms = { mac: 'darwin', darwin: 'darwin', win: 'win32', win32: 'win32', linux: 'linux' };
const sha256 = (bytes) => createHash('sha256').update(bytes).digest('hex');

async function regularFile(filename, label) {
  let facts;
  try {
    facts = await lstat(filename);
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
    throw new Error(
      '[native-target] ' + label + ' is missing; build the native target before packaging.',
    );
  }
  if (!facts.isFile() || facts.size === 0)
    throw new Error('[native-target] ' + label + ' must be a nonempty regular file.');
  return facts;
}

/** Verify build identity and real bytes before any target copies the native addon. */
export async function verifyNativeTarget(options = {}) {
  const root = path.resolve(options.root ?? process.cwd());
  const requestedPlatform = options.platform ?? process.platform;
  const platform = Object.prototype.hasOwnProperty.call(platforms, requestedPlatform)
    ? platforms[requestedPlatform]
    : undefined;
  const arch = options.arch ?? process.arch;
  if (!platform || !['x64', 'arm64'].includes(arch))
    throw new Error(
      '[native-target] Supported targets are darwin/win32/linux with x64 or arm64; universal and other architectures require separate native builds.',
    );
  if (platform !== process.platform)
    throw new Error(
      '[native-target] Cross-platform native packaging is unsupported: host ' +
        process.platform +
        ', target ' +
        platform +
        '/' +
        arch +
        '. Build and package on the target operating system.',
    );

  const directory = path.join(root, 'resources', 'hybrid');
  const metadataPath = path.join(directory, 'compute-build.json');
  const binaryPath = path.join(directory, 'compute.node');
  const sourcePath = path.join(root, 'native', 'compute', 'compute.cc');
  const facts = await regularFile(metadataPath, 'compute-build.json');
  if (facts.size > 4096) throw new Error('[native-target] Native build metadata exceeds 4 KB.');
  let metadata;
  try {
    metadata = JSON.parse(await readFile(metadataPath, 'utf8'));
  } catch {
    throw new Error('[native-target] Native build metadata must be valid JSON.');
  }
  if (
    !metadata ||
    typeof metadata !== 'object' ||
    Array.isArray(metadata) ||
    metadata.schemaVersion !== 1 ||
    metadata.nodeApiVersion !== 8 ||
    !/^[a-f0-9]{64}$/.test(metadata.binarySha256 ?? '') ||
    !/^[a-f0-9]{64}$/.test(metadata.sourceSha256 ?? '')
  )
    throw new Error(
      '[native-target] Native build metadata must declare schema 1, Node-API 8 and valid SHA256 digests.',
    );
  if (metadata.platform !== platform || metadata.arch !== arch)
    throw new Error(
      '[native-target] Native module targets ' +
        metadata.platform +
        '/' +
        metadata.arch +
        '; packaging requires ' +
        platform +
        '/' +
        arch +
        '. Run node scripts/build-native.mjs ' +
        arch +
        ' on the target OS, then package without rebuilding another target.',
    );

  const installed = JSON.parse(
    await readFile(path.join(root, 'node_modules', 'electron', 'package.json'), 'utf8'),
  );
  const electronTarget = options.electronVersion ?? installed.version;
  if (
    typeof electronTarget !== 'string' ||
    !electronTarget ||
    metadata.electronTarget !== electronTarget
  )
    throw new Error(
      '[native-target] Native build Electron target does not match the configured runtime; rebuild the module.',
    );
  await regularFile(binaryPath, 'compute.node');
  await regularFile(sourcePath, 'compute.cc');
  const [binary, source] = await Promise.all([readFile(binaryPath), readFile(sourcePath)]);
  const binarySha256 = sha256(binary),
    sourceSha256 = sha256(source);
  if (binarySha256 !== metadata.binarySha256)
    throw new Error(
      '[native-target] Native binary SHA256 does not match build metadata; rebuild before packaging.',
    );
  if (sourceSha256 !== metadata.sourceSha256)
    throw new Error(
      '[native-target] Native C++ source has changed since the recorded build; rebuild before packaging.',
    );
  return {
    platform,
    arch,
    nodeApiVersion: 8,
    electronTarget,
    binaryPath,
    binarySha256,
    sourceSha256,
  };
}

async function main() {
  const { values } = parseArgs({
    strict: true,
    allowPositionals: false,
    options: {
      root: { type: 'string' },
      platform: { type: 'string' },
      arch: { type: 'string' },
      help: { type: 'boolean', short: 'h' },
    },
  });
  if (values.help) {
    console.log(
      'Usage: node scripts/verify-native-target.mjs [--root PROJECT] [--platform mac|win|linux] [--arch x64|arm64]',
    );
    return;
  }
  console.log(JSON.stringify({ ok: true, ...(await verifyNativeTarget(values)) }));
}
if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href)
  main().catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
