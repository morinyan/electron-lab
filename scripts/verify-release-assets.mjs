import { execFile } from 'node:child_process';
import { lstat, readFile, readdir } from 'node:fs/promises';
import path from 'node:path';
import { promisify } from 'node:util';
import { pathToFileURL } from 'node:url';
import {
  RELEASE_TARGETS,
  STABLE_VERSION,
  installerNames,
  metadataName,
  parseRepository,
  shaFile,
} from './release-policy.mjs';
import { validateMetadata } from './verify-release.mjs';

export const PROVENANCE_BUNDLE = 'provenance.sigstore.json';
const execute = promisify(execFile);

export function attestationArguments(asset, { directory, repository, sourceRef, sourceDigest }) {
  const identity = parseRepository('https://github.com/' + repository);
  if (typeof sourceRef !== 'string' || !/^refs\/(tags|heads)\/[^\s]+$/.test(sourceRef))
    throw new Error('Use an explicit tag or branch ref for attestation verification.');
  if (sourceDigest !== undefined && !/^[a-f0-9]{40}$/.test(sourceDigest))
    throw new Error('Attestation source digest must be a full commit SHA.');
  const repo = identity.owner + '/' + identity.repo;
  return [
    'attestation',
    'verify',
    path.join(directory, asset),
    '--bundle',
    path.join(directory, PROVENANCE_BUNDLE),
    '--repo',
    repo,
    '--signer-workflow',
    repo + '/.github/workflows/package.yml',
    '--source-ref',
    sourceRef,
    ...(sourceDigest ? ['--source-digest', sourceDigest] : []),
    '--deny-self-hosted-runners',
  ];
}

export async function verifyReleaseAssets({
  directory = 'release-assets',
  repository,
  verifyAttestation = false,
  sourceRef,
  sourceDigest,
  verify = async (args) => execute('gh', args, { timeout: 60000 }),
} = {}) {
  const manifest = JSON.parse(
    await readFile(path.join(directory, 'release-manifest.json'), 'utf8'),
  );
  const identity = parseRepository('https://github.com/' + repository);
  if (
    manifest.schemaVersion !== 1 ||
    !STABLE_VERSION.test(manifest.version) ||
    manifest.repository?.owner !== identity.owner ||
    manifest.repository?.repo !== identity.repo ||
    !Array.isArray(manifest.targets) ||
    manifest.targets.length !== RELEASE_TARGETS.length ||
    (manifest.sourceRef !== undefined && !/^[a-f0-9]{40}$/.test(manifest.sourceRef))
  )
    throw new Error('Release manifest version, source or repository is invalid.');
  const required = new Set(['release-manifest.json', 'RELEASE_NOTES.md', 'SHA256SUMS.txt']);
  const allowed = new Set(required);
  const metadata = new Map();
  for (const target of RELEASE_TARGETS) {
    const matches = manifest.targets.filter(
      (item) => item.platform === target.platform && item.arch === target.arch,
    );
    if (matches.length !== 1)
      throw new Error('Every requested platform/architecture must occur exactly once.');
    const declared = matches[0];
    if (
      !Array.isArray(declared.files) ||
      !['unsigned', 'mac-signed'].includes(declared.signingMode) ||
      (target.platform !== 'mac' && declared.signingMode !== 'unsigned')
    )
      throw new Error('Release target files or signing policy is invalid.');
    const installers = installerNames(manifest.version, target.platform, target.arch);
    const targetFiles = new Set([...installers, ...installers.map((name) => name + '.blockmap')]);
    if (
      new Set(declared.files).size !== declared.files.length ||
      installers.some((name) => !declared.files.includes(name)) ||
      declared.files.some((name) => !targetFiles.has(name))
    )
      throw new Error('Release target references an invalid or missing installer.');
    for (const name of declared.files) {
      required.add(name);
      allowed.add(name);
    }
    const name = metadataName(target.platform, target.arch);
    required.add(name);
    allowed.add(name);
    metadata.set(name, [...(metadata.get(name) || []), target]);
  }
  const macModes = new Set(
    manifest.targets.filter((item) => item.platform === 'mac').map((item) => item.signingMode),
  );
  if (macModes.size !== 1)
    throw new Error('Both macOS architectures must use the same signing mode.');
  const names = await readdir(directory);
  if (names.includes(PROVENANCE_BUNDLE)) allowed.add(PROVENANCE_BUNDLE);
  if (
    names.some((name) => !allowed.has(name)) ||
    [...required].some((name) => !names.includes(name))
  )
    throw new Error('Release contains unexpected files or is missing a public asset.');
  for (const name of names) {
    const facts = await lstat(path.join(directory, name));
    if (!facts.isFile() || facts.size === 0)
      throw new Error('Release assets must be nonempty regular files: ' + name);
  }
  const expectedChecksums = new Set([...required].filter((name) => name !== 'SHA256SUMS.txt'));
  const seen = new Set();
  const lines = (await readFile(path.join(directory, 'SHA256SUMS.txt'), 'utf8'))
    .trimEnd()
    .split('\n');
  for (const line of lines) {
    const match = /^([a-f0-9]{64})  ([A-Za-z0-9._-]+)$/.exec(line);
    if (!match || !expectedChecksums.has(match[2]) || seen.has(match[2]))
      throw new Error('SHA256SUMS contains an invalid, duplicate or unexpected file.');
    seen.add(match[2]);
    if ((await shaFile(path.join(directory, match[2]))) !== match[1])
      throw new Error('Release asset failed SHA256 verification: ' + match[2]);
  }
  if (seen.size !== expectedChecksums.size)
    throw new Error('SHA256SUMS is missing a public asset.');
  for (const [name, targets] of metadata)
    await validateMetadata(await readFile(path.join(directory, name), 'utf8'), {
      version: manifest.version,
      platform: targets[0].platform,
      arch: targets[0].arch,
      arches: targets.map((target) => target.arch),
      directory,
    });
  const subjects = [...required].sort();
  if (verifyAttestation) {
    if (!names.includes(PROVENANCE_BUNDLE))
      throw new Error('The public Sigstore provenance bundle is missing.');
    for (const asset of subjects)
      await verify(
        attestationArguments(asset, {
          directory,
          repository,
          sourceRef: sourceRef || 'refs/tags/v' + manifest.version,
          sourceDigest:
            sourceDigest || (sourceRef?.startsWith('refs/heads/') ? undefined : manifest.sourceRef),
        }),
      );
  }
  return {
    version: manifest.version,
    repository: identity,
    subjects,
    attestationVerified: verifyAttestation,
  };
}

async function main() {
  const args = process.argv.slice(2);
  const value = (name) => {
    const index = args.indexOf(name);
    return index < 0 ? undefined : args[index + 1];
  };
  const repository = value('--repo');
  if (!repository) throw new Error('Specify the expected repository with --repo owner/name.');
  console.log(
    JSON.stringify(
      await verifyReleaseAssets({
        directory: value('--directory'),
        repository,
        verifyAttestation: args.includes('--attestation'),
        sourceRef: value('--source-ref'),
        sourceDigest: value('--source-digest'),
      }),
    ),
  );
}
if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href)
  main().catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
