import { useEffect, useRef, useState } from 'react';
import {
  Activity,
  ArrowDownToLine,
  ArrowRight,
  Bell,
  Camera,
  Check,
  Clipboard,
  Command,
  Cpu,
  ExternalLink,
  Globe2,
  HardDrive,
  Image,
  KeyRound,
  Link2,
  Maximize2,
  Monitor,
  Moon,
  MousePointer2,
  PanelTop,
  Pause,
  Pin,
  Play,
  Power,
  Radio,
  RefreshCw,
  ScreenShare,
  ShieldCheck,
  Square,
  Terminal,
  Trash2,
  Video,
  Wifi,
  X,
  type LucideIcon,
} from 'lucide-react';
import { bridge, isDesktop } from '../bridge';
import { Button, Empty, PageHeading, ResultView, Tag } from '../components/ui';
import type { LabResult } from '../../shared/contracts';
import type { PageProps, RunAction } from '../types';
interface NativeWindow {
  id: number;
  title: string;
  kind: string;
  focused: boolean;
  visible: boolean;
  bounds: { width: number; height: number };
  processId: number;
}
export function Windows({ run }: PageProps) {
  const [windows, setWindows] = useState<NativeWindow[]>([]),
    [message, setMessage] = useState('来自主窗口的问候 👋');
  const refresh = async () => {
    const result = await bridge.invoke<NativeWindow[]>('window.list');
    if (result.ok && result.data) setWindows(result.data);
  };
  useEffect(() => {
    void refresh();
    return bridge.onEvent((event) => {
      if (event.topic.startsWith('window:') || event.topic.startsWith('crash:')) void refresh();
    });
  }, []);
  const kinds = [
    {
      kind: 'lesson',
      title: '学习窗口',
      text: '独立 WebContents、同源页面与窗口状态',
      icon: Monitor,
    },
    { kind: 'notes', title: '独立笔记', text: '多窗口共享本地数据与变更事件', icon: Clipboard },
    { kind: 'modal', title: '模态窗口', text: 'parent 与 modal，体验父子窗口关系', icon: PanelTop },
    {
      kind: 'frameless',
      title: '无边框窗口',
      text: '自定义标题栏与拖动、最小化、关闭',
      icon: MousePointer2,
    },
    { kind: 'transparent', title: '透明窗口', text: '透明背景、系统合成与平台差异', icon: Image },
    {
      kind: 'inspector',
      title: '事件观察窗口',
      text: '观察所有窗口发送的 IPC 广播',
      icon: Terminal,
    },
  ];
  return (
    <div className="page-enter">
      <PageHeading
        eyebrow="MORE WINDOWS. MORE POSSIBILITIES."
        title="窗口管理"
        description="每扇窗口都有自己的生命周期。创建、控制，并连接它们。"
      >
        <Button
          onClick={() => {
            void refresh();
          }}
        >
          <RefreshCw size={15} />
          刷新窗口
        </Button>
      </PageHeading>
      <div className="window-kind-grid">
        {kinds.map((item) => (
          <button
            className="window-kind"
            key={item.kind}
            onClick={async () => {
              await run('window.create', { kind: item.kind });
              await refresh();
            }}
          >
            <div className={'window-preview ' + item.kind}>
              <div className="preview-titlebar">
                <i />
                <i />
                <i />
                <span />
              </div>
              <div className="preview-content">
                <item.icon size={23} />
                <span />
                <span />
              </div>
            </div>
            <div className="window-kind-caption">
              <h3>{item.title}</h3>
              <ArrowRight size={15} />
            </div>
            <p>{item.text}</p>
            <code>BrowserWindow · {item.kind}</code>
          </button>
        ))}
      </div>
      <section className="panel broadcast-panel">
        <div className="panel-title">
          <Radio size={18} />
          <h2>连接所有窗口</h2>
          <Tag tone="mint">IPC 广播</Tag>
        </div>
        <p className="muted">先打开观察窗口，再发送消息。在主窗口的事件流和子窗口里同时查看。</p>
        <div className="input-action">
          <input
            aria-label="窗口广播内容"
            value={message}
            maxLength={2000}
            onChange={(e) => setMessage(e.target.value)}
          />
          <Button
            variant="primary"
            onClick={() => {
              void run('window.broadcast', { message });
            }}
          >
            <Radio size={15} />
            发送广播
          </Button>
        </div>
      </section>
      <section className="panel">
        <div className="panel-title">
          <Monitor size={18} />
          <h2>当前运行的窗口</h2>
          <Tag>{windows.length}</Tag>
        </div>
        {windows.length ? (
          <div className="running-windows">
            {windows.map((win) => (
              <div key={win.id}>
                <div className="running-window-icon">
                  <Monitor size={20} />
                </div>
                <div className="running-window-info">
                  <h3>
                    {win.title || '正在加载的窗口'}
                    <Tag tone={win.focused ? 'mint' : ''}>
                      {win.focused ? '聚焦中' : win.visible ? '运行中' : '已隐藏'}
                    </Tag>
                  </h3>
                  <p>
                    #{win.id} · {win.kind} · {win.bounds.width} × {win.bounds.height} · PID{' '}
                    {win.processId}
                  </p>
                </div>
                <button
                  className="icon-button"
                  aria-label={'显示窗口 ' + win.id}
                  onClick={() => {
                    void run('window.action', { id: win.id, operation: 'show' });
                  }}
                >
                  <EyeIcon />
                </button>
                <button
                  className="icon-button"
                  aria-label={'置顶窗口 ' + win.id}
                  onClick={() => {
                    void run('window.action', { id: win.id, operation: 'alwaysOnTop' });
                  }}
                >
                  <Pin size={15} />
                </button>
                <button
                  className="icon-button"
                  aria-label={'最大化窗口 ' + win.id}
                  onClick={() => {
                    void run('window.action', { id: win.id, operation: 'maximize' });
                  }}
                >
                  <Maximize2 size={15} />
                </button>
                {win.kind !== 'main' && (
                  <button
                    className="icon-button"
                    aria-label={'关闭窗口 ' + win.id}
                    onClick={async () => {
                      await run('window.action', { id: win.id, operation: 'close' });
                      await refresh();
                    }}
                  >
                    <X size={16} />
                  </button>
                )}
              </div>
            ))}
          </div>
        ) : (
          <Empty
            icon={<Monitor size={25} />}
            title={isDesktop ? '读取窗口列表' : '桌面窗口，等待真实启动'}
            text="通过 npm run dev 启动客户端，在这里观察原生窗口。"
          />
        )}
      </section>
    </div>
  );
}
function EyeIcon() {
  return <Monitor size={15} />;
}
interface NativeModule {
  title: string;
  description: string;
  icon: LucideIcon;
  actions: { label: string; action: string; payload?: Record<string, unknown> }[];
  badge?: string;
}
const desktopModules: NativeModule[] = [
  {
    title: '通知与提醒',
    description: '系统通知、点击回调与定时提醒；是否展示由系统通知设置决定。',
    icon: Bell,
    actions: [
      { label: '发送通知', action: 'notification.show' },
      { label: '5 秒后提醒', action: 'notification.schedule', payload: { seconds: 5 } },
      { label: '取消提醒', action: 'notification.schedule', payload: { cancel: true } },
    ],
  },
  {
    title: '系统托盘 / 状态栏',
    description: '常驻托盘、右键菜单、显示窗口与退出入口。macOS 对应屏幕顶部状态栏。',
    icon: PanelTop,
    actions: [
      { label: '启用托盘', action: 'tray.toggle', payload: { enabled: true } },
      { label: '关闭托盘', action: 'tray.toggle', payload: { enabled: false } },
      { label: '设置标签', action: 'tray.badge', payload: { text: 'LAB' } },
    ],
  },
  {
    title: 'Dock 与任务栏',
    description: '角标、进度、吸引注意力；各系统提供不同的呈现。',
    icon: Monitor,
    badge: '平台能力',
    actions: [
      { label: 'Dock 角标', action: 'dock.badge', payload: { text: '3' } },
      { label: 'Dock 弹跳', action: 'dock.bounce' },
      { label: '任务栏进度', action: 'taskbar.progress', payload: { value: 0.55 } },
      { label: '清除进度', action: 'taskbar.progress', payload: { value: -1 } },
    ],
  },
  {
    title: '自定义协议',
    description: 'electron-lab://lesson/lifecycle 深链，连接浏览器、操作系统与桌面路由。',
    icon: Link2,
    actions: [
      { label: '查看协议状态', action: 'protocol.status' },
      {
        label: '打开学习深链',
        action: 'protocol.open',
        payload: { url: 'electron-lab://lesson/lifecycle' },
      },
      { label: '注册到系统', action: 'protocol.register' },
    ],
  },
  {
    title: '主题与显示器',
    description: '跟随系统深浅色、读取屏幕边界、缩放比例与多显示器信息。',
    icon: Moon,
    actions: [
      { label: '系统主题', action: 'theme.status' },
      { label: '显示器信息', action: 'screen.info' },
      { label: '系统强调色', action: 'system.accent' },
    ],
  },
  {
    title: '电源与运行状态',
    description: '观察锁屏、唤醒与电池事件，临时阻止系统进入睡眠。',
    icon: Power,
    actions: [
      { label: '当前电源状态', action: 'power.status' },
      { label: '阻止显示休眠', action: 'power.block' },
      { label: '释放阻止器', action: 'power.unblock' },
    ],
  },
  {
    title: '系统与辅助功能',
    description: '操作系统、进程信息、辅助功能支持及媒体权限的真实状态。',
    icon: Cpu,
    actions: [
      { label: '系统信息', action: 'system.info' },
      { label: '权限状态', action: 'system.permissions' },
      { label: '辅助功能', action: 'accessibility.status' },
    ],
  },
  {
    title: '快捷入口与系统分享',
    description: 'Windows Jump List、macOS 原生标签页、分享菜单和 Touch Bar。',
    icon: ExternalLink,
    badge: '平台能力',
    actions: [
      { label: 'Jump List', action: 'jumpList.set' },
      { label: '原生窗口标签', action: 'native.tabs' },
      { label: '系统分享', action: 'native.share' },
      { label: 'Touch Bar', action: 'native.touchbar' },
    ],
  },
  {
    title: '开机启动',
    description: '查询登录项，在已安装的 macOS / Windows 应用中，确认后设置开机启动。',
    icon: RefreshCw,
    badge: '需要安装包',
    actions: [
      { label: '读取登录项', action: 'login.status' },
      { label: '设置开机启动', action: 'login.set', payload: { enabled: true } },
      { label: '取消开机启动', action: 'login.set', payload: { enabled: false } },
    ],
  },
];
const browserModules: NativeModule[] = [
  {
    title: '网络与下载',
    description: '通过 Electron net 使用系统网络栈，下载真实文件并展示进度。',
    icon: Wifi,
    actions: [
      { label: '网络状态', action: 'network.status' },
      { label: '请求官方文档', action: 'network.fetch' },
      { label: '下载示例文件', action: 'network.download' },
    ],
  },
  {
    title: '隔离会话与 Cookie',
    description: '教学专用的持久 partition，独立于用户的浏览器和主页面。',
    icon: Globe2,
    actions: [
      { label: '会话信息', action: 'session.info' },
      { label: '写入教学 Cookie', action: 'session.cookie' },
      { label: '清理教学缓存', action: 'session.clear' },
      { label: '添加请求头', action: 'session.headers', payload: { enabled: true } },
    ],
  },
  {
    title: '嵌入原生网页视图',
    description: 'WebContentsView 加载 Electron 官网，远程内容保持沙箱隔离。按 Esc 可关闭。',
    icon: PanelTop,
    actions: [
      { label: '打开官方文档视图', action: 'web.view' },
      { label: '关闭视图', action: 'web.viewClose' },
    ],
  },
  {
    title: '网页工具与导出',
    description: '页面查找、缩放、打印、PDF 与保存网页，连接桌面文档工作流。',
    icon: Image,
    actions: [
      { label: '放大到 125%', action: 'web.zoom', payload: { factor: 1.25 } },
      { label: '恢复缩放', action: 'web.zoom', payload: { factor: 1 } },
      { label: '查找 Electron', action: 'web.find', payload: { text: 'Electron' } },
      { label: '导出 PDF', action: 'web.pdf' },
      { label: '打印', action: 'web.print' },
    ],
  },
];
const safetyModules: NativeModule[] = [
  {
    title: '本地安全存储',
    description: '系统钥匙串或凭据后端保护密文。可用性取决于操作系统和会话。',
    icon: KeyRound,
    actions: [
      { label: '检查加密后端', action: 'safeStorage.status' },
      { label: '加密示例文本', action: 'safeStorage.encrypt' },
      { label: '解密刚才的文本', action: 'safeStorage.decrypt' },
    ],
  },
  {
    title: '内容保护',
    description: '控制窗口的系统捕获保护；平台行为有差异，不是 DRM。',
    icon: ShieldCheck,
    actions: [
      { label: '启用内容保护', action: 'contentProtection.set', payload: { enabled: true } },
      { label: '关闭内容保护', action: 'contentProtection.set', payload: { enabled: false } },
    ],
  },
  {
    title: '后台任务与进程',
    description: '真实 worker_threads 和 Electron Utility 进程计算，界面与主进程保持响应。',
    icon: Cpu,
    actions: [
      { label: '运行 Worker', action: 'worker.run', payload: { iterations: 2000000 } },
      {
        label: '运行 Utility 进程',
        action: 'worker.run',
        payload: { mechanism: 'utility', iterations: 2000000 },
      },
      { label: '取消任务', action: 'worker.cancel' },
    ],
  },
  {
    title: '性能与追踪',
    description: '观察进程资源并导出 Chromium 追踪，定位主进程和渲染性能问题。',
    icon: Activity,
    actions: [
      { label: '进程指标', action: 'app.metrics' },
      { label: '开始追踪', action: 'trace.start' },
      { label: '停止并保存', action: 'trace.stop' },
      { label: '开发者工具', action: 'web.devtools' },
    ],
  },
];
export function System({ run }: PageProps) {
  const [tab, setTab] = useState('desktop'),
    [text, setText] = useState('Hello from Electron Lab 🧪'),
    [shortcut, setShortcut] = useState('CommandOrControl+Shift+L');
  const [result, setResult] = useState<{ action: string; value: LabResult } | null>(null),
    [busy, setBusy] = useState('');
  async function execute(action: string, payload?: Record<string, unknown>) {
    setBusy(action);
    const value = await run(action, payload, true);
    setResult({ action, value });
    setBusy('');
  }
  const modules =
    tab === 'desktop' ? desktopModules : tab === 'browser' ? browserModules : safetyModules;
  return (
    <div className="page-enter">
      <PageHeading
        eyebrow="GO BEYOND THE BROWSER"
        title="原生能力工作台"
        description="让应用与操作系统对话。所有结果来自真实调用，平台限制会明确说明。"
      >
        <Tag tone={isDesktop ? 'mint' : 'orange'}>
          <span className="status-dot" />
          {isDesktop ? 'Electron 原生运行时' : '浏览器学习预览'}
        </Tag>
      </PageHeading>
      <div className="native-tabs">
        <button className={tab === 'desktop' ? 'active' : ''} onClick={() => setTab('desktop')}>
          <Monitor size={16} />
          桌面集成
        </button>
        <button className={tab === 'media' ? 'active' : ''} onClick={() => setTab('media')}>
          <Video size={16} />
          媒体与录制
        </button>
        <button className={tab === 'browser' ? 'active' : ''} onClick={() => setTab('browser')}>
          <Globe2 size={16} />
          浏览器与网络
        </button>
        <button className={tab === 'safety' ? 'active' : ''} onClick={() => setTab('safety')}>
          <ShieldCheck size={16} />
          安全与性能
        </button>
      </div>
      {tab === 'media' ? (
        <MediaLab run={run} />
      ) : (
        <>
          <div className="native-module-grid">
            {modules.map((module) => (
              <section className="panel native-module" key={module.title}>
                <div className="native-module-icon">
                  <module.icon size={22} />
                </div>
                {module.badge && <Tag>{module.badge}</Tag>}
                <h2>{module.title}</h2>
                <p>{module.description}</p>
                <div className="module-actions">
                  {module.actions.map((action) => (
                    <Button
                      key={action.action + action.label}
                      busy={busy === action.action}
                      onClick={() => {
                        void execute(action.action, action.payload);
                      }}
                    >
                      {action.label}
                    </Button>
                  ))}
                </div>
              </section>
            ))}
          </div>
          {tab === 'desktop' && (
            <div className="files-columns">
              <section className="panel">
                <div className="panel-title">
                  <Clipboard size={18} />
                  <h2>跨应用剪贴板</h2>
                </div>
                <textarea
                  className="small-textarea"
                  aria-label="剪贴板文本"
                  value={text}
                  maxLength={10000}
                  onChange={(e) => setText(e.target.value)}
                />
                <div className="module-actions">
                  <Button
                    variant="primary"
                    onClick={() => {
                      void execute('clipboard.write', { text });
                    }}
                  >
                    写入剪贴板
                  </Button>
                  <Button
                    onClick={() => {
                      void execute('clipboard.read');
                    }}
                  >
                    读取内容
                  </Button>
                  <Button
                    onClick={() => {
                      void execute('clipboard.image');
                    }}
                  >
                    写入并读取图像
                  </Button>
                </div>
              </section>
              <section className="panel">
                <div className="panel-title">
                  <Command size={18} />
                  <h2>全局快捷键</h2>
                </div>
                <p className="muted">
                  注册后，在其他应用中也可唤起 Electron Lab。失败会保留现有快捷键。
                </p>
                <input
                  className="text-input"
                  aria-label="全局快捷键"
                  value={shortcut}
                  onChange={(e) => setShortcut(e.target.value)}
                  maxLength={100}
                />
                <div className="module-actions">
                  <Button
                    variant="primary"
                    onClick={() => {
                      void execute('shortcuts.register', { accelerator: shortcut });
                    }}
                  >
                    注册快捷键
                  </Button>
                  <Button
                    onClick={() => {
                      void execute('shortcuts.status');
                    }}
                  >
                    查看状态
                  </Button>
                  <Button
                    onClick={() => {
                      void execute('shortcuts.unregister');
                    }}
                  >
                    注销
                  </Button>
                </div>
              </section>
            </div>
          )}
          {result && (
            <section className="native-result">
              <ResultView value={result.value} action={result.action} />
            </section>
          )}
        </>
      )}
    </div>
  );
}
function MediaLab({ run }: { run: RunAction }) {
  const [authorized, setAuthorized] = useState(false),
    [recording, setRecording] = useState(false),
    [elapsed, setElapsed] = useState(0),
    [message, setMessage] = useState('选择一个实验，观察系统权限、MediaStream 和资源清理。'),
    [clipUrl, setClipUrl] = useState(''),
    [camera, setCamera] = useState(false);
  const video = useRef<HTMLVideoElement>(null),
    recorder = useRef<MediaRecorder | null>(null),
    stream = useRef<MediaStream | null>(null),
    chunks = useRef<Blob[]>([]),
    blob = useRef<Blob | null>(null),
    previewUrl = useRef('');
  function stop() {
    if (recorder.current && recorder.current.state !== 'inactive') recorder.current.stop();
    stream.current?.getTracks().forEach((track) => track.stop());
    stream.current = null;
    setRecording(false);
    setCamera(false);
  }
  useEffect(() => {
    if (!recording) return;
    const timer = setInterval(() => setElapsed((value) => value + 1), 1000);
    return () => clearInterval(timer);
  }, [recording]);
  useEffect(
    () => () => {
      if (recorder.current?.state === 'recording') recorder.current.stop();
      stream.current?.getTracks().forEach((track) => track.stop());
      if (previewUrl.current) URL.revokeObjectURL(previewUrl.current);
      void bridge.invoke('media.revoke');
    },
    [],
  );
  async function authorizeDisplay() {
    const result = await run('media.authorize', { kind: 'display' }, true);
    const data = result.data as { granted?: boolean; message?: string };
    setAuthorized(Boolean(result.ok && data?.granted));
    setMessage(
      result.ok ? data?.message || '授权完成，请再次点击开始录屏。' : result.error || '授权失败',
    );
  }
  async function startRecording() {
    try {
      const request = navigator.mediaDevices.getDisplayMedia({ video: true, audio: false });
      stop();
      const capture = await request;
      stream.current = capture;
      if (video.current) {
        video.current.srcObject = capture;
        video.current.muted = true;
        await video.current.play();
      }
      chunks.current = [];
      let bytes = 0;
      const mimeType = MediaRecorder.isTypeSupported('video/webm;codecs=vp9')
        ? 'video/webm;codecs=vp9'
        : 'video/webm';
      const instance = new MediaRecorder(capture, { mimeType });
      recorder.current = instance;
      instance.ondataavailable = (event) => {
        if (event.data.size) {
          chunks.current.push(event.data);
          bytes += event.data.size;
          if (bytes > 28 * 1024 * 1024) {
            setMessage('录制已达到教学内存限制，正在停止并保存。');
            stop();
          }
        }
      };
      instance.onstop = () => {
        blob.current = new Blob(chunks.current, { type: mimeType });
        if (previewUrl.current) URL.revokeObjectURL(previewUrl.current);
        previewUrl.current = URL.createObjectURL(blob.current);
        setClipUrl(previewUrl.current);
        setRecording(false);
        capture.getTracks().forEach((track) => track.stop());
        setMessage('录制已停止。可以播放视频或通过原生保存对话框导出 WebM。');
      };
      capture.getVideoTracks()[0].onended = stop;
      instance.start(1000);
      setRecording(true);
      setElapsed(0);
      setMessage('正在录屏。关闭页面、结束系统共享或点击停止会释放所有媒体轨道。');
    } catch (error) {
      stop();
      setMessage(error instanceof Error ? error.message : String(error));
    }
  }
  async function startCamera() {
    const result = await run('media.authorize', { kind: 'camera' }, true);
    const data = result.data as { granted?: boolean };
    if (!result.ok || !data?.granted) {
      setMessage(result.error || '摄像头授权被取消。');
      return;
    }
    try {
      stop();
      const capture = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
      stream.current = capture;
      setCamera(true);
      if (video.current) {
        video.current.srcObject = capture;
        await video.current.play();
      }
      setMessage('摄像头正在预览。本实验不上传视频。');
    } catch (error) {
      setMessage(error instanceof Error ? error.message : String(error));
    }
  }
  async function exportClip() {
    if (!blob.current) return;
    const reader = new FileReader();
    reader.onload = () => {
      const base64 = String(reader.result).split(',')[1];
      void run('file.exportBinary', {
        fileName: 'electron-lab-recording.webm',
        mime: 'video/webm',
        base64,
      });
    };
    reader.readAsDataURL(blob.current);
  }
  return (
    <>
      <div className="media-columns">
        <section className="panel media-screen">
          <div className="panel-title">
            <Video size={18} />
            <h2>媒体实验台</h2>
            {recording && (
              <Tag tone="orange">
                <span className="record-dot" />
                REC{' '}
                {Math.floor(elapsed / 60)
                  .toString()
                  .padStart(2, '0')}
                :{(elapsed % 60).toString().padStart(2, '0')}
              </Tag>
            )}
          </div>
          <div className={'video-stage ' + (recording || camera ? 'active' : '')}>
            <video ref={video} muted playsInline />
            {!recording && !camera && (
              <div>
                <ScreenShare size={42} />
                <h3>从权限到画面</h3>
                <p>体验摄像头预览与真实屏幕录制</p>
              </div>
            )}
          </div>
          <div className="media-controls">
            <Button
              onClick={() => {
                void authorizeDisplay();
              }}
              disabled={recording}
            >
              <ShieldCheck size={15} />
              {authorized ? '已授权录屏' : '1. 授权录屏'}
            </Button>
            <Button
              variant="primary"
              disabled={!authorized || recording}
              onClick={() => {
                void startRecording();
              }}
            >
              <Play size={15} />
              2. 开始录屏
            </Button>
            <Button
              disabled={recording || camera}
              onClick={() => {
                void startCamera();
              }}
            >
              <Camera size={15} />
              摄像头预览
            </Button>
            <Button variant="danger" disabled={!recording && !camera} onClick={stop}>
              <Square size={14} />
              停止
            </Button>
          </div>
          <p className="media-message">{message}</p>
        </section>
        <section className="panel media-explanation">
          <Tag tone="mint">WEB + ELECTRON</Tag>
          <h2>
            浏览器媒体，
            <br />
            桌面权限。
          </h2>
          <p>主进程确认授权后，渲染端使用标准 Web API 获取媒体流。</p>
          <ol>
            <li>
              <strong>授权</strong>
              <span>主进程校验窗口来源并显示原生确认</span>
            </li>
            <li>
              <strong>选择</strong>
              <span>系统选择器或原生列表明确选择屏幕</span>
            </li>
            <li>
              <strong>录制</strong>
              <span>MediaRecorder 在内存中收集 WebM 片段</span>
            </li>
            <li>
              <strong>释放</strong>
              <span>停止录制并关闭所有 MediaStreamTrack</span>
            </li>
          </ol>
          <div className="production-note">
            <ShieldCheck size={16} />
            <p>
              macOS 还需要系统“屏幕录制”或“摄像头”权限。录屏需要第二次点击来保持浏览器的用户手势。
            </p>
          </div>
        </section>
      </div>
      {clipUrl && (
        <section className="panel recording-preview">
          <div className="panel-title">
            <Video size={18} />
            <h2>刚刚录制的视频</h2>
            <Button
              onClick={() => {
                void exportClip();
              }}
            >
              <ArrowDownToLine size={15} />
              导出 WebM
            </Button>
          </div>
          <video src={clipUrl} controls playsInline />
        </section>
      )}
      <div className="native-module-grid">
        {[
          { title: '屏幕来源', icon: Monitor, action: 'screen.sources', label: '枚举屏幕与窗口' },
          { title: '原生截图', icon: Image, action: 'screen.capture', label: '获取当前窗口截图' },
          { title: '当前窗口快照', icon: Camera, action: 'web.capture', label: '捕获页面' },
        ].map((item) => (
          <section className="panel native-module" key={item.action}>
            <div className="native-module-icon">
              <item.icon size={22} />
            </div>
            <h2>{item.title}</h2>
            <p>通过主进程调用 Electron API，查看真实来源与图像数据。</p>
            <Button
              onClick={() => {
                void run(item.action);
              }}
            >
              {item.label}
            </Button>
          </section>
        ))}
      </div>
    </>
  );
}
