import {
  app,
  BrowserWindow,
  crashReporter,
  dialog,
  Menu,
  nativeImage,
  nativeTheme,
  shell,
} from 'electron';
import fs from 'node:fs';
import { promises as fsp } from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import type { ServiceContext, Workspace } from '../shared/contracts';
import {
  deleteNotePatch,
  upsertNotePatch,
  validateWorkspacePatch,
  validateSettings,
} from './store';
import { textValue } from './security';
import type { LocalLogger } from './logging';
import { ensureNativeTray } from './native';

interface FileGrant {
  path: string;
  mode: 'read' | 'write';
  ownerId: number;
  expiresAt: number;
}
export function recordCrash(ctx: ServiceContext, record: Record<string, unknown>): void {
  const entry = { id: randomUUID(), timestamp: new Date().toISOString(), ...record };
  const directory = path.join(ctx.dataDir, 'crashes');
  fs.mkdirSync(directory, { recursive: true });
  fs.appendFileSync(path.join(directory, 'reports.jsonl'), JSON.stringify(entry) + '\n', {
    mode: 0o600,
  });
  ctx.log('error', '崩溃 / 教学错误记录', entry);
  ctx.emit('crash:record', entry);
}
export function buildApplicationMenu(ctx: ServiceContext): void {
  const navigate = (page: string) => {
    const main = ctx.getMainWindow() ?? ctx.openWindow('main');
    if (main.isMinimized()) main.restore();
    main.show();
    ctx.emit('navigate', { page });
  };
  const template: Electron.MenuItemConstructorOptions[] = [];
  if (process.platform === 'darwin') template.push({ role: 'appMenu' });
  template.push(
    {
      label: '文件',
      submenu: [
        {
          id: 'file.new-note',
          label: '新建学习笔记',
          accelerator: 'CommandOrControl+N',
          click: async () => {
            try {
              const note = {
                id: randomUUID(),
                title: '未命名笔记',
                body: '',
                tags: [],
                updatedAt: new Date().toISOString(),
              };
              const workspace = await ctx.mutateWorkspace((latest) =>
                upsertNotePatch(latest, note, 'create'),
              );
              ctx.emit('workspace:changed', workspace);
              navigate('notes');
              ctx.emit('notes:created', { id: note.id });
            } catch (error) {
              ctx.log('error', '原生菜单创建笔记失败', error);
            }
          },
        },
        {
          label: '打开独立笔记窗口',
          accelerator: 'CommandOrControl+Shift+N',
          click: () => ctx.openWindow('notes'),
        },
        { type: 'separator' },
        {
          label: '打开数据目录',
          click: () => {
            void shell.openPath(ctx.dataDir);
          },
        },
        ...(process.platform === 'darwin'
          ? [{ role: 'close' as const }]
          : [{ role: 'quit' as const }]),
      ],
    },
    { role: 'editMenu', label: '编辑' },
    {
      label: '学习',
      submenu: [
        {
          label: '学习概览',
          accelerator: 'CommandOrControl+1',
          click: () => navigate('dashboard'),
        },
        {
          label: '能力实验室',
          accelerator: 'CommandOrControl+2',
          click: () => navigate('lessons'),
        },
        { label: '学习笔记', accelerator: 'CommandOrControl+3', click: () => navigate('notes') },
        { label: '任务清单', accelerator: 'CommandOrControl+4', click: () => navigate('tasks') },
        { label: '诊断与日志', click: () => navigate('diagnostics') },
        { label: '发布与更新', click: () => navigate('updates') },
        { type: 'separator' },
        {
          label: '偏好设置…',
          accelerator: 'CommandOrControl+,',
          click: () => navigate('settings'),
        },
      ],
    },
    {
      label: '视图',
      submenu: [
        { role: 'reload' },
        { role: 'forceReload' },
        { role: 'toggleDevTools' },
        { type: 'separator' },
        { role: 'resetZoom' },
        { role: 'zoomIn' },
        { role: 'zoomOut' },
        { type: 'separator' },
        { role: 'togglefullscreen' },
        { label: '事件监视器', click: () => ctx.openWindow('inspector') },
        {
          label: '深色主题',
          type: 'checkbox',
          checked: nativeTheme.shouldUseDarkColors,
          click: (item) => {
            nativeTheme.themeSource = item.checked ? 'dark' : 'light';
            void ctx.saveWorkspace({
              settings: { ...ctx.getWorkspace().settings, theme: nativeTheme.themeSource },
            });
            ctx.emit('theme:changed', {
              dark: nativeTheme.shouldUseDarkColors,
              source: nativeTheme.themeSource,
            });
          },
        },
      ],
    },
    { role: 'windowMenu', label: '窗口' },
    {
      label: '帮助',
      submenu: [
        {
          label: 'Electron 官方文档',
          click: () => {
            void shell.openExternal('https://www.electronjs.org/docs/latest/');
          },
        },
        { label: '关于 Electron Lab', click: () => app.showAboutPanel() },
      ],
    },
  );
  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}
