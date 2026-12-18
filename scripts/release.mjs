import { build, Platform, Arch } from 'electron-builder';
import { prepareRelease } from './prepare-release.mjs';
import { targetPolicy, linuxArtifactOptions } from './release-policy.mjs';
import { verifyNativeTarget } from './verify-native-target.mjs';
const platform =
  process.argv[2] ||
  (process.platform === 'darwin' ? 'mac' : process.platform === 'win32' ? 'win' : 'linux');
const arch = process.argv[3] || process.arch;
targetPolicy(platform, arch);
await verifyNativeTarget({ platform, arch });
const signingMode = process.env.ELECTRON_LAB_SIGNING_MODE || 'unsigned';
const project = await prepareRelease({
  tag: process.env.ELECTRON_LAB_RELEASE_TAG,
  platform,
  signingMode,
});
// Let electron-builder load the base YAML exactly once. Passing it again as
// overrides duplicates object entries in extraResources and races Windows copies.
const config = {
  publish: {
    provider: 'github',
    ...project.repository,
    private: false,
    releaseType: 'draft',
    channel: 'latest',
  },
};
if (platform === 'linux') {
  const artifacts = linuxArtifactOptions(project.version, arch);
  config.appImage = artifacts.appImage;
  config.deb = artifacts.deb;
}
if (platform === 'mac' && project.marker.macSigned) {
  config.mac = {
    // Explicit empty string overrides teaching identity:null and lets builder
    // discover only the imported Developer ID identity in distribution mode.
    identity: process.env.CSC_NAME || '',
    type: 'distribution',
    forceCodeSigning: true,
    notarize: true,
  };
  config.electronFuses = { resetAdHocDarwinSignature: false };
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
