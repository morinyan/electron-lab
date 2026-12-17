import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile, readFile, readdir, rm, symlink } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { dump, load } from 'js-yaml';
import {
  RELEASE_TARGETS,
  installerNames,
  metadataName,
  shaFile,
} from '../scripts/release-policy.mjs';
import { verifyRelease } from '../scripts/verify-release.mjs';
import { collectRelease } from '../scripts/release-collect.mjs';
import {
  PROVENANCE_BUNDLE,
  attestationArguments,
  verifyReleaseAssets,
} from '../scripts/verify-release-assets.mjs';

const repository = 'example/electron-lab';
const sourceRef = 'a'.repeat(40);
async function releaseFixture() {
  const root = await mkdtemp(path.join(os.tmpdir(), 'electron-public-release-'));
  const version = '1.2.3';
  await writeFile(
    path.join(root, 'package.json'),
    JSON.stringify({ version, repository: 'https://github.com/' + repository }),
  );
  await writeFile(
    path.join(root, 'package-lock.json'),
    JSON.stringify({ version, packages: { '': { version } } }),
  );
  const incoming = path.join(root, 'incoming');
  await mkdir(incoming);
  for (const target of RELEASE_TARGETS) {
    const directory = path.join(root, target.platform + '-' + target.arch);
    await mkdir(directory);
    const files = [];
    for (const name of installerNames(version, target.platform, target.arch)) {
      await writeFile(path.join(directory, name), 'installer bytes: ' + name);
      files.push({
        url: name,
        sha512: await shaFile(path.join(directory, name), 'sha512', 'base64'),
        size: (await readFile(path.join(directory, name))).length,
      });
    }
    const preferred = files.find((file) => /\.(zip|AppImage)$/.test(file.url)) || files[0];
    await writeFile(
      path.join(directory, metadataName(target.platform, target.arch)),
      dump({ version, files, path: preferred.url, sha512: preferred.sha512 }),
    );
    await verifyRelease({
      root,
      directory,
      ...target,
      stage: path.join(incoming, target.platform + '-' + target.arch),
    });
  }
  const directory = path.join(root, 'assets');
  await collectRelease({ root, directory: incoming, output: directory, sourceRef });
  return { root, directory };
}
async function replaceChecksum(directory: string, name: string) {
  const filename = path.join(directory, 'SHA256SUMS.txt');
  const lines = (await readFile(filename, 'utf8')).trimEnd().split('\n');
  const checksum = await shaFile(path.join(directory, name));
  await writeFile(
    filename,
    lines.map((line) => (line.endsWith('  ' + name) ? checksum + '  ' + name : line)).join('\n') +
      '\n',
  );
}

