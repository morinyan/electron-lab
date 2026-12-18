/** The only capabilities exposed to an isolated renderer. Keep this contract small and reviewable. */
import { BUSINESS_ACTIONS } from './business-contracts';
export interface LabResult<T = unknown> {
  ok: boolean;
  data?: T;
  error?: string;
  code?: string;
}
export interface LabEvent {
  topic: string;
  data: unknown;
  timestamp: string;
}
export interface LabBridge {
  invoke<T = unknown>(action: string, payload?: Record<string, unknown>): Promise<LabResult<T>>;
  onEvent(listener: (event: LabEvent) => void): () => void;
  platform: string;
  versions: { electron: string; chrome: string; node: string };
}
export interface Note {
  id: string;
  title: string;
  body: string;
  updatedAt: string;
  tags: string[];
}
export interface Task {
  id: string;
  title: string;
  done: boolean;
  createdAt: string;
}
export interface Settings {
  theme: 'system' | 'light' | 'dark';
  closeToTray: boolean;
  notifications: boolean;
  autoCheckUpdates: boolean;
  launchAtLogin: boolean;
  shortcut: string;
  updateFeed: string;
  editorFontSize: number;
}
export interface Workspace {
  settings: Settings;
  notes: Note[];
  tasks: Task[];
  completedLessons: string[];
  bookmarks: string[];
}
export const defaultSettings: Settings = {
  theme: 'system',
  closeToTray: false,
  notifications: true,
  autoCheckUpdates: false,
  launchAtLogin: false,
  shortcut: 'CommandOrControl+Shift+L',
  updateFeed: '',
  editorFontSize: 15,
};
export const defaultWorkspace: Workspace = {
  settings: defaultSettings,
  notes: [
    {
      id: 'welcome',
      title: '我的第一份 Electron 学习笔记',
      body: '# 从网页到桌面应用\n\n主进程负责系统能力，渲染进程负责界面，preload 通过 contextBridge 提供有限且安全的桥接。\n\n## 今天的实验\n- 创建一个独立窗口\n- 发送系统通知\n- 观察 IPC 事件\n\n试着修改这份笔记，它会自动保存到本地。',
      updatedAt: '2026-12-17T00:00:00.000Z',
      tags: ['入门', 'IPC'],
    },
  ],
  tasks: [
    {
      id: 'first-window',
      title: '创建第一个子窗口',
      done: false,
      createdAt: '2026-12-17T00:00:00.000Z',
    },
    {
      id: 'first-notification',
      title: '发送一条系统通知',
      done: false,
      createdAt: '2026-12-17T00:00:00.000Z',
    },
    {
      id: 'security',
      title: '理解 contextIsolation 与 sandbox',
      done: false,
      createdAt: '2026-12-17T00:00:00.000Z',
    },
  ],
  completedLessons: [],
  bookmarks: [],
};
export interface ServiceContext {
  register(
    action: string,
    handler: (
      payload: Record<string, unknown>,
      event: import('electron').IpcMainInvokeEvent,
    ) => unknown | Promise<unknown>,
  ): void;
  emit(topic: string, data: unknown): void;
  getMainWindow(): import('electron').BrowserWindow | null;
  getWorkspace(): Workspace;
  saveWorkspace(patch: Partial<Workspace>): Promise<Workspace>;
  mutateWorkspace(transform: (latest: Workspace) => Partial<Workspace>): Promise<Workspace>;
  dataDir: string;
  log(level: 'info' | 'warn' | 'error', message: string, data?: unknown): void;
  openWindow(kind: string): import('electron').BrowserWindow;
}
export const ACTIONS = [
  'app.info',
  'app.metrics',
  'app.paths',
  'app.relaunch',
  'app.about',
  'workspace.get',
  'workspace.save',
  'settings.update',
  'dialog.message',
  'dialog.error',
  'dialog.open',
  'dialog.save',
  'file.read',
  'file.write',
  'file.export',
  'file.import',
  'file.watch',
  'file.openData',
  'window.create',
  'window.list',
  'window.action',
  'window.broadcast',
  'window.bounds',
  'menu.context',
  'menu.rebuild',
  'logs.read',
  'logs.write',
  'logs.export',
  'logs.open',
  'crash.status',
  'crash.simulate',
  'crash.renderer',
  'crash.recover',
  'update.status',
  'update.check',
  'update.download',
  'update.install',
  'update.simulate',
  'update.openRelease',
  'clipboard.read',
  'clipboard.write',
  'clipboard.image',
  'notification.show',
  'notification.schedule',
  'tray.toggle',
  'tray.badge',
  'dock.badge',
  'dock.bounce',
  'taskbar.progress',
  'taskbar.overlay',
  'jumpList.set',
  'shortcuts.register',
  'shortcuts.unregister',
  'shortcuts.status',
  'theme.set',
  'theme.status',
  'screen.info',
  'screen.capture',
  'screen.sources',
  'protocol.status',
  'protocol.open',
  'protocol.register',
  'shell.external',
  'shell.reveal',
  'shell.beep',
  'power.status',
  'power.block',
  'power.unblock',
  'system.info',
  'system.permissions',
  'system.requestMedia',
  'system.accent',
  'session.info',
  'session.cookie',
  'session.clear',
  'session.permission',
  'network.fetch',
  'network.status',
  'network.download',
  'safeStorage.status',
  'safeStorage.encrypt',
  'safeStorage.decrypt',
  'login.status',
  'login.set',
  'web.zoom',
  'web.find',
  'web.print',
  'web.pdf',
  'web.capture',
  'web.devtools',
  'web.view',
  'web.viewClose',
  'web.save',
  'image.create',
  'image.transform',
  'worker.run',
  'worker.cancel',
  'ipc.port',
  'contentProtection.set',
  'accessibility.status',
  'app.badge',
  'native.tabs',
  'file.drag',
  'native.share',
  'native.touchbar',
  'trace.start',
  'trace.stop',
  'session.headers',
  'media.authorize',
  'media.revoke',
  'file.exportBinary',
  'notes.upsert',
  'notes.delete',
  'hybrid.status',
  'hybrid.sqlite.index',
  'hybrid.sqlite.search',
  'hybrid.python.analyze',
  'hybrid.media.generate',
  'hybrid.ai.models',
  'hybrid.ai.generate',
  'hybrid.cancel',
  'hybrid.native.status',
  'hybrid.native.run',
  'hybrid.wasm.run',
  ...BUSINESS_ACTIONS,
] as const;
export type ActionName = (typeof ACTIONS)[number];