export function registerCoreLabs(ctx: ServiceContext, logger: LocalLogger): void {
  const grants = new Map<string, FileGrant>();
  const grantOwners = new Set<number>();
  const watchers = new Map<string, { watcher: fs.FSWatcher; owners: Set<number> }>();
  let crashWindow: BrowserWindow | null = null;
  const enrollOwner = (owner: Electron.WebContents) => {
    if (!grantOwners.has(owner.id)) {
      const id = owner.id;
      grantOwners.add(id);
      owner.once('destroyed', () => {
        grantOwners.delete(id);
        for (const [key, grant] of grants) if (grant.ownerId === id) grants.delete(key);
        for (const [filename, entry] of watchers) {
          entry.owners.delete(id);
          if (!entry.owners.size) {
            entry.watcher.close();
            watchers.delete(filename);
          }
        }
      });
    }
  };
  const giveGrant = (filename: string, mode: FileGrant['mode'], owner: Electron.WebContents) => {
    const token = randomUUID();
    const expiresAt = Date.now() + 30 * 60 * 1000;
    if (grants.size >= 100) grants.delete(grants.keys().next().value!);
    grants.set(token, { path: filename, mode, ownerId: owner.id, expiresAt });
    enrollOwner(owner);
    return {
      token,
      path: filename,
      name: path.basename(filename),
      mode,
      expiresAt: new Date(expiresAt).toISOString(),
    };
  };
  const getGrant = (
    payload: Record<string, unknown>,
    mode: FileGrant['mode'],
    event: Electron.IpcMainInvokeEvent,
  ) => {
    const token = textValue(payload.token, '', 100);
    const grant = grants.get(token);
    if (
      !grant ||
      grant.mode !== mode ||
      grant.ownerId !== event.sender.id ||
      grant.expiresAt < Date.now()
    )
      throw new Error(
        '缺少当前窗口有效的文件授权令牌（30 分钟有效），请先通过原生文件对话框选择文件。',
      );
    return grant;
  };
  const parent = (event: Electron.IpcMainInvokeEvent) =>
    BrowserWindow.fromWebContents(event.sender) ?? ctx.getMainWindow() ?? undefined;
  const targetWindow = (payload: Record<string, unknown>, event: Electron.IpcMainInvokeEvent) => {
    const win = typeof payload.id === 'number' ? BrowserWindow.fromId(payload.id) : parent(event);
    if (!win || win.isDestroyed()) throw new Error('窗口已关闭。');
    return win;
  };
  ctx.register('app.info', () => ({
    name: app.getName(),
    version: app.getVersion(),
    electron: process.versions.electron,
    chrome: process.versions.chrome,
    node: process.versions.node,
    platform: process.platform,
    arch: process.arch,
    packaged: app.isPackaged,
    locale: app.getLocale(),
    appPath: app.getAppPath(),
    userData: ctx.dataDir,
    pid: process.pid,
    singleInstance: true,
  }));
  ctx.register('app.metrics', () => ({
    processes: app.getAppMetrics(),
    memory: process.memoryUsage(),
    uptime: process.uptime(),
  }));
  ctx.register('app.paths', () =>
    Object.fromEntries(
      (
        [
          'userData',
          'logs',
          'temp',
          'documents',
          'downloads',
          'desktop',
          'exe',
          'home',
          'appData',
        ] as const
      ).map((key) => [key, app.getPath(key)]),
    ),
  );
  ctx.register('app.about', () => {
    app.showAboutPanel();
    return { shown: true };
  });
  ctx.register('app.relaunch', async (_payload, event) => {
    const options = {
      type: 'question' as const,
      title: '重启应用',
      message: '重启 Electron Lab？',
      detail: '已保存的笔记和设置会保留，其他窗口将关闭。',
      buttons: ['取消', '重启'],
      defaultId: 0,
      cancelId: 0,
    };
    const win = parent(event);
    const answer = win
      ? await dialog.showMessageBox(win, options)
      : await dialog.showMessageBox(options);
    if (answer.response !== 1) return { canceled: true };
    app.relaunch();
    app.quit();
    return { restarting: true };
  });
  ctx.register('workspace.get', () => ctx.getWorkspace());
  ctx.register('workspace.save', async (payload) => {
    const patch = validateWorkspacePatch(payload.patch ?? payload, ctx.getWorkspace());
    const result = await ctx.saveWorkspace(patch);
    ctx.emit('workspace:changed', result);
    return result;
  });
  ctx.register('notes.upsert', async (payload) => {
    const workspace = await ctx.mutateWorkspace((latest) =>
      upsertNotePatch(latest, payload.note, payload.mode ?? 'update', payload.expectedUpdatedAt),
    );
    ctx.emit('workspace:changed', workspace);
    ctx.log('info', '按 ID 保存学习笔记', { mode: payload.mode ?? 'update' });
    return workspace;
  });
  ctx.register('notes.delete', async (payload) => {
    const workspace = await ctx.mutateWorkspace((latest) => deleteNotePatch(latest, payload.id));
    ctx.emit('workspace:changed', workspace);
    ctx.log('info', '删除学习笔记');
    return workspace;
  });
  ctx.register('settings.update', async (payload, event) => {
    const previous = ctx.getWorkspace().settings;
    const settings = validateSettings(payload.settings ?? payload, previous);
    if (settings.closeToTray && !ensureNativeTray())
      throw new Error('无法创建系统托盘，暂不能启用关闭到托盘。');
    if (settings.launchAtLogin !== previous.launchAtLogin) {
      if (!['darwin', 'win32'].includes(process.platform))
        throw new Error('登录启动设置仅支持 macOS 和 Windows。');
      if (!app.isPackaged) throw new Error('开发模式不注册登录启动，请先打包再试。');
      const options: Electron.MessageBoxOptions = {
        type: 'question',
        title: '登录启动设置',
        message: settings.launchAtLogin
          ? '在登录系统时启动 Electron Lab？'
          : '取消 Electron Lab 登录启动？',
        detail: '此操作会更改当前用户的系统登录启动配置。',
        buttons: ['取消', '确认修改'],
        defaultId: 0,
        cancelId: 0,
      };
      const win = parent(event);
      const answer = win
        ? await dialog.showMessageBox(win, options)
        : await dialog.showMessageBox(options);
      if (answer.response !== 1) return { ...previous, canceled: true };
      app.setLoginItemSettings({ openAtLogin: settings.launchAtLogin });
      if (app.getLoginItemSettings().openAtLogin !== settings.launchAtLogin)
        throw new Error('系统尚未接受登录启动配置，请检查签名与系统登录项权限。');
    }
    const workspace = await ctx.saveWorkspace({ settings });
    nativeTheme.themeSource = settings.theme;
    ctx.emit('settings:changed', settings);
    ctx.emit('workspace:changed', workspace);
    buildApplicationMenu(ctx);
    return settings;
  });
  ctx.register('dialog.message', async (payload, event) => {
    const options: Electron.MessageBoxOptions = {
      type: 'info',
      title: textValue(payload.title, '原生消息对话框', 200),
      message: textValue(payload.message, '你好，Electron 开发者！', 2000),
      detail: '这个对话框由主进程的 dialog.showMessageBox 创建。它遵循系统外观，并返回用户选择。',
      buttons: ['我学会了', '稍后再试'],
      defaultId: 0,
      cancelId: 1,
      checkboxLabel: '记住这次选择',
    };
    const win = parent(event);
    return win ? dialog.showMessageBox(win, options) : dialog.showMessageBox(options);
  });
  ctx.register('dialog.error', (payload) => {
    dialog.showErrorBox(
      textValue(payload.title, '教学错误弹窗', 200),
      textValue(
        payload.message,
        '这是一个可控的错误演示。真实应用需要展示可执行的恢复建议。',
        3000,
      ),
    );
    return { shown: true };
  });
  ctx.register('dialog.open', async (payload, event) => {
    const options: Electron.OpenDialogOptions = {
      title: textValue(payload.title, '选择要读取的教学文件', 200),
      properties: ['openFile'],
      filters: [
        { name: '文本与数据', extensions: ['txt', 'md', 'json', 'log', 'csv'] },
        { name: '所有文件', extensions: ['*'] },
      ],
    };
    const win = parent(event);
    const result = win
      ? await dialog.showOpenDialog(win, options)
      : await dialog.showOpenDialog(options);
    return result.canceled
      ? { canceled: true, files: [] }
      : {
          canceled: false,
          files: result.filePaths.map((file) => giveGrant(file, 'read', event.sender)),
          ...giveGrant(result.filePaths[0], 'read', event.sender),
        };
  });
  ctx.register('dialog.save', async (payload, event) => {
    const options: Electron.SaveDialogOptions = {
      title: '选择保存位置',
      defaultPath: path.join(
        app.getPath('documents'),
        path.basename(textValue(payload.fileName, 'electron-lab-note.md', 200)),
      ),
      filters: [
        { name: 'Markdown', extensions: ['md'] },
        { name: 'JSON', extensions: ['json'] },
        { name: '文本', extensions: ['txt'] },
      ],
    };
    const win = parent(event);
    const result = win
      ? await dialog.showSaveDialog(win, options)
      : await dialog.showSaveDialog(options);
    return result.canceled || !result.filePath
      ? { canceled: true }
      : { canceled: false, ...giveGrant(result.filePath, 'write', event.sender) };
  });
  ctx.register('file.read', async (payload, event) => {
    const grant = getGrant(payload, 'read', event);
    const stat = await fsp.stat(grant.path);
    if (!stat.isFile() || stat.size > 10_000_000)
      throw new Error('只读取不超过 10 MB 的普通文本文件。');
    return {
      name: path.basename(grant.path),
      path: grant.path,
      content: await fsp.readFile(grant.path, 'utf8'),
      size: stat.size,
    };
  });
  ctx.register('file.write', async (payload, event) => {
    const grant = getGrant(payload, 'write', event);
    const content = textValue(payload.content, '', 1_000_000);
    await fsp.writeFile(grant.path, content, 'utf8');
    ctx.log('info', '已保存授权文件', {
      name: path.basename(grant.path),
      bytes: Buffer.byteLength(content),
    });
    return { path: grant.path, bytes: Buffer.byteLength(content), saved: true };
  });
  ctx.register('file.export', async (payload, event) => {
    const content =
      payload.content === undefined
        ? JSON.stringify(ctx.getWorkspace(), null, 2)
        : textValue(payload.content, '', 1_000_000);
    const filename = path.basename(
      textValue(
        payload.fileName,
        payload.format === 'markdown' ? 'electron-lab-note.md' : 'electron-lab-workspace.json',
        200,
      ),
    );
    const options: Electron.SaveDialogOptions = {
      title: '导出学习资料',
      defaultPath: path.join(app.getPath('documents'), filename),
    };
    const win = parent(event);
    const result = win
      ? await dialog.showSaveDialog(win, options)
      : await dialog.showSaveDialog(options);
    if (result.canceled || !result.filePath) return { canceled: true };
    await fsp.writeFile(result.filePath, content, 'utf8');
    return {
      canceled: false,
      ...giveGrant(result.filePath, 'read', event.sender),
      bytes: Buffer.byteLength(content),
      saved: true,
    };
  });
  ctx.register('file.import', async (_payload, event) => {
    const options: Electron.OpenDialogOptions = {
      title: '导入笔记或工作区备份',
      properties: ['openFile'],
      filters: [{ name: '学习资料', extensions: ['json', 'md', 'txt'] }],
    };
    const win = parent(event);
    const result = win
      ? await dialog.showOpenDialog(win, options)
      : await dialog.showOpenDialog(options);
    if (result.canceled || !result.filePaths[0]) return { canceled: true };
    const filename = result.filePaths[0];
    const stat = await fsp.stat(filename);
    if (!stat.isFile() || stat.size > 1_000_000)
      throw new Error('导入文件必须是不超过 1 MB 的普通文本文件。');
    const content = await fsp.readFile(filename, 'utf8');
    let workspace: Partial<Workspace> | undefined;
    if (path.extname(filename).toLowerCase() === '.json')
      workspace = validateWorkspacePatch(JSON.parse(content), ctx.getWorkspace());
    return {
      canceled: false,
      ...giveGrant(filename, 'read', event.sender),
      content,
      workspace,
      message: '文件已读取；检查内容后可使用工作区保存或新建笔记。现有内容没有被覆盖。',
    };
  });
  ctx.register('file.exportBinary', async (payload, event) => {
    const base64 = textValue(payload.base64, '', 44_739_244);
    const mime = textValue(payload.mime, 'video/webm', 200).split(';')[0];
    if (
      !['video/webm', 'video/mp4', 'audio/webm', 'audio/ogg', 'image/png', 'image/jpeg'].includes(
        mime,
      )
    )
      throw new Error('仅导出教学录音、录屏或截图。');
    if (!base64 || base64.length % 4 !== 0 || !/^[A-Za-z0-9+/]+={0,2}$/.test(base64))
      throw new Error('二进制数据不是有效的 Base64。');
    const bytes = Buffer.from(base64, 'base64');
    if (bytes.length > 32 * 1024 * 1024) throw new Error('教学媒体导出限制为 32 MB，请缩短录制。');
    const filename = path.basename(
      textValue(
        payload.fileName,
        mime.startsWith('image/') ? 'electron-lab-capture.png' : 'electron-lab-recording.webm',
        200,
      ),
    );
    const options: Electron.SaveDialogOptions = {
      title: '导出教学媒体',
      defaultPath: path.join(app.getPath('documents'), filename),
    };
    const win = parent(event);
    const result = win
      ? await dialog.showSaveDialog(win, options)
      : await dialog.showSaveDialog(options);
    if (result.canceled || !result.filePath) return { canceled: true };
    await fsp.writeFile(result.filePath, bytes);
    ctx.log('info', '导出教学媒体', {
      name: path.basename(result.filePath),
      bytes: bytes.length,
      mime,
    });
    return {
      canceled: false,
      ...giveGrant(result.filePath, 'read', event.sender),
      bytes: bytes.length,
      mime,
      saved: true,
    };
  });
  ctx.register('file.drag', (payload, event) => {
    const grant = getGrant(payload, 'read', event);
    if (!fs.existsSync(grant.path) || !fs.statSync(grant.path).isFile())
      throw new Error('拖出的文件已经不存在。');
    const icon = nativeImage
      .createFromDataURL(
        'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
      )
      .resize({ width: 24, height: 24 });
    event.sender.startDrag({ file: grant.path, icon });
    return { started: true, name: path.basename(grant.path) };
  });
  ctx.register('file.watch', (payload, event) => {
    const filename = payload.token
      ? getGrant(payload, 'read', event).path
      : path.join(ctx.dataDir, 'workspace.json');
    if (payload.enabled === false) {
      const entry = watchers.get(filename);
      entry?.owners.delete(event.sender.id);
      if (entry && !entry.owners.size) {
        entry.watcher.close();
        watchers.delete(filename);
      }
      return { watching: false };
    }
    if (!watchers.has(filename) && watchers.size >= 10)
      throw new Error('最多同时监听 10 个教学文件。');
    enrollOwner(event.sender);
    if (!watchers.has(filename)) {
      const watcher = fs.watch(path.dirname(filename), (eventType, name) => {
        if (!name || name.toString() === path.basename(filename))
          ctx.emit('file:changed', {
            eventType,
            name: name?.toString() ?? path.basename(filename),
            path: filename,
          });
      });
      watcher.on('error', (error) => {
        ctx.log('warn', '文件监听失败', error);
        watchers.delete(filename);
      });
      watchers.set(filename, { watcher, owners: new Set() });
    }
    watchers.get(filename)!.owners.add(event.sender.id);
    return {
      watching: true,
      path: filename,
      message: '监听父目录并只接收已授权文件的事件，因此原子写入替换 inode 后仍可继续监听。',
    };
  });
  ctx.register('file.openData', async () => {
    const error = await shell.openPath(ctx.dataDir);
    if (error) throw new Error(error);
    return { opened: true, path: ctx.dataDir };
  });
  ctx.register('window.create', (payload) => {
    const kind = textValue(payload.kind, 'lesson', 40);
    if (
      ![
        'lesson',
        'notes',
        'inspector',
        'frameless',
        'modal',
        'transparent',
        'business-chat',
      ].includes(kind)
    )
      throw new Error('不支持该教学窗口类型。');
    const win = ctx.openWindow(kind);
    return { id: win.id, kind, title: win.getTitle() };
  });
  ctx.register('window.list', () =>
    BrowserWindow.getAllWindows().map((win) => ({
      id: win.id,
      title: win.getTitle(),
      kind: (() => {
        try {
          return new URL(win.webContents.getURL()).searchParams.get('window') ?? 'main';
        } catch {
          return 'loading';
        }
      })(),
      focused: win.isFocused(),
      visible: win.isVisible(),
      bounds: win.getBounds(),
      webContentsId: win.webContents.id,
      processId: win.webContents.getOSProcessId(),
    })),
  );
  ctx.register('window.action', (payload, event) => {
    const win = targetWindow(payload, event);
    const operation = textValue(payload.operation, 'maximize', 50);
    switch (operation) {
      case 'minimize':
        win.minimize();
        break;
      case 'maximize':
        win.isMaximized() ? win.unmaximize() : win.maximize();
        break;
      case 'restore':
        win.restore();
        break;
      case 'fullscreen':
        win.setFullScreen(typeof payload.value === 'boolean' ? payload.value : !win.isFullScreen());
        break;
      case 'alwaysOnTop':
        win.setAlwaysOnTop(
          typeof payload.value === 'boolean' ? payload.value : !win.isAlwaysOnTop(),
        );
        break;
      case 'close':
        if (win === ctx.getMainWindow()) throw new Error('主窗口请使用系统关闭按钮。');
        {
          const id = win.id;
          win.close();
          return { id, operation, closed: true };
        }
      case 'show':
        win.show();
        break;
      case 'hide':
        if (win === ctx.getMainWindow() && !ensureNativeTray())
          throw new Error('隐藏主窗口前需要可用的系统托盘。');
        win.hide();
        break;
      default:
        throw new Error('未知窗口操作。');
    }
    return {
      id: win.id,
      operation,
      maximized: win.isMaximized(),
      fullscreen: win.isFullScreen(),
      alwaysOnTop: win.isAlwaysOnTop(),
    };
  });
  ctx.register('window.bounds', (payload, event) => {
    const win = targetWindow(payload, event);
    const bounds: Partial<Electron.Rectangle> = {};
    for (const key of ['x', 'y', 'width', 'height'] as const)
      if (payload[key] !== undefined) {
        const value = payload[key];
        if (
          typeof value !== 'number' ||
          !Number.isInteger(value) ||
          (['width', 'height'].includes(key)
            ? value < 180 || value > 8000
            : Math.abs(value) > 20000)
        )
          throw new Error('窗口坐标 / 尺寸超出教学范围。');
        bounds[key] = value;
      }
    if (Object.keys(bounds).length) win.setBounds(bounds);
    return win.getBounds();
  });
  ctx.register('window.broadcast', (payload, event) => {
    const data = {
      message: textValue(payload.message, '来自另一个窗口的问候！', 2000),
      senderId: event.sender.id,
      timestamp: new Date().toISOString(),
    };
    ctx.emit('window:message', data);
    return { delivered: BrowserWindow.getAllWindows().length, ...data };
  });
  ctx.register('menu.rebuild', () => {
    buildApplicationMenu(ctx);
    return { rebuilt: true, message: '已重建原生应用菜单；macOS 请查看屏幕顶部。' };
  });
  ctx.register('menu.context', (_payload, event) => {
    const menu = Menu.buildFromTemplate([
      { label: '复制', role: 'copy' },
      { label: '粘贴', role: 'paste' },
      { type: 'separator' },
      { label: '打开学习笔记', click: () => ctx.emit('navigate', { page: 'notes' }) },
      { label: '创建子窗口', click: () => ctx.openWindow('lesson') },
      {
        label: '菜单状态演示',
        type: 'checkbox',
        checked: true,
        click: (item) => ctx.emit('menu:selected', { checked: item.checked, label: item.label }),
      },
      { label: '不可用的操作', enabled: false },
    ]);
    menu.popup({ window: parent(event) });
    return { opened: true };
  });
  ctx.register('logs.read', (payload) => ({
    entries: logger.read(typeof payload.limit === 'number' ? payload.limit : 200),
    path: logger.filename,
    retention: '1 MB / 文件，最多 3 个历史文件',
  }));
  ctx.register('logs.write', (payload) => {
    const level = payload.level ?? 'info';
    if (!['info', 'warn', 'error'].includes(level as string)) throw new Error('日志级别无效。');
    return logger.write(
      level as 'info' | 'warn' | 'error',
      textValue(payload.message, '一条来自渲染进程的教学日志', 10000),
      { source: 'renderer' },
    );
  });
  ctx.register('logs.export', async (_payload, event) => {
    const options: Electron.SaveDialogOptions = {
      title: '导出诊断日志',
      defaultPath: path.join(app.getPath('documents'), 'electron-lab-diagnostics.json'),
    };
    const win = parent(event);
    const result = win
      ? await dialog.showSaveDialog(win, options)
      : await dialog.showSaveDialog(options);
    if (result.canceled || !result.filePath) return { canceled: true };
    await fsp.writeFile(
      result.filePath,
      JSON.stringify(
        {
          generatedAt: new Date().toISOString(),
          version: app.getVersion(),
          platform: process.platform,
          versions: process.versions,
          logs: logger.read(1000),
        },
        null,
        2,
      ),
      'utf8',
    );
    return { exported: true, path: result.filePath };
  });
  ctx.register('logs.open', async () => {
    const error = await shell.openPath(logger.directory);
    if (error) throw new Error(error);
    return { opened: true, path: logger.directory };
  });
  ctx.register('crash.status', () => {
    const filename = path.join(ctx.dataDir, 'crashes', 'reports.jsonl');
    const records = fs.existsSync(filename)
      ? fs
          .readFileSync(filename, 'utf8')
          .trim()
          .split('\n')
          .filter(Boolean)
          .slice(-100)
          .flatMap((line) => {
            try {
              return [JSON.parse(line)];
            } catch {
              return [];
            }
          })
          .reverse()
      : [];
    return {
      enabled: true,
      uploadToServer: false,
      directory: app.getPath('crashDumps'),
      records,
      uploadedReports: crashReporter.getUploadedReports(),
      message: '原生 minidump 和应用错误记录保存在本机，未配置远程上传。',
    };
  });
  ctx.register('crash.simulate', () => {
    const error = new Error('教学错误：可控的 JavaScript 异常，主进程继续运行。');
    recordCrash(ctx, {
      type: 'simulated-js-error',
      simulation: true,
      message: error.message,
      stack: error.stack,
    });
    return { simulation: true, collected: true, message: error.message };
  });
  ctx.register('crash.renderer', async (_payload, event) => {
    const options: Electron.MessageBoxOptions = {
      type: 'warning',
      title: '隔离的崩溃实验',
      message: '创建并终止一个专用教学渲染进程？',
      detail:
        '主窗口与笔记保持运行。专用窗口会显示崩溃状态，诊断面板收集 render-process-gone 事件，之后可点击恢复。',
      buttons: ['取消', '运行实验'],
      cancelId: 0,
      defaultId: 0,
    };
    const win = parent(event);
    const result = win
      ? await dialog.showMessageBox(win, options)
      : await dialog.showMessageBox(options);
    if (result.response !== 1) return { canceled: true };
    if (crashWindow && !crashWindow.isDestroyed()) crashWindow.close();
    crashWindow = ctx.openWindow('crash');
    const doomed = crashWindow;
    const crash = () =>
      setTimeout(() => {
        if (!doomed.isDestroyed()) doomed.webContents.forcefullyCrashRenderer();
      }, 1200);
    if (doomed.webContents.isLoading()) doomed.webContents.once('did-finish-load', crash);
    else crash();
    return { windowId: doomed.id, scheduled: true, message: '专用渲染进程将在 1.2 秒后被终止。' };
  });
  ctx.register('crash.recover', () => {
    if (crashWindow && !crashWindow.isDestroyed()) {
      crashWindow.reload();
      crashWindow.show();
    } else crashWindow = ctx.openWindow('crash');
    ctx.emit('crash:recovered', { windowId: crashWindow.id });
    return { recovered: true, windowId: crashWindow.id };
  });
  app.on('will-quit', () => {
    for (const { watcher } of watchers.values()) watcher.close();
    grants.clear();
  });
}
