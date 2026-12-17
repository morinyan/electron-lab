import path from 'node:path';
import semver from 'semver';
import { isAllowedUpdateFeed } from './security';

export interface ReleaseIdentity {
  owner: string;
  repo: string;
}
export interface ReleasePolicy extends ReleaseIdentity {
  schemaVersion: 1;
  channel: 'stable';
  macSigned: boolean;
}
export const DEFAULT_RELEASE_POLICY: ReleasePolicy = {
  schemaVersion: 1,
  owner: 'morinyan',
  repo: 'electron-lab',
  channel: 'stable',
  macSigned: false,
};
export function validReleaseIdentity(value: unknown): value is ReleaseIdentity {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const candidate = value as Partial<ReleaseIdentity>;
  return (
    typeof candidate.owner === 'string' &&
    /^[A-Za-z0-9][A-Za-z0-9-]{0,38}$/.test(candidate.owner) &&
    typeof candidate.repo === 'string' &&
    /^[A-Za-z0-9][A-Za-z0-9_.-]{0,99}$/.test(candidate.repo)
  );
}
/** Invalid or absent build metadata must never turn an ad hoc macOS build into an automatic installer. */
export function readReleasePolicy(raw: unknown): ReleasePolicy {
  if (!validReleaseIdentity(raw)) return { ...DEFAULT_RELEASE_POLICY };
  const value = raw as Partial<ReleasePolicy>;
  if (
    value.schemaVersion !== 1 ||
    value.channel !== 'stable' ||
    typeof value.macSigned !== 'boolean'
  )
    return { ...DEFAULT_RELEASE_POLICY };
  return {
    schemaVersion: 1,
    channel: 'stable',
    owner: value.owner!,
    repo: value.repo!,
    macSigned: value.macSigned,
  };
}
export function releasesUrl(identity: ReleaseIdentity): string {
  if (!validReleaseIdentity(identity)) throw new Error('GitHub Release 仓库标识无效。');
  return 'https://github.com/' + identity.owner + '/' + identity.repo + '/releases';
}
export function releaseTagUrl(identity: ReleaseIdentity, tag: string): string {
  if (!/^v?[0-9]+[.][0-9]+[.][0-9]+$/.test(tag) || !semver.valid(tag))
    throw new Error('仅接受稳定语义版本的 Release 标签。');
  return releasesUrl(identity) + '/tag/' + encodeURIComponent(tag);
}
function sameGitHubUrl(raw: unknown, expected: string): boolean {
  if (typeof raw !== 'string') return false;
  try {
    const actual = new URL(raw),
      target = new URL(expected);
    if (
      actual.protocol !== 'https:' ||
      actual.hostname !== 'github.com' ||
      actual.port ||
      actual.username ||
      actual.password ||
      actual.search ||
      actual.hash
    )
      return false;
    const actualParts = actual.pathname.split('/'),
      targetParts = target.pathname.split('/');
    if (actualParts.length !== targetParts.length) return false;
    return actualParts.every((part, index) =>
      index === 1 || index === 2
        ? part.toLowerCase() === targetParts[index].toLowerCase()
        : part === targetParts[index],
    );
  } catch {
    return false;
  }
}
export function normalizeUpdateSource(feed: string, identity: ReleaseIdentity): UpdateSource {
  if (!feed.trim())
    return { kind: 'github', identity, key: 'github:' + identity.owner + '/' + identity.repo };
  const raw = feed.trim();
  if (!isAllowedUpdateFeed(raw)) throw new Error('更新源必须是无凭据的 HTTPS 或本机 HTTP。');
  const url = new URL(raw);
  if (url.search)
    throw new Error('更新源不能包含查询参数或访问令牌；公开 GitHub Releases 不需要客户端凭据。');
  return { kind: 'custom', url: url.toString(), key: 'custom:' + url.toString() };
}
export type UpdateSource =
  | { kind: 'github'; identity: ReleaseIdentity; key: string }
  | { kind: 'custom'; url: string; key: string };
