import {
  app,
  BrowserWindow,
  crashReporter,
  desktopCapturer,
  dialog,
  ipcMain,
  nativeTheme,
  net,
  protocol,
  screen,
  session,
} from 'electron';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { randomUUID } from 'node:crypto';
import { ACTIONS, type LabEvent, type ServiceContext, type Workspace } from '../shared/contracts';
import { WorkspaceStore } from './store';
import { LocalLogger } from './logging';
import {
  assertRecord,
  assertTrustedSender,
  isTrustedAppURL,
  parseDeepLink,
  safeProtocolResource,
  textValue,
} from './security';
import { buildApplicationMenu, recordCrash, registerCoreLabs } from './core';
import { registerUpdater } from './updater';
import { ensureNativeTray, registerNativeLabs } from './native';
import { registerHybridLabs } from './hybrid-runtime';
import { registerHybridCompute } from './hybrid-compute';
import { registerBusinessLabs } from './business';

protocol.registerSchemesAsPrivileged([
  {
    scheme: 'lab',
    privileges: {
      standard: true,
      secure: true,
      supportFetchAPI: true,
      corsEnabled: true,
      stream: true,
    },
  },
]);
const requestedDevURL = process.env.ELECTRON_RENDERER_URL;
const devURL =
  !app.isPackaged &&
  requestedDevURL &&
  (() => {
    try {
      const u = new URL(requestedDevURL);
      return u.protocol === 'http:' && ['127.0.0.1', 'localhost', '[::1]'].includes(u.hostname);
    } catch {
      return false;
    }
  })()
    ? requestedDevURL
    : undefined;
if (!app.isPackaged) {
  const developmentDataDir = path.resolve(
    process.env.ELECTRON_LAB_DATA_DIR || path.join(app.getAppPath(), '.runtime'),
  );
  fs.mkdirSync(developmentDataDir, { recursive: true });
  app.setPath('userData', developmentDataDir);
}
const dataDir = app.getPath('userData');
fs.mkdirSync(path.join(dataDir, 'crashes'), { recursive: true });
fs.mkdirSync(path.join(dataDir, 'logs'), { recursive: true });
app.setPath('crashDumps', path.join(dataDir, 'crashes'));
app.setAppLogsPath(path.join(dataDir, 'logs'));
app.setName('Electron Lab');
app.setAppUserModelId('dev.electron.lab');
app.setAboutPanelOptions({
  applicationName: 'Electron Lab',
  applicationVersion: app.getVersion(),
  copyright: 'Electron 桌面开发教学实验室',
  website: 'https://www.electronjs.org/',
  credits: 'React · TypeScript · Vite · Electron',
});

let mainWindow: BrowserWindow | null = null;
let quitting = false;
let context: ServiceContext;
const windows = new Map<number, BrowserWindow>();
const knownContents = new Set<number>();
const readyRenderers = new Set<number>();
let pendingNavigation: unknown;
const deepLinks: string[] = [];
const handlers = new Map<
  string,
  (
    payload: Record<string, unknown>,
    event: Electron.IpcMainInvokeEvent,
  ) => unknown | Promise<unknown>
