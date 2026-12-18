import { access, readFile, readdir, stat } from 'node:fs/promises';
import path from 'node:path';
const packageJson = JSON.parse(await readFile('package.json', 'utf8'));
const required = [
  packageJson.main,
  'dist-electron/preload.cjs',
  'dist/index.html',
  'dist/logo.svg',
];
for (const filename of required) {
  await access(filename);
  const info = await stat(filename);
  if (!info.isFile() || info.size === 0) throw new Error('构建产物缺失或为空：' + filename);
}
const renderer = await readFile('dist/index.html', 'utf8');
const assets = [...renderer.matchAll(/(?:src|href)="([^"]+[.](?:js|css))"/g)].map(
  (match) => match[1],
);
for (const asset of assets) await access(path.join('dist', asset.replace(/^[./]+/, '')));
const wasmAssets = (await readdir('dist/assets')).filter((name) => name.endsWith('.wasm'));
if (wasmAssets.length !== 1) throw new Error('Expected one genuine bundled WebAssembly asset.');
const wasm = await readFile(path.join('dist/assets', wasmAssets[0]));
if (!WebAssembly.validate(wasm)) throw new Error('Bundled WebAssembly asset is invalid.');
if (!renderer.includes("'wasm-unsafe-eval'") || renderer.includes("'unsafe-eval'"))
  throw new Error('Production CSP must allow WebAssembly without JavaScript eval.');
console.log(
  'Verified main, sandboxed preload, renderer and ' + assets.length + ' referenced assets.',
);
