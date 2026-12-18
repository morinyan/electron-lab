'use strict';
const path = require('node:path');
const { Arch } = require('builder-util');

// Electron-builder supplies numeric Arch values. Use its enum rather than guessing ordinals.
module.exports = async function beforePack(context) {
  const root = context?.packager?.projectDir;
  if (
    typeof root !== 'string' ||
    !path.isAbsolute(root) ||
    typeof context.electronPlatformName !== 'string' ||
    !Number.isInteger(context.arch)
  )
    throw new Error(
      '[native-target] beforePack requires the builder project directory, platform and numeric Arch.',
    );
  const arch = Arch[context.arch];
  if (typeof arch !== 'string')
    throw new Error('[native-target] Unknown electron-builder Arch value.');
  const { verifyNativeTarget } = await import('./verify-native-target.mjs');
  const verified = await verifyNativeTarget({
    root,
    platform: context.electronPlatformName,
    arch,
    electronVersion: context.packager.config?.electronVersion,
  });
  console.log(
    '[native-target] Verified ' +
      verified.platform +
      '/' +
      verified.arch +
      ', Electron ' +
      verified.electronTarget +
      ', binary SHA256 ' +
      verified.binarySha256 +
      '.',
  );
};
