import { cp, mkdir, readFile, readdir, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { load, JSON_SCHEMA } from 'js-yaml';
import {
  installerNames,
  metadataName,
  readProject,
  shaFile,
  targetPolicy,
} from './release-policy.mjs';
const execute = promisify(execFile);
async function verifyMacSigning(directory) {
  const app = path.join(directory, 'mac-arm64', 'Electron Lab.app');
  const alternate = path.join(directory, 'mac', 'Electron Lab.app');
  let application;
  try {
    await stat(app);
    application = app;
  } catch {
    await stat(alternate);
    application = alternate;
  }
  await execute('codesign', ['--verify', '--deep', '--strict', application]);
  const signature = await execute('codesign', ['-dv', '--verbose=4', application]);
  if (!signature.stderr.includes('Authority=Developer ID Application:'))
    throw new Error('mac-signed release must have a Developer ID Application signature.');
  await execute('xcrun', ['stapler', 'validate', application]);
}

export async function validateMetadata(
  text,
  { version, platform, arch, arches = [arch], directory },
) {
  if (Buffer.byteLength(text) > 128 * 1024)
    throw new Error('Update metadata exceeds the release limit.');
  const info = load(text, { schema: JSON_SCHEMA });
  if (
    !info ||
    info.version !== version ||
    !Array.isArray(info.files) ||
    info.files.length === 0 ||
    info.files.length > 10
  )
    throw new Error('Update metadata version/files are invalid.');
  const expected = arches.flatMap((architecture) =>
    installerNames(version, platform, architecture),
  );
  const seen = new Set();
  for (const file of info.files) {
    if (
      !file ||
      !expected.includes(file.url) ||
      path.basename(file.url) !== file.url ||
      seen.has(file.url)
    )
      throw new Error('Metadata references an unexpected or duplicate installer.');
    seen.add(file.url);
    const filename = path.join(directory, file.url);
    const facts = await stat(filename);
    if (
      !facts.isFile() ||
      facts.size === 0 ||
      (file.size !== undefined && file.size !== facts.size)
    )
      throw new Error('Installer size does not match metadata.');
    const actual = await shaFile(filename, 'sha512', 'base64');
    if (file.sha512 !== actual)
      throw new Error('Installer SHA512 does not match metadata: ' + file.url);
  }
  for (const architecture of arches) {
    const candidates = installerNames(version, platform, architecture);
    const preferred =
      platform === 'mac'
        ? candidates.find((name) => name.endsWith('.zip'))
        : platform === 'win'
          ? candidates[0]
          : candidates.find((name) => name.endsWith('.AppImage'));
    if (!seen.has(preferred))
      throw new Error('Metadata is missing the installable update artifact: ' + preferred);
  }
  if (info.path !== undefined && !seen.has(info.path))
    throw new Error('Legacy metadata path points outside validated files.');
  if (
    info.sha512 !== undefined &&
    info.path !== undefined &&
    info.sha512 !== info.files.find((file) => file.url === info.path)?.sha512
  )
    throw new Error('Legacy SHA512 disagrees with its validated installer.');
  return info;
}
export async function verifyRelease({
  root = process.cwd(),
  directory = path.join(root, 'release'),
  platform,
  arch,
  version,
  signingMode = 'unsigned',
  stage,
} = {}) {
  targetPolicy(platform, arch);
  if (!version) version = (await readProject(root)).version;
  if (!['unsigned', 'mac-signed'].includes(signingMode)) throw new Error('Invalid signing mode.');
  if (platform === 'mac' && signingMode === 'mac-signed') await verifyMacSigning(directory);
  const names = await readdir(directory);
  const installers = installerNames(version, platform, arch);
  for (const name of installers)
    if (!names.includes(name)) throw new Error('Missing release artifact: ' + name);
  const metadata = metadataName(platform, arch);
  if (!names.includes(metadata)) throw new Error('Missing update metadata: ' + metadata);
  await validateMetadata(await readFile(path.join(directory, metadata), 'utf8'), {
    version,
    platform,
    arch,
    directory,
  });
  const selected = [
    ...installers,
    ...names.filter((name) => installers.some((installer) => name === installer + '.blockmap')),
    metadata,
  ];
  const files = [];
  for (const name of selected.sort()) {
    const filename = path.join(directory, name),
      facts = await stat(filename);
    if (!facts.isFile() || facts.size === 0)
      throw new Error('Empty or non-file release artifact: ' + name);
    files.push({ name, bytes: facts.size, sha256: await shaFile(filename) });
  }
  const repository = (await readProject(root)).repository;
  const manifest = {
    schemaVersion: 1,
    version,
    platform,
    arch,
    signingMode: platform === 'mac' ? signingMode : 'unsigned',
    repository,
    files,
  };
  if (stage) {
    const destination = path.resolve(stage);
    if (
      destination === path.parse(destination).root ||
      destination === path.resolve(directory) ||
      destination === path.resolve(root)
    )
      throw new Error('Use a separate generated staging directory.');
    await mkdir(destination, { recursive: true });
    if ((await readdir(destination)).length > 0)
      throw new Error('Release staging directory must start empty.');
    for (const file of files)
      await cp(path.join(directory, file.name), path.join(destination, file.name), {
        errorOnExist: true,
      });
    await writeFile(
      path.join(destination, 'release-manifest.json'),
      JSON.stringify(manifest, null, 2) + String.fromCharCode(10),
    );
  }
  return manifest;
}
async function main() {
  const args = process.argv.slice(2),
    value = (name) => {
      const i = args.indexOf(name);
      return i < 0 ? undefined : args[i + 1];
    };
  const manifest = await verifyRelease({
    directory: value('--directory'),
    platform: value('--platform'),
    arch: value('--arch'),
    stage: value('--stage'),
    signingMode: value('--signing-mode') || 'unsigned',
  });
  console.log(
    JSON.stringify({
      version: manifest.version,
      platform: manifest.platform,
      arch: manifest.arch,
      files: manifest.files.map((file) => file.name),
    }),
  );
}
if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href)
  main().catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
