export interface Category {
  id: string;
  title: string;
  description: string;
  icon: string;
}
export interface LessonAction {
  label: string;
  action: string;
  payload?: Record<string, unknown>;
  tone?: 'primary' | 'danger' | 'default';
}
export interface Lesson {
  id: string;
  title: string;
  subtitle: string;
  category: string;
  level: '入门' | '进阶' | '高级';
  duration: number;
  apis: string[];
  description: string;
  principle: string;
  steps: string[];
  pitfalls: string[];
  challenge: string;
  code: string;
  source: string;
  actions: LessonAction[];
  platforms?: string[];
  production?: string;
  coverage: 'interactive' | 'conditional' | 'engineering' | 'extension';
}
export const categories: Category[] = [
  {
    id: 'fundamentals',
    title: '基础与进程',
    description: '生命周期、进程模型与安全通信',
    icon: 'Layers',
  },
  {
    id: 'windows',
    title: '窗口与界面',
    description: '多窗口、菜单、原生视图与导航',
    icon: 'PanelsTopLeft',
  },
  {
    id: 'desktop',
    title: '系统与桌面',
    description: '通知、状态栏、Dock 与系统集成',
    icon: 'Monitor',
  },
  {
    id: 'data',
    title: '文件与数据',
    description: '本地持久化、文件系统与剪贴板',
    icon: 'Database',
  },
  {
    id: 'network',
    title: '网络与浏览器',
    description: '会话、Cookie、下载与浏览器能力',
    icon: 'Globe',
  },
  { id: 'media', title: '媒体与设备', description: '截图、音视频、USB 与蓝牙', icon: 'Video' },
  {
    id: 'performance',
    title: '性能与诊断',
    description: '后台任务、性能、日志与崩溃',
    icon: 'Activity',
  },
  {
    id: 'distribution',
    title: '构建与发布',
    description: '打包、签名、更新与持续交付',
    icon: 'Package',
  },
  {
    id: 'security',
    title: '安全与权限',
    description: '沙箱、权限、CSP 与内容保护',
    icon: 'Shield',
  },
  {
    id: 'advanced',
    title: '高级集成',
    description: '系统特性、商店服务与扩展实践',
    icon: 'FlaskConical',
  },
];
const api = (slug: string) => `https://www.electronjs.org/docs/latest/api/${slug}`;
const guide = (slug: string) => `https://www.electronjs.org/docs/latest/tutorial/${slug}`;
type Seed = Omit<Lesson, 'subtitle' | 'level' | 'duration' | 'coverage'> &
  Partial<Pick<Lesson, 'subtitle' | 'level' | 'duration' | 'coverage'>>;
