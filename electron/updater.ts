import { app, BrowserWindow, dialog, net, shell } from 'electron';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import {
  AppImageUpdater,
  autoUpdater,
  type CancellationToken,
  type UpdateInfo,
} from 'electron-updater';
import type { ServiceContext } from '../shared/contracts';
import {
  DEFAULT_RELEASE_POLICY,
  UpdateController,
  UpdateFailure,
  parseGitHubRelease,
  readReleasePolicy,
  releaseTagUrl,
  type ReleaseIdentity,
  type ReleaseMetadata,
  type ReleasePolicy,
  type UpdateDriver,
  type UpdateSource,
  type UpdateState,
} from './update-policy';
export type { UpdateState } from './update-policy';

function safeDiagnostic(value: unknown): string {
  return String(value instanceof Error ? value.message : value)
    .replace(/https?:\/\/[^\s]+/g, (raw) => {
      try {
        const url = new URL(raw);
        url.username = '';
        url.password = '';
        url.search = '';
        url.hash = '';
        return url.toString();
      } catch {
        return '[URL]';
      }
    })
    .slice(0, 4_000);
}
async function buildPolicy(): Promise<ReleasePolicy> {
  if (!app.isPackaged) return { ...DEFAULT_RELEASE_POLICY };
  try {
    const filename = path.join(process.resourcesPath, 'release-policy.json');
    const raw = await fs.readFile(filename, 'utf8');
    if (Buffer.byteLength(raw) > 4096) return { ...DEFAULT_RELEASE_POLICY };
    return readReleasePolicy(JSON.parse(raw));
  } catch {
    return { ...DEFAULT_RELEASE_POLICY };
  }
}
async function githubLatest(
  identity: ReleaseIdentity,
  controller: AbortController,
): Promise<ReleaseMetadata | null> {
  const timer = setTimeout(() => controller.abort(), 20_000);
  try {
    const response = await net.fetch(
      'https://api.github.com/repos/' + identity.owner + '/' + identity.repo + '/releases/latest',
      {
        headers: {
          Accept: 'application/vnd.github+json',
          'X-GitHub-Api-Version': '2022-11-28',
          'User-Agent': 'Electron-Lab/' + app.getVersion(),
        },
        signal: controller.signal,
      },
    );
    if (response.status === 404) return null;
    if (response.status === 403 || response.status === 429)
      throw new UpdateFailure(
        'GitHub API 请求受限，请稍后重试，或直接打开 Release 页面。',
        'GITHUB_RATE_LIMIT',
      );
    if (!response.ok)
      throw new UpdateFailure(
        'GitHub Release 请求失败，HTTP ' + response.status + '。',
        'GITHUB_HTTP_ERROR',
      );
    const reader = response.body?.getReader();
    if (!reader) throw new UpdateFailure('GitHub Release 响应没有正文。', 'INVALID_RELEASE');
    const chunks: Uint8Array[] = [];
    let bytes = 0;
    while (true) {
      const chunk = await reader.read();
      if (chunk.done) break;
      bytes += chunk.value.byteLength;
      if (bytes > 1_000_000) {
        await reader.cancel();
        throw new UpdateFailure('Release 元数据超过 1 MB 限制。', 'RELEASE_TOO_LARGE');
      }
      chunks.push(chunk.value);
    }
    let raw: unknown;
    try {
      raw = JSON.parse(Buffer.concat(chunks).toString('utf8'));
    } catch {
      throw new UpdateFailure('GitHub 返回的不是有效 Release JSON。', 'INVALID_RELEASE');
    }
    return parseGitHubRelease(raw, identity, process.platform, process.arch);
  } finally {
    clearTimeout(timer);
  }
}
function releaseNotes(info: UpdateInfo): string | undefined {
  if (typeof info.releaseNotes === 'string') return info.releaseNotes.slice(0, 20_000);
  if (Array.isArray(info.releaseNotes))
    return info.releaseNotes
      .map((note) => note.version + ': ' + note.note)
      .join(String.fromCharCode(10))
      .slice(0, 20_000);
  return undefined;
}
/** The updater is never given a GitHub token; CI credentials stay in GitHub Actions. */
export function registerUpdater(ctx: ServiceContext): void {
  autoUpdater.autoDownload = false;
  autoUpdater.autoInstallOnAppQuit = false;
  autoUpdater.allowPrerelease = false;
  autoUpdater.allowDowngrade = false;
  // Keep the updater's native checksum and publisher/signature verification unchanged.
  autoUpdater.logger = {
    info: (...args: unknown[]) => ctx.log('info', 'updater', args.map(safeDiagnostic)),
    warn: (...args: unknown[]) => ctx.log('warn', 'updater', args.map(safeDiagnostic)),
    error: (...args: unknown[]) => ctx.log('error', 'updater', args.map(safeDiagnostic)),
    debug: (...args: unknown[]) => ctx.log('info', 'updater:debug', args.map(safeDiagnostic)),
  };
  const onError = (error: Error) =>
    ctx.log('warn', 'electron-updater 请求失败', safeDiagnostic(error));
  autoUpdater.on('error', onError);
  let downloadToken: CancellationToken | undefined;
  const metadataRequests = new Set<AbortController>();
  let latestRequester: BrowserWindow | null = null;
  let stopping = false;
  const driver: UpdateDriver = {
    async check(source: UpdateSource) {
      autoUpdater.setFeedURL(
        source.kind === 'github'
          ? {
              provider: 'github',
              owner: source.identity.owner,
              repo: source.identity.repo,
              private: false,
            }
          : { provider: 'generic', url: source.url },
      );
      const result = await autoUpdater.checkForUpdates();
      if (!result) return null;
      downloadToken = result.cancellationToken;
      const info = result.updateInfo;
      const tag = (info as UpdateInfo & { tag?: unknown }).tag;
      return {
        version: info.version,
        notes: releaseNotes(info),
        releaseUrl:
          source.kind === 'github'
            ? releaseTagUrl(source.identity, typeof tag === 'string' ? tag : 'v' + info.version)
            : undefined,
      };
    },
    async download(onProgress) {
      autoUpdater.on('download-progress', onProgress);
      try {
        await autoUpdater.downloadUpdate(downloadToken);
      } finally {
        autoUpdater.removeListener('download-progress', onProgress);
      }
    },
    install() {
      ctx.log('info', '用户确认安装 GitHub / 自定义源的真实更新');
      autoUpdater.quitAndInstall(false, true);
    },
    cancel() {
      downloadToken?.cancel();
      for (const request of metadataRequests) request.abort();
    },
  };
  const ready = buildPolicy().then((policy) => {
    const controller = new UpdateController({
      runtime: {
        packaged: app.isPackaged,
        platform: process.platform,
        arch: process.arch,
        currentVersion: app.getVersion(),
        appImage:
          process.platform === 'linux' && autoUpdater instanceof AppImageUpdater
            ? process.env.APPIMAGE
            : undefined,
        releasePolicy: policy,
      },
      getFeed: () => ctx.getWorkspace().settings.updateFeed,
      driver,
      async readGitHubRelease(identity) {
        const request = new AbortController();
        metadataRequests.add(request);
        try {
          return await githubLatest(identity, request);
        } finally {
          metadataRequests.delete(request);
        }
      },
      publish: (state: UpdateState) => {
        ctx.emit('update:state', state);
        ctx.log(state.status === 'error' ? 'warn' : 'info', '更新状态', {
          mode: state.mode,
          source: state.source,
          installMode: state.installMode,
          status: state.status,
          version: state.version,
          message: safeDiagnostic(state.message),
        });
      },
      async confirm(kind, version) {
        const options: Electron.MessageBoxOptions = {
          type: kind === 'install' ? 'warning' : 'question',
          title: kind === 'install' ? '安装并重启' : '下载应用更新',
          message:
            kind === 'install'
              ? '安装 Electron Lab ' + version + ' 并重启？'
              : '下载 Electron Lab ' + version + '？',
          detail:
            kind === 'install'
              ? '所有窗口将关闭。请确保笔记已保存；取消后当前版本继续可用。'
              : '安装包将由 electron-updater 下载并校验。下载完成后仍需单独确认安装。',
          buttons: ['取消', kind === 'install' ? '安装并重启' : '下载'],
          cancelId: 0,
          defaultId: 0,
        };
        const parent =
          latestRequester && !latestRequester.isDestroyed() ? latestRequester : ctx.getMainWindow();
        const result = parent
          ? await dialog.showMessageBox(parent, options)
          : await dialog.showMessageBox(options);
        return result.response === 1;
      },
      openExternal: (url) => shell.openExternal(url),
    });
    if (stopping) controller.dispose();
    else controller.scheduleAutomaticCheck(() => ctx.getWorkspace().settings.autoCheckUpdates);
    return controller;
  });
  const register = (
    action: string,
    handler: (
      controller: UpdateController,
      payload: Record<string, unknown>,
    ) => unknown | Promise<unknown>,
  ) => {
    ctx.register(action, async (payload, event) => {
      if (action === 'update.download' || action === 'update.install')
        latestRequester = BrowserWindow.fromWebContents(event.sender);
      const controller = await ready;
      return handler(controller, payload);
    });
  };
  register('update.status', (controller) => controller.status());
  register('update.check', (controller) => controller.check());
  register('update.download', (controller) => controller.download());
  register('update.install', (controller) => controller.install());
  register('update.openRelease', (controller) => controller.openRelease());
  register('update.simulate', (controller, payload) =>
    controller.simulate(typeof payload.scenario === 'string' ? payload.scenario : 'available'),
  );
  app.once('before-quit', () => {
    stopping = true;
    void ready.then((controller) => controller.dispose());
  });
  app.once('will-quit', () => {
    autoUpdater.removeListener('error', onError);
  });
}