test('downloaded assets verify all five targets, merged metadata and a signed checksum subject', async () => {
  const fixture = await releaseFixture();
  try {
    const result = await verifyReleaseAssets({ directory: fixture.directory, repository });
    assert.equal(result.version, '1.2.3');
    assert.equal(result.attestationVerified, false);
    assert.ok(result.subjects.includes('SHA256SUMS.txt'));
    assert.ok(result.subjects.includes('latest-mac.yml'));
    assert.deepEqual(result.subjects, (await readdir(fixture.directory)).sort());
    await assert.rejects(
      verifyReleaseAssets({ directory: fixture.directory, repository: 'different/project' }),
      /repository/,
    );
    await writeFile(path.join(fixture.directory, 'unexpected.exe'), 'not a release subject');
    await assert.rejects(
      verifyReleaseAssets({ directory: fixture.directory, repository }),
      /unexpected/,
    );
  } finally {
    await rm(fixture.root, { recursive: true, force: true });
  }
});
test('a missing installer, omitted checksum or symlink cannot pass public asset verification', async () => {
  const fixture = await releaseFixture();
  try {
    const checksumsFile = path.join(fixture.directory, 'SHA256SUMS.txt');
    const checksums = await readFile(checksumsFile, 'utf8');
    await writeFile(checksumsFile, checksums.split('\n').slice(1).join('\n'));
    await assert.rejects(
      verifyReleaseAssets({ directory: fixture.directory, repository }),
      /missing a public asset/,
    );
    await writeFile(checksumsFile, checksums);
    const installer = path.join(fixture.directory, 'Electron-Lab-1.2.3-win-x64.exe');
    await rm(installer);
    await assert.rejects(
      verifyReleaseAssets({ directory: fixture.directory, repository }),
      /missing a public asset/,
    );
    await symlink(path.join(fixture.directory, 'RELEASE_NOTES.md'), installer);
    await assert.rejects(
      verifyReleaseAssets({ directory: fixture.directory, repository }),
      /regular files/,
    );
  } finally {
    await rm(fixture.root, { recursive: true, force: true });
  }
});
test('new SHA256 checksum entries cannot hide stale installer SHA512 or missing Mac update architectures', async () => {
  const fixture = await releaseFixture();
  try {
    const name = 'Electron-Lab-1.2.3-win-x64.exe';
    const original = await readFile(path.join(fixture.directory, name));
    await writeFile(path.join(fixture.directory, name), 'tampered installer');
    await assert.rejects(
      verifyReleaseAssets({ directory: fixture.directory, repository }),
      /SHA256/,
    );
    await replaceChecksum(fixture.directory, name);
    await assert.rejects(
      verifyReleaseAssets({ directory: fixture.directory, repository }),
      /size|SHA512/,
    );
    await writeFile(path.join(fixture.directory, name), original);
    await replaceChecksum(fixture.directory, name);
    const metadata = load(
      await readFile(path.join(fixture.directory, 'latest-mac.yml'), 'utf8'),
    ) as { files: { url: string }[] };
    metadata.files = metadata.files.filter((file) => !file.url.endsWith('-arm64.zip'));
    await writeFile(path.join(fixture.directory, 'latest-mac.yml'), dump(metadata));
    await replaceChecksum(fixture.directory, 'latest-mac.yml');
    await assert.rejects(
      verifyReleaseAssets({ directory: fixture.directory, repository }),
      /installable update/,
    );
  } finally {
    await rm(fixture.root, { recursive: true, force: true });
  }
});
test('provenance verification visits every subject and enforces the repository, workflow, tag and source commit', async () => {
  const fixture = await releaseFixture();
  try {
    await assert.rejects(
      verifyReleaseAssets({ directory: fixture.directory, repository, verifyAttestation: true }),
      /bundle is missing/,
    );
    await writeFile(
      path.join(fixture.directory, PROVENANCE_BUNDLE),
      'test bundle delegated to the CLI verifier',
    );
    const commands: string[][] = [];
    const result = await verifyReleaseAssets({
      directory: fixture.directory,
      repository,
      verifyAttestation: true,
      verify: async (args) => {
        commands.push(args);
      },
    });
    assert.equal(commands.length, result.subjects.length);
    assert.equal(result.attestationVerified, true);
    for (const args of commands) {
      assert.equal(args[args.indexOf('--repo') + 1], repository);
      assert.equal(
        args[args.indexOf('--signer-workflow') + 1],
        repository + '/.github/workflows/package.yml',
      );
      assert.equal(args[args.indexOf('--source-ref') + 1], 'refs/tags/v1.2.3');
      assert.equal(args[args.indexOf('--source-digest') + 1], sourceRef);
      assert.ok(args.includes('--deny-self-hosted-runners'));
      assert.ok(!args[2].endsWith(PROVENANCE_BUNDLE));
    }
    await assert.rejects(
      verifyReleaseAssets({
        directory: fixture.directory,
        repository,
        verifyAttestation: true,
        verify: async () => {
          throw new Error('CLI rejected signature');
        },
      }),
      /rejected signature/,
    );
  } finally {
    await rm(fixture.root, { recursive: true, force: true });
  }
});
test('attestation CLI policy rejects ambiguous identities and distinguishes main dispatch from tag provenance', () => {
  const base = {
    directory: 'assets',
    repository,
    sourceRef: 'refs/heads/main',
    sourceDigest: sourceRef,
  };
  const args = attestationArguments('SHA256SUMS.txt', base);
  assert.equal(args[args.indexOf('--source-ref') + 1], 'refs/heads/main');
  assert.throws(
    () => attestationArguments('asset.exe', { ...base, sourceRef: 'main' }),
    /explicit tag or branch/,
  );
  assert.throws(
    () => attestationArguments('asset.exe', { ...base, sourceDigest: 'main' }),
    /full commit/,
  );
  assert.throws(() =>
    attestationArguments('asset.exe', { ...base, repository: 'token@github.com/owner/repo' }),
  );
});