const lesson = (seed: Seed): Lesson => ({
  subtitle: seed.apis.join(' · '),
  level: '进阶',
  duration: 15,
  coverage: seed.actions.length ? 'interactive' : 'extension',
  ...seed,
  code: seed.code.trim(),
});
const action = (label: string, name: string, payload?: Record<string, unknown>): LessonAction => ({
  label,
  action: name,
  ...(payload ? { payload } : {}),
});
export const lessons: Lesson[] = [
  lesson({
    id: 'lifecycle',
    title: '应用生命周期',
    category: 'fundamentals',
    level: '入门',
    duration: 12,
    apis: ['app', 'process'],
    description:
      '理解 ready、activate、window-all-closed 与 before-quit，让应用在不同操作系统上按预期启动和退出。',
    principle:
      '主进程管理应用生命周期。多数原生模块只能在 app.whenReady() 之后使用；macOS 关闭最后一个窗口通常保留应用进程。',
    steps: [
      '读取当前版本、平台与是否打包。',
      '创建子窗口并关闭，观察应用仍然运行。',
      '从原生菜单查看“关于”，观察主进程响应。',
    ],
    pitfalls: ['在 ready 之前创建窗口会失败。', '退出、关闭窗口与隐藏到状态栏是不同的行为。'],
    challenge: '绘制启动到退出的事件顺序，并说明 macOS 点击 Dock 图标时如何重新创建窗口。',
    code: `import { app, BrowserWindow } from 'electron';
let mainWindow: BrowserWindow | null = null;
function createWindow() {
  mainWindow = new BrowserWindow({ width: 1100, height: 760 });
  mainWindow.loadURL('lab://app/index.html');
  mainWindow.on('closed', () => { mainWindow = null; });
}
app.whenReady().then(createWindow);
app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) createWindow();
});
app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
app.on('before-quit', () => console.info('释放资源'));`,
    source: api('app'),
    actions: [action('读取应用信息', 'app.info'), action('关于应用', 'app.about')],
  }),
  lesson({
    id: 'process-model',
    title: '主进程、渲染进程与预加载',
    category: 'fundamentals',
    level: '入门',
    apis: ['BrowserWindow', 'process', 'webFrameMain'],
    description: '把网页界面与操作系统能力分开，查看应用实际创建了哪些进程。',
    principle:
      '一个应用拥有一个主进程和多个渲染进程，GPU、Utility 等进程由 Chromium 管理。preload 在隔离世界运行，不能把 Node 权限直接交给页面。',
    steps: [
      '读取进程指标并识别 Browser、Tab 与 GPU 类型。',
      '打开子窗口后重新读取指标。',
      '对照 preload.cjs 与 main.cjs 理解调用链。',
    ],
    pitfalls: ['渲染进程没有可靠的直接文件系统权限。', '一个窗口不总是只对应一个操作系统进程。'],
    challenge: '为一个包含三个窗口和远程网页视图的应用画出进程与信任边界。',
    code: `import { app, BrowserWindow } from 'electron';
import path from 'node:path';
await app.whenReady();
const win = new BrowserWindow({
  webPreferences: {
    preload: path.join(__dirname, 'preload.cjs'),
    contextIsolation: true,
    sandbox: true,
    nodeIntegration: false
  }
});
console.table(app.getAppMetrics());
console.log(win.webContents.mainFrame.url);
console.log(process.versions.electron);
await win.loadURL('lab://app/index.html');`,
    source: guide('process-model'),
    actions: [
      action('查看进程指标', 'app.metrics'),
      action('新建观察窗口', 'window.create', { kind: 'inspector' }),
    ],
  }),
  lesson({
    id: 'context-bridge',
    title: '安全的 contextBridge',
    category: 'fundamentals',
    level: '入门',
    apis: ['contextBridge', 'ipcRenderer'],
    description: '用一份有限的桥接契约，把渲染端按钮连接到主进程的安全能力。',
    principle:
      'contextBridge 把允许的函数复制到页面世界。不要暴露 ipcRenderer 本身、事件对象或任意渠道发送器；本应用还会在主进程校验动作白名单与来源。',
    steps: [
      '阅读 shared/contracts.ts 中的 LabBridge。',
      '在页面点击获取应用信息。',
      '尝试未知动作并观察统一错误，而不是获得任意 Node 调用。',
    ],
    pitfalls: [
      'contextIsolation 不等于无需校验 IPC。',
      'Electron 29 起 ipcRenderer 不能直接通过 contextBridge 传递。',
    ],
    challenge: '为文件导出新增一个有限桥接接口，明确参数长度与来源检查。',
    code: `// preload：只向页面提供业务函数
import { contextBridge, ipcRenderer } from 'electron';
declare global { interface Window { desktop: {
  getInfo: () => Promise<unknown>;
  onChanged: (listener: (value: unknown) => void) => () => void;
} } }
contextBridge.exposeInMainWorld('desktop', {
  getInfo: () => ipcRenderer.invoke('app:get-info'),
  onChanged: (listener: (value: unknown) => void) => {
    const wrapped = (_event: unknown, value: unknown) => listener(value);
    ipcRenderer.on('app:changed', wrapped);
    return () => ipcRenderer.removeListener('app:changed', wrapped);
  }
});
// renderer：页面只看到这些函数
const info = await window.desktop.getInfo();
const unsubscribe = window.desktop.onChanged(console.log);
console.log(info);
unsubscribe();`,
    source: api('context-bridge'),
    actions: [action('调用安全桥接', 'app.info')],
  }),
  lesson({
    id: 'ipc',
    title: 'IPC 请求、响应与事件',
    category: 'fundamentals',
    level: '入门',
    apis: ['ipcMain', 'ipcRenderer'],
    description: '观察一次按钮操作如何跨进程执行，以及事件如何送回所有窗口。',
    principle:
      'invoke/handle 用于有返回值的请求；webContents.send/on 用于异步通知。IPC 使用结构化克隆，DOM、函数、原生对象不能随意传递。',
    steps: [
      '发送一次窗口广播。',
      '在底部事件面板观察 window:message。',
      '打开第二个窗口，再广播并观察两个接收者。',
    ],
    pitfalls: [
      '不要把 IpcRendererEvent 暴露给页面。',
      '订阅需要返回取消函数，避免热重载与重复挂载累积监听器。',
    ],
    challenge: '设计一个带请求 ID 的可取消长任务协议，并区分成功、失败与取消。',
    code: `import { ipcMain, BrowserWindow } from 'electron';
ipcMain.handle('notes:list', async (event) => {
  if (event.senderFrame !== event.sender.mainFrame) {
    throw new Error('仅接受顶层受信任页面');
  }
  return [{ id: '1', title: 'IPC 学习笔记' }];
});
function broadcast(value: unknown) {
  for (const win of BrowserWindow.getAllWindows()) {
    if (!win.isDestroyed()) {
      win.webContents.send('notes:changed', value);
    }
  }
}
broadcast({ revision: 1 });`,
    source: guide('ipc'),
    actions: [
      action('广播学习消息', 'window.broadcast', {
        message: '你好，来自 Electron Lab 的 IPC 消息！',
      }),
    ],
  }),
  lesson({
    id: 'ipc-port',
    title: 'MessagePort 与消息通道',
    category: 'fundamentals',
    level: '高级',
    apis: ['MessageChannelMain', 'MessagePortMain'],
    description: '建立专用消息通道，理解端口转移与高频数据的通信方式。',
    principle:
      'MessageChannelMain 创建一对端口；postMessage 可以把端口转移到渲染进程。端口不是普通可克隆对象，必须放在 transfer 列表中。',
    steps: [
      '运行端口往返演示。',
      '查看返回的消息与耗时。',
      '阅读端口 start、close 与窗口销毁时的释放逻辑。',
    ],
    pitfalls: [
      '发送端口后不能继续按原所有权使用它。',
      '忘记 port.start() 或未监听端口会导致消息看似丢失。',
    ],
    challenge: '把大批量数据处理进度从普通 IPC 改为专用端口，并加入背压。',
    code: `import { MessageChannelMain, BrowserWindow } from 'electron';
const win = BrowserWindow.getFocusedWindow();
if (!win) throw new Error('没有活动窗口');
const { port1, port2 } = new MessageChannelMain();
port1.on('message', ({ data }) => {
  console.log('收到', data);
  port1.postMessage({ kind: 'ack', value: data });
});
port1.start();
win.webContents.postMessage('lab:port', { kind: 'connect' }, [port2]);
win.on('closed', () => port1.close());
// preload 中监听 ipcRenderer 的 lab:port
// 然后通过 window.postMessage 转移 event.ports
// 页面需要验证 source 与消息类型，再接管端口
// 关闭窗口或取消任务时关闭剩余端口`,
    source: api('message-channel-main'),
    actions: [action('端口往返演示', 'ipc.port')],
  }),
  lesson({
    id: 'single-instance',
    title: '单实例与第二次启动',
    category: 'fundamentals',
    apis: ['app.requestSingleInstanceLock', 'second-instance'],
    description: '避免重复启动多个应用进程，让第二次启动和深链接定位到已有窗口。',
    principle:
      '单实例锁必须尽早申请。第二实例退出，首实例通过 second-instance 接收启动参数并恢复窗口；macOS 的协议唤起另走 open-url。',
    steps: [
      '读取协议与单实例状态。',
      '打开一个教学深链接。',
      '查看事件面板中的 protocol:received。',
    ],
    pitfalls: ['第二次启动参数不能当作可信命令执行。', 'Windows/Linux 与 macOS 的协议入口不同。'],
    challenge: '为应用增加安全的文件关联启动，在已有窗口中打开文件而不是重复启动。',
    code: `import { app, BrowserWindow } from 'electron';
const locked = app.requestSingleInstanceLock();
if (!locked) app.quit();
else {
  app.on('second-instance', (_event, argv) => {
    const win = BrowserWindow.getAllWindows()[0];
    if (win?.isMinimized()) win.restore();
    win?.show();
    win?.focus();
    const link = argv.find((arg) => arg.startsWith('electron-lab://'));
    if (link) console.log(new URL(link).pathname);
  });
  app.on('open-url', (event, url) => {
    event.preventDefault();
    console.log('验证协议与路径后处理', url);
  });
}`,
    source: api('app'),
    actions: [
      action('查看协议状态', 'protocol.status'),
      action('唤起教学深链接', 'protocol.open', { url: 'electron-lab://lesson/ipc' }),
    ],
    production: '开发模式下的内部路由演示与安装后操作系统协议注册分开验证。',
  }),
  lesson({
    id: 'browser-window',
    title: '创建原生窗口',
    category: 'windows',
    level: '入门',
    apis: ['BrowserWindow', 'webContents'],
    description: '创建有独立生命周期的原生窗口，并控制尺寸、标题与显示时机。',
    principle:
      'BrowserWindow 结合系统窗口和 Chromium 页面。持有窗口引用并在 closed 时释放，使用 ready-to-show 避免启动白屏。',
    steps: [
      '创建一个课程窗口。',
      '在窗口列表查看它的 ID 和边界。',
      '关闭它并观察 closed 事件与列表变化。',
    ],
    pitfalls: [
      '失去引用可能导致窗口被垃圾回收。',
      'show:false 需要明确显示时机，不能永远等待未触发的事件。',
    ],
    challenge: '新增一个最小尺寸 600×400 的工具窗口，并实现父窗口关闭时一起关闭。',
    code: `import { app, BrowserWindow } from 'electron';
await app.whenReady();
let tool: BrowserWindow | null = new BrowserWindow({
  title: 'Electron 工具窗口',
  width: 780, height: 560, minWidth: 600, minHeight: 400,
  show: false,
  webPreferences: { sandbox: true, contextIsolation: true }
});
tool.once('ready-to-show', () => tool?.show());
tool.on('closed', () => { tool = null; });
await tool.loadURL('lab://app/index.html?window=lesson');
console.log(tool?.id);
console.log(tool?.getBounds());
console.log(tool?.webContents.id);
// 生产窗口的 preload 与导航限制同样需要配置`,
    source: api('browser-window'),
    actions: [
      action('创建课程窗口', 'window.create', { kind: 'lesson' }),
      action('查看窗口列表', 'window.list'),
    ],
  }),
  lesson({
    id: 'multi-window',
    title: '多窗口协作',
    category: 'windows',
    apis: ['BrowserWindow', 'webContents.send'],
    description: '让笔记窗口与主窗口共享数据，验证跨窗口事件通知。',
    principle:
      '主进程集中保存共享状态，再把状态变化广播给各窗口。窗口间直接共享 JavaScript 变量不会自动同步。',
    steps: ['创建独立笔记窗口。', '在主窗口发送广播。', '在任一窗口更新笔记，观察共享存储与事件。'],
    pitfalls: ['并发保存需要串行化或版本号。', '关闭窗口后不要向已经销毁的 webContents 发送消息。'],
    challenge: '实现带文档 ID 的多笔记窗口，重复打开同一文档时聚焦已有窗口。',
    code: `import { BrowserWindow } from 'electron';
const documents = new Map<string, BrowserWindow>();
function openDocument(id: string) {
  const existing = documents.get(id);
  if (existing && !existing.isDestroyed()) {
    existing.show(); existing.focus(); return existing;
  }
  const win = new BrowserWindow({ width: 700, height: 600 });
  documents.set(id, win);
  win.on('closed', () => documents.delete(id));
  win.loadURL('lab://app/index.html?document=' + encodeURIComponent(id));
  return win;
}
const noteWindow = openDocument('welcome');
noteWindow.webContents.once('did-finish-load', () => {
  noteWindow.webContents.send('document:changed', { id: 'welcome' });
});`,
    source: api('browser-window'),
    actions: [
      action('打开笔记窗口', 'window.create', { kind: 'notes' }),
      action('广播消息', 'window.broadcast', { message: '多窗口同步实验' }),
    ],
  }),
  lesson({
    id: 'modal-window',
    title: '模态窗口与原生弹窗',
    category: 'windows',
    level: '入门',
    apis: ['BrowserWindow.parent', 'dialog'],
    description: '比较应用内弹层、独立模态窗口与系统原生弹窗的行为。',
    principle:
      'modal:true 必须配合 parent，模态窗口阻止父窗口输入。dialog 提供操作系统原生选择器与确认框。',
    steps: [
      '打开模态教学窗口。',
      '尝试点击父窗口并观察限制。',
      '再打开系统消息框，比较视觉与返回值。',
    ],
    pitfalls: ['模态窗口不能代替业务状态管理。', 'macOS sheet 的显示行为与 Windows/Linux 不同。'],
    challenge: '设计一个导出向导，使用模态窗口收集选项，原生保存对话框确定路径。',
    code: `import { BrowserWindow, dialog } from 'electron';
const parent = BrowserWindow.getFocusedWindow();
if (!parent) throw new Error('缺少父窗口');
const modal = new BrowserWindow({
  parent, modal: true, width: 520, height: 380,
  resizable: false, show: false,
  webPreferences: { sandbox: true, contextIsolation: true }
});
modal.once('ready-to-show', () => modal.show());
await modal.loadURL('lab://app/index.html?window=modal');
const result = await dialog.showMessageBox(parent, {
  type: 'info', title: '保存完成', message: '笔记已经保存',
  buttons: ['继续学习', '查看笔记'], cancelId: 0
});
console.log(result.response);`,
    source: api('dialog'),
    actions: [
      action('打开模态窗口', 'window.create', { kind: 'modal' }),
      action('系统消息弹窗', 'dialog.message'),
    ],
  }),
  lesson({
    id: 'frameless-window',
    title: '无边框与自定义标题栏',
    category: 'windows',
    apis: ['BrowserWindow.frame', 'titleBarStyle'],
    description: '制作可拖动标题栏和自定义窗口按钮，保留桌面操作习惯。',
    principle:
      '无边框窗口由前端负责拖拽区域与控制按钮。macOS hiddenInset 可保留红黄绿按钮，Windows 可使用 titleBarOverlay。',
    steps: [
      '打开无边框窗口。',
      '拖动标题区域并点击窗口控制按钮。',
      '观察 CSS app-region:drag 与 no-drag 的边界。',
    ],
    pitfalls: [
      '可拖动区域中的按钮需要 no-drag。',
      '自绘标题栏要补齐键盘、可访问名称与高对比度支持。',
    ],
    challenge: '为自定义标题栏加入双击最大化和窗口失焦状态。',
    code: `import { BrowserWindow } from 'electron';
const win = new BrowserWindow({
  width: 720, height: 520, frame: false,
  titleBarStyle: 'hiddenInset',
  webPreferences: { sandbox: true, contextIsolation: true }
});
await win.loadURL('lab://app/index.html?window=frameless');
// renderer.css
// .titlebar { -webkit-app-region: drag; }
// .titlebar button { -webkit-app-region: no-drag; }
// 通过经过验证的 IPC 调用窗口操作
win.on('focus', () => win.webContents.send('window:focus', true));
win.on('blur', () => win.webContents.send('window:focus', false));
win.on('maximize', () => win.webContents.send('window:maximized', true));
win.on('unmaximize', () => win.webContents.send('window:maximized', false));`,
    source: guide('custom-title-bar'),
    actions: [action('打开无边框窗口', 'window.create', { kind: 'frameless' })],
  }),
  lesson({
    id: 'transparent-offscreen',
    title: '透明窗口与离屏渲染',
    category: 'windows',
    level: '高级',
    apis: ['BrowserWindow.transparent', 'offscreen', 'paint'],
    description: '认识桌面浮层、透明窗口和输出位图的离屏渲染工作方式。',
    principle:
      '透明窗口仍然是系统窗口；offscreen 模式把渲染结果通过 paint 事件输出。它们服务于不同场景，离屏窗口必须主动控制帧率与资源释放。',
    steps: [
      '打开透明教学窗口。',
      '比较背景与鼠标命中行为。',
      '阅读离屏 paint 示例，尝试生成一张预览图。',
    ],
    pitfalls: [
      '透明和可调整大小的行为存在平台差异。',
      '隐藏窗口仍可能消耗 CPU/GPU；离屏任务要及时关闭。',
    ],
    challenge: '实现只渲染一次的离屏文档缩略图服务，加入超时和窗口回收。',
    code: `import { BrowserWindow } from 'electron';
import { writeFile } from 'node:fs/promises';
const win = new BrowserWindow({
  show: false, width: 800, height: 600,
  webPreferences: { offscreen: true, sandbox: true }
});
win.webContents.setFrameRate(15);
win.webContents.once('paint', async (_event, _dirty, image) => {
  win.webContents.stopPainting();
  await writeFile('preview.png', image.toPNG());
  win.destroy();
});
await win.loadURL('lab://app/index.html');
const timeout = setTimeout(() => win.destroy(), 10000);
win.on('closed', () => clearTimeout(timeout));`,
    source: guide('offscreen-rendering'),
    actions: [action('透明窗口演示', 'window.create', { kind: 'transparent' })],
    coverage: 'conditional',
    production: '互动演示透明窗口；离屏渲染作为源码实验，需本机 GPU 与平台验证。',
  }),
  lesson({
    id: 'window-controls',
    title: '窗口控制与置顶',
    category: 'windows',
    apis: ['minimize', 'maximize', 'setFullScreen', 'setAlwaysOnTop'],
    description: '控制窗口最小化、最大化、全屏和置顶，观察状态转换。',
    principle:
      '窗口控制由主进程执行。全屏转换可能异步发生，UI 应以事件确认状态，而不只是相信按钮点击。',
    steps: [
      '将当前窗口最大化并恢复。',
      '打开全屏，再用 Esc 或菜单退出。',
      '测试置顶后恢复普通层级。',
    ],
    pitfalls: [
      'macOS 全屏会进入独立空间，状态切换不是同步完成。',
      '置顶窗口可能遮挡其他应用，退出时应恢复状态。',
    ],
    challenge: '把窗口状态同步到标题栏按钮，处理用户从系统菜单改变状态的情况。',
    code: `import { BrowserWindow } from 'electron';
const win = BrowserWindow.getFocusedWindow();
if (!win) throw new Error('没有活动窗口');
win.maximize();
console.log(win.isMaximized());
win.unmaximize();
win.setAlwaysOnTop(true, 'floating');
console.log(win.isAlwaysOnTop());
win.setAlwaysOnTop(false);
win.on('enter-full-screen', () => console.log('进入全屏'));
win.on('leave-full-screen', () => console.log('退出全屏'));
win.setFullScreen(true);
// 退出全屏由用户操作或下一次明确调用
// win.setFullScreen(false);
// close() 触发可取消 close，destroy() 立即销毁`,
    source: api('browser-window'),
    actions: [
      action('切换最大化', 'window.action', { operation: 'maximize' }),
      action('恢复最小化窗口', 'window.action', { operation: 'restore' }),
      action('切换全屏', 'window.action', { operation: 'fullscreen' }),
      action('切换置顶', 'window.action', { operation: 'alwaysOnTop' }),
    ],
  }),
  lesson({
    id: 'window-state',
    title: '窗口位置与状态持久化',
    category: 'windows',
    apis: ['getBounds', 'setBounds', 'screen'],
    description: '保存尺寸和位置，并处理显示器变化导致的窗口越界。',
    principle:
      '保存普通窗口边界，再单独保存最大化状态。恢复前与当前显示器工作区求交，避免窗口落到已移除的外接显示器。',
    steps: ['读取窗口边界。', '拖动或调整尺寸后再次读取。', '对照显示器工作区，判断窗口是否可见。'],
    pitfalls: [
      '不要直接保存全屏或最大化后的边界当作普通尺寸。',
      '屏幕坐标是 DIP，不一定等于设备像素。',
    ],
    challenge: '实现退出重启后的窗口恢复，并模拟移除第二块显示器。',
    code: `import { BrowserWindow, screen } from 'electron';
const saved = { x: 90, y: 90, width: 1100, height: 760 };
const display = screen.getDisplayMatching(saved);
const area = display.workArea;
const bounds = {
  x: Math.max(area.x, Math.min(saved.x, area.x + area.width - 400)),
  y: Math.max(area.y, Math.min(saved.y, area.y + area.height - 300)),
  width: Math.min(saved.width, area.width),
  height: Math.min(saved.height, area.height)
};
const win = new BrowserWindow(bounds);
win.on('close', () => {
  console.log(win.getNormalBounds());
  console.log({ maximized: win.isMaximized() });
});`,
    source: api('screen'),
    actions: [action('读取窗口边界', 'window.bounds'), action('查看显示器', 'screen.info')],
  }),
  lesson({
    id: 'native-menus',
    title: '原生应用菜单',
    category: 'windows',
    level: '入门',
    apis: ['Menu', 'MenuItem'],
    description: '把文件、编辑、视图、窗口和帮助操作放进系统菜单。',
    principle:
      'Menu.buildFromTemplate 声明原生菜单。role 复用系统编辑行为；accelerator 定义窗口级快捷键，macOS 首菜单应遵循应用菜单惯例。',
    steps: [
      '查看系统菜单栏中的学习导航。',
      '使用复制粘贴与缩放菜单。',
      '重建菜单并观察主题选中状态。',
    ],
    pitfalls: [
      '菜单 accelerator 与 globalShortcut 的作用域不同。',
      'macOS 与 Windows 菜单结构不能完全照搬。',
    ],
    challenge: '加入最近打开文档菜单，在菜单点击后广播页面导航事件。',
    code: `import { Menu, app } from 'electron';
const template: Electron.MenuItemConstructorOptions[] = [
  ...(process.platform === 'darwin' ? [{ role: 'appMenu' as const }] : []),
  { label: '文件', submenu: [
    { label: '新建笔记', accelerator: 'CmdOrCtrl+N', click: () => console.log('新建') },
    { type: 'separator' }, { role: 'quit' }
  ] },
  { role: 'editMenu' },
  { role: 'viewMenu' },
  { role: 'windowMenu' },
  { label: '帮助', submenu: [{ label: '关于', click: () => app.showAboutPanel() }] }
];
const menu = Menu.buildFromTemplate(template);
Menu.setApplicationMenu(menu);
console.log(menu.items.map((item) => item.label));`,
    source: api('menu'),
    actions: [action('重建应用菜单', 'menu.rebuild'), action('查看关于', 'app.about')],
  }),
  lesson({
    id: 'context-menus',
    title: '右键菜单与操作上下文',
    category: 'windows',
    apis: ['Menu.popup', 'context-menu'],
    description: '根据当前选区和点击目标生成系统右键菜单。',
    principle:
      'webContents 的 context-menu 事件提供选区、编辑状态与坐标。主进程按上下文生成菜单，而不是执行页面传来的任意函数。',
    steps: ['选择页面中的一段文字。', '打开原生上下文菜单。', '比较有选区与无选区时的可用操作。'],
    pitfalls: [
      '不能把页面传来的字符串直接当成菜单 role 或命令。',
      '链接地址与文件路径同样需要白名单校验。',
    ],
    challenge: '为笔记卡片加入打开独立窗口、导出与收藏操作。',
    code: `import { Menu, BrowserWindow } from 'electron';
const win = BrowserWindow.getFocusedWindow();
if (!win) throw new Error('没有活动窗口');
win.webContents.on('context-menu', (_event, params) => {
  const menu = Menu.buildFromTemplate([
    { role: 'copy', enabled: Boolean(params.selectionText) },
    { role: 'paste', enabled: params.isEditable },
    { type: 'separator' },
    { label: '学习笔记', click: () => {
      win.webContents.send('navigate', { page: 'notes' });
    } }
  ]);
  menu.popup({ window: win });
});
// 监听器应随窗口销毁一起释放`,
    source: api('menu'),
    actions: [action('打开原生右键菜单', 'menu.context')],
  }),
  lesson({
    id: 'webcontents-view',
    title: 'WebContentsView 与组合视图',
    category: 'windows',
    level: '高级',
    apis: ['BaseWindow', 'View', 'WebContentsView'],
    description: '在窗口里嵌入独立的远程文档视图，学习现代原生视图组合方式。',
    principle:
      'WebContentsView 用独立 webContents 承载网页，作为 contentView 的子视图管理。远程内容不使用教学 preload，关闭宿主时必须释放它的 webContents。',
    steps: [
      '打开官方文档视图。',
      '调整窗口，观察原生子视图尺寸。',
      '关闭文档视图，确认进程与资源被释放。',
    ],
    pitfalls: [
      'WebContentsView 不是 DOM，CSS 无法直接管理它的布局。',
      '从父视图移除后仍需关闭 webContents。',
    ],
    challenge: '实现两个独立网页标签并限制所有新窗口与外部导航。',
    code: `import { BaseWindow, WebContentsView } from 'electron';
const win = new BaseWindow({ width: 1000, height: 720 });
const view = new WebContentsView({
  webPreferences: { sandbox: true, nodeIntegration: false, contextIsolation: true }
});
win.contentView.addChildView(view);
const layout = () => {
  const { width, height } = win.getContentBounds();
  view.setBounds({ x: 0, y: 0, width, height });
};
win.on('resize', layout); layout();
view.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
await view.webContents.loadURL('https://www.electronjs.org/docs/latest');
win.on('closed', () => { view.webContents.close(); });
// 远程视图不连接应用的特权 preload`,
    source: api('web-contents-view'),
    actions: [action('打开官方文档视图', 'web.view'), action('关闭文档视图', 'web.viewClose')],
  }),
  lesson({
    id: 'webcontents-tools',
    title: '页面查找、缩放与开发工具',
    category: 'windows',
    apis: ['webContents.findInPage', 'setZoomFactor', 'openDevTools'],
    description: '复用 Chromium 的页面查找、缩放与开发者工具。',
    principle:
      '页面操作作用于指定 webContents。findInPage 异步产生 found-in-page 事件；缩放状态需要与界面同步。',
    steps: [
      '查找页面中的 Electron。',
      '调整缩放后恢复 100%。',
      '打开 DevTools，观察页面与 IPC 日志。',
    ],
    pitfalls: [
      '查找请求 ID 用于区分连续输入的结果。',
      '生产版 DevTools 策略需要明确，不应把任意 JS 执行接口暴露给页面。',
    ],
    challenge: '实现带上一项、下一项、匹配数量的查找条，并支持 Esc 关闭。',
    code: `import { BrowserWindow } from 'electron';
const contents = BrowserWindow.getFocusedWindow()?.webContents;
if (!contents) throw new Error('没有活动页面');
contents.on('found-in-page', (_event, result) => {
  console.log(result.requestId, result.activeMatchOrdinal, result.matches);
});
const requestId = contents.findInPage('Electron', { forward: true });
console.log('查询请求', requestId);
contents.setZoomFactor(1.1);
console.log(contents.getZoomFactor());
contents.openDevTools({ mode: 'detach' });
// 清理查找状态时调用
contents.stopFindInPage('clearSelection');
contents.setZoomFactor(1);
// 高频搜索应在 renderer 做防抖`,
    source: api('web-contents'),
    actions: [
      action('查找 Electron', 'web.find', { text: 'Electron' }),
      action('缩放 110%', 'web.zoom', { factor: 1.1 }),
      action('恢复 100%', 'web.zoom', { factor: 1 }),
      action('打开开发工具', 'web.devtools'),
    ],
  }),
  lesson({
    id: 'navigation-history',
    title: '导航历史与加载生命周期',
    category: 'network',
    apis: ['navigationHistory', 'did-finish-load', 'did-fail-load'],
    description: '把浏览器的前进、后退、刷新与加载错误映射成桌面应用可观测的状态。',
    principle:
      'webContents.navigationHistory 管理页面级历史；应用内部路由与网页导航不是同一套状态。加载失败、进程退出与离线需要分别处理。',
    steps: [
      '打开官方文档视图。',
      '阅读 canGoBack/goBack 的页面导航代码。',
      '对照内部课程路由，解释两种历史的区别。',
    ],
    pitfalls: [
      '旧的 webContents.goBack 系列接口应迁移到 navigationHistory。',
      '不能因 did-fail-load 就自动放行未知域名。',
    ],
    challenge: '为文档视图添加后退、前进、重载与网络失败恢复条。',
    code: `import { WebContentsView } from 'electron';
const view = new WebContentsView({ webPreferences: { sandbox: true } });
const wc = view.webContents;
wc.on('did-start-loading', () => console.log('加载中'));
wc.on('did-stop-loading', () => console.log('加载结束'));
wc.on('did-fail-load', (_event, code, description, url) => {
  console.warn({ code, description, url });
});
await wc.loadURL('https://www.electronjs.org/docs/latest');
const history = wc.navigationHistory;
console.log(history.canGoBack(), history.canGoForward());
if (history.canGoBack()) history.goBack();
// 按钮状态还应在 did-navigate / did-navigate-in-page 后刷新
wc.reload();
// 页面退出时调用 wc.close()`,
    source: api('web-contents'),
    actions: [action('打开文档视图', 'web.view')],
    coverage: 'conditional',
    production: '本实验打开真实文档视图；历史工具栏作为扩展练习。',
  }),
  lesson({
    id: 'notifications',
    title: '系统通知与定时提醒',
    category: 'desktop',
    level: '入门',
    apis: ['Notification'],
    description: '发送桌面通知，处理点击与关闭，并设置一条短时学习提醒。',
    principle:
      '主进程 Notification 调用系统通知中心。是否支持、系统授权、勿扰模式和应用身份共同决定通知是否显示。',
    steps: [
      '检查通知支持状态并发送通知。',
      '设置五秒后的学习提醒。',
      '点击系统通知，观察应用恢复与事件反馈。',
    ],
    pitfalls: [
      'show() 成功调用不等于用户已经看见通知。',
      'Windows 正式通知需要正确的 AppUserModelID 与安装身份。',
    ],
    challenge: '实现持久化提醒队列，区分过期提醒、已发送与用户取消。',
    code: `import { Notification, BrowserWindow } from 'electron';
if (!Notification.isSupported()) throw new Error('系统不支持通知');
const notification = new Notification({
  title: 'Electron 学习提醒',
  body: '你的 IPC 实验已经完成',
  silent: false
});
notification.on('click', () => {
  const win = BrowserWindow.getAllWindows()[0];
  win?.show(); win?.focus();
});
notification.on('close', () => console.log('通知关闭'));
notification.on('failed', (_event, error) => console.warn(error));
notification.show();
// 保存 Notification 引用直至关闭，定时器要在退出时清理`,
    source: api('notification'),
    actions: [
      action('发送系统通知', 'notification.show', {
        title: 'Electron Lab',
        body: '你已经调用了真实系统通知 API。',
      }),
      action('5 秒学习提醒', 'notification.schedule', {
        seconds: 5,
        title: '学习提醒',
        body: '继续探索 Electron 的桌面能力。',
      }),
      action('取消提醒', 'notification.schedule', { cancel: true }),
    ],
    coverage: 'conditional',
    production: '通知显示取决于系统授权、勿扰模式和打包身份。',
  }),
  lesson({
    id: 'tray',
    title: '状态栏与系统托盘',
    category: 'desktop',
    apis: ['Tray', 'Menu', 'nativeImage'],
    description: '在 macOS 状态栏或 Windows/Linux 系统托盘中提供常驻操作入口。',
    principle:
      'Tray 持有原生图标、菜单与事件。必须保留引用；关闭到托盘与真正退出需要两个明确的流程。',
    steps: [
      '启用状态栏图标。',
      '从图标菜单显示主窗口或发送提醒。',
      '关闭图标，并确认应用仍可正常退出。',
    ],
    pitfalls: [
      'macOS 推荐模板图像以适配深浅色菜单栏。',
      'Linux 桌面环境可能不支持托盘或单击事件。',
    ],
    challenge: '为托盘增加任务数量和暂停提醒操作，并保持菜单状态与设置同步。',
    code: `import { Tray, Menu, nativeImage, app } from 'electron';
const icon = nativeImage.createFromPath('trayTemplate.png');
icon.setTemplateImage(true);
let tray: Tray | null = new Tray(icon);
tray.setToolTip('Electron Lab');
tray.setContextMenu(Menu.buildFromTemplate([
  { label: '显示主窗口', click: () => console.log('显示窗口') },
  { type: 'separator' },
  { label: '退出', click: () => app.quit() }
]));
tray.on('click', () => console.log('托盘点击'));
app.on('before-quit', () => {
  tray?.destroy();
  tray = null;
});`,
    source: api('tray'),
    actions: [
      action('切换状态栏图标', 'tray.toggle'),
      action('更新状态栏提示', 'tray.badge', { text: '3' }),
    ],
    coverage: 'conditional',
  }),
  lesson({
    id: 'dock-taskbar',
    title: 'Dock、任务栏与跳转列表',
    category: 'desktop',
    apis: ['app.dock', 'setProgressBar', 'setOverlayIcon', 'setJumpList'],
    description: '使用系统应用入口展示角标、下载进度与常用操作。',
    principle:
      'macOS Dock、Windows 任务栏与 Linux 启动器能力不同，需要平台分支。进度条属于窗口，Dock 角标属于应用。',
    steps: [
      '在 macOS 设置 Dock 角标，在 Windows 设置任务栏进度。',
      '测试提醒弹跳或覆盖图标。',
      '清除进度和角标，阅读 Windows 跳转列表示例。',
    ],
    pitfalls: [
      '不要在非 macOS 上假定 app.dock 存在。',
      '跳转列表图标与可执行路径要指向打包后的稳定资源。',
    ],
    challenge: '把导出任务进度同步到任务栏，并在完成或失败后恢复。',
    code: `import { app, BrowserWindow } from 'electron';
const win = BrowserWindow.getFocusedWindow();
win?.setProgressBar(0.45);
if (process.platform === 'darwin' && app.dock) {
  app.dock.setBadge('3');
  const request = app.dock.bounce('informational');
  setTimeout(() => app.dock?.cancelBounce(request), 3000);
}
if (process.platform === 'win32') {
  app.setJumpList([{ type: 'tasks', items: [{
    type: 'task', title: '新建笔记', program: process.execPath,
    args: '--new-note', iconPath: process.execPath, iconIndex: 0
  }] }]);
}
// 任务结束后使用 setProgressBar(-1) 清除`,
    source: api('app'),
    actions: [
      action('Dock 角标 3', 'dock.badge', { badge: '3' }),
      action('Dock 弹跳', 'dock.bounce'),
      action('任务栏进度 45%', 'taskbar.progress', { progress: 0.45 }),
      action('清除进度', 'taskbar.progress', { progress: -1 }),
      action('Windows 跳转列表', 'jumpList.set'),
    ],
    coverage: 'conditional',
  }),
  lesson({
    id: 'shortcuts',
    title: '全局与窗口快捷键',
    category: 'desktop',
    apis: ['globalShortcut', 'Menu.accelerator'],
    description: '设置系统级快捷键，并区分菜单快捷键、页面快捷键与全局注册。',
    principle:
      'globalShortcut 在应用没有焦点时仍然生效。注册可能因冲突失败，必须检查返回值并允许用户修改；退出时全部注销。',
    steps: ['注册 Cmd/Ctrl+Shift+L。', '切换到其他应用后触发快捷键。', '查看注册状态并注销。'],
    pitfalls: [
      '注册返回 false 通常表示冲突，不是应用崩溃。',
      'macOS 媒体键与部分辅助功能可能需要系统权限。',
    ],
    challenge: '为设置页面实现快捷键冲突提示，并支持重置为默认。',
    code: `import { app, globalShortcut, BrowserWindow } from 'electron';
await app.whenReady();
const accelerator = 'CommandOrControl+Shift+L';
const registered = globalShortcut.register(accelerator, () => {
  const win = BrowserWindow.getAllWindows()[0];
  win?.show(); win?.focus();
});
if (!registered) console.warn('快捷键被占用');
console.log(globalShortcut.isRegistered(accelerator));
app.on('will-quit', () => {
  globalShortcut.unregisterAll();
});
// 页面快捷键用 KeyboardEvent 处理，并尊重输入框
// 菜单命令用 accelerator，避免重复注册同一动作
// 不要默认抢占系统常用组合键`,
    source: api('global-shortcut'),
    actions: [
      action('注册学习快捷键', 'shortcuts.register', { accelerator: 'CommandOrControl+Shift+L' }),
      action('查看快捷键状态', 'shortcuts.status'),
      action('注销快捷键', 'shortcuts.unregister'),
    ],
  }),
  lesson({
    id: 'native-theme',
    title: '系统主题与强调色',
    category: 'desktop',
    level: '入门',
    apis: ['nativeTheme', 'systemPreferences'],
    description: '切换深浅色主题，跟随系统并识别高对比度与强调色。',
    principle:
      'nativeTheme.themeSource 设置主题策略，updated 事件报告系统变化。页面样式使用统一 CSS 变量，并照顾高对比度用户。',
    steps: [
      '读取当前原生主题。',
      '切换深色与浅色，再恢复跟随系统。',
      '查看系统强调色与辅助显示选项。',
    ],
    pitfalls: ['改原生主题不会自动改页面 CSS。', '强调色与高对比度字段有平台差异。'],
    challenge: '让所有子窗口同步主题，并支持减少动画偏好。',
    code: `import { nativeTheme, systemPreferences, BrowserWindow } from 'electron';
nativeTheme.themeSource = 'system';
function publishTheme() {
  const state = {
    dark: nativeTheme.shouldUseDarkColors,
    highContrast: nativeTheme.shouldUseHighContrastColors,
    inverted: nativeTheme.shouldUseInvertedColorScheme
  };
  for (const win of BrowserWindow.getAllWindows()) {
    win.webContents.send('theme:changed', state);
  }
}
nativeTheme.on('updated', publishTheme);
publishTheme();
console.log(systemPreferences.getAccentColor());`,
    source: api('native-theme'),
    actions: [
      action('深色主题', 'theme.set', { theme: 'dark' }),
      action('浅色主题', 'theme.set', { theme: 'light' }),
      action('跟随系统', 'theme.set', { theme: 'system' }),
      action('系统强调色', 'system.accent'),
    ],
  }),
  lesson({
    id: 'power',
    title: '电源、休眠与后台任务',
    category: 'desktop',
    apis: ['powerMonitor', 'powerSaveBlocker'],
    description: '感知电源与锁屏状态，在重要任务执行时防止系统休眠。',
    principle:
      'powerMonitor 监听系统事件；powerSaveBlocker 返回需要释放的 ID。只在有明确用户价值的任务中阻止休眠。',
    steps: ['读取空闲时间、电源与热状态。', '开启防止应用休眠。', '停止阻止休眠，观察状态回收。'],
    pitfalls: ['prevent-app-suspension 不保证屏幕持续亮着。', '任务失败后忘记释放会影响系统能耗。'],
    challenge: '在导出期间开启 blocker，在完成、失败、取消三条路径统一释放。',
    code: `import { powerMonitor, powerSaveBlocker } from 'electron';
console.log(powerMonitor.getSystemIdleTime());
console.log(powerMonitor.getSystemIdleState(60));
powerMonitor.on('suspend', () => console.log('系统将休眠'));
powerMonitor.on('resume', () => console.log('系统已恢复'));
powerMonitor.on('on-battery', () => console.log('使用电池'));
const id = powerSaveBlocker.start('prevent-app-suspension');
try {
  console.log(powerSaveBlocker.isStarted(id));
  await Promise.resolve('执行有限后台任务');
} finally {
  powerSaveBlocker.stop(id);
}
// 热压力检测仅在支持平台调用
// 系统事件订阅应在退出时解除`,
    source: api('power-monitor'),
    actions: [
      action('读取电源状态', 'power.status'),
      action('防止应用休眠', 'power.block', { type: 'prevent-app-suspension' }),
      action('停止阻止休眠', 'power.unblock'),
    ],
  }),
  lesson({
    id: 'login',
    title: '开机登录启动',
    category: 'desktop',
    apis: ['getLoginItemSettings', 'setLoginItemSettings'],
    description: '让用户选择登录时启动应用，并验证真实安装路径。',
    principle:
      '登录项绑定稳定安装路径。开发环境不能把 Electron 运行器注册成用户登录项，本应用仅在打包后提供实际修改。',
    steps: [
      '读取登录项状态。',
      '阅读打包后开启启动项的流程。',
      '在已安装应用里启用和关闭，到系统设置核验。',
    ],
    pitfalls: ['开发路径变化会造成无效登录项。', 'UI 不能只保存布尔值而不验证系统结果。'],
    challenge: '实现启动时静默进入托盘，并保留明确退出入口。',
    code: `import { app } from 'electron';
await app.whenReady();
const supported = ['darwin', 'win32'].includes(process.platform);
if (!supported || !app.isPackaged) {
  throw new Error('请在 macOS 或 Windows 安装版中设置');
}
const before = app.getLoginItemSettings();
console.log(before.openAtLogin);
app.setLoginItemSettings({
  openAtLogin: true
});
const after = app.getLoginItemSettings();
console.log(after.openAtLogin);
// 关闭时设置 openAtLogin: false`,
    source: api('app'),
    actions: [
      action('读取登录启动状态', 'login.status'),
      action('开启登录启动', 'login.set', { enabled: true }),
      action('关闭登录启动', 'login.set', { enabled: false }),
    ],
    coverage: 'conditional',
    platforms: ['macOS', 'Windows'],
    production: '修改登录项需要打包安装并进行原生确认。',
  }),
  lesson({
    id: 'deep-links',
    title: '自定义协议与深链接',
    category: 'desktop',
    apis: ['protocol', 'setAsDefaultProtocolClient', 'open-url'],
    description: '用 electron-lab:// 定位课程，用 lab:// 安全加载应用资源。',
    principle:
      '内部资源协议和 OS 深链接是两层能力。前者注册 privileged scheme 与 handler，后者需要系统注册和启动参数校验。',
    steps: [
      '查看内部与外部协议状态。',
      '打开 electron-lab://lesson/ipc。',
      '安装后注册客户端，通过浏览器链接唤起。',
    ],
    pitfalls: ['协议路径必须验证并防止目录穿越。', '内部导航不能证明 OS 协议注册成功。'],
    challenge: '支持课程搜索参数，并拒绝未知 host、路径和超长输入。',
    code: `import { app, protocol, net } from 'electron';
import { pathToFileURL } from 'node:url';
import path from 'node:path';
protocol.registerSchemesAsPrivileged([{
  scheme: 'lab', privileges: { standard: true, secure: true, supportFetchAPI: true }
}]);
await app.whenReady();
const root = path.resolve(app.getAppPath(), 'dist');
protocol.handle('lab', (request) => {
  const url = new URL(request.url);
  const file = path.resolve(root, '.' + decodeURIComponent(url.pathname));
  if (url.host !== 'app' || !file.startsWith(root + path.sep)) {
    return new Response('Forbidden', { status: 403 });
  }
  return net.fetch(pathToFileURL(file).toString());
});`,
    source: api('protocol'),
    actions: [
      action('查看协议状态', 'protocol.status'),
      action('打开 IPC 深链接', 'protocol.open', { url: 'electron-lab://lesson/ipc' }),
      action('注册系统协议', 'protocol.register'),
    ],
    coverage: 'conditional',
    production: '生产 handler 还要处理解码异常、符号链接和 MIME；本项目集中校验。',
  }),
  lesson({
    id: 'screen',
    title: '显示器与多屏适配',
    category: 'desktop',
    apis: ['screen'],
    description: '查看显示器工作区、缩放比与鼠标位置，理解多屏定位。',
    principle: '窗口使用 DIP 坐标，scaleFactor 对应物理像素比例。热插拔会改变工作区和可见性。',
    steps: ['读取显示器与主显示器。', '观察鼠标点所属显示器。', '改变系统缩放或接外屏后重新查看。'],
    pitfalls: ['不要用物理像素计算 DIP 窗口尺寸。', 'display-added/removed 可能在运行期间触发。'],
    challenge: '把工具窗口放到鼠标所在屏幕右下角，避免超出工作区。',
    code: `import { screen, BrowserWindow } from 'electron';
const cursor = screen.getCursorScreenPoint();
const display = screen.getDisplayNearestPoint(cursor);
const { x, y, width, height } = display.workArea;
const win = new BrowserWindow({
  width: 420, height: 320,
  x: x + width - 440, y: y + height - 340
});
console.log(display.scaleFactor);
console.table(screen.getAllDisplays());
screen.on('display-removed', () => {
  const primary = screen.getPrimaryDisplay().workArea;
  win.setPosition(primary.x + 40, primary.y + 40);
});
// 对事件监听器和窗口引用做生命周期清理`,
    source: api('screen'),
    actions: [action('读取显示器信息', 'screen.info')],
  }),
  lesson({
    id: 'accessibility',
    title: '辅助功能与可访问界面',
    category: 'desktop',
    apis: ['app.accessibilitySupportEnabled', 'systemPreferences'],
    description: '识别辅助功能状态，理解系统授权和界面可访问性。',
    principle:
      '系统辅助功能权限与页面可访问性是两回事。读取状态不会获得权限；界面需语义标签、键盘操作、焦点管理和高对比度。',
    steps: ['读取支持与信任状态。', '用 Tab 遍历卡片和工具栏。', '打开读屏工具，检查可访问名称。'],
    pitfalls: ['普通快捷键不需要无条件索取辅助功能权限。', '图标按钮仍需可访问名称。'],
    challenge: '为命令面板实现方向键、Enter、Esc 与焦点恢复。',
    code: `import { app, systemPreferences } from 'electron';
console.log(app.accessibilitySupportEnabled);
app.on('accessibility-support-changed', (_event, enabled) => {
  console.log('辅助功能状态', enabled);
});
if (process.platform === 'darwin') {
  const trusted = systemPreferences.isTrustedAccessibilityClient(false);
  console.log('已获辅助功能信任', trusted);
}
// renderer：图标按钮提供 aria-label
// 模态框使用 role=dialog、aria-modal
// 弹窗开启后捕获焦点，关闭后恢复焦点
// 尊重 prefers-reduced-motion 与 prefers-contrast
// 系统授权由明确用户操作触发
// 本演示只读状态，不自动索取授权`,
    source: api('system-preferences'),
    actions: [action('读取辅助功能状态', 'accessibility.status')],
  }),
  lesson({
    id: 'shell',
    title: '外部链接与文件定位',
    category: 'desktop',
    level: '入门',
    apis: ['shell'],
    description: '调用系统浏览器、文件管理器与提示音。',
    principle:
      'openExternal 可以调用系统协议处理器，只接受已验证 URL。showItemInFolder 只定位已授权应用文件。',
    steps: ['打开官方 Electron 文档。', '打开教学数据目录。', '播放提示音，阅读 URL 白名单。'],
    pitfalls: [
      '不把任意页面 URL 交给 openExternal。',
      'openPath 返回空字符串为成功，其他字符串是错误信息。',
    ],
    challenge: '为日志加入文件定位，只接受主进程签发的文件令牌。',
    code: `import { shell, app } from 'electron';
const hosts = new Set(['www.electronjs.org']);
async function openDocumentation(value: string) {
  const url = new URL(value);
  if (url.protocol !== 'https:' || !hosts.has(url.hostname)) {
    throw new Error('仅允许官方 HTTPS 文档');
  }
  if (url.username || url.password) throw new Error('拒绝凭据 URL');
  await shell.openExternal(url.toString());
}
await openDocumentation('https://www.electronjs.org/docs/latest');
const error = await shell.openPath(app.getPath('userData'));
if (error) console.warn(error);
shell.beep();
// 删除文件需明确确认和可恢复的 trashItem`,
    source: api('shell'),
    actions: [
      action('打开官方文档', 'shell.external', { url: 'https://www.electronjs.org/docs/latest' }),
      action('打开数据目录', 'file.openData'),
      action('系统提示音', 'shell.beep'),
    ],
  }),
  lesson({
    id: 'notes-storage',
    title: '本地数据与学习笔记',
    category: 'data',
    level: '入门',
    apis: ['app.getPath', 'node:fs'],
    description: '保存笔记、任务、设置和课程进度，重启后继续学习。',
    principle:
      '主进程按笔记 ID 在事务内合并最新状态，页面不提交整份 notes 数组。原子写入与串行队列保护文件；待确认草稿避免旧事件覆盖正在编辑的内容。',
    steps: ['编辑一段学习笔记。', '查看数据目录和工作区。', '重启确认笔记与进度保留。'],
    pitfalls: ['localStorage 不适合主进程共享的大量数据。', '原子替换也需处理磁盘不足和恢复。'],
    challenge: '增加 schemaVersion 与迁移策略，提供可恢复备份。',
    code: `// renderer：调用有限桥接，主进程负责按 ID 事务合并
const bridge = window.electronLab!;
const note = {
  id: crypto.randomUUID(), title: '我的笔记', body: '第一条发现',
  tags: ['学习'], updatedAt: new Date().toISOString()
};
const created = await bridge.invoke('notes.upsert', { note, mode: 'create' });
if (!created.ok) throw new Error(created.error);
const updated = { ...note, body: '第二条发现', updatedAt: new Date().toISOString() };
const saved = await bridge.invoke('notes.upsert', { note: updated, mode: 'update' });
if (!saved.ok) throw new Error(saved.error);
// WorkspaceStore.mutate 在队列内读取 latest，再按 ID 合并
// 删除后的 mode:update 被拒绝，不复活旧笔记
// 编辑器仅在 dirty 时保存，实际确认成功后清理草稿
// workspace.save 用于其他字段与显式备份导入`,
    source: api('app'),
    actions: [
      action('读取工作区', 'workspace.get'),
      action('查看数据路径', 'app.paths'),
      action('打开数据目录', 'file.openData'),
    ],
  }),
  lesson({
    id: 'native-dialogs',
    title: '打开、保存与消息对话框',
    category: 'data',
    level: '入门',
    apis: ['dialog'],
    description: '通过系统文件选择器明确授权读写位置。',
    principle:
      '原生选择器返回用户路径。主进程把路径绑定为短期令牌，使页面不能绕过选择器读取任意文件。',
    steps: [
      '打开消息框并读取响应。',
      '选择文件，观察取消和选择结果。',
      '选择保存位置，理解选路径与写文件是两步。',
    ],
    pitfalls: ['用户取消是正常分支。', 'filters 是界面过滤，不是安全类型校验。'],
    challenge: '只导入 UTF-8 小文本，检查实际大小与内容。',
    code: `import { dialog, BrowserWindow } from 'electron';
const win = BrowserWindow.getFocusedWindow();
if (!win) throw new Error('没有活动窗口');
const result = await dialog.showOpenDialog(win, {
  title: '导入学习笔记', properties: ['openFile'],
  filters: [{ name: '文本笔记', extensions: ['md', 'txt'] }]
});
if (!result.canceled && result.filePaths[0]) {
  console.log('用户授权路径', result.filePaths[0]);
}
const save = await dialog.showSaveDialog(win, {
  defaultPath: 'learning-note.md'
});
console.log(save.canceled, save.filePath);
// 实際读写只能使用受此选择器授权的令牌`,
    source: api('dialog'),
    actions: [
      action('消息弹窗', 'dialog.message'),
      action('选择文件', 'dialog.open'),
      action('选择保存位置', 'dialog.save'),
    ],
  }),
  lesson({
    id: 'files',
    title: '文件导入、导出与监听',
    category: 'data',
    apis: ['node:fs', 'dialog', 'fs.watch'],
    description: '真实导出笔记、读取文本，感知数据目录变化。',
    principle:
      '选择器授权、大小限制、编码验证与错误反馈组成文件操作流程。watch 事件需要防抖和清理。',
    steps: ['导出 Markdown 笔记。', '导入文本并查看内容。', '监听数据目录，修改笔记观察事件。'],
    pitfalls: ['fs.watch 的类型和文件名存在平台差异。', '导入 JSON 不能直接覆盖配置。'],
    challenge: '实现外部编辑冲突提示，避免自身写入触发无限保存。',
    code: `import { dialog } from 'electron';
import { readFile, writeFile, stat } from 'node:fs/promises';
const selected = await dialog.showOpenDialog({ properties: ['openFile'] });
if (selected.canceled) throw new Error('用户取消');
const file = selected.filePaths[0];
const info = await stat(file);
if (!info.isFile() || info.size > 2 * 1024 * 1024) {
  throw new Error('只支持 2 MB 以下文本');
}
const content = await readFile(file, 'utf8');
const output = await dialog.showSaveDialog({ defaultPath: 'note.md' });
if (!output.canceled && output.filePath) {
  await writeFile(output.filePath, content, 'utf8');
}
// 项目使用主进程签发 token，不回传任意可写路径`,
    source: api('dialog'),
    actions: [
      action('导出 Markdown', 'file.export', {
        content: '# Electron 学习笔记 — 我完成了导出实验。',
        fileName: 'electron-note.md',
        format: 'markdown',
      }),
      action('导入文本', 'file.import'),
      action('监听数据目录', 'file.watch'),
    ],
  }),
  lesson({
    id: 'clipboard',
    title: '剪贴板文本与图像',
    category: 'data',
    level: '入门',
    apis: ['clipboard', 'nativeImage'],
    description: '复制和读取系统文本，探索图像与 HTML 格式。',
    principle: '剪贴板是跨应用共享数据源。内容按不可信输入处理，不在后台持续采集。',
    steps: ['复制教学文本。', '读取文本并粘贴到编辑器。', '查看图像尺寸与可用格式。'],
    pitfalls: ['HTML 内容不能直接插入页面。', 'Linux selection 与普通 clipboard 不同。'],
    challenge: '实现用户确认的粘贴图片，限制尺寸与数据量。',
    code: `import { clipboard, ClipboardItem, nativeImage } from 'electron';
await clipboard.writeText('Hello Electron Lab');
console.log(await clipboard.readText());
const image = nativeImage.createFromPath('icon.png');
if (!image.isEmpty()) {
  const bytes = Uint8Array.from(image.toPNG());
  const item = new ClipboardItem({
    'image/png': new Blob([bytes.buffer], { type: 'image/png' })
  });
  await clipboard.write([item]);
}
const items = await clipboard.read();
for (const item of items) console.log(item.types);
// Electron 45 使用异步 ClipboardItem API
// 不定时读取剪贴板或把敏感内容写入日志`,
    source: api('clipboard'),
    actions: [
      action('复制教学文本', 'clipboard.write', { text: 'Hello Electron Lab — 跨应用复制' }),
      action('读取文本', 'clipboard.read'),
      action('写入并读取图像', 'clipboard.image'),
    ],
  }),
  lesson({
    id: 'safe-storage',
    title: '安全保存敏感信息',
    category: 'data',
    level: '高级',
    apis: ['safeStorage'],
    description: '用操作系统秘密存储能力加密短文本，理解平台边界。',
    principle: '密文解密依赖当前账户与后端，适合保护本地短秘密，不代替端到端加密或服务器鉴权。',
    steps: ['检查加密后端。', '加密教学文本，查看返回令牌。', '阅读同账户解密和令牌约束。'],
    pitfalls: ['Linux basic_text 不能视为安全后端。', '明文不进入日志与崩溃上报。'],
    challenge: '增加鉴权令牌过期清理、注销与后端不可用处理。',
    code: `import { safeStorage, app } from 'electron';
import { writeFile, readFile } from 'node:fs/promises';
import path from 'node:path';
await app.whenReady();
if (!await safeStorage.isAsyncEncryptionAvailable()) {
  throw new Error('系统加密不可用');
}
if (process.platform === 'linux' && safeStorage.getSelectedStorageBackend() === 'basic_text') {
  throw new Error('当前后端不安全');
}
const file = path.join(app.getPath('userData'), 'secret.bin');
await writeFile(file, await safeStorage.encryptStringAsync('教学秘密'));
const encrypted = await readFile(file);
const { result, shouldReEncrypt } = await safeStorage.decryptStringAsync(encrypted);
// 使用 result 后及时释放；shouldReEncrypt 提示密钥轮转`,
    source: api('safe-storage'),
    actions: [
      action('检查加密后端', 'safeStorage.status'),
      action('加密教学文本', 'safeStorage.encrypt', { text: 'Electron Lab secret' }),
      action('解密上次教学文本', 'safeStorage.decrypt'),
    ],
    coverage: 'conditional',
  }),
  lesson({
    id: 'image-processing',
    title: 'nativeImage 与图像变换',
    category: 'data',
    apis: ['nativeImage'],
    description: '创建图像、读取尺寸、裁剪、缩放并导出 PNG。',
    principle:
      'nativeImage 可含多个缩放表示，供托盘、剪贴板与截图使用，空图像和设备比例需显式处理。',
    steps: ['创建教学图标。', '缩放为 128×128。', '比较 PNG、data URL 与原始尺寸。'],
    pitfalls: ['data URL 会扩大体积，不传无限大截图。', '模板图像是 macOS 托盘语义。'],
    challenge: '生成 1× 和 2× 托盘资源，验证高分屏清晰度。',
    code: `import { nativeImage } from 'electron';
import { writeFile } from 'node:fs/promises';
const original = nativeImage.createFromPath('source.png');
if (original.isEmpty()) throw new Error('图像读取失败');
const size = original.getSize();
const square = original.crop({
  x: 0, y: 0, width: Math.min(size.width, size.height),
  height: Math.min(size.width, size.height)
});
const preview = square.resize({ width: 128, height: 128, quality: 'best' });
await writeFile('preview.png', preview.toPNG());
console.log(preview.getSize());
console.log(preview.getScaleFactors());
const dataURL = preview.toDataURL();
// 只向可信界面发送有大小上限的 dataURL`,
    source: api('native-image'),
    actions: [
      action('创建教学图像', 'image.create'),
      action('缩放 128×128', 'image.transform', { width: 128, height: 128 }),
    ],
  }),
  lesson({
    id: 'sessions',
    title: '隔离会话与浏览数据',
    category: 'network',
    apis: ['session', 'partition'],
    description: '创建教学持久会话，观察 Cookie、缓存与权限隔离。',
    principle:
      'persist: 前缀创建磁盘会话，普通 partition 在内存。同名会话共享 Cookie、代理和权限，不属于单个窗口。',
    steps: ['读取教学会话。', '设置 Cookie 后再次查看。', '只清理教学 partition 并验证。'],
    pitfalls: ['同名 partition 会共享状态。', '清理 defaultSession 可能影响整个应用。'],
    challenge: '为两个账号隔离会话，退出时只清理对应账号。',
    code: `import { session, WebContentsView } from 'electron';
const teaching = session.fromPartition('persist:electron-lab');
teaching.setPermissionRequestHandler((_wc, _permission, callback) => {
  callback(false);
});
teaching.setPermissionCheckHandler(() => false);
const view = new WebContentsView({
  webPreferences: { session: teaching, sandbox: true }
});
console.log(teaching.getStoragePath());
console.log(await teaching.getCacheSize());
await teaching.clearCache();
await teaching.clearStorageData({ storages: ['cookies'] });
view.webContents.close();
// 演示不修改外部浏览器或其他账号数据`,
    source: api('session'),
    actions: [action('读取教学会话', 'session.info'), action('清理教学会话', 'session.clear')],
  }),
  lesson({
    id: 'cookies',
    title: 'Cookie 与持久登录',
    category: 'network',
    apis: ['session.cookies'],
    description: '写入教学 Cookie，理解域、路径、安全与过期属性。',
    principle:
      'Cookie 遵循 Chromium 域、SameSite、Secure 和 HttpOnly 规则。API 管理 Cookie，真正登录仍由服务端验证。',
    steps: ['写入教学 Cookie。', '查看教学会话。', '清理会话后验证移除。'],
    pitfalls: ['Secure Cookie 需要安全来源。', '真实鉴权 Cookie 不应出现在日志。'],
    challenge: '加入登录过期与服务端失效，不以本地 Cookie 存在判断成功。',
    code: `import { session } from 'electron';
const cookies = session.fromPartition('persist:electron-lab').cookies;
await cookies.set({
  url: 'https://www.electronjs.org',
  name: 'lab-demo', value: 'learning',
  secure: true, httpOnly: true, sameSite: 'lax',
  expirationDate: Math.floor(Date.now() / 1000) + 3600
});
const items = await cookies.get({ name: 'lab-demo' });
console.log(items.map(({ name, domain }) => ({ name, domain })));
cookies.on('changed', (_event, cookie, cause, removed) => {
  console.log(cookie.name, cause, removed);
});
await cookies.flushStore();
// 退出时移除对应 URL 与名称的 Cookie`,
    source: api('cookies'),
    actions: [
      action('写入教学 Cookie', 'session.cookie'),
      action('查看会话', 'session.info'),
      action('清理教学 Cookie', 'session.clear'),
    ],
  }),
  lesson({
    id: 'network',
    title: '网络请求与请求拦截',
    category: 'network',
    apis: ['net', 'webRequest', 'session'],
    description: '请求官方页面，查看 HTTP 状态与可控请求头。',
    principle:
      'net.fetch 使用 Chromium 栈，代理、证书和会话行为与 Node fetch 不同。webRequest 必须限定 URL 和会话。',
    steps: ['读取在线状态。', '请求官方页面，检查状态与内容片段。', '启用教学请求头后关闭。'],
    pitfalls: ['HTTP 200 不代表业务成功或 JSON API。', '重定向仍需校验，不关闭证书验证。'],
    challenge: '实现可取消、限时限大小的 JSON 请求，区分五种失败原因。',
    code: `import { net, session } from 'electron';
const ses = session.fromPartition('persist:electron-lab');
ses.webRequest.onBeforeSendHeaders({ urls: ['https://www.electronjs.org/*'] },
  (details, callback) => {
    details.requestHeaders['X-Electron-Lab'] = 'teaching';
    callback({ requestHeaders: details.requestHeaders });
  });
const controller = new AbortController();
const timer = setTimeout(() => controller.abort(), 10000);
try {
  const response = await net.fetch('https://www.electronjs.org', { signal: controller.signal });
  if (!response.ok) throw new Error('HTTP ' + response.status);
  console.log(response.headers.get('content-type'));
} finally { clearTimeout(timer); }
// 实際读取 body 需流式限制字节数`,
    source: api('net'),
    actions: [
      action('检查网络状态', 'network.status'),
      action('请求官方页面', 'network.fetch'),
      action('启用请求头演示', 'session.headers', { enabled: true }),
      action('关闭请求头演示', 'session.headers', { enabled: false }),
    ],
  }),
  lesson({
    id: 'download',
    title: '下载、进度与取消',
    category: 'network',
    apis: ['DownloadItem', 'session.will-download'],
    description: '选择路径下载官方示例文件，查看真实字节进度。',
    principle:
      'will-download 提供 DownloadItem，保存、暂停、恢复、取消和 done 状态组成任务。发出请求不代表写入完成。',
    steps: ['下载官方 README。', '选择位置并观察事件进度。', '打开文件验证内容。'],
    pitfalls: ['取消保存选择时必须取消任务。', 'interrupted 与 failed 需要可恢复信息。'],
    challenge: '实现下载队列、断点恢复、退出确认和任务栏进度。',
    code: `import { session, dialog, BrowserWindow } from 'electron';
const win = BrowserWindow.getFocusedWindow();
if (!win) throw new Error('没有活动窗口');
session.defaultSession.once('will-download', async (_event, item) => {
  item.pause();
  const result = await dialog.showSaveDialog(win, { defaultPath: item.getFilename() });
  if (result.canceled || !result.filePath) { item.cancel(); return; }
  item.setSavePath(result.filePath);
  item.on('updated', () => {
    console.log(item.getReceivedBytes(), item.getTotalBytes());
  });
  item.once('done', (_done, state) => console.log(state));
  item.resume();
});
win.webContents.downloadURL('https://raw.githubusercontent.com/electron/electron/main/README.md');`,
    source: api('download-item'),
    actions: [action('下载官方 README', 'network.download')],
    coverage: 'conditional',
    production: '需要访问 GitHub 原始文件域名，失败显示实际网络错误。',
  }),
  lesson({
    id: 'print-pdf',
    title: '打印与 PDF 导出',
    category: 'network',
    apis: ['webContents.print', 'printToPDF'],
    description: '打开系统打印界面，或把当前页真实导出为 PDF。',
    principle:
      'print 调用系统打印，printToPDF 返回 Buffer。选择保存位置后写文件，纸张、背景、边距要明确。',
    steps: ['导出页面 PDF。', '选择路径并打开检查布局。', '打开打印界面比较设置。'],
    pitfalls: [
      '需要 @media print 避免导航遮挡。',
      '打印设备名称是系统标识，不能直接信任页面输入。',
    ],
    challenge: '制作带标题、页码和防断行样式的笔记打印页。',
    code: `import { BrowserWindow, dialog } from 'electron';
import { writeFile } from 'node:fs/promises';
const win = BrowserWindow.getFocusedWindow();
if (!win) throw new Error('没有活动窗口');
const output = await dialog.showSaveDialog(win, { defaultPath: 'lesson.pdf' });
if (!output.canceled && output.filePath) {
  const pdf = await win.webContents.printToPDF({
    printBackground: true, pageSize: 'A4', landscape: false
  });
  await writeFile(output.filePath, pdf);
}
win.webContents.print({ silent: false, printBackground: true },
  (success, reason) => console.log(success, reason));
// 导出前等待字体和图片加载
// 打印 CSS 隐藏导航与交互控件`,
    source: api('web-contents'),
    actions: [action('导出 PDF', 'web.pdf'), action('系统打印界面', 'web.print')],
  }),
  lesson({
    id: 'page-capture',
    title: '窗口截图与页面保存',
    category: 'media',
    apis: ['capturePage', 'savePage'],
    description: '截图当前应用页面，保存为离线 HTML。',
    principle:
      'capturePage 捕获指定 webContents，不是系统录屏。savePage 保存网页资源，内容可能含用户数据，需明确选择位置。',
    steps: ['截图当前窗口。', '比较截图与窗口像素。', '保存 HTML 验证离线资源。'],
    pitfalls: ['截图可能含笔记，不自动上传。', '截图不保证隐藏资源已加载。'],
    challenge: '截图前遮盖敏感区，用于用户确认的诊断附件。',
    code: `import { BrowserWindow, dialog } from 'electron';
import { writeFile } from 'node:fs/promises';
const win = BrowserWindow.getFocusedWindow();
if (!win) throw new Error('没有活动窗口');
const image = await win.webContents.capturePage();
console.log(image.getSize());
const output = await dialog.showSaveDialog(win, { defaultPath: 'window.png' });
if (!output.canceled && output.filePath) {
  await writeFile(output.filePath, image.toPNG());
}
const html = await dialog.showSaveDialog(win, { defaultPath: 'lesson.html' });
if (!html.canceled && html.filePath) {
  await win.webContents.savePage(html.filePath, 'HTMLComplete');
}
// 预览传输限制像素数和编码大小`,
    source: api('web-contents'),
    actions: [action('捕获页面', 'web.capture'), action('保存完整页面', 'web.save')],
  }),
  lesson({
    id: 'screen-media',
    title: '桌面源与屏幕捕获',
    category: 'media',
    apis: ['desktopCapturer', 'setDisplayMediaRequestHandler'],
    description: '枚举窗口和显示器，理解授权与真正录制的区别。',
    principle:
      'desktopCapturer 提供来源和缩略图，getDisplayMedia 返回流。录制还需 MediaRecorder 与文件保存管线。',
    steps: ['查看录屏授权。', '枚举来源并观察缩略图。', '桌面截图与应用截图对比。'],
    pitfalls: ['枚举成功不代表录音编码成功。', 'macOS 授权变更可能需要重启。'],
    challenge: '实现选择来源、录制、暂停、停止和保存的录像流程。',
    code: `import { desktopCapturer, session } from 'electron';
const sources = await desktopCapturer.getSources({
  types: ['screen', 'window'], thumbnailSize: { width: 320, height: 180 }
});
console.log(sources.map(({ id, name }) => ({ id, name })));
session.defaultSession.setDisplayMediaRequestHandler(async (_request, callback) => {
  const screens = await desktopCapturer.getSources({ types: ['screen'] });
  callback({ video: screens[0] });
}, { useSystemPicker: true });
// renderer：明确点击后调用 getDisplayMedia({ video: true })
// const recorder = new MediaRecorder(stream);
// ondataavailable 收集 Blob，停止后选择保存位置
// stream.getTracks().forEach(track => track.stop())
// 应提供系统选择器，不默认截取所有屏幕
// macOS 用途说明与系统录屏授权需单独核验`,
    source: api('desktop-capturer'),
    actions: [
      action('检查媒体权限', 'system.permissions'),
      action('枚举桌面来源', 'screen.sources'),
      action('桌面预览截图', 'screen.capture', { target: 'desktop' }),
    ],
    coverage: 'conditional',
    production: '互动展示来源与截图，录像管线属于扩展实验。',
  }),
  lesson({
    id: 'webcam',
    title: '摄像头与麦克风授权',
    category: 'media',
    apis: ['systemPreferences', 'mediaDevices'],
    description: '读取和请求媒体授权，区分系统、会话与页面流。',
    principle:
      'macOS 需要 Info.plist 用途说明，session 仍需限制可信来源。关闭预览必须释放媒体轨道。',
    steps: ['读取相机与麦克风状态。', '点击请求授权处理系统提示。', '阅读媒体流释放代码。'],
    pitfalls: ['缺少用途说明可能导致失败。', '系统授权不意味着允许所有远程网页。'],
    challenge: '实现摄像头切换，关闭页面后确认指示灯熄灭。',
    code: `import { systemPreferences, session } from 'electron';
if (process.platform === 'darwin') {
  console.log(systemPreferences.getMediaAccessStatus('camera'));
  const granted = await systemPreferences.askForMediaAccess('camera');
  console.log({ granted });
}
session.defaultSession.setPermissionRequestHandler((wc, permission, callback) => {
  const trusted = wc.getURL().startsWith('lab://app/');
  callback(trusted && permission === 'media');
});
// renderer：await navigator.mediaDevices.getUserMedia({ video: true })
// video.srcObject = stream
// 停止：stream.getTracks().forEach(track => track.stop())
// 麦克风同样需明确点击和采集状态
// 完整实现还要校验请求 frame 与 origin`,
    source: api('system-preferences'),
    actions: [
      action('读取媒体权限', 'system.permissions'),
      action('请求摄像头', 'system.requestMedia', { kind: 'camera' }),
      action('请求麦克风', 'system.requestMedia', { kind: 'microphone' }),
    ],
    coverage: 'conditional',
  }),
  lesson({
    id: 'device-permissions',
    title: '会话权限白名单',
    category: 'security',
    apis: ['setPermissionRequestHandler', 'setPermissionCheckHandler'],
    description: '用默认拒绝策略管理通知、媒体与网页设备能力。',
    principle:
      'check 与 request 共同决定权限，要校验 webContents、来源和权限类型，不能默认允许整个应用。',
    steps: ['读取教学会话策略。', '拒绝通知权限。', '显式允许通知后查看状态。'],
    pitfalls: ['只设置 request 不能覆盖所有检查。', 'details 中的 origin 与权限类型要分别验证。'],
    challenge: '实现按来源、设备、有效期存储的权限列表与撤销入口。',
    code: `import { session } from 'electron';
const teaching = session.fromPartition('persist:electron-lab');
const trustedOrigin = 'https://www.electronjs.org';
const allow = new Set(['notifications']);
teaching.setPermissionCheckHandler((_wc, permission, origin) => {
  return origin === trustedOrigin && allow.has(permission);
});
teaching.setPermissionRequestHandler((wc, permission, callback, details) => {
  const origin = new URL(details.requestingUrl || wc.getURL()).origin;
  callback(origin === trustedOrigin && allow.has(permission));
});
// 系统媒体授权是额外一层
// 仅记录类型和结果，不记录页面内容
// 撤销时还要停止已打开媒体轨道
// 此策略只作用于教学 partition`,
    source: api('session'),
    actions: [
      action('拒绝教学通知', 'session.permission', { permission: 'notifications', allow: false }),
      action('允许教学通知', 'session.permission', { permission: 'notifications', allow: true }),
      action('查看会话', 'session.info'),
    ],
  }),
  lesson({
    id: 'usb-hid',
    title: 'WebUSB 与 WebHID 设备',
    category: 'advanced',
    level: '高级',
    apis: ['select-usb-device', 'select-hid-device', 'setDevicePermissionHandler'],
    description: '学习通过会话处理器选择硬件、存储权限与撤销访问。',
    principle:
      'WebUSB/HID 由页面请求，主进程决定可选设备。vendor/product 标识、用户选择和来源都要校验，不能自动接受所有设备。',
    steps: [
      '阅读设备选择回调。',
      '接入测试 USB/HID 硬件。',
      '实现选择界面后测试连接、拔出与撤销。',
    ],
    pitfalls: ['需要真实硬件和操作系统驱动支持。', '永久保存设备权限可能暴露用户硬件。'],
    challenge: '制作只允许一款测试设备的权限选择器，并支持移除授权。',
    code: `import { session } from 'electron';
const ses = session.fromPartition('persist:hardware-lab');
ses.setPermissionCheckHandler((_wc, permission, origin) => {
  return origin === 'lab://app' && ['usb', 'hid'].includes(permission);
});
ses.setDevicePermissionHandler((details) => {
  return details.origin === 'lab://app' && details.device.vendorId === 0x1209;
});
ses.on('select-usb-device', (event, details, callback) => {
  event.preventDefault();
  const candidates = details.deviceList.filter(device => device.vendorId === 0x1209);
  // 实際应用先给用户展示 candidates，再根据选择回调
  console.log(candidates.map(device => device.productName));
  callback(''); // 未获用户选择时拒绝
});`,
    source: guide('devices'),
    actions: [],
    coverage: 'extension',
    production: '需要实际 USB/HID 设备；本应用提供源码与练习，不模拟硬件连接成功。',
  }),
  lesson({
    id: 'bluetooth-serial',
    title: '蓝牙与串口集成',
    category: 'advanced',
    level: '高级',
    apis: ['select-bluetooth-device', 'select-serial-port'],
    description: '处理蓝牙设备选择、串口权限与断线恢复。',
    principle:
      'Chromium Web Bluetooth/Serial 的选择过程由 Electron 事件接管，需要用户手势、真实设备与系统授权。',
    steps: [
      '阅读蓝牙与串口选择事件。',
      '准备开发板或蓝牙测试设备。',
      '实现选择后测试断连与重新连接。',
    ],
    pitfalls: ['不要无交互选择 deviceList 的第一项。', '蓝牙服务 UUID 与设备能力必须匹配。'],
    challenge: '实现串口终端并加入读取循环取消、缓冲限制和断线提示。',
    code: `import { BrowserWindow, session } from 'electron';
const win = new BrowserWindow({ webPreferences: { sandbox: true } });
win.webContents.on('select-bluetooth-device', (event, devices, callback) => {
  event.preventDefault();
  console.log(devices.map(device => device.deviceName));
  callback(''); // 用户未选择时拒绝
});
const ses = session.fromPartition('persist:hardware-lab');
ses.on('select-serial-port', (event, ports, _wc, callback) => {
  event.preventDefault();
  console.log(ports.map(port => port.displayName));
  callback('');
});
// 完整实现需在可信界面收集选择，再调用一次 callback
// 取消、超时、窗口关闭都需要结束选择流程`,
    source: guide('devices'),
    actions: [],
    coverage: 'extension',
    production: '需要真实硬件、驱动和蓝牙/串口授权，不默认索取。',
  }),
  lesson({
    id: 'service-worker',
    title: 'Service Worker 与离线缓存',
    category: 'advanced',
    level: '高级',
    apis: ['serviceWorkers', 'protocol', 'CacheStorage'],
    description: '了解安全资源协议下的服务工作线程与离线资源策略。',
    principle:
      'Service Worker 运行在独立上下文，不能替代主进程常驻任务。应用资源协议需允许 service worker，更新缓存要与应用版本协调。',
    steps: [
      '阅读协议注册能力。',
      '在独立实验分支注册 worker。',
      '测试版本升级和离线时缓存失效策略。',
    ],
    pitfalls: [
      '缓存旧 HTML 可能与新 preload 契约不兼容。',
      'Service Worker 不保证应用退出后仍运行。',
    ],
    challenge: '仅缓存文档资源，添加版本化缓存和更新后清理。',
    code: `import { protocol, session } from 'electron';
protocol.registerSchemesAsPrivileged([{
  scheme: 'lab', privileges: {
    standard: true, secure: true, supportFetchAPI: true, allowServiceWorkers: true
  }
}]);
// 在 app ready 之后观察对应会话
const workers = session.defaultSession.serviceWorkers;
workers.on('console-message', (_event, details) => {
  console.log(details.versionId, details.message);
});
console.log(workers.getAllRunning());
// renderer：await navigator.serviceWorker.register('/sw.js')
// sw.js 只缓存受控静态资源，使用版本化 cacheName
// 迁移时避免让旧 worker 永久控制新应用页面`,
    source: api('service-workers'),
    actions: [],
    coverage: 'extension',
    production: '默认应用未注册 Service Worker，避免教学缓存干扰发布更新。',
  }),
  lesson({
    id: 'web-frame',
    title: 'webFrame 与页面资源',
    category: 'performance',
    apis: ['webFrame', 'webFrameMain', 'process'],
    description: '在预加载和主进程中识别 frame，观察页面资源与内存。',
    principle:
      'webFrame 操作当前渲染 frame，webFrameMain 在主进程代表网页 frame。frame 有独立来源，不能把 iframe 当成可信主页面。',
    steps: [
      '读取进程指标。',
      '对照 mainFrame 与子 frame API。',
      '在 DevTools 观察页面与 iframe 的执行上下文。',
    ],
    pitfalls: ['webFrame 不是主进程 API。', '执行任意页面脚本是高风险桥接接口。'],
    challenge: '实现只读 frame 诊断，不提供任意 executeJavaScript。',
    code: `// preload：渲染进程的隔离世界
import { webFrame, contextBridge } from 'electron';
contextBridge.exposeInMainWorld('frameInfo', {
  getZoom: () => webFrame.getZoomFactor(),
  getResources: () => webFrame.getResourceUsage()
});
webFrame.setVisualZoomLevelLimits(1, 3);
// main：用窗口 webContents.mainFrame 获取 frame 信息
// const frame = win.webContents.mainFrame
// console.log(frame.url, frame.processId, frame.routingId)
// for (const child of frame.frames) console.log(child.url)
// 所有 IPC 同时检查 senderFrame 与可信 origin
// 资源统计仅用于诊断，不能当作精确 OS 内存
// preload 不暴露 frame 或 executeJavaScript 本身
// 大量 frame 与站点隔离会影响进程数量`,
    source: api('web-frame'),
    actions: [action('查看进程指标', 'app.metrics'), action('打开开发工具', 'web.devtools')],
  }),
  lesson({
    id: 'utility-process',
    title: '后台 Worker 与 Utility 进程',
    category: 'performance',
    level: '高级',
    apis: ['worker_threads', 'utilityProcess', 'process.parentPort'],
    description: '把 CPU 密集任务移出主进程，显示进度并支持取消。',
    principle:
      '工作线程与 utilityProcess 独立进程都能运行本应用的计算演示。独立进程提供更强隔离，两种方案都需要任务上限、超时、错误和退出清理。',
    steps: ['运行两百万次后台计算。', '观察进度和主窗口响应。', '再启动并取消，检查进程退出。'],
    pitfalls: ['await 不会把 CPU 计算自动移到后台。', '子进程入口必须随打包产物分发并支持 ASAR。'],
    challenge: '把文件索引改为后台任务，加入并发限制与版本化结果。',
    code: `import { utilityProcess, app } from 'electron';
import path from 'node:path';
await app.whenReady();
const child = utilityProcess.fork(path.join(__dirname, 'worker.cjs'), [], {
  serviceName: 'Electron Lab Worker', stdio: 'pipe'
});
child.on('message', (message) => console.log(message));
child.on('exit', (code) => console.log('任务退出', code));
child.stderr?.on('data', (chunk) => console.warn(chunk.toString()));
child.postMessage({ iterations: 2000000 });
const timeout = setTimeout(() => child.kill(), 10000);
child.on('exit', () => clearTimeout(timeout));
// worker.cjs：process.parentPort.on('message', handler)
// 分批计算后 postMessage({ progress, result })
// 取消时 kill，成功时关闭端口并退出`,
    source: api('utility-process'),
    actions: [
      action('运行工作线程', 'worker.run', { mechanism: 'thread', iterations: 2000000 }),
      action('运行 Utility 进程', 'worker.run', { mechanism: 'utility', iterations: 2000000 }),
      action('取消计算', 'worker.cancel'),
    ],
  }),
  lesson({
    id: 'performance',
    title: 'CPU、内存与性能诊断',
    category: 'performance',
    apis: ['app.getAppMetrics', 'process', 'performance'],
    description: '观察主进程、渲染进程、GPU 与 Utility 的资源变化。',
    principle:
      '应用级进程指标、V8 堆与 DOM 性能指标来自不同层，不能把它们相加当作准确 OS 内存。采样频率也会消耗资源。',
    steps: [
      '读取进程指标。',
      '启动后台任务后重新采样。',
      '使用 DevTools Performance 录制一次交互。',
    ],
    pitfalls: ['单次 CPU 百分比不代表长期负载。', 'JS 堆不包括所有原生内存与 GPU 资源。'],
    challenge: '制作最近一分钟的资源曲线，窗口隐藏时降低采样频率。',
    code: `import { app } from 'electron';
import { performance } from 'node:perf_hooks';
const started = performance.now();
const sample = app.getAppMetrics().map((metric) => ({
  pid: metric.pid, type: metric.type,
  cpu: metric.cpu.percentCPUUsage,
  memoryKB: metric.memory.workingSetSize
}));
console.table(sample);
console.log(process.getCPUUsage());
console.log(process.getSystemMemoryInfo());
console.log(process.memoryUsage());
console.log('采样耗时', performance.now() - started);
// 使用有限环形缓冲，不无限追加采样
// 退出时取消 setInterval`,
    source: api('process'),
    actions: [
      action('采样进程资源', 'app.metrics'),
      action('系统资源信息', 'system.info'),
      action('打开性能工具', 'web.devtools'),
    ],
  }),
  lesson({
    id: 'tracing',
    title: '内容追踪与网络诊断',
    category: 'performance',
    level: '高级',
    apis: ['contentTracing', 'netLog'],
    description: '采集 Chromium trace，保存可在专业工具分析的本地诊断文件。',
    principle:
      'contentTracing 跨 Chromium 进程采集事件，netLog 记录网络栈。追踪必须有限时长，敏感诊断默认留在本地。',
    steps: ['开始内容追踪。', '操作页面或打开子窗口。', '停止追踪，查看输出路径。'],
    pitfalls: ['追踪文件可能很大，不长时间后台录制。', '网络日志可能含 URL 与请求信息，需要脱敏。'],
    challenge: '实现带类别选择、时限与用户确认的诊断包导出。',
    code: `import { contentTracing, session, app } from 'electron';
import path from 'node:path';
const root = app.getPath('userData');
await contentTracing.startRecording({
  included_categories: ['electron', 'blink.user_timing'],
  recording_mode: 'record-until-full'
});
// 用户操作后停止；真实项目加入超时和唯一任务锁
const trace = await contentTracing.stopRecording(path.join(root, 'trace.json'));
console.log(trace);
await session.defaultSession.netLog.startLogging(path.join(root, 'netlog.json'), {
  captureMode: 'default'
});
await session.defaultSession.netLog.stopLogging();
// 不自动上传 trace/netlog，导出前检查敏感字段`,
    source: api('content-tracing'),
    actions: [action('开始内容追踪', 'trace.start'), action('停止并保存追踪', 'trace.stop')],
  }),
  lesson({
    id: 'logs',
    title: '本地日志与诊断导出',
    category: 'performance',
    level: '入门',
    apis: ['node:fs', 'app.getPath'],
    description: '查看、写入与导出结构化本地日志，理解轮转与脱敏。',
    principle:
      '主进程把事件记录为 JSONL，包含时间、级别与上下文。日志限制大小并轮转，不保存秘密、完整剪贴板或任意页面内容。',
    steps: ['写入教学日志。', '读取日志并按级别查看。', '导出日志到选择位置。'],
    pitfalls: [
      'console.log 不等于可供用户导出的持久日志。',
      '错误对象直接 JSON.stringify 可能丢失 message 与 stack。',
    ],
    challenge: '为诊断包加入版本、平台、会话 ID 和经过脱敏的错误链。',
    code: `import { app } from 'electron';
import { appendFile, mkdir } from 'node:fs/promises';
import path from 'node:path';
const directory = path.join(app.getPath('userData'), 'logs');
await mkdir(directory, { recursive: true });
function redact(value: string) {
  return value.replace(/Bearer\s+[^\s]+/gi, 'Bearer [redacted]');
}
async function log(level: string, message: string) {
  const record = { timestamp: new Date().toISOString(), level, message: redact(message) };
  await appendFile(path.join(directory, 'app.jsonl'), JSON.stringify(record) + String.fromCharCode(10));
}
await log('info', '应用启动');
// 真正实现需串行写、文件大小轮转和失败反馈
// 日志导出由原生保存对话框授权`,
    source: api('app'),
    actions: [
      action('写入教学日志', 'logs.write', {
        level: 'info',
        message: '我完成了 Electron 本地日志实验。',
      }),
      action('读取日志', 'logs.read'),
      action('导出日志', 'logs.export'),
      action('打开日志目录', 'logs.open'),
    ],
  }),
  lesson({
    id: 'crash',
    title: '崩溃收集与窗口恢复',
    category: 'performance',
    level: '高级',
    apis: ['crashReporter', 'render-process-gone'],
    description: '区分 JS 错误和进程崩溃，只在隔离实验窗口测试崩溃与恢复。',
    principle:
      'crashReporter 收集原生崩溃 minidump；render-process-gone 报告渲染进程退出。应用恢复与数据可靠性仍由主进程负责。',
    steps: [
      '读取本地崩溃收集状态。',
      '生成一次教学 JS 错误。',
      '明确确认后让隔离窗口崩溃并尝试恢复。',
    ],
    pitfalls: [
      'JS 异常不一定生成原生 minidump。',
      '上传崩溃需要明确配置、隐私说明与服务端符号化。',
    ],
    challenge: '为崩溃窗口增加恢复界面，保存最近文档状态并避免无限重启。',
    code: `import { crashReporter, BrowserWindow } from 'electron';
crashReporter.start({
  productName: 'Electron Lab', companyName: 'Learning',
  submitURL: '', uploadToServer: false, compress: true
});
const lab = new BrowserWindow({ webPreferences: {
  sandbox: true, nodeIntegration: false, contextIsolation: true,
  partition: 'crash-lab-' + Date.now()
} });
lab.webContents.on('render-process-gone', (_event, details) => {
  console.error(details.reason, details.exitCode);
  // 给用户显示恢复选项，而不是无限自动重载
});
console.log(crashReporter.getLastCrashReport());
// 仅在隔离测试窗口、原生确认后执行
// lab.webContents.forcefullyCrashRenderer()
// 恢复时创建新的安全窗口并加载已保存状态
// main 进程崩溃不作为普通教学按钮`,
    source: api('crash-reporter'),
    actions: [
      action('崩溃收集状态', 'crash.status'),
      action('模拟 JS 错误', 'crash.simulate'),
      { ...action('隔离窗口崩溃实验', 'crash.renderer'), tone: 'danger' },
      action('恢复实验窗口', 'crash.recover'),
    ],
    production: '本应用默认只在本地收集，不自动向外上传。',
  }),
  lesson({
    id: 'updates',
    title: '检查更新与自动更新',
    category: 'distribution',
    level: '高级',
    apis: ['autoUpdater', 'electron-updater'],
    description: '从 GitHub Releases 检查稳定版本，区分平台安装条件、真实下载与教学模拟。',
    principle:
      'GitHub Releases 托管安装包和平台元数据。Windows NSIS 与实际 AppImage 使用更新器下载、校验与确认安装；macOS 临时签名包通过 Release 手动更新，正式签名版本才使用自动安装。自动检查、下载和安装是三项不同策略。',
    steps: [
      '查看当前真实更新配置。',
      '运行明确标注的教学状态机。',
      '在已安装的 Release 版本检查新版本，观察当前平台是自动安装还是手动下载。',
    ],
    pitfalls: [
      '开发模式模拟下载不证明真实更新成功。',
      'macOS 签名和 Windows 安装身份必须与旧版匹配。',
    ],
    challenge:
      '用 GitHub Actions 发布两个稳定版本，验证 NSIS / AppImage 升级与 macOS 手动替换，测试离线、取消和校验失败。',
    code: `import { autoUpdater } from 'electron-updater';
import { app, dialog } from 'electron';
autoUpdater.autoDownload = false;
autoUpdater.autoInstallOnAppQuit = false;
autoUpdater.on('error', error => console.warn(error.message));
autoUpdater.on('download-progress', progress => console.log(progress.percent));
autoUpdater.on('update-downloaded', async () => {
  const result = await dialog.showMessageBox({
    message: '更新已下载，立即重启安装？', buttons: ['稍后', '安装'], cancelId: 0
  });
  if (result.response === 1) autoUpdater.quitAndInstall();
});
if (app.isPackaged) {
  autoUpdater.setFeedURL({ provider: 'github', owner: 'morinyan', repo: 'electron-lab', private: false });
  await autoUpdater.checkForUpdates();
}`,
    source: guide('updates'),
    actions: [
      action('查看更新状态', 'update.status'),
      action('真实检查更新', 'update.check'),
      action('打开 GitHub Release', 'update.openRelease'),
      action('教学：有新版本', 'update.simulate', { scenario: 'available' }),
      action('教学：网络失败', 'update.simulate', { scenario: 'error' }),
      action('教学：已是最新', 'update.simulate', { scenario: 'latest' }),
    ],
    coverage: 'conditional',
    production:
      '只有已公开的稳定 Release 可被读取；草稿、未上传的平台文件和缺失的元数据不会成为成功更新。macOS 临时签名包使用手动替换。',
  }),
  lesson({
    id: 'packaging',
    title: '跨平台打包与安装格式',
    category: 'distribution',
    level: '入门',
    apis: ['electron-builder', 'app.isPackaged', 'ASAR'],
    description: '把源码编译成原生应用，区分构建、打包与签名安装包。',
    principle:
      'Vite 构建 JS/CSS，electron-builder 包含运行时、资源与安装元数据。平台原生安装包通常需要对应 CI 系统和架构验证。',
    steps: [
      '运行 npm run build。',
      '运行 npm run pack 生成本机应用目录。',
      '使用对应系统生成 macOS DMG、Windows NSIS 或 Linux AppImage。',
    ],
    pitfalls: [
      '一个 macOS 打包结果不能证明 Windows/Linux 可用。',
      'ASAR 是归档格式，不是源码加密。',
    ],
    challenge: '列出每个平台的文件关联、协议、图标和更新元数据验证项目。',
    code: `// electron-builder.config.cjs
module.exports = {
  appId: 'dev.electron.learning.lab',
  productName: 'Electron Lab',
  asar: true,
  directories: { output: 'release' },
  files: ['dist/**', 'dist-electron/**', 'package.json'],
  mac: { target: ['dmg', 'zip'], category: 'public.app-category.education' },
  win: { target: ['nsis'] },
  linux: { target: ['AppImage', 'deb'], category: 'Education' },
  protocols: [{ name: 'Electron Lab', schemes: ['electron-lab'] }]
};
// npm run build：编译 renderer/main/preload
// npm run pack：生成本机目录产物
// npm run dist：生成本机安装包`,
    source: guide('application-distribution'),
    actions: [action('查看打包运行信息', 'app.info')],
    coverage: 'engineering',
  }),
  lesson({
    id: 'signing',
    title: '代码签名、公证与权限声明',
    category: 'distribution',
    level: '高级',
    apis: ['code signing', 'notarization', 'entitlements'],
    description: '区分免证书教学包、正式签名、公证与操作系统的安装信任。',
    principle:
      '签名确认发布者与完整性，公证是 Apple 扫描结果。macOS hardened runtime、entitlements 和 Info.plist 用途说明需要与实际功能匹配。',
    steps: [
      '对照构建配置中的用途说明。',
      '在 CI 配置签名证书与公证凭据。',
      '验证安装包签名、Gatekeeper 和首次授权。',
    ],
    pitfalls: [
      '不要把证书、私钥和密码提交到仓库。',
      '未签名教学构建不能作为真实 macOS 自动更新基线。',
    ],
    challenge: '在隔离 CI 发布签名版，记录证书身份、架构和公证验证证据。',
    code: `// 由 CI secrets 注入身份，禁止把私钥写入源码
module.exports = {
  mac: {
    hardenedRuntime: true,
    entitlements: 'build/entitlements.mac.plist',
    entitlementsInherit: 'build/entitlements.mac.plist',
    extendInfo: {
      NSCameraUsageDescription: '用户主动启用摄像头教学实验',
      NSMicrophoneUsageDescription: '用户主动启用麦克风教学实验'
    },
    target: ['dmg', 'zip']
  },
  win: { target: ['nsis'] }
};
// 签名后还需 notarize、staple 与真机安装验证`,
    source: guide('code-signing'),
    actions: [],
    coverage: 'engineering',
    production:
      '默认免发行证书构建仍可能被系统警告或阻止。正式 Developer ID / Windows 签名需要自己的身份与证书；详见 docs/SIGNING.md。',
  }),
  lesson({
    id: 'release-ci',
    title: 'CI、发布渠道与升级回归',
    category: 'distribution',
    level: '高级',
    apis: ['release channels', 'CI', 'update metadata'],
    description: '使用 GitHub Actions 在五种平台架构构建、校验和汇总，再创建 Release 草稿。',
    principle:
      '对应平台的 runner 分别生成安装包与元数据；所有目标通过后再合并校验并创建 Release 草稿。只有维护者公开稳定版本后客户端才能发现，PR 不接触发布凭据。',
    steps: [
      '阅读项目的构建与测试脚本。',
      '为三种操作系统建立 CI matrix。',
      '升级测试覆盖真实安装、数据迁移和回滚策略。',
    ],
    pitfalls: ['更新 feed 先于安装文件发布会制造下载失败。', '只测试全新安装会漏掉数据迁移错误。'],
    challenge: '实现 beta 到 stable 的发布门禁，校验 checksum 和签名后再公开 feed。',
    code: `# GitHub Actions 的精简构建步骤
name: Desktop build
on: [push, pull_request]
jobs:
  build:
    strategy:
      matrix:
        os: [macos-latest, windows-latest, ubuntu-latest]
    runs-on: "\${{ matrix.os }}"
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with: { node-version: 24 }
      - run: npm ci
      - run: npm run check
      - run: npm run build
      # 签名和发布仅在受保护的版本发布任务执行`,
    source: guide('tutorial-publishing-updating'),
    actions: [],
    coverage: 'engineering',
  }),
  lesson({
    id: 'fuses-native',
    title: 'Fuses、原生模块与 ASAR',
    category: 'distribution',
    level: '高级',
    apis: ['Electron fuses', 'native modules', 'asarUnpack'],
    description: '缩小运行时攻击面，处理原生依赖 ABI 与资源位置。',
    principle:
      'Fuses 在分发二进制中控制运行时能力，需签名前修改。原生扩展必须匹配 Electron 的 Node ABI 与目标架构，部分资源不能在 ASAR 内直接执行。',
    steps: [
      '阅读 native modules 与 fuses 文档。',
      '为目标架构重编译原生扩展。',
      '在签名前翻转需要的 fuse 并验证打包运行。',
    ],
    pitfalls: [
      '普通 Node 编译的 .node 文件不一定匹配 Electron。',
      '翻转 fuse 后再修改应用会使签名失效。',
    ],
    challenge: '集成一个小型 SQLite 原生模块，测量冷启动和跨架构安装。',
    code: `import { flipFuses, FuseVersion, FuseV1Options } from '@electron/fuses';
await flipFuses('release/Electron Lab.app', {
  version: FuseVersion.V1,
  [FuseV1Options.RunAsNode]: false,
  [FuseV1Options.EnableNodeOptionsEnvironmentVariable]: false,
  [FuseV1Options.EnableNodeCliInspectArguments]: false,
  [FuseV1Options.EnableEmbeddedAsarIntegrityValidation]: true,
  [FuseV1Options.OnlyLoadAppFromAsar]: true
});
// 这一步执行在构建 hook 中，必须早于签名
// 原生依赖：electron-rebuild -f -w your-native-module
// 需要执行的辅助资源放在 extraResources 或 asarUnpack
// packaged 路径从 process.resourcesPath 解析
// fuses 应根据实际功能测试，不能机械照抄
// 本项目不依赖原生第三方扩展`,
    source: guide('fuses'),
    actions: [],
    coverage: 'engineering',
  }),
  lesson({
    id: 'security',
    title: '沙箱与安全基线',
    category: 'security',
    level: '入门',
    apis: ['sandbox', 'contextIsolation', 'nodeIntegration'],
    description: '把安全策略作为应用架构的一部分，而不是上线前临时配置。',
    principle:
      '受信任 renderer 仍不直接获得 Node；远程页面不加载特权 preload。IPC 来源、动作、参数与返回结果都要验证。',
    steps: [
      '阅读窗口安全选项。',
      '查看桥接契约和动作白名单。',
      '打开远程文档视图，确认它没有教学能力桥接。',
    ],
    pitfalls: [
      '关闭 webSecurity 会扩大跨来源访问。',
      '沙箱不能修复任意文件路径或任意命令执行接口。',
    ],
    challenge: '对新功能写出资产、来源、授权与失败四项安全边界。',
    code: `import { BrowserWindow } from 'electron';
const win = new BrowserWindow({
  webPreferences: {
    sandbox: true, contextIsolation: true, nodeIntegration: false,
    webSecurity: true, allowRunningInsecureContent: false
  }
});
win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
win.webContents.on('will-navigate', (event, value) => {
  const url = new URL(value);
  if (url.protocol !== 'lab:' || url.host !== 'app') event.preventDefault();
});
// 生产页面 CSP：default-src 'self'; script-src 'self'
// IPC 接受顶层、注册过的安全窗口，限制参数大小
// 每项系统修改仍应由明确业务操作触发`,
    source: guide('security'),
    actions: [action('查看安全运行信息', 'app.info')],
  }),
  lesson({
    id: 'csp-navigation',
    title: 'CSP、导航与链接安全',
    category: 'security',
    apis: ['Content-Security-Policy', 'setWindowOpenHandler', 'will-navigate'],
    description: '控制脚本来源和网页导航，阻止远程内容扩大应用权限。',
    principle:
      'CSP 限制资源与脚本，导航限制保护窗口来源。使用 URL 解析比较协议和 host，不用宽松字符串前缀判断外部域名。',
    steps: ['检查生产 CSP。', '阅读外部链接白名单。', '在独立安全测试里尝试未知协议和恶意 host。'],
    pitfalls: [
      'www.electronjs.org.evil.test 不是官方域名。',
      'CSP unsafe-inline 与 unsafe-eval 会削弱保护。',
    ],
    challenge: '把加载策略做成可测试的纯函数，覆盖凭据、重定向和编码路径。',
    code: `const allowedHosts = new Set(['www.electronjs.org']);
function validateExternal(value: string): URL {
  const url = new URL(value);
  if (url.protocol !== 'https:' || !allowedHosts.has(url.hostname)) {
    throw new Error('不允许的外部地址');
  }
  if (url.username || url.password) throw new Error('拒绝凭据');
  return url;
}
const safe = validateExternal('https://www.electronjs.org/docs/latest');
console.log(safe.origin);
// 开发 CSP 单独允许本地 Vite WebSocket
// 生产 CSP 不继承开发 unsafe-eval 策略
// new-window 默认拒绝，明确允许后交给外部浏览器
// 对远程页面另行设置 permission handlers`,
    source: guide('security'),
    actions: [
      action('安全打开官方链接', 'shell.external', {
        url: 'https://www.electronjs.org/docs/latest',
      }),
    ],
  }),
  lesson({
    id: 'content-protection',
    title: '窗口内容保护',
    category: 'security',
    apis: ['setContentProtection'],
    description: '了解系统截图和录屏保护的能力边界。',
    principle:
      'setContentProtection 请求 OS 对窗口内容施加捕获保护。平台与捕获工具行为不同，它不能代替权限、数据最小化和内容脱敏。',
    steps: ['开启当前窗口内容保护。', '使用系统截图工具实际验证。', '关闭保护恢复普通窗口。'],
    pitfalls: ['macOS 新捕获 API 可能不遵守旧保护标记。', '不能据此承诺所有录屏都绝对无法捕获。'],
    challenge: '为敏感窗口加入显式保护状态与平台说明。',
    code: `import { BrowserWindow } from 'electron';
const win = BrowserWindow.getFocusedWindow();
if (!win) throw new Error('没有活动窗口');
win.setContentProtection(true);
console.log('已请求操作系统保护');
// 不代表所有捕获工具都无法获取内容
// 在目标操作系统和版本上用系统截图工具验证
// 高敏感内容还需最小化展示和清理内存
// 按产品需要提供用户可见状态
// 离开敏感页面时恢复普通窗口
function restoreProtection() { win?.setContentProtection(false); }
win.once('close', restoreProtection);
// 不把截图保护当作授权机制或 DRM
// macOS ScreenCaptureKit 有额外限制
// Windows 的行为依赖 OS 版本`,
    source: api('browser-window'),
    actions: [
      action('开启内容保护', 'contentProtection.set', { enabled: true }),
      action('关闭内容保护', 'contentProtection.set', { enabled: false }),
    ],
    coverage: 'conditional',
  }),
  lesson({
    id: 'drag-drop',
    title: '原生拖放与文件路径',
    category: 'advanced',
    apis: ['webUtils', 'webContents.startDrag'],
    description: '从页面拖入文件、获取受控路径，并把已导出文件拖向系统文件夹。',
    principle:
      'webUtils.getPathForFile 取代旧 File.path；startDrag 发起 OS 文件拖动。页面只发送短期文件令牌，主进程验证来源和授权。',
    steps: [
      '阅读拖入文件处理。',
      '导出笔记拿到授权令牌。',
      '在可拖动控件的原生拖动事件里使用该令牌。',
    ],
    pitfalls: ['拖入路径不是任意长期读写授权。', '拖出必须与真实用户拖动手势配合。'],
    challenge: '为笔记增加可拖出文件控件，阻止过期令牌与超大文件。',
    code: `// preload：读取页面已经拖入的 File
import { webUtils, ipcRenderer } from 'electron';
function acceptFile(file: File) {
  const path = webUtils.getPathForFile(file);
  if (!path) throw new Error('不是本地文件');
  return ipcRenderer.invoke('file:accept-dropped', { path });
}
// renderer 在 dragover.preventDefault 后处理 drop
// main：校验来源、真实文件、大小并签发短期 token
// 拖出由 ipcMain.on('file:start-drag', handler) 接收
// event.sender.startDrag({ file: authorizedPath, icon: nativeIcon })
// 只允许此前已导出的、存在的文件
// 文件 token 绑定窗口与生命周期，不能代替路径检查
// 不使用已经废弃的 File.path
export { acceptFile };`,
    source: api('web-utils'),
    actions: [
      action('先导出笔记获取令牌', 'file.export', {
        fileName: 'drag-note.md',
        format: 'markdown',
        content: '# 可拖出的教学笔记',
      }),
    ],
    coverage: 'conditional',
    production: 'file.drag 需要上一步返回的 token 和原生拖动手势，课程按钮只完成准备步骤。',
  }),
  lesson({
    id: 'touchbar-share',
    title: 'Touch Bar 与系统分享',
    category: 'advanced',
    level: '高级',
    apis: ['TouchBar', 'ShareMenu'],
    description: '配置 macOS Touch Bar 与原生分享菜单，理解系统专属能力。',
    principle:
      'TouchBar 由原生控件组成，需要支持硬件；ShareMenu 使用系统分享服务。两者均为 macOS 能力，其他平台明确不支持。',
    steps: [
      '在 macOS 打开系统分享菜单。',
      '配置 Touch Bar 教学控件。',
      '有相应硬件时验证按钮和滑杆事件。',
    ],
    pitfalls: ['设置成功不等于设备拥有 Touch Bar。', '分享内容需来自用户当前明确选择。'],
    challenge: '让笔记选区在 Touch Bar 显示复制按钮，并支持系统分享。',
    code: `import { BrowserWindow, TouchBar, ShareMenu } from 'electron';
if (process.platform !== 'darwin') throw new Error('仅支持 macOS');
const win = BrowserWindow.getFocusedWindow();
if (!win) throw new Error('没有活动窗口');
const label = new TouchBar.TouchBarLabel({ label: 'Electron Lab' });
const button = new TouchBar.TouchBarButton({
  label: '新建笔记', click: () => win.webContents.send('navigate', { page: 'notes' })
});
win.setTouchBar(new TouchBar({ items: [label, button] }));
const share = new ShareMenu({
  texts: ['我正在学习 Electron 桌面开发'],
  urls: ['https://www.electronjs.org']
});
share.popup({ window: win });
// 无 Touch Bar 硬件时保留普通界面操作`,
    source: api('touch-bar'),
    actions: [
      action('系统分享菜单', 'native.share', {
        text: '我正在学习 Electron 桌面开发',
        url: 'https://www.electronjs.org',
      }),
      action('配置 Touch Bar', 'native.touchbar'),
    ],
    coverage: 'conditional',
    platforms: ['macOS'],
  }),
  lesson({
    id: 'in-app-purchase',
    title: 'Mac App Store 内购',
    category: 'advanced',
    level: '高级',
    apis: ['inAppPurchase'],
    description: '理解商店商品、购买事务、收据与恢复购买链路。',
    principle:
      '内购依赖 App Store 应用身份、商品配置、签名与沙盒账号。客户端事务不是最终权益依据，需要服务端验证收据与幂等发放。',
    steps: [
      '阅读 transactions-updated 与 finishTransaction。',
      '配置商店测试商品和沙盒账号。',
      '在商店签名环境验证购买、取消与恢复。',
    ],
    pitfalls: [
      '普通开发启动不证明商店内购可用。',
      '支付成功后需要可靠记录和服务端校验再结束事务。',
    ],
    challenge: '设计从购买到服务器确认权益再 finishTransaction 的幂等状态机。',
    code: `import { inAppPurchase } from 'electron';
if (process.platform !== 'darwin') throw new Error('仅 macOS');
inAppPurchase.on('transactions-updated', async (_event, transactions) => {
  for (const transaction of transactions) {
    if (transaction.transactionState === 'purchased') {
      // 把收据发给自己的服务端验证，幂等发放权益
      // 验证确认后 finishTransactionByDate(transaction.transactionDate)
    }
  }
});
async function loadProducts() {
  if (!inAppPurchase.canMakePayments()) return [];
  return inAppPurchase.getProducts(['your.configured.product']);
}
// 购买只由明确用户操作调用 purchaseProduct
// 本示例仅查询函数，不发起付费交易
export { loadProducts };`,
    source: api('in-app-purchase'),
    actions: [],
    coverage: 'extension',
    platforms: ['macOS'],
    production: '需要开发者账号、商店商品和沙盒购买环境；本应用不发起收费交易。',
  }),
  lesson({
    id: 'push-notifications',
    title: '远程 Push 与 APNs',
    category: 'advanced',
    level: '高级',
    apis: ['pushNotifications', 'APNs'],
    description: '区分本地系统通知与服务端远程推送。',
    principle:
      'pushNotifications 注册 APNs 设备 token，服务端负责推送鉴权、用户绑定和失效处理。它不是 Notification.show 的远程版本。',
    steps: [
      '阅读 APNs token 注册。',
      '配置开发者 Push entitlement 与服务端。',
      '在签名环境验证接收、注销与无效 token。',
    ],
    pitfalls: ['Push 需要 Apple 应用身份和推送凭据。', 'token 是敏感识别信息，不写入普通日志。'],
    challenge: '设计用户注销后的 token 解绑与通知点击路由。',
    code: `import { pushNotifications, app } from 'electron';
await app.whenReady();
if (process.platform !== 'darwin') throw new Error('APNs 仅 macOS');
pushNotifications.on('received-apns-notification', (_event, userInfo) => {
  // 校验 payload 大小、类型与业务 ID
  console.log(Object.keys(userInfo));
});
async function registerPush() {
  const token = await pushNotifications.registerForAPNSNotifications();
  // 通过可信 HTTPS 将 token 绑定到当前已验证用户
  return token;
}
// 用户注销时先服务端解绑，再注销系统 Push
// pushNotifications.unregisterForAPNSNotifications()
export { registerPush };`,
    source: api('push-notifications'),
    actions: [],
    coverage: 'extension',
    platforms: ['macOS'],
    production: '需要签名 entitlement、Apple Push 账号和服务端，本应用不模拟远程推送。',
  }),
  lesson({
    id: 'native-tabs',
    title: 'macOS 原生窗口标签',
    category: 'advanced',
    apis: ['tabbingIdentifier', 'addTabbedWindow'],
    description: '把多个原生窗口合并为 macOS 系统标签。',
    principle:
      '原生窗口标签不同于 React 页面内标签。共享 tabbingIdentifier 的窗口可由系统合并，生命周期仍需分别管理。',
    steps: [
      '在 macOS 创建原生标签实验。',
      '切换标签并关闭其中一个。',
      '查看系统窗口菜单的标签操作。',
    ],
    pitfalls: ['其他操作系统不支持 macOS 原生标签。', '标签合并不自动合并文档状态。'],
    challenge: '让每个标签对应一个文档，并支持移动到新窗口。',
    code: `import { BrowserWindow } from 'electron';
if (process.platform !== 'darwin') throw new Error('仅支持 macOS');
const options = {
  width: 800, height: 600, tabbingIdentifier: 'electron-lab-notes',
  webPreferences: { sandbox: true, contextIsolation: true }
};
const first = new BrowserWindow(options);
const second = new BrowserWindow(options);
await first.loadURL('lab://app/index.html?window=notes');
await second.loadURL('lab://app/index.html?window=lesson');
first.addTabbedWindow(second);
first.show();
// 每个窗口仍有独立 webContents 和 close/closed
// 用户设置可能影响自动标签行为
// 系统标签与页面路由标签分开设计`,
    source: api('browser-window'),
    actions: [action('创建原生窗口标签', 'native.tabs')],
    coverage: 'conditional',
    platforms: ['macOS'],
  }),
  lesson({
    id: 'testing',
    title: '测试、调试与错误回归',
    category: 'distribution',
    apis: ['Playwright Electron', 'DevTools', 'source maps'],
    description: '让核心安全与数据逻辑、真实窗口流程和发布回归各有验证方式。',
    principle:
      '纯函数测试负责校验，Electron E2E 验证桥接与窗口，真机验证签名、托盘和系统权限。网页预览不能证明原生功能可用。',
    steps: [
      '运行 npm run check。',
      '执行项目的 Electron smoke 流程。',
      '用 DevTools 检查渲染异常和 sourcemap。',
    ],
    pitfalls: ['mock 成功不等于 OS 集成成功。', 'E2E 要使用独立 userData 避免污染真实笔记。'],
    challenge: '为多窗口保存、取消文件选择和未知 IPC 来源编写有意义的回归测试。',
    code: `import { _electron as electron, expect, test } from '@playwright/test';
test('教学客户端启动与安全桥接', async () => {
  const app = await electron.launch({
    args: ['dist-electron/main.cjs'],
    env: { ...process.env, ELECTRON_LAB_DATA_DIR: '/tmp/electron-lab-test' }
  });
  try {
    const page = await app.firstWindow();
    await expect(page.getByText('Electron Lab').first()).toBeVisible();
    const result = await page.evaluate(() => window.electronLab!.invoke('app.info'));
    expect(result.ok).toBe(true);
    expect(await page.evaluate(() => typeof require)).toBe('undefined');
  } finally { await app.close(); }
});
// OS 权限、签名和安装后更新仍需对应系统验证`,
    source: guide('automated-testing'),
    actions: [action('打开开发工具', 'web.devtools'), action('读取应用信息', 'app.info')],
    coverage: 'engineering',
  }),
  lesson({
    id: 'resources',
    title: '资源路径、环境与系统元数据',
    category: 'distribution',
    apis: ['process.resourcesPath', 'app.commandLine', 'app.getPath'],
    description: '管理开发与打包路径、图标、配置、环境变量和辅助资源。',
    principle:
      'app.getAppPath 指向应用代码，process.resourcesPath 指向分发资源。用户数据写入 userData，ASAR 内资源通常只读。',
    steps: [
      '读取应用与资源路径。',
      '比较开发与打包运行结果。',
      '检查 worker、图标和帮助文档是否包含在产物。',
    ],
    pitfalls: ['不假定 cwd 就是应用目录。', '开发环境变量不能把生产秘密打进客户端。'],
    challenge: '为辅助可执行程序实现平台架构路径与缺失诊断。',
    code: `import { app } from 'electron';
import path from 'node:path';
const resource = (name: string) => {
  const root = app.isPackaged
    ? process.resourcesPath
    : path.join(app.getAppPath(), 'resources');
  return path.join(root, name);
};
console.log(app.getAppPath());
console.log(process.resourcesPath);
console.log(app.getPath('userData'));
console.log(resource('help/index.html'));
// commandLine 开关应在 ready 之前设置并经过评估
// secret 通过服务端鉴权，不编译到 renderer env
// extraResources 负责分发 ASAR 外的辅助文件`,
    source: api('app'),
    actions: [action('读取资源与数据路径', 'app.paths')],
    coverage: 'engineering',
  }),
  lesson({
    id: 'local-ai',
    title: '本地 AI 与 Prompt API',
    category: 'advanced',
    level: '高级',
    apis: ['LocalAIHandler', 'LanguageModelUtility', 'session.registerLocalAIHandler'],
    description: '了解 Electron 45 的实验性本地 AI 桥接，把自有模型后端放进受控 Utility 进程。',
    principle:
      '会话可注册实现 Prompt API 的 Utility 进程。API 提供连接和生命周期契约，不附带可用模型、推理引擎或云端额度。',
    steps: [
      '阅读实验性类型和官方接口。',
      '在受控模块实现 LocalAIHandler 与模型类。',
      '注册隔离会话，验证取消、销毁和来源限制。',
    ],
    pitfalls: ['实验性 API 在版本升级时可能变化。', '模型、内存、许可证和后端需单独验证。'],
    challenge: '实现只处理教学文本的本地适配器，加入 token 上限与取消。',
    code: `import { app, session, utilityProcess } from 'electron';
import path from 'node:path';
await app.whenReady();
async function connectLocalModel() {
  const ses = session.fromPartition('persist:local-model-lab');
  const modulePath = path.join(process.resourcesPath, 'model', 'handler.cjs');
  const worker = utilityProcess.fork(modulePath, [], { serviceName: 'Local model' });
  ses.registerLocalAIHandler(worker);
  worker.once('exit', () => ses.registerLocalAIHandler(null));
  return worker;
}
// handler.cjs 从 electron/utility 导入 localAIHandler
// setPromptAPIHandler 校验 securityOrigin，返回自有模型类
// 模型类实现 LanguageModelUtility，不接收任意源码
// 本项目未附带推理模型，此函数为独立集成步骤
export { connectLocalModel };`,
    source: api('local-ai-handler'),
    actions: [],
    coverage: 'extension',
    production: 'Electron 45 实验性扩展，需要自己的模型与推理后端，默认应用未启用。',
  }),
  lesson({
    id: 'debugger-protocol',
    title: 'CDP 调试协议与自动化',
    category: 'performance',
    level: '高级',
    apis: ['webContents.debugger', 'Debugger'],
    description: '通过 Chrome DevTools Protocol 读取页面性能，理解观测与执行能力的边界。',
    principle:
      'Debugger 附加到 webContents 并发送 CDP 命令。它有强页面控制能力，只用于主进程受控诊断，不暴露任意命令。',
    steps: [
      '阅读 attach 与 detach。',
      '在独立分支读取 Performance.getMetrics。',
      '结束后 detach，处理 DevTools 竞争断开。',
    ],
    pitfalls: ['调试客户端可能竞争附加状态。', 'Runtime.evaluate 不能作为公共 IPC 接口。'],
    challenge: '只允许三个只读诊断命令，加入超时与目标校验。',
    code: `import { BrowserWindow } from 'electron';
const win = BrowserWindow.getFocusedWindow();
if (!win) throw new Error('没有活动窗口');
const client = win.webContents.debugger;
if (client.isAttached()) throw new Error('已有调试会话');
client.attach('1.3');
try {
  await client.sendCommand('Performance.enable');
  const { metrics } = await client.sendCommand('Performance.getMetrics');
  console.table(metrics);
} finally {
  if (client.isAttached()) client.detach();
}
// 仅主进程诊断，不桥接任意 CDP 方法
// 捕获断开、窗口关闭和协议错误`,
    source: api('debugger'),
    actions: [],
    coverage: 'extension',
    production: '提供受控诊断源码；应用不暴露任意 CDP 或脚本执行接口。',
  }),
];