export interface UpdateRuntime {
  packaged: boolean;
  platform: string;
  arch: string;
  currentVersion: string;
  appImage?: string;
  releasePolicy: ReleasePolicy;
}
export type InstallMode = 'automatic' | 'manual' | 'unavailable';
export function installModeFor(runtime: UpdateRuntime): InstallMode {
  if (!runtime.packaged) return 'unavailable';
  if (runtime.platform === 'darwin')
    return runtime.releasePolicy.macSigned ? 'automatic' : 'manual';
  if (runtime.platform === 'win32') return 'automatic';
  if (runtime.platform === 'linux')
    return runtime.appImage &&
      path.isAbsolute(runtime.appImage) &&
      !runtime.appImage.includes(String.fromCharCode(0))
      ? 'automatic'
      : 'manual';
  return 'unavailable';
}
export function installModeMessage(runtime: UpdateRuntime): string {
  const mode = installModeFor(runtime);
  if (mode === 'unavailable')
    return '开发模式可演示更新状态；请安装 GitHub Release 中的客户端后检查真实更新。';
  if (runtime.platform === 'darwin' && mode === 'manual')
    return '当前 macOS 教学包使用 ad hoc 签名：可检查 GitHub 新版本，请从 Release 下载并手动替换应用。无需 Apple 开发者账号，Gatekeeper 仍可能要求用户批准；自动安装需要 Developer ID 签名发布。';
  if (runtime.platform === 'linux' && mode === 'manual')
    return '当前不是从 AppImage 启动。请在 Release 下载新包，或通过系统包管理器更新 DEB；本应用不自动替换 DEB 安装。';
  if (runtime.platform === 'win32')
    return 'NSIS 安装版支持更新下载与确认安装。未签名包可能受到 SmartScreen、Smart App Control 或组织策略限制；签名包仍使用内置发布者校验。';
  if (runtime.platform === 'darwin')
    return '这是声明了签名发布策略的 macOS 包；更新由 electron-updater / Squirrel.Mac 校验，下载与安装分别需要确认。';
  return 'AppImage 更新将下载校验新文件，确认安装后替换当前 AppImage。';
}
export interface ReleaseAsset {
  name: string;
  url: string;
  bytes: number;
}
export interface ReleaseMetadata {
  version: string;
  releaseUrl?: string;
  notes?: string;
  assets?: ReleaseAsset[];
}
export class UpdateFailure extends Error {
  constructor(
    message: string,
    readonly code: string,
  ) {
    super(message);
    this.name = 'UpdateFailure';
  }
}
export function parseGitHubRelease(
  raw: unknown,
  identity: ReleaseIdentity,
  platform: string,
  arch: string,
): ReleaseMetadata {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw))
    throw new UpdateFailure('GitHub Release 元数据不是有效对象。', 'INVALID_RELEASE');
  const release = raw as Record<string, unknown>;
  if (
    release.draft !== false ||
    release.prerelease !== false ||
    typeof release.tag_name !== 'string'
  )
    throw new UpdateFailure(
      '默认更新通道只接受已发布的稳定 Release；Draft 和 Pre-release 不可更新。',
      'UNPUBLISHED_RELEASE',
    );
  const version = semver.valid(release.tag_name);
  if (!version || semver.prerelease(version))
    throw new UpdateFailure('Release 标签不是稳定语义版本。', 'INVALID_VERSION');
  const tag = release.tag_name;
  const expectedUrl = releaseTagUrl(identity, tag);
  if (!sameGitHubUrl(release.html_url, expectedUrl))
    throw new UpdateFailure('Release 地址与当前仓库不匹配。', 'INVALID_RELEASE_URL');
  const allowedExtensions =
    platform === 'darwin'
      ? ['.dmg', '.zip']
      : platform === 'win32'
        ? ['.exe']
        : ['.AppImage', '.deb'];
  const assets = (Array.isArray(release.assets) ? release.assets : [])
    .slice(0, 100)
    .flatMap((rawAsset): ReleaseAsset[] => {
      if (!rawAsset || typeof rawAsset !== 'object') return [];
      const asset = rawAsset as Record<string, unknown>;
      if (
        typeof asset.name !== 'string' ||
        asset.name.length > 240 ||
        asset.name.includes('/') ||
        asset.name.includes('\\') ||
        typeof asset.browser_download_url !== 'string' ||
        typeof asset.size !== 'number' ||
        asset.size <= 0 ||
        !Number.isSafeInteger(asset.size)
      )
        return [];
      const name = asset.name;
      if (!allowedExtensions.some((ext) => name.endsWith(ext)) || !name.includes(arch)) return [];
      const expected =
        releasesUrl(identity) +
        '/download/' +
        encodeURIComponent(tag) +
        '/' +
        encodeURIComponent(name);
      if (!sameGitHubUrl(asset.browser_download_url, expected)) return [];
      return [{ name, url: expected, bytes: asset.size }];
    });
  return {
    version,
    releaseUrl: expectedUrl,
    notes: typeof release.body === 'string' ? release.body.slice(0, 20_000) : undefined,
    assets,
  };
}
export interface DownloadProgress {
  percent: number;
  transferred: number;
  total: number;
  bytesPerSecond: number;
}
export interface UpdateState {
  mode: 'real' | 'simulation' | 'unconfigured';
  status:
    | 'idle'
    | 'checking'
    | 'available'
    | 'not-available'
    | 'downloading'
    | 'downloaded'
    | 'error'
    | 'unsupported';
  source: 'github' | 'custom';
  installMode: InstallMode;
  channel: 'stable';
  currentVersion: string;
  version?: string;
  message: string;
  feed?: string;
  releaseUrl?: string;
  releaseNotes?: string;
  assets?: ReleaseAsset[];
  checkedAt?: string;
  error?: string;
  errorCode?: string;
  progress?: DownloadProgress;
  canDownload: boolean;
  canInstall: boolean;
  canceled?: boolean;
  installing?: boolean;
}
export interface UpdateDriver {
  check(source: UpdateSource): Promise<ReleaseMetadata | null>;
  download(onProgress: (progress: DownloadProgress) => void): Promise<void>;
  install(): void | Promise<void>;
  cancel(): void;
}
export interface UpdateDependencies {
  runtime: UpdateRuntime;
  getFeed(): string;
  driver: UpdateDriver;
  readGitHubRelease(identity: ReleaseIdentity): Promise<ReleaseMetadata | null>;
  confirm(kind: 'download' | 'install', version: string): Promise<boolean>;
  publish(state: UpdateState): void;
  openExternal(url: string): Promise<void>;
  now?(): string;
  schedule?(callback: () => void, delay: number): unknown;
  unschedule?(handle: unknown): void;
}
/** Owns real/simulated operations and the source snapshot to which a downloaded package belongs. */
export class UpdateController {
  private state: UpdateState;
  private active: 'check' | 'download' | 'install' | 'simulation' | null = null;
  private checkedSource = '';
  private downloadedSource = '';
  private generation = 0;
  private disposed = false;
  private timers = new Set<unknown>();
  private visibleSourceKey = '';
  constructor(private readonly dependencies: UpdateDependencies) {
    this.state = this.baseState();
  }
  private source(): UpdateSource {
    return normalizeUpdateSource(
      this.dependencies.getFeed(),
      this.dependencies.runtime.releasePolicy,
    );
  }
  private baseState(): UpdateState {
    let source: UpdateSource;
    try {
      source = this.source();
      this.visibleSourceKey = source.key;
    } catch {
      return {
        mode: 'real',
        status: 'error',
        source: 'custom',
        installMode: 'unavailable',
        channel: 'stable',
        currentVersion: this.dependencies.runtime.currentVersion,
        message:
          '自定义更新源无效。请清空地址恢复公开 GitHub Releases，或填写无凭据的 HTTPS 地址。',
        errorCode: 'INVALID_UPDATE_SOURCE',
        canDownload: false,
        canInstall: false,
      };
    }
    return {
      mode: 'real',
      status: 'idle',
      source: source.kind,
      channel: 'stable',
      installMode: installModeFor(this.dependencies.runtime),
      currentVersion: this.dependencies.runtime.currentVersion,
      message:
        (source.kind === 'github'
          ? '默认从公开 GitHub Releases 检查稳定版本，无需客户端 GitHub Token。'
          : '使用已配置的自定义更新源。') +
        ' ' +
        installModeMessage(this.dependencies.runtime),
      feed: source.kind === 'custom' ? source.url : undefined,
      releaseUrl: source.kind === 'github' ? releasesUrl(source.identity) : undefined,
      canDownload: false,
      canInstall: false,
    };
  }
  getState(): UpdateState {
    return structuredClone(this.state);
  }
  /** Reconcile persisted settings before presenting a status or an install button. */
  status(): UpdateState {
    if (this.disposed) return this.getState();
    let key: string;
    try {
      key = this.source().key;
    } catch {
      this.generation++;
      this.clearTimers();
      this.dependencies.driver.cancel();
      this.checkedSource = '';
      this.downloadedSource = '';
      this.state = this.baseState();
      return this.publish({});
    }
    if (key !== this.visibleSourceKey) {
      this.generation++;
      this.clearTimers();
      this.dependencies.driver.cancel();
      if (this.active === 'simulation') this.active = null;
      return this.changedSource();
    }
    return this.getState();
  }
  private publish(patch: Partial<UpdateState>): UpdateState {
    if (this.disposed) return this.getState();
    this.state = { ...this.state, ...patch };
    this.state.canDownload =
      this.state.mode === 'real' &&
      this.state.installMode === 'automatic' &&
      this.state.status === 'available' &&
      !this.state.installing &&
      this.active === null;
    this.state.canInstall =
      this.state.mode === 'real' &&
      this.state.installMode === 'automatic' &&
      this.state.status === 'downloaded' &&
      !this.state.installing &&
      this.active === null;
    this.dependencies.publish(this.getState());
    return this.getState();
  }
  private clearTimers(): void {
    const cancel =
      this.dependencies.unschedule ??
      ((handle) => clearTimeout(handle as ReturnType<typeof setTimeout>));
    for (const timer of this.timers) cancel(timer);
    this.timers.clear();
  }
  private later(callback: () => void, delay: number): void {
    const scheduler = this.dependencies.schedule ?? ((fn, ms) => setTimeout(fn, ms));
    let timer: unknown;
    timer = scheduler(() => {
      this.timers.delete(timer);
      if (!this.disposed) callback();
    }, delay);
    this.timers.add(timer);
  }
  private current(source: UpdateSource, generation: number): boolean {
    try {
      return !this.disposed && this.generation === generation && this.source().key === source.key;
    } catch {
      return false;
    }
  }
  private changedSource(): UpdateState {
    this.checkedSource = '';
    this.downloadedSource = '';
    this.state = this.baseState();
    return this.publish({
      message: '更新源已变化。之前的检查或下载结果已失效，请重新检查；旧包不会被安装。',
    });
  }
  private busy(): UpdateState {
    return { ...this.getState(), message: '已有更新操作正在进行，请等待完成。' };
  }
  async check(): Promise<UpdateState> {
    const result = await this.performCheck();
    const state = this.getState();
    return { ...result, canDownload: state.canDownload, canInstall: state.canInstall };
  }
  private async performCheck(): Promise<UpdateState> {
    if (this.disposed) return this.getState();
    if (this.active && this.active !== 'simulation') return this.busy();
    this.clearTimers();
    this.active = null;
    this.generation++;
    const source = this.source(),
      generation = this.generation;
    this.checkedSource = '';
    this.downloadedSource = '';
    this.state = this.baseState();
    if (this.state.installMode === 'unavailable') return this.publish({ status: 'unsupported' });
    this.active = 'check';
    this.publish({
      status: 'checking',
      checkedAt: this.dependencies.now?.() ?? new Date().toISOString(),
      message:
        source.kind === 'github'
          ? '正在检查 GitHub 已发布的稳定 Release…'
          : '正在读取自定义更新元数据…',
    });
    try {
      const manualGitHub = source.kind === 'github' && this.state.installMode === 'manual';
      const metadata = manualGitHub
        ? await this.dependencies.readGitHubRelease(source.identity)
        : await this.dependencies.driver.check(source);
      if (!this.current(source, generation)) return this.changedSource();
      if (!metadata)
        return this.publish({
          status: 'not-available',
          errorCode: source.kind === 'github' ? 'NO_PUBLISHED_RELEASE' : 'NO_UPDATE_METADATA',
          message:
            source.kind === 'github'
              ? '仓库尚未发布可用的稳定 Release，或仓库暂不可公开访问。Draft / Pre-release 不会作为默认更新。你仍可查看 Release 页面。'
              : '更新源尚未提供可用元数据。',
        });
      const version = semver.valid(metadata.version);
      if (!version || semver.prerelease(version))
        throw new UpdateFailure('稳定通道拒绝无效或预发布版本。', 'INVALID_VERSION');
      this.checkedSource = source.key;
      const newer = semver.gt(version, this.dependencies.runtime.currentVersion);
      const releaseUrl =
        source.kind === 'github'
          ? (metadata.releaseUrl ?? releaseTagUrl(source.identity, 'v' + version))
          : undefined;
      return this.publish({
        status: newer ? 'available' : 'not-available',
        version,
        releaseUrl,
        releaseNotes: metadata.notes,
        assets: metadata.assets,
        error: undefined,
        errorCode: undefined,
        message: newer
          ? this.state.installMode === 'manual'
            ? '发现 v' +
              version +
              '。' +
              installModeMessage(this.dependencies.runtime) +
              (source.kind === 'custom'
                ? ' 自定义服务器的安装包请从维护者提供的下载入口获取。'
                : metadata.assets?.length === 0
                  ? ' 此 Release 暂无与你的架构匹配的安装包。'
                  : '')
            : '发现 v' + version + '。下载由 electron-updater 校验，下载与安装分别需要确认。'
          : '当前版本 v' + this.dependencies.runtime.currentVersion + ' 已是最新稳定版本。',
      });
    } catch (error) {
      if (!this.current(source, generation)) return this.changedSource();
      const failure = classifyUpdateError(error);
      return this.publish({
        status: failure.code === 'NO_PUBLISHED_RELEASE' ? 'not-available' : 'error',
        error: failure.message,
        errorCode: failure.code,
        message: failure.userMessage,
      });
    } finally {
      if (this.active === 'check') this.active = null;
      this.publish({});
    }
  }
  async download(): Promise<UpdateState> {
    const result = await this.performDownload();
    const state = this.getState();
    return { ...result, canDownload: state.canDownload, canInstall: state.canInstall };
  }
  private async performDownload(): Promise<UpdateState> {
    if (this.disposed) return this.getState();
    if (this.active) return this.busy();
    if (this.state.mode === 'simulation')
      return { ...this.getState(), message: '教学模拟不会下载真实安装包。' };
    if (this.state.installMode !== 'automatic')
      throw new Error('当前安装包使用手动更新，请打开 GitHub Release 下载并替换。');
    const source = this.source();
    if (source.key !== this.checkedSource) return this.changedSource();
    if (this.state.status !== 'available' || !this.state.version)
      throw new Error('请先检查并发现新版本。');
    const version = this.state.version,
      generation = ++this.generation;
    this.active = 'download';
    this.publish({});
    try {
      const confirmed = await this.dependencies.confirm('download', version);
      if (!this.current(source, generation)) return this.changedSource();
      if (!confirmed) return { ...this.getState(), canceled: true };
      this.publish({
        status: 'downloading',
        message: '正在下载并校验 v' + version + ' 安装包…',
        progress: undefined,
      });
      await this.dependencies.driver.download((progress) => {
        if (!this.current(source, generation)) {
          this.dependencies.driver.cancel();
          return;
        }
        if (
          ![progress.percent, progress.transferred, progress.total, progress.bytesPerSecond].every(
            Number.isFinite,
          )
        )
          return;
        const percent = Math.max(
          this.state.progress?.percent ?? 0,
          Math.min(100, Math.max(0, progress.percent)),
        );
        this.publish({
          progress: { ...progress, percent },
          message: '正在下载并校验 v' + version + ' 安装包…',
        });
      });
      if (!this.current(source, generation)) return this.changedSource();
      this.downloadedSource = source.key;
      return this.publish({
        status: 'downloaded',
        message: 'v' + version + ' 已由 electron-updater 下载并校验。确认安装后才会退出并重启。',
      });
    } catch (error) {
      if (!this.current(source, generation)) return this.changedSource();
      const failure = classifyUpdateError(error);
      return this.publish({
        status: 'error',
        error: failure.message,
        errorCode: failure.code,
        message: failure.userMessage,
      });
    } finally {
      if (this.active === 'download') this.active = null;
      this.publish({});
    }
  }
  async install(): Promise<UpdateState> {
    const result = await this.performInstall();
    const state = this.getState();
    return { ...result, canDownload: state.canDownload, canInstall: state.canInstall };
  }
  private async performInstall(): Promise<UpdateState> {
    if (this.disposed) return this.getState();
    if (this.state.installing)
      return { ...this.getState(), message: '安装已经确认，应用正在退出。' };
    if (this.active) return this.busy();
    if (this.state.mode === 'simulation')
      return { ...this.getState(), message: '模拟包不能安装。请使用已发布的真实 Release。' };
    if (this.state.installMode !== 'automatic')
      throw new Error('此安装包不支持自动替换，请从 Release 手动更新。');
    const source = this.source();
    if (this.state.status !== 'downloaded' || !this.state.version)
      throw new Error('真实安装包尚未下载并校验完成。');
    if (source.key !== this.downloadedSource) return this.changedSource();
    const version = this.state.version,
      generation = ++this.generation;
    this.active = 'install';
    this.publish({});
    try {
      if (!(await this.dependencies.confirm('install', version)))
        return { ...this.getState(), canceled: true };
      if (!this.current(source, generation)) return this.changedSource();
      await this.dependencies.driver.install();
      return this.publish({ installing: true, message: '已确认安装，客户端正在退出并重启。' });
    } finally {
      if (this.active === 'install') this.active = null;
      this.publish({});
    }
  }
  simulate(scenario: string): UpdateState {
    if (this.disposed) throw new Error('应用正在退出，更新实验已停止。');
    if (this.active && this.active !== 'simulation')
      throw new Error('真实更新操作进行中，不能切换到教学模拟。');
    if (!['available', 'error', 'latest'].includes(scenario))
      throw new Error('模拟场景必须是 available、error 或 latest。');
    this.clearTimers();
    this.generation++;
    this.checkedSource = '';
    this.downloadedSource = '';
    this.active = 'simulation';
    this.state = this.baseState();
    const generation = this.generation;
    this.publish({
      mode: 'simulation',
      installMode: 'unavailable',
      status: 'checking',
      checkedAt: this.dependencies.now?.() ?? new Date().toISOString(),
      message: '教学模拟：检查更新，没有网络请求。',
    });
    this.later(() => {
      if (this.generation !== generation) return;
      if (scenario === 'error') {
        this.active = null;
        this.publish({
          status: 'error',
          errorCode: 'SIMULATED_NETWORK_ERROR',
          message: '教学模拟：网络中断。真实更新应保留当前可用版本并允许重试。',
        });
        return;
      }
      if (scenario === 'latest') {
        this.active = null;
        this.publish({ status: 'not-available', message: '教学模拟：当前已是最新版本。' });
        return;
      }
      this.publish({
        status: 'available',
        version: '1.1.0-demo',
        message: '教学模拟：发现新版本，接下来演示下载。',
      });
      let percent = 0;
      const tick = () => {
        if (this.generation !== generation) return;
        percent = Math.min(100, percent + 20);
        if (percent === 100) this.active = null;
        this.publish({
          status: percent === 100 ? 'downloaded' : 'downloading',
          progress: {
            percent,
            transferred: percent * 1024 * 1024,
            total: 100 * 1024 * 1024,
            bytesPerSecond: 20 * 1024 * 1024,
          },
          message:
            percent === 100
              ? '教学模拟：下载与校验完成，没有真实安装包，不能安装。'
              : '教学模拟：下载进度 ' + percent + '%，没有实际下载。',
        });
        if (percent < 100) this.later(tick, 420);
      };
      this.later(tick, 800);
    }, 650);
    return this.getState();
  }
  scheduleAutomaticCheck(enabled: () => boolean): void {
    if (this.disposed || !this.dependencies.runtime.packaged) return;
    this.later(() => {
      if (enabled() && !this.active)
        void this.check().catch((error) => {
          const failure = classifyUpdateError(error);
          this.publish({
            status: 'error',
            error: failure.message,
            errorCode: failure.code,
            message: failure.userMessage,
          });
        });
    }, 5_000);
  }
  async openRelease(): Promise<{ opened: boolean; url: string }> {
    if (this.disposed) throw new Error('应用正在退出。');
    const source = this.source();
    if (source.kind !== 'github')
      throw new Error(
        '当前使用自定义更新源。请从维护者提供的地址下载，或清空地址恢复 GitHub Releases。',
      );
    const url =
      this.state.source === 'github' && this.state.releaseUrl
        ? this.state.releaseUrl
        : releasesUrl(source.identity);
    if (
      url !== releasesUrl(source.identity) &&
      !url.startsWith(releasesUrl(source.identity) + '/tag/')
    )
      throw new Error('Release URL 与当前仓库不匹配。');
    await this.dependencies.openExternal(url);
    return { opened: true, url };
  }
  dispose(): void {
    this.disposed = true;
    this.generation++;
    this.clearTimers();
    this.dependencies.driver.cancel();
  }
}
export function classifyUpdateError(error: unknown): {
  code: string;
  message: string;
  userMessage: string;
} {
  const value = error as { code?: string; message?: string };
  const message = value?.message || String(error),
    code = value?.code ?? 'UPDATE_ERROR';
  if (
    code === 'ERR_UPDATER_LATEST_VERSION_NOT_FOUND' ||
    code === 'ERR_UPDATER_NO_PUBLISHED_VERSIONS' ||
    code === 'NO_PUBLISHED_RELEASE'
  )
    return {
      code: 'NO_PUBLISHED_RELEASE',
      message,
      userMessage:
        'GitHub 暂无可见的稳定 Release。请先发布包含安装包与更新元数据的 Release；Draft 不会被客户端发现。',
    };
  if (code === 'ERR_UPDATER_CHANNEL_FILE_NOT_FOUND')
    return {
      code: 'MISSING_UPDATE_METADATA',
      message,
      userMessage:
        'Release 中缺少当前平台的 latest*.yml 更新元数据。请检查 GitHub Actions 是否上传了所有平台文件。',
    };
  if (code === 'ERR_UPDATER_INVALID_SIGNATURE')
    return {
      code,
      message,
      userMessage: '安装包签名与当前发布者不匹配，更新已拒绝。请保留当前版本并向维护者报告。',
    };
  if (code === 'ERR_CHECKSUM_MISMATCH')
    return {
      code,
      message,
      userMessage: '下载校验失败，安装已阻止。请重试或从 Release 获取可信安装包。',
    };
  return {
    code,
    message,
    userMessage:
      '真实更新失败：' + message + ' 当前版本保持可用，请检查网络与 Release 元数据后重试。',
  };
}