>();
const store = new WorkspaceStore(dataDir);
const logger = new LocalLogger(dataDir);
let appCSP = '';
const appResourceHandler = async (request: Request): Promise<Response> => {
  const filename = safeProtocolResource(path.resolve(__dirname, '../dist'), request.url);
  if (!filename) return new Response('Invalid application resource', { status: 403 });
  try {
    return await net.fetch(pathToFileURL(filename).toString());
  } catch {
    return new Response('Application resource not found', { status: 404 });
  }
};
const emit = (topic: string, data: unknown) => {
  if (topic === 'navigate' && mainWindow && !readyRenderers.has(mainWindow.webContents.id)) {
    pendingNavigation = data;
    return;
  }
  const event: LabEvent = { topic, data, timestamp: new Date().toISOString() };
  for (const win of windows.values())
    if (!win.isDestroyed() && !win.webContents.isDestroyed()) {
      try {
        win.webContents.send('lab:event', event);
      } catch {
        /* Renderer may have terminated between these two checks. */
      }
    }
};
const log: ServiceContext['log'] = (level, message, data) => {
  const entry = logger.write(level, message, data);
  emit('log:entry', entry);
};
const handleDeepLink = (raw: string) => {
  const parsed = parseDeepLink(raw);
  if (!parsed) {
    log('warn', '忽略无效的自定义协议链接');
    return;
  }
  if (
    !mainWindow ||
    mainWindow.webContents.isLoading() ||
    !readyRenderers.has(mainWindow.webContents.id)
  ) {
    deepLinks.push(raw);
    return;
  }
  if (mainWindow.isMinimized()) mainWindow.restore();
  mainWindow.show();
  mainWindow.focus();
  emit('protocol:received', parsed);
  emit('navigate', { page: 'lessons', lessonId: parsed.lesson });
};

const singleInstance = app.requestSingleInstanceLock();
if (!singleInstance) app.quit();
else {
  app.on('second-instance', (_event, argv) => {
    const raw = argv.find((arg) => arg.startsWith('electron-lab:'));
    if (raw) handleDeepLink(raw);
    else if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.show();
      mainWindow.focus();
      emit('app:second-instance', { message: '单实例锁将第二次启动路由到当前窗口。' });
    }
  });
  app.on('open-url', (event, raw) => {
    event.preventDefault();
    handleDeepLink(raw);
  });
}

