import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile, readFile, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { dump, load } from 'js-yaml';
import {
  assertReleaseTag,
  metadataName,
  parseRepository,
  signingPolicy,
  shaFile,
  installerNames,
  linuxArtifactOptions,
} from '../scripts/release-policy.mjs';
const require = createRequire(import.meta.url);
import { prepareRelease } from '../scripts/prepare-release.mjs';
import { verifyRelease, validateMetadata } from '../scripts/verify-release.mjs';
import { collectRelease } from '../scripts/release-collect.mjs';
async function fixture() {
  const root = await mkdtemp(path.join(os.tmpdir(), 'electron-release-test-'));
  await writeFile(
    path.join(root, 'package.json'),
    JSON.stringify({
      version: '1.2.3',
      repository: { type: 'git', url: 'https://github.com/example/electron-lab.git' },
    }),
  );
  await writeFile(
    path.join(root, 'package-lock.json'),
    JSON.stringify({ version: '1.2.3', packages: { '': { version: '1.2.3' } } }),
  );
  return root;
}
async function buildFake(root: string, platform: string, arch: string) {
  const directory = path.join(root, 'build-' + platform + '-' + arch);
  await mkdir(directory, { recursive: true });
  const installers = installerNames('1.2.3', platform, arch);
  const files = [];
  for (const name of installers) {
    await writeFile(path.join(directory, name), 'real bytes for ' + name);
    files.push({
      url: name,
      sha512: await shaFile(path.join(directory, name), 'sha512', 'base64'),
      size: (await readFile(path.join(directory, name))).length,
    });
  }
  const metadata = {
    version: '1.2.3',
    files,
    path:
      files.find((file) => file.url.endsWith('.zip') || file.url.endsWith('.AppImage'))?.url ||
      files[0].url,
    sha512: (
      files.find((file) => file.url.endsWith('.zip') || file.url.endsWith('.AppImage')) || files[0]
    ).sha512,
    releaseDate: '2026-12-17T00:00:00.000Z',
  };
  await writeFile(path.join(directory, metadataName(platform, arch)), dump(metadata));
  return { directory, metadata, installers };
}
test('release tags match stable package versions and reject misleading repository identities', () => {
  assert.equal(assertReleaseTag('v1.2.3', '1.2.3'), 'v1.2.3');
  for (const tag of ['1.2.3', 'v1.2.4', 'v1.2.3-beta.1', 'v01.2.3', 'v1.2.3;echo test'])
    assert.throws(() => assertReleaseTag(tag, '1.2.3'));
  assert.deepEqual(parseRepository({ url: 'git+https://github.com/fork-owner/classroom.git' }), {
    owner: 'fork-owner',
    repo: 'classroom',
  });
  for (const repo of [
    'https://token@github.com/owner/repo',
    'http://github.com/owner/repo',
    'https://github.com/owner/repo?token=secret',
    'https://gitlab.com/owner/repo',
  ])
    assert.throws(() => parseRepository(repo));
});
test('unsigned release markers derive fork identity without reading signing secrets', async () => {
  const root = await fixture();
  try {
    const result = await prepareRelease({ root, tag: 'v1.2.3' });
    assert.deepEqual(result.marker, {
      schemaVersion: 1,
      owner: 'example',
      repo: 'electron-lab',
      macSigned: false,
      channel: 'stable',
    });
    assert.deepEqual(
      JSON.parse(await readFile(path.join(root, 'build/release-policy.json'), 'utf8')),
      result.marker,
    );
    assert.throws(() => signingPolicy('mac-signed', {}, 'mac'), /CSC_LINK/);
    assert.equal(signingPolicy('mac-signed', {}, 'win').macSigned, false);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});
test('release preparation refuses package and lockfile version divergence', async () => {
  const root = await fixture();
  try {
    await writeFile(
      path.join(root, 'package-lock.json'),
      JSON.stringify({ version: '1.2.3', packages: { '': { version: '1.2.4' } } }),
    );
    await assert.rejects(prepareRelease({ root, tag: 'v1.2.3' }), /package-lock/);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});
test('PR source previews derive a stable version without creating or requiring a release tag', async () => {
  const root = await fixture();
  try {
    const sourceRef = 'a'.repeat(40);
    const result = await prepareRelease({
      root,
      sourceOnly: true,
      sourceRef,
      signingMode: 'mac-signed',
    });
    assert.equal(result.tag, 'v1.2.3');
    assert.equal(result.ref, sourceRef);
    assert.equal(result.marker.macSigned, false);
    await assert.rejects(readFile(path.join(root, 'build/release-policy.json'), 'utf8'));
    await assert.rejects(
      prepareRelease({ root, sourceOnly: true, tag: 'v1.2.3' }),
      /do not accept/,
    );
    await assert.rejects(
      prepareRelease({ root, sourceOnly: true, sourceRef: 'refs/heads/untrusted' }),
      /full commit SHA/,
    );
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});
test('PR installer jobs cannot gain publishing permissions or signing secrets', async () => {
  const workflow = load(await readFile('.github/workflows/package.yml', 'utf8')) as {
    on: Record<string, unknown>;
    permissions: Record<string, string>;
    jobs: Record<
      string,
      {
        if?: string;
        permissions?: Record<string, string>;
        needs?: string[];
        steps: {
          if?: string;
          uses?: string;
          env?: Record<string, string>;
          with?: Record<string, string | boolean | number>;
          run?: string;
        }[];
      }
    >;
  };
  assert.ok(workflow.on.pull_request);
  assert.equal(workflow.permissions.contents, 'read');
  const writers = Object.entries(workflow.jobs).filter(
    ([, job]) => job.permissions?.contents === 'write',
  );
  assert.deepEqual(
    writers.map(([id]) => id),
    ['draft'],
  );
  assert.equal(workflow.jobs.draft.if, "github.event_name != 'pull_request'");
  assert.deepEqual(workflow.jobs.draft.needs, ['version', 'aggregate', 'verify-signatures']);
  assert.equal(workflow.jobs.aggregate.permissions?.contents, 'read');
  assert.ok(
    workflow.jobs.aggregate.steps.some((step) => step.with?.name === 'verified-release-assets'),
  );
  for (const [id, job] of Object.entries(workflow.jobs))
    for (const step of job.steps) {
      if (Object.values(step.env || {}).some((value) => value.includes('secrets.'))) {
        assert.equal(id, 'build');
        assert.ok(step.if?.includes("github.event_name == 'workflow_dispatch'"));
      }
      if (Object.keys(step.env || {}).includes('GH_TOKEN'))
        assert.ok(['sign', 'verify-signatures', 'draft'].includes(id));
    }
  const signers = Object.entries(workflow.jobs).filter(
    ([, job]) =>
      job.permissions?.['id-token'] === 'write' || job.permissions?.attestations === 'write',
  );
  assert.deepEqual(
    signers.map(([id]) => id),
    ['sign'],
  );
  assert.deepEqual(workflow.jobs.sign.permissions, {
    contents: 'read',
    'id-token': 'write',
    attestations: 'write',
  });
  assert.ok(workflow.jobs.sign.if?.includes("github.event_name == 'push'"));
  assert.ok(workflow.jobs.sign.if?.includes("startsWith(github.ref, 'refs/tags/v')"));
  assert.ok(
    workflow.jobs.sign.if?.includes(
      "github.event_name == 'workflow_dispatch' && github.ref == 'refs/heads/main'",
    ),
  );
  assert.ok(
    workflow.jobs.sign.steps.some((step) => step.run?.includes('/compare/$BUILD_REF...main')),
  );
  assert.ok(
    workflow.jobs.sign.steps.some(
      (step) =>
        step.uses === 'actions/attest@1e69f48acb82d1966a394da916b4c1698aa569d6' &&
        step.with?.['subject-path'] === 'release-assets/*' &&
        step.with?.['create-storage-record'] === false,
    ),
  );
  for (const id of ['sign', 'verify-signatures', 'draft']) {
    assert.ok(
      !workflow.jobs[id].steps.some(
        (step) => step.uses?.startsWith('actions/checkout@') || /\bnpm\b/.test(step.run || ''),
      ),
    );
  }
  assert.deepEqual(workflow.jobs['verify-signatures'].permissions, { contents: 'read' });
  assert.ok(
    workflow.jobs['verify-signatures'].steps.some(
      (step) =>
        step.run?.includes('for ASSET in release-assets/*') &&
        step.run.includes('--signer-workflow') &&
        step.run.includes('--source-ref') &&
        step.run.includes('--source-digest') &&
        step.run.includes('--deny-self-hosted-runners'),
    ),
  );
  assert.ok(workflow.jobs.draft.steps.some((step) => step.with?.name === 'release-provenance'));
  assert.ok(workflow.jobs.version.steps.some((step) => step.run?.includes('--source-only')));
  assert.ok(
    workflow.jobs.version.steps.some(
      (step) =>
        step.if === "github.event_name != 'pull_request'" &&
        step.run?.includes('git merge-base --is-ancestor HEAD origin/main'),
    ),
  );
  assert.ok(
    workflow.jobs.build.steps.some((step) => step.with?.ref === '${{ needs.version.outputs.ref }}'),
  );
});
test('minimal programmatic overrides keep every extra resource single instead of racing Windows copies', async () => {
  const { getConfig } = require('app-builder-lib/out/util/config/config') as {
    getConfig: (
      root: string,
      configPath: undefined,
      options: unknown,
    ) => Promise<{ extraResources: { from: string; to: string }[] }>;
  };
  const base = load(await readFile('electron-builder.yml', 'utf8')) as {
    extraResources: { from: string; to: string }[];
  };
  const repeated = await getConfig(process.cwd(), undefined, structuredClone(base));
  assert.equal(
    repeated.extraResources.filter((resource) => resource.to === 'release-policy.json').length,
    2,
  );
  const minimal = await getConfig(process.cwd(), undefined, {
    publish: { provider: 'github', owner: 'example', repo: 'classroom', private: false },
    ...linuxArtifactOptions('1.2.3', 'x64'),
  });
  assert.deepEqual(minimal.extraResources, base.extraResources);
  assert.equal(
    minimal.extraResources.filter((resource) => resource.to === 'release-policy.json').length,
    1,
  );
  const releaseScript = await readFile('scripts/release.mjs', 'utf8');
  assert.ok(!releaseScript.includes("load(await readFile('electron-builder.yml'"));
});
test('Linux installer names stay identical to their metadata for x64 and arm64 despite native arch aliases', () => {
  for (const arch of ['x64', 'arm64']) {
    const options = linuxArtifactOptions('1.2.3', arch);
    assert.deepEqual(
      [options.appImage.artifactName, options.deb.artifactName],
      installerNames('1.2.3', 'linux', arch),
    );
    assert.ok(!options.appImage.artifactName.includes('${arch}'));
    assert.ok(!options.deb.artifactName.includes('${arch}'));
  }
});
test('installer metadata checks real SHA512 bytes and rejects traversal or unavailable update formats', async () => {
  const root = await fixture();
  try {
    const built = await buildFake(root, 'mac', 'arm64');
    const options = {
      version: '1.2.3',
      platform: 'mac',
      arch: 'arm64',
      directory: built.directory,
    };
    await validateMetadata(dump(built.metadata), options);
    const corrupt = structuredClone(built.metadata);
    corrupt.files[0].sha512 = 'invalid';
    await assert.rejects(validateMetadata(dump(corrupt), options), /SHA512/);
    const traversal = structuredClone(built.metadata);
    traversal.files[0].url = '../outside.zip';
    await assert.rejects(validateMetadata(dump(traversal), options), /unexpected/);
    const dmgOnly = structuredClone(built.metadata);
    dmgOnly.files = dmgOnly.files.filter((file) => file.url.endsWith('.dmg'));
    await assert.rejects(validateMetadata(dump(dmgOnly), options), /installable update/);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});
test('release aggregation preserves both macOS architectures and Linux arm64 channel while verifying all hashes', async () => {
  const root = await fixture();
  try {
    const targets = [
      { platform: 'mac', arch: 'x64' },
      { platform: 'mac', arch: 'arm64' },
      { platform: 'linux', arch: 'x64' },
      { platform: 'linux', arch: 'arm64' },
      { platform: 'win', arch: 'x64' },
    ];
    const incoming = path.join(root, 'incoming');
    await mkdir(incoming);
    for (const target of targets) {
      const built = await buildFake(root, target.platform, target.arch);
      await verifyRelease({
        root,
        directory: built.directory,
        ...target,
        stage: path.join(incoming, target.platform + '-' + target.arch),
      });
    }
    const output = path.join(root, 'assets');
    const sourceRef = 'a'.repeat(40);
    await writeFile(
      path.join(root, 'CHANGELOG.md'),
      [
        '# Changes',
        '',
        '## Unreleased',
        '- Future feature that must not enter this release.',
        '```markdown',
        '## 1.2.3 — example heading inside a code fence',
        '```',
        '',
        '## 1.2.3 — Current classroom',
        '',
        '### Business and technology labs',
        '- Real current-version feature for learners.',
        '```markdown',
        '## 1.0.0 — literal example inside current notes',
        '```',
        '',
        '## 1.2.2 — Previous version',
        '- Older feature that must not enter this release.',
        '',
      ].join('\n'),
    );
    const manifest = await collectRelease({
      root,
      directory: incoming,
      output,
      targets,
      sourceRef,
    });
    assert.equal(manifest.targets.length, 5);
    assert.equal(manifest.sourceRef, sourceRef);
    const mac = load(await readFile(path.join(output, 'latest-mac.yml'), 'utf8')) as {
      files: { url: string }[];
      path: string;
    };
    assert.equal(mac.files.length, 4);
    assert.ok(mac.path.endsWith('-x64.zip'));
    assert.ok(mac.files.some((file) => file.url.endsWith('-arm64.zip')));
    const arm = load(await readFile(path.join(output, 'latest-linux-arm64.yml'), 'utf8')) as {
      files: { url: string }[];
    };
    assert.ok(arm.files.some((file) => file.url.endsWith('-arm64.AppImage')));
    const checksums = await readFile(path.join(output, 'SHA256SUMS.txt'), 'utf8');
    assert.ok(
      checksums.includes((await shaFile(path.join(output, 'latest-mac.yml'))) + '  latest-mac.yml'),
    );
    assert.ok(checksums.includes('release-manifest.json'));
    const notes = await readFile(path.join(output, 'RELEASE_NOTES.md'), 'utf8');
    assert.ok(notes.includes('### Business and technology labs'));
    assert.ok(notes.includes('- Real current-version feature for learners.'));
    assert.ok(!notes.includes('Future feature that must not enter'));
    assert.ok(!notes.includes('Older feature that must not enter'));
    assert.ok(notes.includes('## 1.0.0 — literal example inside current notes'));
    assert.ok(notes.includes('https://github.com/example/electron-lab/blob/v1.2.3/README.md'));
    assert.ok(
      notes.includes(
        'https://github.com/example/electron-lab/blob/v1.2.3/docs/BUSINESS_SCENARIOS.md',
      ),
    );
    assert.ok(notes.includes('https://github.com/example/electron-lab/commit/' + sourceRef));
    assert.ok(
      notes.includes(
        'https://github.com/example/electron-lab/releases/download/v1.2.3/Electron-Lab-1.2.3-win-x64.exe',
      ),
    );
    assert.ok(
      checksums.includes(
        (await shaFile(path.join(output, 'RELEASE_NOTES.md'))) + '  RELEASE_NOTES.md',
      ),
    );
    const missing = path.join(root, 'missing');
    await mkdir(missing);
    await assert.rejects(
      collectRelease({
        root,
        directory: missing,
        output: path.join(root, 'missing-output'),
        targets,
      }),
      /Every requested/,
    );
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});
test('release aggregation refuses missing, empty or duplicate current changelog entries', async () => {
  const root = await fixture();
  try {
    const directory = path.join(root, 'incoming');
    await mkdir(directory);
    const malformed = [
      '## Unreleased\n- Future.\n\n## 1.2.2\n- Previous.\n',
      '## 1.2.3\n\n## 1.2.2\n- Previous.\n',
      '## 1.2.3\n- First.\n\n## [1.2.3]\n- Duplicate.\n',
      '## 1.2.30\n- Different version.\n',
    ];
    for (const changelog of malformed) {
      await writeFile(path.join(root, 'CHANGELOG.md'), changelog);
      await assert.rejects(
        collectRelease({ root, directory, output: path.join(root, 'output') }),
        /CHANGELOG.md must contain exactly one nonempty release section for 1.2.3/,
      );
    }
    await writeFile(path.join(root, 'CHANGELOG.md'), '## [1.2.3] — Current\n\n- Ready.\n');
    await assert.rejects(
      collectRelease({ root, directory, output: path.join(root, 'output') }),
      /Every requested platform/,
    );
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});
test('staged bytes changed after validation cannot enter a release draft', async () => {
  const root = await fixture();
  try {
    const built = await buildFake(root, 'win', 'x64');
    const incoming = path.join(root, 'incoming');
    await mkdir(incoming);
    const stage = path.join(incoming, 'win-x64');
    await verifyRelease({ root, directory: built.directory, platform: 'win', arch: 'x64', stage });
    await writeFile(path.join(stage, built.installers[0]), 'tampered');
    await assert.rejects(
      collectRelease({
        root,
        directory: incoming,
        output: path.join(root, 'assets'),
        targets: [{ platform: 'win', arch: 'x64' }],
      }),
      /SHA256/,
    );
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});
test('a release cannot mix signed and unsigned macOS architectures', async () => {
  const root = await fixture();
  try {
    const incoming = path.join(root, 'incoming');
    await mkdir(incoming);
    const targets = [
      { platform: 'mac', arch: 'x64' },
      { platform: 'mac', arch: 'arm64' },
    ];
    for (const target of targets) {
      const built = await buildFake(root, target.platform, target.arch);
      await verifyRelease({
        root,
        directory: built.directory,
        ...target,
        stage: path.join(incoming, target.arch),
      });
    }
    const filename = path.join(incoming, 'arm64', 'release-manifest.json');
    const manifest = JSON.parse(await readFile(filename, 'utf8'));
    manifest.signingMode = 'mac-signed';
    await writeFile(filename, JSON.stringify(manifest));
    await assert.rejects(
      collectRelease({ root, directory: incoming, output: path.join(root, 'output'), targets }),
      /same signing mode/,
    );
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});
