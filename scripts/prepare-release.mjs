import { mkdir, writeFile, appendFile } from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { assertReleaseTag, readProject, signingPolicy } from './release-policy.mjs';
export async function prepareRelease({
  root = process.cwd(),
  tag,
  platform,
  signingMode = 'unsigned',
  validateOnly = false,
  sourceOnly = false,
  sourceRef,
  env = process.env,
} = {}) {
  const project = await readProject(root);
  if (sourceOnly && tag !== undefined)
    throw new Error('Source preview builds do not accept a release tag.');
  if (sourceRef !== undefined && !/^[a-f0-9]{40}$/.test(sourceRef))
    throw new Error('Build source ref must be a full commit SHA.');
  if (tag !== undefined) assertReleaseTag(tag, project.version);
  const policy =
    validateOnly || sourceOnly ? { macSigned: false } : signingPolicy(signingMode, env, platform);
  const marker = {
    schemaVersion: 1,
    ...project.repository,
    macSigned: policy.macSigned,
    channel: 'stable',
  };
  if (!validateOnly && !sourceOnly) {
    await mkdir(path.join(root, 'build'), { recursive: true });
    await writeFile(
      path.join(root, 'build/release-policy.json'),
      JSON.stringify(marker, null, 2) + String.fromCharCode(10),
    );
  }
  return {
    ...project,
    tag: 'v' + project.version,
    marker,
    ...(sourceRef ? { ref: sourceRef } : {}),
  };
}
async function main() {
  const args = process.argv.slice(2);
  const value = (name) => {
    const index = args.indexOf(name);
    return index < 0 ? undefined : args[index + 1];
  };
  const result = await prepareRelease({
    tag: value('--tag'),
    platform: value('--platform'),
    signingMode: value('--signing-mode') || 'unsigned',
    validateOnly: args.includes('--validate-only'),
    sourceOnly: args.includes('--source-only'),
    sourceRef: value('--source-ref'),
  });
  if (args.includes('--github-output') && process.env.GITHUB_OUTPUT) {
    await appendFile(
      process.env.GITHUB_OUTPUT,
      [
        'tag=' + result.tag,
        'version=' + result.version,
        ...(result.ref ? ['ref=' + result.ref] : []),
        '',
      ].join(String.fromCharCode(10)),
    );
  }
  console.log(
    JSON.stringify({
      version: result.version,
      tag: result.tag,
      repository: result.repository,
      macSigned: result.marker.macSigned,
    }),
  );
}
if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href)
  main().catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