const readMainBounds = (): Electron.Rectangle | undefined => {
  try {
    const state = JSON.parse(
      fs.readFileSync(path.join(dataDir, 'window-state.json'), 'utf8'),
    ) as Electron.Rectangle;
    if (
      !['x', 'y', 'width', 'height'].every((k) =>
        Number.isFinite(state[k as keyof Electron.Rectangle]),
      ) ||
      state.width < 1040 ||
      state.height < 720
    )
      return undefined;
    const visible = screen
      .getAllDisplays()
      .some(
        (display) =>
          state.x < display.workArea.x + display.workArea.width &&
          state.x + state.width > display.workArea.x &&
          state.y < display.workArea.y + display.workArea.height &&
          state.y + state.height > display.workArea.y,
      );
    return visible ? state : undefined;
  } catch {
    return undefined;
  }
};
function openWindow(kind: string): BrowserWindow {
  const primary = kind === 'main';
  const workspaceWindow = primary || kind === 'business-chat';
  const frame = !['frameless', 'transparent'].includes(kind);
  const saved = primary ? readMainBounds() : undefined;
  const workArea = screen.getPrimaryDisplay().workArea;
  const width = workspaceWindow
    ? Math.max(1040, Math.min(1440, workArea.width - 24))
    : kind === 'inspector'
      ? 950
      : 780;
  const height = workspaceWindow ? Math.max(720, Math.min(930, workArea.height - 24)) : 650;
  const titles: Record<string, string> = {
    main: 'Electron Lab',
    notes: '独立学习笔记',
    lesson: '多窗口实验',
    inspector: 'IPC 事件监视器',
    frameless: '无边框窗口',
    modal: '原生模态子窗口',
    transparent: '透明窗口实验',
    crash: '隔离的崩溃实验',
    'business-chat': '本机消息会话 · Bob',
  };
  const win = new BrowserWindow({
    width,
    height,
    ...(saved ?? {}),
    minWidth: workspaceWindow ? 1040 : 420,
    minHeight: workspaceWindow ? 720 : 320,
    show: false,
    title: titles[kind] ?? 'Electron Lab',
    backgroundColor:
      kind === 'transparent'
        ? '#00000000'
        : nativeTheme.shouldUseDarkColors
          ? '#101419'
          : '#f6f8fa',
    frame,
    transparent: kind === 'transparent',
    ...(primary && process.platform === 'darwin'
      ? { titleBarStyle: 'hiddenInset' as const, trafficLightPosition: { x: 18, y: 18 } }
      : {}),
    ...(process.platform === 'darwin' ? { tabbingIdentifier: 'electron-lab' } : {}),
    ...(kind === 'modal' && mainWindow ? { parent: mainWindow, modal: true } : {}),
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true,
      allowRunningInsecureContent: false,
      spellcheck: true,
      ...(kind === 'crash' ? { partition: 'electron-lab-crash-' + randomUUID() } : {}),
    },
  });
  if (kind === 'crash') {
    const isolated = win.webContents.session;
    isolated.protocol.handle('lab', appResourceHandler);
    isolated.setPermissionCheckHandler(() => false);
    isolated.setPermissionRequestHandler((_contents, _permission, callback) => callback(false));
    isolated.webRequest.onHeadersReceived((details, callback) => {
      const headers = { ...details.responseHeaders };
      if (isTrustedAppURL(details.url, devURL)) {
        delete headers['content-security-policy'];
        headers['Content-Security-Policy'] = [appCSP];
      }
      callback({ responseHeaders: headers });
    });
  }
  if (primary) mainWindow = win;
  windows.set(win.id, win);
  knownContents.add(win.webContents.id);
  const windowId = win.id;
  const contentsId = win.webContents.id;
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.webContents.on('will-navigate', (event, url) => {
    if (!isTrustedAppURL(url, devURL)) {
      event.preventDefault();
      emit('security:blocked', { type: 'navigation', url });
    }
  });
  win.webContents.on('will-redirect', (event, url) => {
    if (!isTrustedAppURL(url, devURL)) event.preventDefault();
  });
  win.webContents.on('will-attach-webview', (event) => event.preventDefault());
  win.webContents.on('render-process-gone', (_event, details) =>
    recordCrash(context, {
      type: 'renderer',
      windowId,
      kind,
      reason: details.reason,
      exitCode: details.exitCode,
      message: '渲染进程终止；可从诊断面板恢复专用实验窗口。',
    }),
  );
  win.on('unresponsive', () => emit('window:unresponsive', { id: windowId, kind }));
  win.on('responsive', () => emit('window:responsive', { id: windowId, kind }));
  win.webContents.on('did-fail-load', (_event, code, description, url, isMainFrame) => {
    if (isMainFrame && code !== -3) log('error', '页面加载失败', { code, description, url, kind });
  });
  win.webContents.on('did-finish-load', () => {
    emit('window:ready', { id: windowId, kind });
    if (primary) for (const link of deepLinks.splice(0)) handleDeepLink(link);
  });
  win.webContents.on('did-start-navigation', (details) => {
    if (details.isMainFrame && !details.isSameDocument && isTrustedAppURL(details.url, devURL))
      readyRenderers.delete(contentsId);
  });
  win.once('ready-to-show', () => {
    win.show();
    emit('window:created', { id: windowId, kind });
  });
  win.on('focus', () => emit('window:focused', { id: windowId, kind }));
  win.on('close', (event) => {
    if (primary && !quitting && store.get().settings.closeToTray && ensureNativeTray()) {
      event.preventDefault();
      win.hide();
      emit('window:hidden-to-tray', { id: windowId });
      return;
    }
    if (primary && !win.isMinimized() && !win.isFullScreen()) {
      try {
        fs.writeFileSync(
          path.join(dataDir, 'window-state.json'),
          JSON.stringify(win.getNormalBounds()),
          { mode: 0o600 },
        );
      } catch (error) {
        log('warn', '窗口状态保存失败', error);
      }
    }
  });
  win.on('closed', () => {
    windows.delete(windowId);
    knownContents.delete(contentsId);
    readyRenderers.delete(contentsId);
    if (primary) mainWindow = null;
    emit('window:closed', { id: windowId, kind });
  });
  const url = new URL(devURL ?? 'lab://app/index.html');
  url.searchParams.set('window', kind);
  void win.loadURL(url.toString()).catch((error) => log('error', 'loadURL 失败', error));
  return win;
}

