import { app, BrowserWindow, dialog } from 'electron';
import { autoUpdater } from 'electron-updater';
import type { ServiceContext } from '../shared/contracts';
import { isAllowedUpdateFeed, textValue } from './security';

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
  currentVersion: string;
  version?: string;
  message: string;
  feed?: string;
  checkedAt?: string;
  error?: string;
  progress?: { percent: number; transferred: number; total: number; bytesPerSecond: number };
}
export function registerUpdater(ctx: ServiceContext): void {
  let state: UpdateState = {
    mode: 'unconfigured',
    status: 'idle',
    currentVersion: app.getVersion(),
    message: '尚未配置更新源。开发模式可运行教学模拟；真实更新需要已签名的安装包和更新服务器。',
  };
  let simulationTimer: ReturnType<typeof setTimeout> | null = null;
  let checking = false;
  const publish = (patch: Partial<UpdateState>) => {
    state = { ...state, ...patch };
    ctx.emit('update:state', state);
    ctx.log(state.status === 'error' ? 'warn' : 'info', '更新状态', {
      mode: state.mode,
      status: state.status,
      version: state.version,
      message: state.message,
    });
    return state;
  };
  autoUpdater.autoDownload = false;
  autoUpdater.autoInstallOnAppQuit = false;
  autoUpdater.allowPrerelease = false;
  autoUpdater.allowDowngrade = false;
  autoUpdater.logger = {
    info: (...args: unknown[]) => ctx.log('info', 'updater', args),
    warn: (...args: unknown[]) => ctx.log('warn', 'updater', args),
    error: (...args: unknown[]) => ctx.log('error', 'updater', args),
    debug: (...args: unknown[]) => ctx.log('info', 'updater:debug', args),
  };
  autoUpdater.on('checking-for-update', () =>
    publish({
      mode: 'real',
      status: 'checking',
      checkedAt: new Date().toISOString(),
      message: '正在请求真实更新元数据…',
      error: undefined,
      progress: undefined,
    }),
  );
  autoUpdater.on('update-available', (info) =>
    publish({
      mode: 'real',
      status: 'available',
      version: info.version,
      message: `发现真实版本 ${info.version}。下载前需要你的确认。`,
    }),
  );
  autoUpdater.on('update-not-available', (info) =>
    publish({
      mode: 'real',
      status: 'not-available',
      version: info.version,
      message: '当前已是最新版本。',
    }),
  );
  autoUpdater.on('download-progress', (progress) =>
    publish({
      mode: 'real',
      status: 'downloading',
      progress: {
        percent: progress.percent,
        transferred: progress.transferred,
        total: progress.total,
        bytesPerSecond: progress.bytesPerSecond,
      },
      message: '正在下载并验证真实安装包…',
    }),
  );
  autoUpdater.on('update-downloaded', (info) =>
    publish({
      mode: 'real',
      status: 'downloaded',
      version: info.version,
      message: '安装包已下载并验证。点击安装并确认后才会退出应用。',
    }),
  );
  autoUpdater.on('error', (error) =>
    publish({
      mode: 'real',
      status: 'error',
      error: error.message,
      message: '真实更新失败，请检查更新源、网络、版本与签名。',
    }),
  );
  const getFeed = () => ctx.getWorkspace().settings.updateFeed.trim();
  const readyForReal = (): boolean => {
    const feed = getFeed();
    if (!feed) {
      publish({
        mode: 'unconfigured',
        status: 'unsupported',
        message: '请先在设置中填写更新源。真实更新需使用签名包与平台对应的 latest*.yml。',
      });
      return false;
    }
    if (!isAllowedUpdateFeed(feed)) throw new Error('更新源必须使用 HTTPS 或本机 HTTP。');
    if (!app.isPackaged) {
      publish({
        mode: 'real',
        status: 'unsupported',
        feed,
        message: '当前是开发模式。真实更新仅在安装包中运行；现在可以使用教学模拟。',
      });
      return false;
    }
    if (!['darwin', 'win32', 'linux'].includes(process.platform)) {
      publish({ mode: 'real', status: 'unsupported', feed, message: '此平台不支持自动更新。' });
      return false;
    }
    autoUpdater.setFeedURL({ provider: 'generic', url: feed });
    state = { ...state, mode: 'real', feed };
    return true;
  };
  const clearSimulation = () => {
    if (simulationTimer) clearTimeout(simulationTimer);
    simulationTimer = null;
  };
  ctx.register('update.status', () => ({ ...state, feed: getFeed() || undefined }));
  ctx.register('update.check', async () => {
    clearSimulation();
    if (checking) return { ...state, message: '已有检查正在进行。' };
    if (!readyForReal()) return state;
    checking = true;
    try {
      await autoUpdater.checkForUpdates();
      return state;
    } catch (error) {
      return publish({
        mode: 'real',
        status: 'error',
        error: (error as Error).message,
        message: '无法完成更新检查。请查看本地日志。',
      });
    } finally {
      checking = false;
    }
  });
  ctx.register('update.download', async (_payload, event) => {
    if (state.mode === 'simulation')
      return { ...state, message: '这是教学模拟。模拟下载会自动演示，不会请求真实安装包。' };
    if (state.status !== 'available') throw new Error('请先检查更新并发现新版本。');
    if (!readyForReal()) return state;
    const options: Electron.MessageBoxOptions = {
      type: 'question',
      title: '下载应用更新',
      message: `下载 Electron Lab ${state.version ?? '新版本'}？`,
      detail: '将从你在设置中配置的更新源下载并校验安装包。下载完成后仍需单独确认安装。',
      buttons: ['取消', '下载'],
      cancelId: 0,
      defaultId: 0,
    };
    const win = BrowserWindow.fromWebContents(event.sender);
    const answer = win
      ? await dialog.showMessageBox(win, options)
      : await dialog.showMessageBox(options);
    if (answer.response !== 1) return { ...state, canceled: true };
    publish({ status: 'downloading', message: '正在下载真实更新…' });
    await autoUpdater.downloadUpdate();
    return state;
  });
  ctx.register('update.install', async (_payload, event) => {
    if (state.mode === 'simulation')
      return {
        ...state,
        message: '模拟包不能安装。真实更新需要已签名安装包和已配置的更新服务器。',
      };
    if (state.status !== 'downloaded') throw new Error('真实更新尚未下载完成。');
    const options: Electron.MessageBoxOptions = {
      type: 'warning',
      title: '安装并重启',
      message: `安装 Electron Lab ${state.version ?? '新版本'} 并重启？`,
      detail: '所有窗口将关闭。请确保笔记已保存。应用不会未经确认自动安装更新。',
      buttons: ['取消', '安装并重启'],
      cancelId: 0,
      defaultId: 0,
    };
    const win = BrowserWindow.fromWebContents(event.sender);
    const answer = win
      ? await dialog.showMessageBox(win, options)
      : await dialog.showMessageBox(options);
    if (answer.response !== 1) return { ...state, canceled: true };
    ctx.log('info', '用户确认安装更新');
    autoUpdater.quitAndInstall(false, true);
    return { ...state, installing: true };
  });
  ctx.register('update.simulate', (payload) => {
    clearSimulation();
    const scenario = textValue(payload.scenario, 'available', 50);
    if (!['available', 'error', 'latest'].includes(scenario))
      throw new Error('模拟场景必须是 available、error 或 latest。');
    publish({
      mode: 'simulation',
      status: 'checking',
      version: undefined,
      progress: undefined,
      error: undefined,
      checkedAt: new Date().toISOString(),
      message: '教学模拟：正在检查更新（没有网络请求）。',
    });
    simulationTimer = setTimeout(() => {
      if (scenario === 'error') {
        publish({
          mode: 'simulation',
          status: 'error',
          error: 'SIMULATED_NETWORK_ERROR',
          message: '教学模拟：网络中断。真实应用应允许重试并保留当前版本。',
        });
        return;
      }
      if (scenario === 'latest') {
        publish({
          mode: 'simulation',
          status: 'not-available',
          message: '教学模拟：当前已是最新版本。',
        });
        return;
      }
      publish({
        mode: 'simulation',
        status: 'available',
        version: '1.1.0-demo',
        message: '教学模拟：发现新版本，接下来演示下载状态。',
      });
      let percent = 0;
      const tick = () => {
        percent = Math.min(100, percent + 20);
        publish({
          mode: 'simulation',
          status: percent === 100 ? 'downloaded' : 'downloading',
          progress: {
            percent,
            transferred: percent * 1024 * 1024,
            total: 100 * 1024 * 1024,
            bytesPerSecond: 20 * 1024 * 1024,
          },
          message:
            percent === 100
              ? '教学模拟：下载与校验完成。模拟包不能安装，真实应用需签名与确认。'
              : `教学模拟：下载进度 ${percent}%（没有真实下载）。`,
        });
        if (percent < 100) simulationTimer = setTimeout(tick, 420);
      };
      simulationTimer = setTimeout(tick, 800);
    }, 650);
    return state;
  });
  if (ctx.getWorkspace().settings.autoCheckUpdates && app.isPackaged && getFeed()) {
    setTimeout(() => {
      if (readyForReal())
        void autoUpdater
          .checkForUpdates()
          .catch((error) => ctx.log('warn', '自动检查更新失败', error));
    }, 5000).unref();
  }
  app.on('will-quit', clearSimulation);
}