/** Recommended order for someone moving from web frontend development to desktop. */
export const learningPaths = [
  {
    id: 'first-app',
    title: '从网页走进桌面',
    description: '先理解进程边界，再实现一个完整的笔记客户端。',
    lessons: [
      'lifecycle',
      'process-model',
      'context-bridge',
      'ipc',
      'browser-window',
      'native-menus',
      'native-dialogs',
      'notes-storage',
    ],
  },
  {
    id: 'daily-desktop',
    title: '常用桌面能力',
    description: '窗口、通知、快捷键、状态栏和系统主题。',
    lessons: [
      'multi-window',
      'modal-window',
      'frameless-window',
      'notifications',
      'tray',
      'dock-taskbar',
      'shortcuts',
      'native-theme',
      'deep-links',
    ],
  },
  {
    id: 'production',
    title: '走向正式发布',
    description: '从安全、诊断到签名、打包和可靠升级。',
    lessons: [
      'security',
      'device-permissions',
      'logs',
      'crash',
      'utility-process',
      'packaging',
      'signing',
      'updates',
      'release-ci',
    ],
  },
  {
    id: 'advanced',
    title: '进阶实验路线',
    description: '浏览器、媒体、硬件和系统专属能力。',
    lessons: [
      'webcontents-view',
      'sessions',
      'screen-media',
      'usb-hid',
      'bluetooth-serial',
      'tracing',
      'touchbar-share',
      'in-app-purchase',
      'push-notifications',
    ],
  },
];
