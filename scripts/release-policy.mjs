import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
export const RELEASE_TARGETS = [
  { platform: 'mac', arch: 'arm64', runner: 'macos-15' },
  { platform: 'mac', arch: 'x64', runner: 'macos-15-intel' },
  { platform: 'win', arch: 'x64', runner: 'windows-2025' },
  { platform: 'linux', arch: 'x64', runner: 'ubuntu-24.04' },
  { platform: 'linux', arch: 'arm64', runner: 'ubuntu-24.04-arm' },
];
export const STABLE_VERSION = /^(0|[1-9][0-9]*)[.](0|[1-9][0-9]*)[.](0|[1-9][0-9]*)$/;
export function assertReleaseTag(tag, version) {
  if (typeof version !== 'string' || !STABLE_VERSION.test(version))
    throw new Error('Releases currently support stable X.Y.Z package versions.');
  if (tag !== 'v' + version)
    throw new Error('Release tag must exactly match package.json: v' + version);
  return tag;
}
export function parseRepository(repository) {
  const raw = typeof repository === 'string' ? repository : repository?.url;
  if (typeof raw !== 'string')
    throw new Error('Set package.json repository to your public GitHub repository.');
  const text = raw.replace(/^git[+]/, '').replace(/[.]git$/, '');
  const match =
    /^https:\/\/github[.]com\/([A-Za-z0-9][A-Za-z0-9-]{0,38})\/([A-Za-z0-9][A-Za-z0-9._-]{0,99})$/.exec(
      text,
    );
  if (!match)
    throw new Error(
      'repository must be an HTTPS github.com owner/repo URL without credentials or query.',
    );
  return { owner: match[1], repo: match[2] };
}
export async function readProject(root = process.cwd()) {
  const data = JSON.parse(await readFile(path.join(root, 'package.json'), 'utf8'));
  if (!STABLE_VERSION.test(data.version))
    throw new Error('package.json version must be stable X.Y.Z.');
  const lock = JSON.parse(await readFile(path.join(root, 'package-lock.json'), 'utf8'));
  if (lock.version !== data.version || lock.packages?.['']?.version !== data.version)
    throw new Error('package-lock.json root version must match package.json before releasing.');
  return { version: data.version, repository: parseRepository(data.repository) };
}
export function signingPolicy(mode = 'unsigned', env = process.env, platform) {
  if (!['unsigned', 'mac-signed'].includes(mode))
    throw new Error('Signing mode must be unsigned or mac-signed.');
  if (mode === 'unsigned' || (platform && platform !== 'mac'))
    return { macSigned: false, signingMode: 'unsigned' };
  for (const name of [
    'CSC_LINK',
    'CSC_KEY_PASSWORD',
    'APPLE_ID',
    'APPLE_APP_SPECIFIC_PASSWORD',
    'APPLE_TEAM_ID',
  ]) {
    if (typeof env[name] !== 'string' || !env[name].trim())
      throw new Error(
        'mac-signed mode requires ' + name + '; refusing to silently produce an unsigned release.',
      );
  }
  return { macSigned: true, signingMode: 'mac-signed' };
}
export async function shaFile(filename, algorithm = 'sha256', encoding = 'hex') {
  const { createReadStream } = await import('node:fs');
  const hash = createHash(algorithm);
  for await (const chunk of createReadStream(filename)) hash.update(chunk);
  return hash.digest(encoding);
}
export function targetPolicy(platform, arch) {
  const target = RELEASE_TARGETS.find((item) => item.platform === platform && item.arch === arch);
  if (!target) throw new Error('Unsupported release target: ' + platform + '/' + arch);
  return target;
}
export function metadataName(platform, arch) {
  return platform === 'mac'
    ? 'latest-mac.yml'
    : platform === 'win'
      ? 'latest.yml'
      : arch === 'x64'
        ? 'latest-linux.yml'
        : 'latest-linux-' + arch + '.yml';
}
export function installerNames(version, platform, arch) {
  const prefix = 'Electron-Lab-' + version + '-' + platform + '-' + arch;
  return (
    platform === 'mac' ? ['dmg', 'zip'] : platform === 'win' ? ['exe'] : ['AppImage', 'deb']
  ).map((ext) => prefix + '.' + ext);
}
/** Use a fixed architecture suffix because Linux targets remap the arch macro
 * independently (x86_64 for AppImage, amd64 for deb). */
export function linuxArtifactOptions(version, arch) {
  targetPolicy('linux', arch);
  const [appImage, deb] = installerNames(version, 'linux', arch);
  return { appImage: { artifactName: appImage }, deb: { artifactName: deb } };
}
