import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { copyFile, mkdir, readFile, writeFile, rename, access } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const require = createRequire(import.meta.url);
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const source = path.join(root, 'native/compute');
const destination = path.join(root, 'resources/hybrid');
const electronVersion = JSON.parse(
  await readFile(path.join(root, 'node_modules/electron/package.json'), 'utf8'),
).version;
const arch = process.argv[2] || process.arch;
if (!['x64', 'arm64'].includes(arch))
  throw new Error('Native compute supports x64 and arm64 builds.');
// CI uses Electron's verified headers. ABI-stable Node-API also permits installed
// Node headers during local development; this is a build-only environment setting.
const installedHeaders = process.env.ELECTRON_LAB_NODE_HEADERS;
if (installedHeaders) await access(path.join(installedHeaders, 'include/node/node_api.h'));
await mkdir(destination, { recursive: true });
const arguments_ = [
  require.resolve('node-gyp/bin/node-gyp.js'),
  'rebuild',
  '--directory=' + source,
  '--arch=' + arch,
  '--devdir=' + path.join(root, '.cache/node-gyp'),
];
if (installedHeaders) arguments_.push('--nodedir=' + path.resolve(installedHeaders));
else arguments_.push('--target=' + electronVersion, '--dist-url=https://electronjs.org/headers');
await new Promise((resolve, reject) => {
  const child = spawn(process.execPath, arguments_, {
    cwd: root,
    stdio: 'inherit',
    env: process.env,
  });
  child.once('error', reject);
  child.once('exit', (code) =>
    code === 0 ? resolve() : reject(new Error('Native build exited with status ' + code)),
  );
});
const compiled = path.join(source, 'build/Release/compute.node');
await copyFile(compiled, path.join(destination, 'compute.node.tmp'));
await rename(path.join(destination, 'compute.node.tmp'), path.join(destination, 'compute.node'));
const bytes = await readFile(path.join(source, 'compute.cc'));
const binary = await readFile(path.join(destination, 'compute.node'));
await writeFile(
  path.join(destination, 'compute-build.json'),
  JSON.stringify(
    {
      schemaVersion: 1,
      platform: process.platform,
      arch,
      nodeApiVersion: 8,
      electronTarget: electronVersion,
      sourceSha256: createHash('sha256').update(bytes).digest('hex'),
      binarySha256: createHash('sha256').update(binary).digest('hex'),
    },
    null,
    2,
  ) + String.fromCharCode(10),
);
console.log('Built real Node-API compute.node for ' + process.platform + '/' + arch + '.');