async function bootstrap(): Promise<void> {
  await store.initialize();
  nativeTheme.themeSource = store.get().settings.theme;
  crashReporter.start({
    productName: 'Electron Lab',
    companyName: 'Electron Lab',
    uploadToServer: false,
    compress: true,
  });
  context = {
    register(action, handler) {
      if (!(ACTIONS as readonly string[]).includes(action))
        throw new Error(`未声明动作：${action}`);
      if (handlers.has(action)) throw new Error(`重复动作：${action}`);
      handlers.set(action, handler);
    },
    emit,
    getMainWindow: () => mainWindow,
    getWorkspace: () => store.get(),
    saveWorkspace: (patch: Partial<Workspace>) => store.save(patch),
    mutateWorkspace: (transform) => store.mutate(transform),
    dataDir,
    log,
    openWindow,
  };
  protocol.handle('lab', appResourceHandler);
  const contentSecurityPolicy = devURL
    ? "default-src 'self'; script-src 'self' 'wasm-unsafe-eval' 'unsafe-eval' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; connect-src 'self' ws://127.0.0.1:* ws://localhost:* https://www.electronjs.org https://api.github.com; media-src 'self' blob:; worker-src 'self' blob:; object-src 'none'; base-uri 'self'; frame-ancestors 'none'"
    : "default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; connect-src 'self' https://www.electronjs.org https://api.github.com; media-src 'self' blob:; worker-src 'self' blob:; object-src 'none'; base-uri 'self'; frame-ancestors 'none'";
  appCSP = contentSecurityPolicy;
  session.defaultSession.webRequest.onHeadersReceived((details, callback) => {
    const headers = { ...details.responseHeaders };
    if (isTrustedAppURL(details.url, devURL)) {
      delete headers['content-security-policy'];
      headers['Content-Security-Policy'] = [contentSecurityPolicy];
    }
    callback({ responseHeaders: headers });
  });
  const mediaGrants = new Map<number, Set<'camera' | 'microphone' | 'display'>>();
  const trustedContents = (contents: Electron.WebContents | null) =>
    !!contents &&
    knownContents.has(contents.id) &&
    !contents.isDestroyed() &&
    isTrustedAppURL(contents.getURL(), devURL);
  const authorizeMedia = async (
    contents: Electron.WebContents,
    permission: 'media' | 'display-capture',
    kind: string,
  ): Promise<boolean> => {
    if (!trustedContents(contents)) return false;
    const options: Electron.MessageBoxOptions = {
      type: 'question',
      title: '教学媒体权限',
      message:
        permission === 'display-capture'
          ? '允许此教学窗口请求屏幕录制？'
          : `允许此教学窗口请求${kind === 'microphone' ? '麦克风' : '摄像头'}？`,
      detail:
        '只授权当前应用窗口和本次会话。操作系统可能继续询问权限。录制内容保存在内存中，你可以停止预览或选择导出到本机。',
      buttons: ['拒绝', '允许本次会话'],
      defaultId: 0,
      cancelId: 0,
    };
    const win = BrowserWindow.fromWebContents(contents);
    const answer = win
      ? await dialog.showMessageBox(win, options)
      : await dialog.showMessageBox(options);
    const granted = answer.response === 1 && trustedContents(contents);
    if (granted) {
      if (!mediaGrants.has(contents.id)) {
        const id = contents.id;
        contents.once('destroyed', () => mediaGrants.delete(id));
      }
      const set = mediaGrants.get(contents.id) ?? new Set<'camera' | 'microphone' | 'display'>();
      if (permission === 'display-capture') set.add('display');
      else if (kind === 'camera') set.add('camera');
      else if (kind === 'microphone') set.add('microphone');
      else {
        set.add('camera');
        set.add('microphone');
      }
      mediaGrants.set(contents.id, set);
    }
    emit('media:permission', { contentsId: contents.id, kind, granted });
    return granted;
  };
  context.register('media.authorize', async (payload, event) => {
    const kind = textValue(payload.kind, 'camera', 30);
    if (!['camera', 'microphone', 'display'].includes(kind))
      throw new Error('媒体类型必须是 camera、microphone 或 display。');
    const granted = await authorizeMedia(
      event.sender,
      kind === 'display' ? 'display-capture' : 'media',
      kind,
    );
    return {
      kind,
      granted,
      message: granted
        ? '当前窗口已获会话授权。接下来由浏览器 / 操作系统请求真实媒体。'
        : '用户拒绝了本次媒体请求。',
    };
  });
  context.register('media.revoke', (_payload, event) => {
    mediaGrants.delete(event.sender.id);
    return {
      revoked: true,
      message: '当前窗口会话授权已清除。请在渲染进程停止所有 MediaStream tracks。',
    };
  });
  session.defaultSession.setPermissionCheckHandler((contents, permission, _origin, details) => {
    if (
      !trustedContents(contents) ||
      !details.isMainFrame ||
      !isTrustedAppURL(details.requestingUrl ?? '', devURL)
    )
      return false;
    const granted = mediaGrants.get(contents!.id);
    if (permission === 'display-capture') return granted?.has('display') === true;
    if (permission !== 'media') return false;
    if (details.mediaType === 'video') return granted?.has('camera') === true;
    if (details.mediaType === 'audio') return granted?.has('microphone') === true;
    return granted?.has('camera') === true && granted.has('microphone');
  });
  session.defaultSession.setPermissionRequestHandler((contents, permission, callback, details) => {
    if (
      !trustedContents(contents) ||
      !details.isMainFrame ||
      !isTrustedAppURL(details.requestingUrl, devURL) ||
      !['media', 'display-capture'].includes(permission)
    ) {
      callback(false);
      return;
    }
    const selected = permission as 'media' | 'display-capture';
    const granted = mediaGrants.get(contents.id);
    const mediaTypes = (details as Electron.MediaAccessPermissionRequest).mediaTypes ?? [
      'video',
      'audio',
    ];
    const alreadyGranted =
      selected === 'display-capture'
        ? granted?.has('display') === true
        : mediaTypes.every((type) => granted?.has(type === 'video' ? 'camera' : 'microphone'));
    if (alreadyGranted) {
      callback(true);
      return;
    }
    const kind =
      selected === 'display-capture'
        ? 'display'
        : mediaTypes.length === 1
          ? mediaTypes[0] === 'video'
            ? 'camera'
            : 'microphone'
          : 'camera / microphone';
    void authorizeMedia(contents, selected, kind).then(callback, () => callback(false));
  });
  session.defaultSession.setDisplayMediaRequestHandler(
    (request, callback) => {
      const frame = request.frame;
      const contents = frame
        ? Array.from(windows.values()).find((win) => win.webContents.mainFrame === frame)
            ?.webContents
        : undefined;
      if (
        !frame ||
        !contents ||
        !request.userGesture ||
        !trustedContents(contents) ||
        !mediaGrants.get(contents.id)?.has('display')
      ) {
        callback({});
        return;
      }
      void (async () => {
        const sources = (
          await desktopCapturer.getSources({
            types: ['screen', 'window'],
            thumbnailSize: { width: 0, height: 0 },
          })
        ).slice(0, 8);
        if (!sources.length) {
          callback({});
          return;
        }
        const options: Electron.MessageBoxOptions = {
          type: 'question',
          title: '选择录屏来源',
          message: '选择一个屏幕或窗口',
          detail: '只录制你明确选择的来源。此兼容选择器不捕获系统音频。',
          buttons: ['取消', ...sources.map((source) => source.name.slice(0, 80))],
          cancelId: 0,
          defaultId: 0,
          noLink: true,
        };
        const win = BrowserWindow.fromWebContents(contents);
        const answer = win
          ? await dialog.showMessageBox(win, options)
          : await dialog.showMessageBox(options);
        const source = sources[answer.response - 1];
        if (!source || !trustedContents(contents)) callback({});
        else {
          callback({ video: source });
          emit('media:source-selected', { name: source.name, id: source.id });
        }
      })().catch((error) => {
        log('warn', '录屏来源选择失败', {
          message: error instanceof Error ? error.message : String(error),
        });
        callback({});
      });
    },
    { useSystemPicker: true },
  );
  registerCoreLabs(context, logger);
  registerNativeLabs(context);
  registerUpdater(context);
  registerHybridLabs(context);
  registerHybridCompute(context);
  await registerBusinessLabs(context);
  const missing = (ACTIONS as readonly string[]).filter((action) => !handlers.has(action));
  if (missing.length) log('warn', '尚未注册的能力', missing);
  ipcMain.handle('lab:invoke', async (event, action: unknown, payload: unknown = {}) => {
    const started = Date.now();
    try {
      assertTrustedSender(event, knownContents, devURL);
      if (typeof action !== 'string' || !handlers.has(action))
        throw new Error('未知或未开放的桌面能力。');
      assertRecord(payload, action === 'file.exportBinary' ? 45_000_000 : 1_500_000);
      emit('ipc:invoke', { action, senderId: event.sender.id, phase: 'request' });
      const data = await handlers.get(action)!(payload, event);
      if (action === 'workspace.get') {
        readyRenderers.add(event.sender.id);
        if (mainWindow?.webContents.id === event.sender.id)
          setImmediate(() => {
            if (!mainWindow || mainWindow.webContents.id !== event.sender.id) return;
            if (pendingNavigation) {
              const navigation = pendingNavigation;
              pendingNavigation = undefined;
              emit('navigate', navigation);
            }
            for (const link of deepLinks.splice(0)) handleDeepLink(link);
          });
      }
      emit('ipc:invoke', {
        action,
        senderId: event.sender.id,
        phase: 'response',
        duration: Date.now() - started,
      });
      return { ok: true, data };
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      log('warn', 'IPC 调用被拒绝或失败', {
        action: typeof action === 'string' ? action : 'invalid',
        message,
      });
      emit('ipc:invoke', {
        action: typeof action === 'string' ? action : 'invalid',
        phase: 'error',
        duration: Date.now() - started,
        message,
      });
      const candidate =
        error && typeof error === 'object' && 'code' in error ? error.code : undefined;
      const code =
        typeof action === 'string' &&
        (action.startsWith('hybrid.') || action.startsWith('business.')) &&
        typeof candidate === 'string' &&
        /^[A-Z][A-Z0-9_]{1,60}$/.test(candidate)
          ? candidate
          : 'LAB_ACTION_ERROR';
      return { ok: false, error: message, code };
    }
  });
  buildApplicationMenu(context);
  log('info', 'Electron Lab 启动', {
    version: app.getVersion(),
    electron: process.versions.electron,
    mode: app.isPackaged ? 'packaged' : 'development',
    actions: handlers.size,
    dataDir,
  });
  openWindow('main');
  const initialLink = process.argv.find((arg) => arg.startsWith('electron-lab:'));
  if (initialLink) handleDeepLink(initialLink);
  if (store.get().settings.closeToTray) ensureNativeTray();
}

if (singleInstance)
  app
    .whenReady()
    .then(bootstrap)
    .catch((error) => {
      logger.write('error', '主进程初始化失败', error);
      console.error(error);
      app.exit(1);
    });
app.on('activate', () => {
  if (!singleInstance) return;
  if (!mainWindow && context) openWindow('main');
  else mainWindow?.show();
});
app.on('before-quit', () => {
  quitting = true;
});
app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
app.on('will-quit', () => {
  logger.write('info', 'Electron Lab 正常退出');
});
process.on('unhandledRejection', (error) => {
  log('error', '未处理的 Promise 拒绝', error);
  if (context)
    recordCrash(context, {
      type: 'unhandled-rejection',
      message: error instanceof Error ? error.message : String(error),
    });
});
