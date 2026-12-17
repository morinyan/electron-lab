import {
  app,
  BrowserWindow,
  clipboard,
  ClipboardItem,
  contentTracing,
  desktopCapturer,
  dialog,
  globalShortcut,
  Menu,
  MessageChannelMain,
  nativeImage,
  nativeTheme,
  net,
  Notification,
  powerMonitor,
  powerSaveBlocker,
  safeStorage,
  screen,
  session,
  ShareMenu,
  shell,
  systemPreferences,
  TouchBar,
  Tray,
  utilityProcess,
  WebContentsView,
} from 'electron';
import type { NativeImage } from 'electron';
import { Worker } from 'node:worker_threads';
import os from 'node:os';
import path from 'node:path';
import { promises as fs } from 'node:fs';
import type { ServiceContext } from '../shared/contracts';
import { UTILITY_WORKER_SOURCE, WORKER_SOURCE } from './worker';
import { isAllowedShortcut, validateExternalUrl, validateLabDeepLink } from './native-policy';

let ensureTrayImpl: (() => void) | undefined;

/** settings.update calls this before allowing close-to-tray. */
export function ensureNativeTray(): boolean {
  try {
    ensureTrayImpl?.();
    return Boolean(ensureTrayImpl);
  } catch {
    return false;
  }
}

function str(value: unknown, fallback: string, max = 500): string {
  if (value === undefined) return fallback;
  if (typeof value !== 'string' || value.length > max)
    throw new Error(`文本必须是最多 ${max} 个字符的字符串。`);
  return value;
}
function number(value: unknown, fallback: number, min: number, max: number): number {
  const result = value === undefined ? fallback : value;
  if (typeof result !== 'number' || !Number.isFinite(result) || result < min || result > max)
    throw new Error(`数值范围应为 ${min}～${max}。`);
  return result;
}
function flag(value: unknown, fallback = true): boolean {
  if (value === undefined) return fallback;
  if (typeof value !== 'boolean') throw new Error('需要布尔值。');
  return value;
}

function labImage(size = 64): NativeImage {
  // BGRA bitmap avoids platform differences in SVG decoding.
  const bitmap = Buffer.alloc(size * size * 4);
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const index = (y * size + x) * 4;
      const inRing = Math.hypot(x - size / 2, y - size / 2) < size * 0.39;
      bitmap[index] = inRing ? 220 : 0;
      bitmap[index + 1] = inRing ? 122 : 0;
      bitmap[index + 2] = inRing ? 71 : 0;
      bitmap[index + 3] = inRing ? 255 : 0;
      if (Math.abs(x - y) < size * 0.06 && inRing) bitmap.fill(255, index, index + 4);
    }
  return nativeImage.createFromBitmap(bitmap, { width: size, height: size });
}

