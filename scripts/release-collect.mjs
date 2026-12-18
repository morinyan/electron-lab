import { cp, mkdir, readFile, readdir, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { dump } from 'js-yaml';
import {
  RELEASE_TARGETS,
  installerNames,
  metadataName,
  readProject,
  shaFile,
} from './release-policy.mjs';
import { validateMetadata } from './verify-release.mjs';

async function releaseChanges(root, version) {
  let changelog;
  try {
    changelog = await readFile(path.join(root, 'CHANGELOG.md'), 'utf8');
  } catch (error) {
    if (error.code === 'ENOENT') return [];
    throw error;
  }
  const versionHeading = new RegExp(
    '^##[ \t]+(?:\\[v?' +
      version.replaceAll('.', '\\.') +
      '\\]|v?' +
      version.replaceAll('.', '\\.') +
      ')(?:[ \t]|$)',
  );
  const sections = [];
  let current, fence;
  for (const line of changelog.replace(/\r\n/g, '\n').split('\n')) {
    const marker = line.match(/^ {0,3}(`{3,}|~{3,})/);
    if (marker && (!fence || (marker[1][0] === fence[0] && marker[1].length >= fence.length))) {
      fence = fence ? undefined : marker[1];
      if (current) current.push(line);
      continue;
    }
    if (!fence && /^##[ \t]+/.test(line)) {
      current = versionHeading.test(line) ? [] : undefined;
      if (current) sections.push(current);
      continue;
    }
    if (current) current.push(line);
  }
  if (sections.length !== 1 || !sections[0].join('\n').trim())
    throw new Error(
      'CHANGELOG.md must contain exactly one nonempty release section for ' + version + '.',
    );
  return sections[0].join('\n').trim().split('\n');
}

export function mergeMetadata(infos, version) {
  if (!infos.length || infos.some((info) => info.version !== version))
    throw new Error('Cannot merge update metadata from different versions.');
  const unique = new Map();
  for (const info of infos)
    for (const file of info.files) {
      const previous = unique.get(file.url);
      if (previous && JSON.stringify(previous) !== JSON.stringify(file))
        throw new Error('Conflicting metadata for ' + file.url);
      unique.set(file.url, file);
    }
  const files = [...unique.values()].sort((a, b) => {
    const zip = Number(!a.url.endsWith('.zip')) - Number(!b.url.endsWith('.zip'));
    return (
      zip ||
      Number(a.url.includes('-arm64.')) - Number(b.url.includes('-arm64.')) ||
      a.url.localeCompare(b.url)
    );
  });
  const dates = infos
    .map((info) => info.releaseDate)
    .filter((date) => typeof date === 'string' && Number.isFinite(Date.parse(date)))
    .sort();
  return {
    version,
    files,
    path: files[0].url,
    sha512: files[0].sha512,
    ...(dates.length ? { releaseDate: dates.at(-1) } : {}),
  };
}
export async function collectRelease({
  root = process.cwd(),
  directory,
  output,
  targets = RELEASE_TARGETS,
  sourceRef,
} = {}) {
  if (sourceRef !== undefined && !/^[a-f0-9]{40}$/.test(sourceRef))
    throw new Error('Release source ref must be a full commit SHA.');
  const project = await readProject(root),
    destination = path.resolve(output);
  const changes = await releaseChanges(root, project.version);
  if (
    destination === path.parse(destination).root ||
    destination === path.resolve(root) ||
    destination === path.resolve(directory)
  )
    throw new Error('Use a separate generated release output directory.');
  await mkdir(destination, { recursive: true });
  if ((await readdir(destination)).length)
    throw new Error('Release output directory must start empty.');
  const folders = (await readdir(directory, { withFileTypes: true })).filter((item) =>
    item.isDirectory(),
  );
  const manifests = [];
  for (const folder of folders) {
    const parent = path.join(directory, folder.name);
    let manifest;
    try {
      manifest = JSON.parse(await readFile(path.join(parent, 'release-manifest.json'), 'utf8'));
    } catch {
      throw new Error('Invalid staged release manifest: ' + folder.name);
    }
    if (
      manifest.schemaVersion !== 1 ||
      manifest.version !== project.version ||
      manifest.repository?.owner !== project.repository.owner ||
      manifest.repository?.repo !== project.repository.repo ||
      !Array.isArray(manifest.files)
    )
      throw new Error('Staged release does not match the checked-out repository/version.');
    const target = targets.find(
      (item) => item.platform === manifest.platform && item.arch === manifest.arch,
    );
    if (
      !target ||
      manifests.some(
        (item) => item.manifest.platform === target.platform && item.manifest.arch === target.arch,
      )
    )
      throw new Error('Unexpected or duplicate release target.');
    if (
      !['unsigned', 'mac-signed'].includes(manifest.signingMode) ||
      (target.platform !== 'mac' && manifest.signingMode !== 'unsigned')
    )
      throw new Error('Invalid staged signing mode for this platform.');
    if (
      target.platform === 'mac' &&
      manifests.some(
        (item) =>
          item.manifest.platform === 'mac' && item.manifest.signingMode !== manifest.signingMode,
      )
    )
      throw new Error('Both macOS architectures must use the same signing mode.');
    const installers = installerNames(project.version, target.platform, target.arch);
    const allowedFiles = new Set([
      ...installers,
      ...installers.map((name) => name + '.blockmap'),
      metadataName(target.platform, target.arch),
    ]);
    if (
      manifest.files.length > allowedFiles.size ||
      installers.some((name) => !manifest.files.some((file) => file.name === name))
    )
      throw new Error('Staged release is missing a requested installer.');
    const stagedNames = new Set();
    for (const file of manifest.files) {
      if (
        typeof file.name !== 'string' ||
        path.basename(file.name) !== file.name ||
        file.name.includes('..') ||
        !allowedFiles.has(file.name) ||
        stagedNames.has(file.name)
      )
        throw new Error('Invalid staged file name.');
      stagedNames.add(file.name);
      const filename = path.join(parent, file.name),
        facts = await stat(filename);
      if (!facts.isFile() || facts.size !== file.bytes || (await shaFile(filename)) !== file.sha256)
        throw new Error('Staged artifact failed SHA256 verification: ' + file.name);
    }
    const metadataFile = metadataName(target.platform, target.arch);
    if (!manifest.files.some((file) => file.name === metadataFile))
      throw new Error('Staged metadata is missing.');
    const metadata = await validateMetadata(
      await readFile(path.join(parent, metadataFile), 'utf8'),
      { version: project.version, platform: target.platform, arch: target.arch, directory: parent },
    );
    manifests.push({ parent, manifest, metadata });
  }
  if (manifests.length !== targets.length)
    throw new Error('Every requested platform/architecture must finish before creating a release.');
  const groups = new Map(),
    outputNames = new Set();
  for (const item of manifests) {
    const metadataFile = metadataName(item.manifest.platform, item.manifest.arch);
    const group = groups.get(metadataFile) || [];
    group.push(item.metadata);
    groups.set(metadataFile, group);
    for (const file of item.manifest.files) {
      if (file.name === metadataFile) continue;
      if (outputNames.has(file.name))
        throw new Error('Release artifact name collides: ' + file.name);
      outputNames.add(file.name);
      await cp(path.join(item.parent, file.name), path.join(destination, file.name), {
        errorOnExist: true,
      });
    }
  }
  for (const [name, infos] of groups) {
    await writeFile(
      path.join(destination, name),
      dump(mergeMetadata(infos, project.version), { lineWidth: -1, noRefs: true }),
    );
    outputNames.add(name);
  }
  const manifest = {
    schemaVersion: 1,
    version: project.version,
    repository: project.repository,
    ...(sourceRef ? { sourceRef } : {}),
    targets: manifests.map((item) => ({
      platform: item.manifest.platform,
      arch: item.manifest.arch,
      signingMode: item.manifest.signingMode,
      files: item.manifest.files
        .filter((file) => !file.name.endsWith('.yml'))
        .map((file) => file.name),
    })),
  };
  await writeFile(
    path.join(destination, 'release-manifest.json'),
    JSON.stringify(manifest, null, 2) + String.fromCharCode(10),
  );
  outputNames.add('release-manifest.json');
  const repositoryUrl =
    'https://github.com/' + project.repository.owner + '/' + project.repository.repo;
  const tag = 'v' + project.version;
  const sourceUrl = repositoryUrl + '/tree/' + tag;
  const documentUrl = (filename) => repositoryUrl + '/blob/' + tag + '/' + filename;
  const platformNames = { mac: 'macOS', win: 'Windows', linux: 'Linux' };
  const lines = [
    '# Electron Lab v' + project.version,
    '',
    '通过 Electron 能力、技术融合与业务场景学习桌面客户端开发。',
    'A desktop classroom for learning through Electron capabilities, technology integrations and product scenarios.',
    '',
    '**源码 / Source:** [' +
      tag +
      '](' +
      sourceUrl +
      ')' +
      (sourceRef ? ' · [' + sourceRef + '](' + repositoryUrl + '/commit/' + sourceRef + ')' : ''),
    '',
    ...(changes.length ? ['## 本版更新 / What changed', '', ...changes, ''] : []),
    '## 学习与使用 / Learning and usage',
    '',
    '- [完整中文 README](' +
      documentUrl('README.md') +
      ') · [English README](' +
      documentUrl('README.en.md') +
      ')',
    '- [Electron 能力矩阵](' +
      documentUrl('docs/CAPABILITIES.md') +
      ') · [技术融合教学](' +
      documentUrl('docs/HYBRID_TECHNOLOGIES.md') +
      ') · [业务场景、三张表与代表实战](' +
      documentUrl('docs/BUSINESS_SCENARIOS.md') +
      ') · [中美企业桌面产品研究](' +
      documentUrl('docs/DESKTOP_PRODUCTS.md') +
      ')',
    '- [发行与更新指南](' +
      documentUrl('docs/GITHUB_RELEASES.md') +
      ') · [变更记录](' +
      documentUrl('CHANGELOG.md') +
      ')',
    '',
    '## 安装包 / Installers',
    '',
    '| 系统 / Platform | 架构 / Architecture | 安装文件 / Files |',
    '| --- | --- | --- |',
    ...manifest.targets.map(
      (target) =>
        '| ' +
        platformNames[target.platform] +
        ' | ' +
        target.arch +
        ' | ' +
        target.files
          .filter((name) => !name.endsWith('.blockmap'))
          .map(
            (name) =>
              '[' + name + '](' + repositoryUrl + '/releases/download/' + tag + '/' + name + ')',
          )
          .join('<br>') +
        ' |',
    ),
    '',
    '## 安装、签名与升级 / Installation, signing and updates',
    '',
    '- 从安装包列表选择与系统及处理器匹配的文件；GitHub 自动生成的 Source code 压缩包是源码。升级后检查关于页面中的真实版本和原有本地数据。',
    '- macOS 默认 ad hoc 包检查 GitHub 新版本后，打开 Release 下载同架构 DMG / ZIP；完全退出应用，将新版 .app 替换到原位置，再启动。',
    '- Windows NSIS 与真实 Linux AppImage 分别确认下载、等待校验，再确认安装并重启。DEB 使用下载后安装或系统包管理器升级。',
    '- 升级前导出本地工作区备份。报价、编辑历史、书签、日程和本机消息使用独立 business.json；笔记、任务和学习进度继续使用 workspace.json。',
    '',
    '- Stable GitHub releases include a free GitHub OIDC / Sigstore build-provenance signature covering installers, update metadata, release notes, manifests and checksums. Download provenance.sigstore.json and verify the repository, package.yml workflow, source tag and file digest with gh attestation verify. This does not replace operating-system code-signing certificates.',
    manifest.targets.some(
      (target) => target.platform === 'mac' && target.signingMode === 'mac-signed',
    )
      ? '- Both macOS architectures passed Developer ID signature and stapled notarization checks. In-app updates require an existing signed installation with the same identity.'
      : '- macOS builds use an ad hoc signature without Apple notarization: Gatekeeper may require explicit approval. They check GitHub Releases and use manual replacement; they do not silently install unsigned updates.',
    '- Windows builds use a per-user NSIS installer without a signing certificate. SmartScreen or organization policy may block them.',
    '- Linux AppImage supports in-app updates; deb packages use manual/package-manager upgrades.',
    '- Read the [free provenance-signing guide](' +
      documentUrl('docs/FREE_SIGNING.md') +
      ') and [platform installation guide](' +
      documentUrl('docs/SIGNING.md') +
      '). Verify provenance.sigstore.json and SHA256SUMS.txt.',
    '',
    'Installers and update metadata are included for all ' +
      manifest.targets.length +
      ' requested platform/architecture targets. Review the checksums, provenance bundle and platform installation guidance before use.',
  ];
  await writeFile(
    path.join(destination, 'RELEASE_NOTES.md'),
    lines.join(String.fromCharCode(10)) + String.fromCharCode(10),
  );
  outputNames.add('RELEASE_NOTES.md');
  const checksums = [];
  for (const name of [...outputNames].sort())
    checksums.push((await shaFile(path.join(destination, name))) + '  ' + name);
  await writeFile(
    path.join(destination, 'SHA256SUMS.txt'),
    checksums.join(String.fromCharCode(10)) + String.fromCharCode(10),
  );
  return manifest;
}
async function main() {
  const args = process.argv.slice(2),
    value = (name) => {
      const i = args.indexOf(name);
      return i < 0 ? undefined : args[i + 1];
    };
  const result = await collectRelease({
    directory: value('--directory') || 'release-artifacts',
    output: value('--output') || 'release-assets',
    sourceRef: value('--source-ref'),
  });
  console.log(JSON.stringify(result));
}
if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href)
  main().catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
