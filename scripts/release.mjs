import { build, Platform, Arch } from 'electron-builder';
import { readFile } from 'node:fs/promises';
import { load } from 'js-yaml';
import { prepareRelease } from './prepare-release.mjs';
import { targetPolicy } from './release-policy.mjs';
const platform =
  process.argv[2] ||
  (process.platform === 'darwin' ? 'mac' : process.platform === 'win32' ? 'win' : 'linux');
const arch = process.argv[3] || process.arch;
targetPolicy(platform, arch);
const signingMode = process.env.ELECTRON_LAB_SIGNING_MODE || 'unsigned';
const project = await prepareRelease({
  tag: process.env.ELECTRON_LAB_RELEASE_TAG,
  platform,
  signingMode,
});
const config = load(await readFile('electron-builder.yml', 'utf8'));
config.publish = {
  provider: 'github',
  ...project.repository,
  private: false,
  releaseType: 'draft',
  channel: 'latest',
};
if (platform === 'mac' && project.marker.macSigned) {
  config.mac = {
    ...config.mac,
    // Explicit empty string overrides teaching identity:null and lets builder
    // discover only the imported Developer ID identity in distribution mode.
    identity: process.env.CSC_NAME || '',
    type: 'distribution',
    forceCodeSigning: true,
    notarize: true,
  };
  config.electronFuses = { ...config.electronFuses, resetAdHocDarwinSignature: false };
}
const platformObject =
  platform === 'mac' ? Platform.MAC : platform === 'win' ? Platform.WINDOWS : Platform.LINUX;
const targetNames =
  platform === 'mac' ? ['dmg', 'zip'] : platform === 'win' ? ['nsis'] : ['AppImage', 'deb'];
const targets = platformObject.createTarget(targetNames, arch === 'arm64' ? Arch.arm64 : Arch.x64);
await build({ targets, config, publish: 'never' });
console.log(
  'Built ' +
    platform +
    '/' +
    arch +
    ' for ' +
    project.repository.owner +
    '/' +
    project.repository.repo +
    '; no release was uploaded.',
);