export function registerNativeLabs(ctx: ServiceContext): void {
  let tray: Tray | null = null;
  let registeredShortcut: string | null = null;
  const timers = new Set<ReturnType<typeof setTimeout>>();
  const notificationTimers = new Map<
    ReturnType<typeof setTimeout>,
    { owner: BrowserWindow; onClosed: () => void }
  >();
  const activeNotifications = new Set<Notification>();
  const blockers = new Set<number>();
  const teachingSession = session.fromPartition('persist:electron-lab-native');
  const permissionRules = new Map<string, boolean>();
  let embeddedView: WebContentsView | null = null;
  let viewOwner: BrowserWindow | null = null;
  let viewResize: (() => void) | null = null;
  let viewEscape: ((event: Electron.Event, input: Electron.Input) => void) | null = null;
  let worker: Worker | null = null;
  let utilityWorker: Electron.UtilityProcess | null = null;
  let utilityStarting = false;
  let utilityCancelled = false;
  let downloadCancel: (() => void) | null = null;
  const encryptedTokens = new Map<string, Buffer>();
  let nextToken = 1;
  let lastEncryptedToken = '';
  let traceActive = false;
  let headersEnabled = false;
  const nativeIcon = labImage();
  const sourceWindow = (event: Electron.IpcMainInvokeEvent) => {
    const window = BrowserWindow.fromWebContents(event.sender);
    if (!window || window.isDestroyed()) throw new Error('窗口已经关闭。');
    return window;
  };
  const showMain = () => {
    const main = ctx.getMainWindow();
    if (!main || main.isDestroyed()) {
      const reopened = ctx.openWindow('main');
      reopened.once('ready-to-show', () => reopened.focus());
      return;
    }
    if (main.isMinimized()) main.restore();
    main.show();
    main.focus();
  };

  function makeTray(): void {
    const created = !tray || tray.isDestroyed();
    if (created) tray = new Tray(nativeIcon.resize({ width: 18, height: 18 }));
    if (!tray) throw new Error('系统托盘不可用。');
    tray.setToolTip('Electron Lab · 桌面能力实验室');
    tray.setContextMenu(
      Menu.buildFromTemplate([
        { label: '打开 Electron Lab', click: showMain },
        { label: '快速笔记', click: () => ctx.openWindow('notes') },
        {
          label: '学习仪表盘',
          click: () => {
            showMain();
            ctx.emit('navigate', { page: 'dashboard' });
          },
        },
        { type: 'separator' },
        {
          label: '暂停学习（关闭到托盘）',
          type: 'checkbox',
          checked: ctx.getWorkspace().settings.closeToTray,
          click: async (item) => {
            const settings = { ...ctx.getWorkspace().settings, closeToTray: item.checked };
            await ctx.saveWorkspace({ settings });
            ctx.emit('settings:changed', settings);
          },
        },
        { type: 'separator' },
        {
          label: '退出',
          click: () => {
            ctx.emit('app:quit-requested', { source: 'tray' });
            app.quit();
          },
        },
      ]),
    );
    if (created) {
      tray.on('click', showMain);
      tray.on('double-click', showMain);
      tray.on('right-click', () => ctx.emit('tray:context', {}));
      ctx.emit('tray:changed', { enabled: true });
    }
  }
  ensureTrayImpl = makeTray;

  function closeView(): void {
    const existed = Boolean(embeddedView);
    if (viewOwner && !viewOwner.isDestroyed() && embeddedView)
      viewOwner.contentView.removeChildView(embeddedView);
    if (viewOwner && viewResize) viewOwner.removeListener('resize', viewResize);
    if (viewOwner) viewOwner.removeListener('closed', closeView);
    if (viewOwner && !viewOwner.webContents.isDestroyed() && viewEscape)
      viewOwner.webContents.removeListener('before-input-event', viewEscape);
    if (embeddedView && !embeddedView.webContents.isDestroyed()) embeddedView.webContents.close();
    embeddedView = null;
    viewOwner = null;
    viewResize = null;
    viewEscape = null;
    if (existed) ctx.emit('webview:closed', {});
  }

  const supportedNotification = (payload: Record<string, unknown>) => {
    if (!Notification.isSupported()) throw new Error('当前系统不支持原生通知。');
    if (!ctx.getWorkspace().settings.notifications) throw new Error('应用设置中已关闭通知。');
    const notification = new Notification({
      title: str(payload.title, 'Electron Lab 学习提醒', 100),
      body: str(payload.body, '这是一条由主进程发出的原生桌面通知。', 400),
      icon: nativeIcon,
      silent: flag(payload.silent, false),
      timeoutType: 'default',
    });
    activeNotifications.add(notification);
    notification.on('click', () => {
      showMain();
      ctx.emit('notification:clicked', { title: notification.title });
    });
    notification.on('show', () => ctx.emit('notification:shown', { title: notification.title }));
    notification.on('failed', (_event, error) => ctx.emit('notification:failed', { error }));
    notification.on('close', () => activeNotifications.delete(notification));
    notification.show();
    return {
      requested: true,
      supported: true,
      title: notification.title,
      note: '已向系统提交；实际呈现取决于系统通知授权与勿扰模式，请观察 notification:shown/failed 事件。',
    };
  };

  ctx.register('clipboard.read', async () => {
    const items = await clipboard.read();
    const htmlItem = items.find((item) => item.types.includes('text/html'));
    const text = await clipboard.readText();
    return {
      text: text.slice(0, 100000),
      truncated: text.length > 100000,
      formats: [...new Set(items.flatMap((item) => item.types))],
      html: htmlItem ? (await (await htmlItem.getType('text/html')).text()).slice(0, 30000) : '',
      note: 'Electron 45 使用异步 Clipboard/ClipboardItem API。',
    };
  });
  ctx.register('clipboard.write', async (payload) => {
    const text = str(payload.text, 'Hello from Electron Lab!', 100000);
    await clipboard.writeText(text);
    return { written: true, text };
  });
  ctx.register('clipboard.image', async () => {
    const png = Uint8Array.from(nativeIcon.toPNG()).buffer;
    await clipboard.write([
      new ClipboardItem({ 'image/png': new Blob([png], { type: 'image/png' }) }),
    ]);
    const items = await clipboard.read();
    const item = items.find((entry) => entry.types.includes('image/png'));
    if (!item) throw new Error('系统剪贴板没有返回刚写入的 PNG 图像。');
    const image = nativeImage.createFromBuffer(
      Buffer.from(await (await item.getType('image/png')).arrayBuffer()),
    );
    return {
      written: true,
      dataURL: image.toDataURL(),
      size: image.getSize(),
      mechanism: 'ClipboardItem image/png',
    };
  });
  ctx.register('notification.show', supportedNotification);
  ctx.register('notification.schedule', (payload, event) => {
    if (payload.cancel === true) {
      for (const [timer, entry] of notificationTimers) {
        clearTimeout(timer);
        entry.owner.removeListener('closed', entry.onClosed);
      }
      notificationTimers.clear();
      return { cancelled: true };
    }
    if (!Notification.isSupported()) throw new Error('当前系统不支持原生通知。');
    if (!ctx.getWorkspace().settings.notifications) throw new Error('应用设置中已关闭通知。');
    if (notificationTimers.size >= 5) throw new Error('最多同时安排 5 条提醒。');
    const owner = sourceWindow(event);
    const seconds = number(payload.seconds, 5, 1, 60);
    const reminder = {
      title: str(payload.title, 'Electron Lab 学习提醒', 100),
      body: str(payload.body, '回来继续完成桌面能力实验吧。', 400),
      silent: flag(payload.silent, false),
    };
    const onClosed = () => {
      clearTimeout(timer);
      notificationTimers.delete(timer);
    };
    const timer = setTimeout(() => {
      notificationTimers.delete(timer);
      owner.removeListener('closed', onClosed);
      try {
        supportedNotification(reminder);
      } catch (error) {
        ctx.emit('notification:failed', { error: String(error) });
      }
    }, seconds * 1000);
    owner.once('closed', onClosed);
    notificationTimers.set(timer, { owner, onClosed });
    return {
      scheduled: true,
      seconds,
      scheduledAt: new Date(Date.now() + seconds * 1000).toISOString(),
    };
  });
  ctx.register('tray.toggle', async (payload) => {
    const enabled = flag(payload.enabled, !tray || tray.isDestroyed());
    if (enabled) makeTray();
    else {
      showMain();
      const settings = { ...ctx.getWorkspace().settings, closeToTray: false };
      await ctx.saveWorkspace({ settings });
      ctx.emit('settings:changed', settings);
      tray?.destroy();
      tray = null;
      ctx.emit('tray:changed', { enabled: false });
    }
    return { enabled: Boolean(tray && !tray.isDestroyed()), platform: process.platform };
  });
  ctx.register('tray.badge', (payload) => {
    makeTray();
    const text = str(payload.text, 'LAB', 12);
    tray!.setToolTip(`Electron Lab ${text}`);
    if (process.platform === 'darwin') tray!.setTitle(text);
    return { text, titleSupported: process.platform === 'darwin', tooltipUpdated: true };
  });
  ctx.register('dock.badge', (payload) => {
    if (process.platform !== 'darwin' || !app.dock)
      throw new Error('Dock 徽章是 macOS 能力；Windows 请使用任务栏覆盖图标。');
    const text = str(payload.text ?? payload.badge, '3', 12);
    app.dock.setBadge(text);
    return { badge: app.dock.getBadge() };
  });
  ctx.register('dock.bounce', () => {
    if (process.platform !== 'darwin' || !app.dock) throw new Error('Dock 弹跳仅适用于 macOS。');
    const id = app.dock.bounce('informational');
    const timer = setTimeout(() => {
      app.dock?.cancelBounce(id);
      timers.delete(timer);
    }, 4000);
    timers.add(timer);
    return { id, note: '应用在前台时系统可能不弹跳。' };
  });
  ctx.register('app.badge', (payload) => {
    const count = Math.round(number(payload.count, 3, 0, 999));
    return { supported: app.setBadgeCount(count), count: app.getBadgeCount() };
  });
  ctx.register('taskbar.progress', (payload, event) => {
    const value = number(payload.value ?? payload.progress, 0.65, -1, 1);
    sourceWindow(event).setProgressBar(value);
    return {
      value,
      platform: process.platform,
      note:
        value < 0
          ? '已清除进度。'
          : 'Windows 任务栏 / macOS Dock / 部分 Linux 桌面环境显示窗口进度。',
    };
  });
  ctx.register('taskbar.overlay', (payload, event) => {
    if (process.platform !== 'win32') throw new Error('任务栏覆盖图标仅适用于 Windows。');
    const enabled = flag(payload.enabled);
    sourceWindow(event).setOverlayIcon(enabled ? nativeIcon : null, 'Electron Lab 未读消息');
    return { enabled };
  });
  ctx.register('jumpList.set', () => {
    if (process.platform !== 'win32')
      throw new Error('Jump List 仅适用于 Windows。macOS 可使用 Dock 菜单。');
    if (!app.isPackaged)
      throw new Error('请在打包后的应用中设置 Jump List，避免使用开发环境 Electron 可执行文件。');
    const result = app.setJumpList([
      {
        type: 'tasks',
        items: [
          {
            type: 'task',
            title: '快速笔记',
            description: '打开 Electron Lab 笔记',
            program: process.execPath,
            args: 'electron-lab://lesson/notes',
            iconPath: process.execPath,
            iconIndex: 0,
          },
        ],
      },
    ]);
    return { result };
  });
  ctx.register('shortcuts.register', (payload) => {
    const accelerator = str(payload.accelerator, ctx.getWorkspace().settings.shortcut, 90);
    if (!isAllowedShortcut(accelerator))
      throw new Error('快捷键需包含 Ctrl/Command/Alt/Shift 等修饰键及单个字母、数字或 F1～F12。');
    if (registeredShortcut === accelerator && globalShortcut.isRegistered(accelerator))
      return { accelerator, registered: true, activeAccelerator: accelerator };
    const previous = registeredShortcut;
    const registered = globalShortcut.register(accelerator, () => {
      showMain();
      ctx.emit('shortcut:triggered', { accelerator });
    });
    if (registered) {
      if (previous) globalShortcut.unregister(previous);
      registeredShortcut = accelerator;
    }
    return {
      accelerator,
      registered,
      activeAccelerator: registeredShortcut,
      note: registered
        ? '切到其他应用后按此组合键，观察窗口被唤醒。'
        : '系统或其他应用已占用此组合键；原有快捷键继续保留。',
    };
  });
  ctx.register('shortcuts.unregister', () => {
    if (registeredShortcut) globalShortcut.unregister(registeredShortcut);
    registeredShortcut = null;
    return { registered: false };
  });
  ctx.register('shortcuts.status', () => ({
    accelerator: registeredShortcut,
    registered: registeredShortcut ? globalShortcut.isRegistered(registeredShortcut) : false,
  }));
  ctx.register('theme.status', () => ({
    themeSource: nativeTheme.themeSource,
    shouldUseDarkColors: nativeTheme.shouldUseDarkColors,
    shouldUseHighContrastColors: nativeTheme.shouldUseHighContrastColors,
    shouldUseInvertedColorScheme: nativeTheme.shouldUseInvertedColorScheme,
  }));
  ctx.register('theme.set', async (payload) => {
    const theme = str(payload.theme ?? payload.source, 'system');
    if (!['system', 'dark', 'light'].includes(theme))
      throw new Error('主题应为 system、dark 或 light。');
    nativeTheme.themeSource = theme as 'system' | 'dark' | 'light';
    const settings = { ...ctx.getWorkspace().settings, theme: nativeTheme.themeSource };
    await ctx.saveWorkspace({ settings });
    ctx.emit('settings:changed', settings);
    return {
      themeSource: nativeTheme.themeSource,
      shouldUseDarkColors: nativeTheme.shouldUseDarkColors,
    };
  });
  nativeTheme.on('updated', () =>
    ctx.emit('theme:updated', {
      themeSource: nativeTheme.themeSource,
      shouldUseDarkColors: nativeTheme.shouldUseDarkColors,
    }),
  );
  ctx.register('screen.info', () => ({
    displays: screen.getAllDisplays().map((display) => ({
      id: display.id,
      label: display.label,
      bounds: display.bounds,
      workArea: display.workArea,
      scaleFactor: display.scaleFactor,
      rotation: display.rotation,
      internal: display.internal,
    })),
    cursor: screen.getCursorScreenPoint(),
    primaryId: screen.getPrimaryDisplay().id,
  }));
  const displayChanged = (_event: unknown, display: Electron.Display) =>
    ctx.emit('screen:changed', { id: display.id });
  screen.on('display-added', displayChanged);
  screen.on('display-removed', displayChanged);
  screen.on('display-metrics-changed', displayChanged);
  ctx.register('screen.sources', async () => {
    const sources = await desktopCapturer.getSources({
      types: ['screen', 'window'],
      thumbnailSize: { width: 320, height: 180 },
      fetchWindowIcons: true,
    });
    return {
      sources: sources.slice(0, 24).map((source) => ({
        id: source.id,
        name: source.name,
        displayId: source.display_id,
        thumbnail: source.thumbnail.toDataURL(),
        appIcon: source.appIcon?.toDataURL(),
      })),
      permission:
        process.platform === 'darwin'
          ? systemPreferences.getMediaAccessStatus('screen')
          : 'system-dependent',
    };
  });
  ctx.register('screen.capture', async (payload, event) => {
    if (payload.target !== 'desktop') {
      const image = await event.sender.capturePage();
      return {
        target: 'window',
        dataURL: image.toDataURL(),
        size: image.getSize(),
        note: '这是本应用窗口截图，不需要屏幕录制权限。',
      };
    }
    if (
      process.platform === 'darwin' &&
      systemPreferences.getMediaAccessStatus('screen') !== 'granted'
    )
      throw new Error(
        '桌面截图需要系统「隐私与安全性 → 屏幕与系统音频录制」授权，授权后可能需要重启应用。',
      );
    const sources = await desktopCapturer.getSources({
      types: ['screen'],
      thumbnailSize: { width: 1280, height: 720 },
    });
    const source = sources.find((item) => item.id === payload.sourceId) ?? sources[0];
    if (!source || source.thumbnail.isEmpty())
      throw new Error('没有可捕获的屏幕；请检查系统授权。');
    return {
      target: 'desktop',
      name: source.name,
      dataURL: source.thumbnail.toDataURL(),
      size: source.thumbnail.getSize(),
    };
  });
  ctx.register('protocol.status', () => ({
    scheme: 'electron-lab',
    registered: app.isDefaultProtocolClient('electron-lab'),
    packaged: app.isPackaged,
    example: 'electron-lab://lesson/ipc',
    note: 'lab://app 是应用内部资源协议；electron-lab:// 是由操作系统唤起应用的深链。',
  }));
  ctx.register('protocol.register', async (_payload, event) => {
    if (!app.isPackaged)
      throw new Error(
        '操作系统协议注册请在打包后的应用中演示，避免将通用 Electron 程序注册为默认客户端。',
      );
    const choice = await dialog.showMessageBox(sourceWindow(event), {
      type: 'question',
      title: '注册自定义协议',
      message: '允许本应用处理 electron-lab:// 链接吗？',
      detail: '这会修改本系统中该协议的默认客户端。',
      buttons: ['取消', '注册'],
      defaultId: 0,
      cancelId: 0,
    });
    if (choice.response !== 1) return { cancelled: true };
    return { registered: app.setAsDefaultProtocolClient('electron-lab'), scheme: 'electron-lab' };
  });
  ctx.register('protocol.open', async (payload) => {
    const url = validateLabDeepLink(payload.url);
    if (!app.isPackaged || !app.isDefaultProtocolClient('electron-lab')) {
      ctx.emit('protocol:received', {
        url: url.href,
        lessonId: url.pathname.slice(1),
        simulation: true,
      });
      return {
        url: url.href,
        simulation: true,
        note: '开发环境只模拟深链解析；打包并注册协议后由操作系统真正唤起。',
      };
    }
    await shell.openExternal(url.href);
    return { url: url.href, simulation: false };
  });
  ctx.register('shell.external', async (payload) => {
    const url = validateExternalUrl(payload.url);
    await shell.openExternal(url.href);
    return { opened: url.href };
  });
  ctx.register('shell.reveal', async (payload) => {
    const target = path.resolve(ctx.dataDir, str(payload.name, 'workspace.json', 200));
    if (target !== ctx.dataDir && !target.startsWith(`${path.resolve(ctx.dataDir)}${path.sep}`))
      throw new Error('只能显示本应用数据目录中的文件。');
    await fs.access(target);
    shell.showItemInFolder(target);
    return { path: target };
  });
  ctx.register('shell.beep', () => {
    shell.beep();
    return { requested: true };
  });
  ctx.register('power.status', () => ({
    idleSeconds: powerMonitor.getSystemIdleTime(),
    idleState: powerMonitor.getSystemIdleState(60),
    onBattery: powerMonitor.isOnBatteryPower(),
    thermalState:
      process.platform === 'darwin' ? powerMonitor.getCurrentThermalState() : 'not-supported',
    blockers: [...blockers],
  }));
  ctx.register('power.block', (payload) => {
    if (blockers.size >= 3) throw new Error('最多创建 3 个防休眠锁。');
    const type =
      payload.type === 'prevent-app-suspension'
        ? 'prevent-app-suspension'
        : 'prevent-display-sleep';
    const id = powerSaveBlocker.start(type);
    blockers.add(id);
    return {
      id,
      type,
      started: powerSaveBlocker.isStarted(id),
      note: '实验结束请释放防休眠锁；退出应用时会自动清理。',
    };
  });
  ctx.register('power.unblock', () => {
    for (const id of blockers) powerSaveBlocker.stop(id);
    blockers.clear();
    return { blockers: [] };
  });
  const powerEvents = [
    'suspend',
    'resume',
    'on-ac',
    'on-battery',
    'shutdown',
    'lock-screen',
    'unlock-screen',
    'thermal-state-change',
    'speed-limit-change',
  ] as const;
  for (const name of powerEvents)
    powerMonitor.on(name as 'suspend', (...args: unknown[]) =>
      ctx.emit(`power:${name}`, args.slice(1)),
    );
  ctx.register('system.info', async () => ({
    platform: process.platform,
    arch: process.arch,
    release: os.release(),
    systemVersion: process.getSystemVersion(),
    cpu: os.cpus()[0]?.model,
    cores: os.cpus().length,
    memory: {
      total: os.totalmem(),
      free: os.freemem(),
      process: await process.getProcessMemoryInfo(),
    },
    uptimeSeconds: Math.round(os.uptime()),
    locale: app.getLocale(),
    languages: app.getPreferredSystemLanguages(),
  }));
  ctx.register('system.permissions', () => ({
    platform: process.platform,
    media:
      process.platform === 'darwin' || process.platform === 'win32'
        ? {
            microphone: systemPreferences.getMediaAccessStatus('microphone'),
            camera: systemPreferences.getMediaAccessStatus('camera'),
            screen:
              process.platform === 'darwin'
                ? systemPreferences.getMediaAccessStatus('screen')
                : 'system-dependent',
          }
        : { status: '由系统与浏览器权限处理' },
    accessibility:
      process.platform === 'darwin'
        ? systemPreferences.isTrustedAccessibilityClient(false)
        : app.isAccessibilitySupportEnabled(),
    notificationSupported: Notification.isSupported(),
    partitionRules: Object.fromEntries(permissionRules),
    note: '查询不会弹出授权；请求麦克风或摄像头请显式操作。屏幕录制通常在系统设置中开启。',
  }));
  ctx.register('system.requestMedia', async (payload, event) => {
    const kind = str(payload.kind, 'microphone');
    if (kind !== 'microphone' && kind !== 'camera')
      throw new Error(
        'Electron askForMediaAccess 只支持 microphone 或 camera；屏幕权限请前往系统设置。',
      );
    if (process.platform !== 'darwin')
      throw new Error(
        'askForMediaAccess 仅适用于 macOS；其他平台由 getUserMedia 与浏览器权限流程处理。',
      );
    const choice = await dialog.showMessageBox(sourceWindow(event), {
      type: 'question',
      message: `请求${kind === 'camera' ? '摄像头' : '麦克风'}权限？`,
      detail: '这是一次真实的系统授权请求。本实验仅请求权限，不会采集或上传音视频。',
      buttons: ['取消', '请求'],
      defaultId: 0,
      cancelId: 0,
    });
    if (choice.response !== 1) return { cancelled: true };
    return {
      kind,
      granted: await systemPreferences.askForMediaAccess(kind),
      status: systemPreferences.getMediaAccessStatus(kind),
    };
  });
  ctx.register('system.accent', () => {
    if (process.platform !== 'darwin' && process.platform !== 'win32')
      throw new Error('系统强调色查询仅适用于 macOS 与 Windows。');
    return {
      accent: `#${systemPreferences.getAccentColor()}`,
      dark: nativeTheme.shouldUseDarkColors,
    };
  });
  const allowedPermissionOrigin = (raw: string) => {
    try {
      return ['www.electronjs.org', 'electronjs.org'].includes(validateExternalUrl(raw).hostname);
    } catch {
      return false;
    }
  };
  teachingSession.setPermissionCheckHandler((contents, permission, requestingOrigin, details) =>
    Boolean(
      contents &&
      embeddedView &&
      contents === embeddedView.webContents &&
      details.isMainFrame &&
      allowedPermissionOrigin(requestingOrigin) &&
      permissionRules.get(permission) === true,
    ),
  );
  teachingSession.setPermissionRequestHandler((contents, permission, callback, details) => {
    const granted = Boolean(
      embeddedView &&
      contents === embeddedView.webContents &&
      details.isMainFrame &&
      allowedPermissionOrigin(details.requestingUrl) &&
      permissionRules.get(permission) === true,
    );
    ctx.emit('session:permission-request', { permission, granted });
    callback(granted);
  });
  ctx.register('session.info', async () => ({
    partition: 'persist:electron-lab-native',
    cookies: await teachingSession.cookies.get({ url: 'https://www.electronjs.org' }),
    cacheBytes: await teachingSession.getCacheSize(),
    userAgent: teachingSession.getUserAgent(),
    rules: Object.fromEntries(permissionRules),
    headersEnabled,
    note: '独立教学 partition，不读取或清理真实浏览器数据。',
  }));
  ctx.register('session.cookie', async () => {
    await teachingSession.cookies.set({
      url: 'https://www.electronjs.org',
      name: 'electron_lab_demo',
      value: `lesson-${Date.now()}`,
      secure: true,
      sameSite: 'lax',
      expirationDate: Date.now() / 1000 + 3600,
    });
    return { cookies: await teachingSession.cookies.get({ name: 'electron_lab_demo' }) };
  });
  ctx.register('session.clear', async () => {
    await teachingSession.clearCache();
    await teachingSession.clearStorageData({
      storages: ['cookies', 'localstorage', 'indexdb', 'serviceworkers', 'cachestorage'],
    });
    return { cleared: true, partition: 'persist:electron-lab-native' };
  });
  ctx.register('session.permission', (payload) => {
    const permission = str(payload.permission, 'notifications', 30);
    if (!['notifications', 'media'].includes(permission))
      throw new Error('教学授权配置只允许 notifications 或 media；USB/Serial/HID 等设备默认拒绝。');
    const allow = flag(payload.allow, false);
    permissionRules.set(permission, allow);
    return {
      permission,
      allow,
      partition: 'persist:electron-lab-native',
      rules: Object.fromEntries(permissionRules),
    };
  });
  ctx.register('network.status', () => ({
    online: net.isOnline(),
    connection: 'Chromium network stack',
    note: 'isOnline 仅表示存在网络连接；具体服务可达性请实际请求。',
  }));
  ctx.register('network.fetch', async (payload) => {
    const url = validateExternalUrl(payload.url);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 15000);
    try {
      const response = await net.fetch(url.href, { signal: controller.signal });
      validateExternalUrl(response.url);
      const reader = response.body?.getReader();
      let bytes = 0;
      const chunks: Uint8Array[] = [];
      if (reader)
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          bytes += value.byteLength;
          if (bytes > 1024 * 1024) {
            await reader.cancel();
            break;
          }
          chunks.push(value);
        }
      const text = Buffer.concat(chunks).toString('utf8').slice(0, 2400);
      return {
        url: response.url,
        status: response.status,
        ok: response.ok,
        contentType: response.headers.get('content-type'),
        bytes,
        truncated: bytes > 1024 * 1024,
        text,
      };
    } finally {
      clearTimeout(timer);
    }
  });
  ctx.register('network.download', async (payload, event) => {
    if (payload.cancel === true) {
      downloadCancel?.();
      return { cancelled: true };
    }
    if (downloadCancel) throw new Error('已有下载任务，请等待完成或取消。');
    const url = validateExternalUrl(
      payload.url,
      'https://raw.githubusercontent.com/electron/electron/main/README.md',
    );
    const destination = await dialog.showSaveDialog(sourceWindow(event), {
      title: '下载教学示例文件',
      defaultPath: 'electron-readme.md',
      buttonLabel: '下载',
    });
    if (destination.canceled || !destination.filePath) return { cancelled: true };
    return await new Promise((resolve, reject) => {
      let itemRef: Electron.DownloadItem | null = null;
      const timeout = setTimeout(() => {
        cleanup();
        itemRef?.cancel();
        reject(new Error('下载超时。'));
      }, 60000);
      const cleanup = () => {
        clearTimeout(timeout);
        teachingSession.removeListener('will-download', onDownload);
        downloadCancel = null;
      };
      const onDownload = (_event: Electron.Event, item: Electron.DownloadItem) => {
        if (item.getURL() !== url.href && !item.getURLChain().includes(url.href)) return;
        itemRef = item;
        try {
          for (const itemUrl of item.getURLChain()) validateExternalUrl(itemUrl);
        } catch (error) {
          cleanup();
          item.cancel();
          reject(error);
          return;
        }
        if (item.getTotalBytes() > 10 * 1024 * 1024) {
          cleanup();
          item.cancel();
          reject(new Error('教学下载限制为 10 MB。'));
          return;
        }
        item.setSavePath(destination.filePath!);
        item.on('updated', (_event, state) => {
          if (item.getReceivedBytes() > 10 * 1024 * 1024) item.cancel();
          ctx.emit('download:progress', {
            state,
            received: item.getReceivedBytes(),
            total: item.getTotalBytes(),
            progress: item.getTotalBytes() ? item.getReceivedBytes() / item.getTotalBytes() : 0,
          });
        });
        item.once('done', (_event, state) => {
          cleanup();
          ctx.emit('download:done', { state, path: destination.filePath });
          if (state === 'completed')
            resolve({
              completed: true,
              path: destination.filePath,
              bytes: item.getReceivedBytes(),
            });
          else if (state === 'cancelled') resolve({ cancelled: true });
          else reject(new Error(`下载未完成：${state}`));
        });
      };
      teachingSession.on('will-download', onDownload);
      downloadCancel = () => {
        if (itemRef) itemRef.cancel();
        else {
          cleanup();
          resolve({ cancelled: true });
        }
      };
      teachingSession.downloadURL(url.href);
    });
  });
  ctx.register('safeStorage.status', async () => {
    const available = await safeStorage.isAsyncEncryptionAvailable();
    const backend =
      process.platform === 'linux' ? safeStorage.getSelectedStorageBackend() : '系统钥匙串 / DPAPI';
    return {
      available,
      backend,
      secureBackend: backend !== 'basic_text',
      mechanism: 'safeStorage 异步 API',
      note:
        backend === 'basic_text'
          ? 'basic_text 不提供可靠加密，应配置系统密钥存储。'
          : '演示密文仅保留在内存令牌中，明文不写入日志。',
    };
  });
  ctx.register('safeStorage.encrypt', async (payload) => {
    const text = str(payload.text, 'Electron Lab secret', 10000);
    if (!(await safeStorage.isAsyncEncryptionAvailable())) throw new Error('系统密钥存储不可用。');
    if (process.platform === 'linux' && safeStorage.getSelectedStorageBackend() === 'basic_text')
      throw new Error('basic_text 后端无法提供可靠加密，请配置系统密钥存储。');
    const encrypted = await safeStorage.encryptStringAsync(text);
    if (encryptedTokens.size >= 30) encryptedTokens.delete(encryptedTokens.keys().next().value!);
    const token = `secret-${nextToken++}`;
    encryptedTokens.set(token, encrypted);
    lastEncryptedToken = token;
    return {
      token,
      ciphertext: encrypted.toString('base64'),
      bytes: encrypted.length,
      mechanism: 'safeStorage.encryptStringAsync',
      note: 'token 仅在本次应用运行期间有效；生产环境可将密文写入本地文件。',
    };
  });
  ctx.register('safeStorage.decrypt', async (payload) => {
    const token = str(payload.token, lastEncryptedToken, 80);
    const encrypted = encryptedTokens.get(token);
    if (!encrypted) throw new Error('请先运行加密实验，使用返回的 token。');
    if (!(await safeStorage.isAsyncEncryptionAvailable())) throw new Error('系统密钥存储不可用。');
    if (process.platform === 'linux' && safeStorage.getSelectedStorageBackend() === 'basic_text')
      throw new Error('basic_text 后端无法提供可靠加密，请配置系统密钥存储。');
    const { result, shouldReEncrypt } = await safeStorage.decryptStringAsync(encrypted);
    return {
      token,
      text: result,
      shouldReEncrypt,
      sensitive: true,
      mechanism: 'safeStorage.decryptStringAsync',
      note: shouldReEncrypt
        ? '系统密钥已轮换或有更安全的密钥可用；生产应用应重新加密并原子保存密文。'
        : '异步解密完成；明文仅返回教学界面，不写入日志。',
    };
  });
  ctx.register('login.status', () => ({
    supported: process.platform === 'darwin' || process.platform === 'win32',
    packaged: app.isPackaged,
    settings:
      process.platform === 'darwin' || process.platform === 'win32'
        ? app.getLoginItemSettings()
        : null,
    note: '只在打包应用中设置开机启动，避免注册开发环境 Electron。',
  }));
  ctx.register('login.set', async (payload, event) => {
    if (process.platform !== 'darwin' && process.platform !== 'win32')
      throw new Error('Electron 开机启动 API 仅支持 macOS 与 Windows。');
    if (!app.isPackaged) throw new Error('请在打包后的应用中演示开机启动。');
    const enabled = flag(payload.enabled);
    const choice = await dialog.showMessageBox(sourceWindow(event), {
      type: 'question',
      title: '开机启动',
      message: `${enabled ? '启用' : '关闭'} Electron Lab 的登录后自动启动？`,
      buttons: ['取消', '确认'],
      defaultId: 0,
      cancelId: 0,
    });
    if (choice.response !== 1) return { cancelled: true };
    app.setLoginItemSettings({ openAtLogin: enabled });
    const status = app.getLoginItemSettings();
    const settings = { ...ctx.getWorkspace().settings, launchAtLogin: status.openAtLogin };
    await ctx.saveWorkspace({ settings });
    ctx.emit('settings:changed', settings);
    return { openAtLogin: status.openAtLogin, settings: status };
  });
  ctx.register('web.zoom', (payload, event) => {
    const factor = number(payload.factor, 1.1, 0.5, 3);
    event.sender.setZoomFactor(factor);
    return { factor: event.sender.getZoomFactor(), level: event.sender.getZoomLevel() };
  });
  ctx.register('web.find', (payload, event) => {
    if (payload.stop === true) {
      event.sender.stopFindInPage('clearSelection');
      return { stopped: true };
    }
    const text = str(payload.text, 'Electron', 100);
    if (!text) throw new Error('请输入查找文字。');
    const requestId = event.sender.findInPage(text, { forward: true, findNext: false });
    return { requestId, text };
  });
  ctx.register(
    'web.print',
    async (_payload, event) =>
      await new Promise((resolve, reject) => {
        event.sender.print({ silent: false, printBackground: true }, (success, failureReason) =>
          success
            ? resolve({ printed: true })
            : reject(new Error(failureReason || '打印未完成或已取消。')),
        );
      }),
  );
  ctx.register('web.pdf', async (_payload, event) => {
    const selection = await dialog.showSaveDialog(sourceWindow(event), {
      title: '导出学习页面 PDF',
      defaultPath: 'electron-lab.pdf',
      filters: [{ name: 'PDF', extensions: ['pdf'] }],
    });
    if (selection.canceled || !selection.filePath) return { cancelled: true };
    const pdf = await event.sender.printToPDF({ printBackground: true, pageSize: 'A4' });
    await fs.writeFile(selection.filePath, pdf);
    return { path: selection.filePath, bytes: pdf.length };
  });
  ctx.register('web.capture', async (_payload, event) => {
    const image = await event.sender.capturePage();
    return { dataURL: image.toDataURL(), size: image.getSize() };
  });
  ctx.register('web.devtools', (_payload, event) => {
    if (event.sender.isDevToolsOpened()) event.sender.closeDevTools();
    else event.sender.openDevTools({ mode: 'detach' });
    return { opened: event.sender.isDevToolsOpened() };
  });
  ctx.register('web.view', async (payload, event) => {
    const url = validateExternalUrl(payload.url);
    const owner = sourceWindow(event);
    closeView();
    embeddedView = new WebContentsView({
      webPreferences: {
        contextIsolation: true,
        sandbox: true,
        nodeIntegration: false,
        session: teachingSession,
      },
    });
    viewOwner = owner;
    owner.contentView.addChildView(embeddedView);
    const thisView = embeddedView;
    thisView.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
    thisView.webContents.on('will-navigate', (navEvent, target) => {
      try {
        validateExternalUrl(target);
      } catch {
        navEvent.preventDefault();
      }
    });
    thisView.webContents.on('will-redirect', (navEvent, target) => {
      try {
        validateExternalUrl(target);
      } catch {
        navEvent.preventDefault();
      }
    });
    thisView.webContents.on('did-fail-load', (_event, errorCode, description) =>
      ctx.emit('webview:error', { errorCode, description }),
    );
    thisView.webContents.on('did-finish-load', () =>
      ctx.emit('webview:loaded', { url: thisView.webContents.getURL() }),
    );
    viewEscape = (inputEvent, input) => {
      if (input.type === 'keyDown' && input.key === 'Escape') {
        inputEvent.preventDefault();
        closeView();
      }
    };
    thisView.webContents.on('before-input-event', viewEscape);
    owner.webContents.on('before-input-event', viewEscape);
    viewResize = () => {
      if (!viewOwner || viewOwner.isDestroyed() || !embeddedView) return;
      const [width, height] = viewOwner.getContentSize();
      embeddedView.setBounds({
        x: Math.min(270, Math.floor(width / 4)),
        y: 185,
        width: Math.max(200, width - 302),
        height: Math.max(100, height - 320),
      });
    };
    viewResize();
    owner.on('resize', viewResize);
    owner.once('closed', closeView);
    // Resize & UI close controls remain outside the view bounds.
    try {
      await thisView.webContents.loadURL(url.href);
    } catch (error) {
      closeView();
      throw error;
    }
    return {
      opened: true,
      url: url.href,
      type: 'WebContentsView',
      sandbox: true,
      nodeIntegration: false,
      note: '原生视图覆盖部分页面；按 Escape 或点击顶栏「关闭嵌入视图」恢复。远程页面没有 preload，也没有本地 IPC 权限。',
    };
  });
  ctx.register('web.viewClose', () => {
    closeView();
    return { closed: true };
  });
  ctx.register('web.save', async (_payload, event) => {
    const selection = await dialog.showSaveDialog(sourceWindow(event), {
      title: '保存当前页面',
      defaultPath: 'electron-lab.html',
      filters: [{ name: 'HTML', extensions: ['html'] }],
    });
    if (selection.canceled || !selection.filePath) return { cancelled: true };
    await event.sender.savePage(selection.filePath, 'HTMLComplete');
    return { path: selection.filePath, note: '完整页面会附带资源文件夹。' };
  });
  ctx.register('image.create', () => ({
    dataURL: nativeIcon.toDataURL(),
    size: nativeIcon.getSize(),
    representations: nativeIcon.getScaleFactors(),
    pngBytes: nativeIcon.toPNG().length,
  }));
  ctx.register('image.transform', (payload) => {
    const width = Math.round(number(payload.width, 128, 16, 512));
    const height = Math.round(number(payload.height, 128, 16, 512));
    const image = nativeIcon.resize({ width, height, quality: 'best' });
    return {
      dataURL: image.toDataURL(),
      size: image.getSize(),
      pngBytes: image.toPNG().length,
      type: 'nativeImage',
    };
  });
  ctx.register('worker.run', async (payload) => {
    if (worker || utilityWorker || utilityStarting)
      throw new Error('后台任务正在运行，请等待或取消。');
    const iterations = Math.round(number(payload.iterations, 2000000, 1000, 10000000));
    if (payload.mechanism === 'utility') {
      utilityStarting = true;
      utilityCancelled = false;
      const modulePath = path.join(ctx.dataDir, 'workers', 'utility-worker.cjs');
      try {
        await fs.mkdir(path.dirname(modulePath), { recursive: true });
        await fs.writeFile(`${modulePath}.tmp`, UTILITY_WORKER_SOURCE, { mode: 0o600 });
        await fs.rename(`${modulePath}.tmp`, modulePath);
        if (utilityCancelled) return { cancelled: true, mechanism: 'electron.utilityProcess' };
        return await new Promise((resolve, reject) => {
          const task = utilityProcess.fork(modulePath, [], {
            serviceName: 'Electron Lab Utility Worker',
            stdio: 'pipe',
          });
          utilityWorker = task;
          utilityStarting = false;
          let resultReceived = false;
          const timeout = setTimeout(() => {
            task.kill();
            if (utilityWorker === task) utilityWorker = null;
            reject(new Error('Utility 进程超过 20 秒，已终止。'));
          }, 20000);
          task.once('spawn', () => {
            task.postMessage({ iterations });
            ctx.emit('worker:spawned', { mechanism: 'electron.utilityProcess', pid: task.pid });
          });
          task.on('message', (message) => {
            ctx.emit('worker:message', { ...message, mechanism: 'electron.utilityProcess' });
            if (message.type === 'error') {
              clearTimeout(timeout);
              task.kill();
              if (utilityWorker === task) utilityWorker = null;
              reject(new Error(message.message));
            } else if (message.type === 'result') {
              resultReceived = true;
              clearTimeout(timeout);
              if (utilityWorker === task) utilityWorker = null;
              resolve({
                ...message,
                mechanism: 'electron.utilityProcess',
                mainThreadResponsive: true,
                modulePath,
              });
            }
          });
          task.stderr?.on('data', (chunk) =>
            ctx.log('warn', 'Utility Worker stderr', String(chunk).slice(0, 1000)),
          );
          task.once('exit', (code) => {
            clearTimeout(timeout);
            if (utilityWorker === task) utilityWorker = null;
            if (!resultReceived)
              resolve({ cancelled: true, exitCode: code, mechanism: 'electron.utilityProcess' });
          });
        });
      } finally {
        utilityStarting = false;
      }
    }
    if (payload.mechanism !== undefined && payload.mechanism !== 'thread')
      throw new Error('后台机制应为 thread 或 utility。');
    return await new Promise((resolve, reject) => {
      const task = new Worker(WORKER_SOURCE, { eval: true, workerData: { iterations } });
      worker = task;
      let resultReceived = false;
      const timeout = setTimeout(() => {
        void task.terminate();
        if (worker === task) worker = null;
        reject(new Error('工作线程超过 20 秒，已终止。'));
      }, 20000);
      task.on('message', (message) => {
        ctx.emit('worker:message', message);
        if (message.type === 'result') {
          resultReceived = true;
          clearTimeout(timeout);
          if (worker === task) worker = null;
          resolve({ ...message, mechanism: 'node:worker_threads', mainThreadResponsive: true });
        }
      });
      task.once('error', (error) => {
        clearTimeout(timeout);
        if (worker === task) worker = null;
        reject(error);
      });
      task.once('exit', (code) => {
        clearTimeout(timeout);
        if (worker === task) worker = null;
        if (!resultReceived) resolve({ cancelled: true, exitCode: code });
      });
    });
  });
  ctx.register('worker.cancel', async () => {
    if (utilityStarting) {
      utilityCancelled = true;
      return { cancelled: true, mechanism: 'electron.utilityProcess', starting: true };
    }
    if (utilityWorker) {
      const task = utilityWorker;
      utilityWorker = null;
      return { cancelled: true, killed: task.kill(), mechanism: 'electron.utilityProcess' };
    }
    if (!worker) return { cancelled: false, note: '没有运行中的后台任务。' };
    const task = worker;
    worker = null;
    const exitCode = await task.terminate();
    return { cancelled: true, exitCode, mechanism: 'node:worker_threads' };
  });
  ctx.register(
    'ipc.port',
    async () =>
      await new Promise((resolve, reject) => {
        const { port1, port2 } = new MessageChannelMain();
        const started = performance.now();
        const timeout = setTimeout(() => {
          port1.close();
          port2.close();
          reject(new Error('MessagePort 回环超时。'));
        }, 2000);
        port2.on('message', ({ data }) => port2.postMessage({ echo: data, side: 'port2' }));
        port1.on('message', ({ data }) => {
          clearTimeout(timeout);
          port1.close();
          port2.close();
          const result = {
            ...data,
            roundTripMs: Math.round((performance.now() - started) * 100) / 100,
            mechanism: 'MessageChannelMain',
            note: '这是主进程内的真实 MessagePort 回环；跨渲染进程传递端口需要 webContents.postMessage 与 preload 的 port 桥接。',
          };
          ctx.emit('ipc:port', result);
          resolve(result);
        });
        port1.start();
        port2.start();
        port1.postMessage({ text: 'Hello through a MessagePort!', timestamp: Date.now() });
      }),
  );
  ctx.register('contentProtection.set', (payload, event) => {
    const enabled = flag(payload.enabled);
    sourceWindow(event).setContentProtection(enabled);
    return {
      enabled,
      platform: process.platform,
      note:
        process.platform === 'darwin'
          ? 'macOS 的 ScreenCaptureKit 捕获可能绕过内容保护，无法保证截屏不可见。'
          : '系统支持程度不同；这不是 DRM 或完全防截图。',
    };
  });
  ctx.register('accessibility.status', () => ({
    accessibilitySupportEnabled: app.isAccessibilitySupportEnabled(),
    trusted:
      process.platform === 'darwin' ? systemPreferences.isTrustedAccessibilityClient(false) : null,
    note: '界面使用语义化按钮、焦点反馈和快捷导航；macOS trusted 查询不触发权限弹窗。',
  }));
  ctx.register('native.tabs', (_payload, event) => {
    if (process.platform !== 'darwin') throw new Error('原生窗口标签页是 macOS 能力。');
    const owner = sourceWindow(event);
    const child = ctx.openWindow('lesson');
    owner.addTabbedWindow(child);
    owner.toggleTabBar();
    return {
      created: true,
      windowId: child.id,
      note: '需要 BrowserWindow 使用相同 tabbingIdentifier；窗口管理器也可能限制标签合并。',
    };
  });
  ctx.register('native.share', (payload, event) => {
    if (process.platform !== 'darwin')
      throw new Error('ShareMenu 是 macOS 的系统分享菜单。其他平台请使用剪贴板或导出。');
    const text = str(payload.text, '我正在 Electron Lab 学习桌面应用开发。', 2000);
    const url = validateExternalUrl(payload.url);
    const share = new ShareMenu({ texts: [text], urls: [url.href] });
    share.popup({ window: sourceWindow(event) });
    return {
      opened: true,
      system: 'macOS ShareMenu',
      note: '可用分享服务由系统配置决定；此实验只分享本次输入的文本和官方链接。',
    };
  });
  ctx.register('native.touchbar', (_payload, event) => {
    if (process.platform !== 'darwin') throw new Error('Touch Bar 仅适用于 macOS。');
    const label = new TouchBar.TouchBarLabel({ label: 'Electron Lab', textColor: '#4A78E8' });
    const button = new TouchBar.TouchBarButton({
      label: '快速笔记',
      backgroundColor: '#416FE8',
      click: () => {
        ctx.openWindow('notes');
        ctx.emit('touchbar:clicked', { action: 'notes' });
      },
    });
    const slider = new TouchBar.TouchBarSlider({
      label: '学习进度',
      minValue: 0,
      maxValue: 100,
      value: 50,
      change: (value) => ctx.emit('touchbar:changed', { value }),
    });
    const escape = new TouchBar.TouchBarButton({
      label: '关闭 Touch Bar',
      click: () => sourceWindow(event).setTouchBar(null),
    });
    sourceWindow(event).setTouchBar(
      new TouchBar({ items: [label, button, slider], escapeItem: escape }),
    );
    return {
      configured: true,
      hardwareRequired: true,
      note: '已配置真实 TouchBar 控件；需要带 Touch Bar 的 Mac 或系统模拟器才能看到，普通 Mac 不会显示。',
    };
  });
  ctx.register('trace.start', async () => {
    if (traceActive) throw new Error('已有性能追踪正在进行，请先停止。');
    await contentTracing.startRecording({
      included_categories: ['electron', 'v8', 'blink', 'devtools.timeline'],
      recording_mode: 'record-until-full',
    });
    traceActive = true;
    ctx.emit('trace:started', { active: true });
    return {
      active: true,
      mechanism: 'contentTracing',
      note: '现在操作窗口和课程，随后停止追踪并使用 chrome://tracing 或 Perfetto 分析本地文件。',
    };
  });
  ctx.register('trace.stop', async () => {
    if (!traceActive) throw new Error('没有正在进行的性能追踪，请先开始。');
    await fs.mkdir(path.join(ctx.dataDir, 'traces'), { recursive: true });
    const output = path.join(ctx.dataDir, 'traces', `electron-lab-${Date.now()}.json`);
    const tracePath = await contentTracing.stopRecording(output);
    traceActive = false;
    const info = await fs.stat(tracePath);
    ctx.emit('trace:stopped', { path: tracePath, bytes: info.size });
    return {
      active: false,
      path: tracePath,
      bytes: info.size,
      note: '追踪只保存在应用数据目录，没有上传。',
    };
  });
  ctx.register('session.headers', (payload) => {
    headersEnabled = flag(payload.enabled);
    if (headersEnabled)
      teachingSession.webRequest.onBeforeSendHeaders(
        { urls: ['https://www.electronjs.org/*', 'https://electronjs.org/*'] },
        (details, callback) => {
          details.requestHeaders['X-Electron-Lab'] = 'teaching-only';
          callback({ cancel: false, requestHeaders: details.requestHeaders });
          ctx.emit('session:headers', {
            url: details.url,
            header: 'X-Electron-Lab',
            value: 'teaching-only',
          });
        },
      );
    else teachingSession.webRequest.onBeforeSendHeaders(null);
    return {
      enabled: headersEnabled,
      partition: 'persist:electron-lab-native',
      header: 'X-Electron-Lab: teaching-only',
      note: '只修改本应用教学 partition 发往 Electron 官网的请求；打开嵌入视图可观察事件。',
    };
  });
  // Dock menu is distinct from the menu-bar tray.
  if (process.platform === 'darwin' && app.dock)
    app.dock.setMenu(
      Menu.buildFromTemplate([
        { label: '快速笔记', click: () => ctx.openWindow('notes') },
        { label: '开始学习', click: showMain },
      ]),
    );
  const cleanupNative = () => {
    ensureTrayImpl = undefined;
    if (registeredShortcut) globalShortcut.unregister(registeredShortcut);
    for (const timer of timers) clearTimeout(timer);
    timers.clear();
    for (const [timer, entry] of notificationTimers) {
      clearTimeout(timer);
      entry.owner.removeListener('closed', entry.onClosed);
    }
    notificationTimers.clear();
    for (const notification of activeNotifications) notification.close();
    activeNotifications.clear();
    for (const id of blockers) powerSaveBlocker.stop(id);
    blockers.clear();
    void worker?.terminate();
    worker = null;
    downloadCancel?.();
    utilityCancelled = true;
    utilityWorker?.kill();
    utilityWorker = null;
    closeView();
    tray?.destroy();
    tray = null;
    encryptedTokens.clear();
    teachingSession.webRequest.onBeforeSendHeaders(null);
    if (traceActive) {
      traceActive = false;
      void contentTracing
        .stopRecording(path.join(ctx.dataDir, 'trace-on-quit.json'))
        .catch((error) => ctx.log('warn', '退出时结束追踪失败', String(error)));
    }
  };
  app.once('before-quit', cleanupNative);
  app.once('will-quit', cleanupNative);
}
