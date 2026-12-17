import { useEffect, useState } from 'react';
import {
  Activity,
  ArrowDownToLine,
  ArrowRight,
  Bell,
  Bug,
  Check,
  CircleCheck,
  Clock3,
  Code2,
  Download,
  FileText,
  GitBranch,
  ExternalLink,
  FolderOpen,
  HardDrive,
  Info,
  KeyRound,
  ListFilter,
  Monitor,
  Moon,
  Package,
  Play,
  RefreshCw,
  Rocket,
  Search,
  Settings2,
  ShieldCheck,
  Sparkles,
  Sun,
  Terminal,
  Trash2,
  Wifi,
  X,
} from 'lucide-react';
import { bridge, isDesktop } from '../bridge';
import {
  Button,
  CodeBlock,
  Empty,
  PageHeading,
  ResultView,
  Select,
  Switch,
  Tag,
  simplify,
} from '../components/ui';
import type { LabEvent, Settings } from '../../shared/contracts';
import type { PageProps } from '../types';
import { APP_VERSION } from '../version';
interface UpdateState {
  mode: 'real' | 'simulation' | 'unconfigured';
  status: string;
  currentVersion: string;
  version?: string;
  message: string;
  progress?: { percent: number };
  checkedAt?: string;
  feed?: string;
  source: 'github' | 'custom';
  installMode: 'automatic' | 'manual' | 'unavailable';
  channel: 'stable';
  releaseUrl?: string;
  releaseNotes?: string;
  errorCode?: string;
  canDownload: boolean;
  canInstall: boolean;
}
const updateLabels: Record<string, string> = {
  idle: '等待检查',
  checking: '检查更新中',
  available: '发现新版本',
  'not-available': '已是最新版本',
  downloading: '下载进行中',
  downloaded: '下载与校验完成',
  error: '更新失败',
  unsupported: '需要运行环境',
};
export function Updates({ run, navigate }: PageProps) {
  const [state, setState] = useState<UpdateState>({
    mode: 'real',
    status: 'idle',
    currentVersion: APP_VERSION,
    message: '默认从公开 GitHub Releases 检查稳定版本。',
    source: 'github',
    installMode: 'unavailable',
    channel: 'stable',
    canDownload: false,
    canInstall: false,
  });
  useEffect(() => {
    bridge.invoke<UpdateState>('update.status').then((result) => {
      if (result.ok && result.data) setState(result.data);
    });
    return bridge.onEvent((event) => {
      if (event.topic === 'update:state') setState(event.data as UpdateState);
    });
  }, []);
  async function execute(action: string, payload?: Record<string, unknown>) {
    const result = await run(action, payload, true);
    if (result.ok && result.data) setState(result.data as UpdateState);
  }
  const simulated = state.mode === 'simulation';
  const manual = state.installMode === 'manual';
  const automatic = state.installMode === 'automatic';
  const checkedVersion = state.version
    ? 'v' + state.version
    : state.status === 'checking'
      ? '检查中…'
      : state.checkedAt
        ? '暂无版本信息'
        : '待检查';
  const updateSteps = simulated
    ? ['模拟检查', '模拟下载与校验', '观察结果，不安装']
    : manual
      ? [
          '检查发现新版',
          '手动下载对应安装包',
          bridge.platform === 'darwin' ? '退出并替换 .app' : '手动安装新版',
        ]
      : automatic
        ? ['检查发现新版', '确认下载，等待校验', '确认安装并重启']
        : ['安装桌面客户端', '检查真实更新', '按显示的方式更新'];
  const updateGuidance = simulated
    ? '这里的目标版本和进度仅用于教学。模拟不会替换当前客户端；点击“检查真实更新”可返回真实更新流程。'
    : manual
      ? bridge.platform === 'darwin'
        ? '本机使用手动更新：下载对应架构的安装包，完全退出 Electron Lab，再在原位置替换 .app。重新启动后核对版本和已保存的笔记、设置。'
        : '本机使用手动更新：下载对应架构的新包，DEB 交给系统包管理器安装，AppImage 手动替换应用文件。重新启动后核对版本和已保存内容。'
      : automatic
        ? state.canInstall
          ? '安装包已下载并校验。点击“安装并重启”并确认后，应用才会退出并安装新版；请先保存当前内容。'
          : '发现新版后，先确认下载并等待校验完成，再单独确认安装并重启。完成下载不代表已经安装；重启后核对上方的当前版本。'
        : '此环境可以学习更新流程。安装发行版客户端后，这里会显示实际支持的更新方式；右侧教学模拟可以单独体验状态变化。';
  return (
    <div className="page-enter">
      <PageHeading
        eyebrow="BUILD IT. SHIP IT. KEEP IT FRESH."
        title="发布与更新"
        description="从本地代码到安装包，再到可信的自动更新链。"
      >
        <Button onClick={() => navigate('settings')}>
          <Settings2 size={15} />
          配置更新源
        </Button>
      </PageHeading>
      <section className="update-hero">
        <div className="update-app-icon">
          <img src="./logo.svg" alt="Electron Lab 应用图标" />
        </div>
        <div className="update-app-info">
          <Tag tone="mint">DESKTOP RELEASE</Tag>
          <h2>Electron Lab</h2>
          <p>
            当前版本 <strong>v{state.currentVersion}</strong>
            <span>·</span>
            {isDesktop ? 'Electron 桌面客户端' : '浏览器学习预览'}
          </p>
        </div>
        <div className="update-version">
          <span>STABLE CHANNEL</span>
          <strong>{state.currentVersion}</strong>
          <Tag>
            {bridge.platform === 'darwin'
              ? 'macOS'
              : bridge.platform === 'win32'
                ? 'Windows'
                : bridge.platform === 'linux'
                  ? 'Linux'
                  : '开发课堂'}
          </Tag>
        </div>
      </section>
      <section
        className={'panel update-guide' + (simulated ? ' simulation' : '')}
        aria-labelledby="update-guide-title"
      >
        <div className="update-guide-heading">
          <Info size={17} />
          <h2 id="update-guide-title">{simulated ? '教学模拟流程' : '本机更新流程'}</h2>
          <Tag tone={simulated ? 'orange' : automatic ? 'mint' : ''}>
            {simulated
              ? '模拟 · 无实际安装'
              : manual
                ? '手动更新'
                : automatic
                  ? '下载与安装分别确认'
                  : '学习环境'}
          </Tag>
        </div>
        <div className="update-guide-versions" aria-label="当前版本与检查发现的版本">
          <div>
            <span>{isDesktop ? '当前已安装' : '当前预览版本'}</span>
            <strong>v{state.currentVersion}</strong>
          </div>
          <ArrowRight size={20} aria-hidden="true" />
          <div>
            <span>{simulated ? '模拟目标版本' : '检查发现的版本'}</span>
            <strong>{checkedVersion}</strong>
          </div>
        </div>
        <p>{updateGuidance}</p>
        <ol aria-label={simulated ? '教学模拟步骤' : '本机更新步骤'}>
          {updateSteps.map((step) => (
            <li key={step}>{step}</li>
          ))}
        </ol>
      </section>
      <div className="update-columns">
        <section className="panel update-panel">
          <div className="panel-title">
            <RefreshCw size={18} />
            <h2>更新状态</h2>
            <Tag tone={state.mode === 'simulation' ? 'orange' : 'mint'}>
              {state.mode === 'simulation'
                ? '教学模拟 · 无真实下载'
                : state.mode === 'real'
                  ? state.source === 'github'
                    ? 'GitHub Releases · 稳定通道'
                    : '自定义更新源'
                  : '更新源未配置'}
            </Tag>
          </div>
          <div className={'update-state-icon ' + state.status}>
            {state.status === 'downloaded' || state.status === 'not-available' ? (
              <CircleCheck size={30} />
            ) : state.status === 'error' ? (
              <Wifi size={30} />
            ) : (
              <Download size={30} className={state.status === 'checking' ? 'pulse' : ''} />
            )}
          </div>
          <h3>{updateLabels[state.status] || state.status}</h3>
          <p>{state.message}</p>
          {state.version && <Tag tone="mint">目标版本 v{state.version}</Tag>}
          <div className="update-source-summary">
            <GitBranch size={14} />
            <span>
              {state.source === 'github' ? '公开 GitHub 仓库 · 无客户端令牌' : state.feed}
            </span>
            <Tag tone={state.installMode === 'automatic' ? 'mint' : ''}>
              {state.installMode === 'automatic'
                ? '支持确认后自动安装'
                : state.installMode === 'manual'
                  ? '手动更新'
                  : '开发学习模式'}
            </Tag>
          </div>
          {state.progress && (
            <div className="download-progress">
              <div>
                <span>下载进度</span>
                <strong>{Math.round(state.progress.percent)}%</strong>
              </div>
              <div className="progress-track">
                <i style={{ width: state.progress.percent + '%' }} />
              </div>
            </div>
          )}
          <div className="update-actions">
            <Button
              variant="primary"
              busy={state.status === 'checking'}
              onClick={() => {
                void execute('update.check');
              }}
            >
              <RefreshCw size={15} />
              检查真实更新
            </Button>
            <Button
              disabled={!state.canDownload}
              onClick={() => {
                void execute('update.download');
              }}
            >
              <Download size={15} />
              下载
            </Button>
            <Button
              disabled={!state.canInstall}
              onClick={() => {
                void execute('update.install');
              }}
            >
              安装并重启
            </Button>
            {state.releaseUrl && (
              <Button
                onClick={() => {
                  void run('update.openRelease');
                }}
              >
                <ExternalLink size={14} />
                {state.installMode === 'manual' ? '到 Release 下载更新' : '查看 GitHub Release'}
              </Button>
            )}
          </div>
          {state.checkedAt && (
            <span className="last-checked">
              上次检查 {new Date(state.checkedAt).toLocaleTimeString('zh-CN')}
            </span>
          )}
          {state.releaseNotes && (
            <details className="release-notes">
              <summary>发行说明</summary>
              <pre>{state.releaseNotes}</pre>
            </details>
          )}
        </section>
        <section className="panel simulation-panel">
          <Tag tone="orange">
            <Sparkles size={12} />
            独立的教学模拟
          </Tag>
          <h2>
            先理解状态机，
            <br />
            再连接发布服务。
          </h2>
          <p>在开发环境中演示更新流程与失败恢复。模拟不会请求服务器、下载软件或替换应用。</p>
          <div className="simulation-actions">
            <Button
              onClick={() => {
                void execute('update.simulate', { scenario: 'available' });
              }}
            >
              <Play size={14} />
              体验完整流程
            </Button>
            <Button
              onClick={() => {
                void execute('update.simulate', { scenario: 'error' });
              }}
            >
              <Wifi size={14} />
              模拟网络失败
            </Button>
            <Button
              onClick={() => {
                void execute('update.simulate', { scenario: 'latest' });
              }}
            >
              <Check size={14} />
              模拟已是最新
            </Button>
          </div>
          <div className="production-note">
            <ShieldCheck size={16} />
            <p>
              Windows NSIS 和实际 AppImage 使用 electron-updater。macOS
              临时签名包提供手动更新，正式签名发布才启用自动安装。下载与安装分别确认。
            </p>
          </div>
        </section>
      </div>
      <section className="panel release-path">
        <div className="panel-title">
          <Package size={18} />
          <h2>把它变成真正的桌面应用</h2>
          <Button variant="ghost" onClick={() => navigate('lessons', 'category:distribution')}>
            查看发布课程
            <ArrowRight size={14} />
          </Button>
        </div>
        <div className="release-steps">
          {[
            { title: '构建', code: 'npm run build', text: '校验 TypeScript，构建主进程与渲染界面' },
            { title: '打包', code: 'npm run pack', text: '生成当前平台可直接运行的应用目录' },
            {
              title: '安装包',
              code: 'npm run dist:mac',
              text: 'macOS / Windows / Linux 各有对应命令',
            },
            {
              title: '更新服务',
              code: 'npm run update:server',
              text: '本机服务提供安装包与 latest*.yml 元数据',
            },
          ].map((step, i) => (
            <div key={step.title}>
              <span className="step-marker active">{i + 1}</span>
              <h3>{step.title}</h3>
              <code>{step.code}</code>
              <p>{step.text}</p>
            </div>
          ))}
        </div>
      </section>
      <div className="library-note">
        <ShieldCheck size={18} />
        <p>
          GitHub Actions 可以生成免发行证书的安装包与 Release 草稿。系统可能提示未知发布者； macOS
          自动安装需要正式签名条件。完整发行与安装说明见 README、docs/GITHUB_RELEASES.md 和
          docs/SIGNING.md。
        </p>
      </div>
    </div>
  );
}
interface LogEntry {
  timestamp: string;
  level: string;
  message: string;
  data?: unknown;
}
export function Diagnostics({ run }: PageProps) {
  const [logs, setLogs] = useState<LogEntry[]>([]),
    [path, setPath] = useState(''),
    [crashes, setCrashes] = useState<Record<string, unknown>[]>([]),
    [level, setLevel] = useState('all'),
    [query, setQuery] = useState(''),
    [live, setLive] = useState(true),
    [selected, setSelected] = useState<LogEntry | null>(null);
  const refresh = async () => {
    const [log, crash] = await Promise.all([
      bridge.invoke<{ entries: LogEntry[]; path: string }>('logs.read', { limit: 180 }),
      bridge.invoke<{ records: Record<string, unknown>[] }>('crash.status'),
    ]);
    if (log.ok && log.data) {
      setLogs([...log.data.entries].reverse());
      setPath(log.data.path);
    }
    if (crash.ok && crash.data) setCrashes(crash.data.records);
  };
  useEffect(() => {
    void refresh();
    if (!live) return;
    const timer = setInterval(() => {
      void refresh();
    }, 4000);
    const unsubscribe = bridge.onEvent((event) => {
      if (event.topic.startsWith('crash:')) void refresh();
    });
    return () => {
      clearInterval(timer);
      unsubscribe();
    };
  }, [live]);
  const filtered = logs.filter(
    (log) =>
      (level === 'all' || log.level === level) &&
      (log.message + JSON.stringify(log.data || '')).toLowerCase().includes(query.toLowerCase()),
  );
  return (
    <div className="page-enter">
      <PageHeading
        eyebrow="MAKE FAILURES OBSERVABLE"
        title="诊断与日志"
        description="观察、记录、恢复。让桌面应用的问题有据可查。"
      >
        <Button
          onClick={() => {
            void run('logs.open');
          }}
        >
          <FolderOpen size={15} />
          日志目录
        </Button>
        <Button
          onClick={() => {
            void run('logs.export');
          }}
        >
          <ArrowDownToLine size={15} />
          导出诊断
        </Button>
      </PageHeading>
      <div className="diagnostics-summary">
        <section className="panel">
          <div className="diag-icon mint">
            <HardDrive size={23} />
          </div>
          <h3>本地日志</h3>
          <strong>
            {logs.length}
            <small> 条已加载</small>
          </strong>
          <p>JSONL · 1 MB 轮转 · 三份历史</p>
        </section>
        <section className="panel">
          <div className="diag-icon orange">
            <Bug size={23} />
          </div>
          <h3>错误与崩溃记录</h3>
          <strong>
            {crashes.length}
            <small> 条记录</small>
          </strong>
          <p>应用错误与原生 minidump 分开收集</p>
        </section>
        <section className="panel">
          <div className="diag-icon blue">
            <ShieldCheck size={23} />
          </div>
          <h3>本机收集模式</h3>
          <strong className="diag-text">Local only</strong>
          <p>未配置远程上传 · 明文不写入日志</p>
        </section>
      </div>
      <section className="panel crash-experiment">
        <div>
          <Tag tone="orange">
            <Bug size={12} />
            可控的诊断实验
          </Tag>
          <h2>失败，也可以是一堂课。</h2>
          <p>生成一条教学错误，或在独立会话的专用窗口中终止渲染进程，再验证恢复能力。</p>
        </div>
        <div className="crash-actions">
          <Button
            onClick={async () => {
              await run('crash.simulate');
              await refresh();
            }}
          >
            <Code2 size={14} />
            生成教学错误
          </Button>
          <Button
            variant="danger"
            onClick={async () => {
              await run('crash.renderer');
              await refresh();
            }}
          >
            <Bug size={14} />
            专用渲染崩溃
          </Button>
          <Button
            onClick={() => {
              void run('crash.recover');
            }}
          >
            <RefreshCw size={14} />
            恢复实验窗口
          </Button>
        </div>
      </section>
      <section className="panel logs-panel">
        <div className="panel-title">
          <Terminal size={18} />
          <h2>应用日志</h2>
          <Tag tone={live ? 'mint' : ''}>{live ? '实时 · 每 4 秒刷新' : '已暂停'}</Tag>
          <Button variant="ghost" onClick={() => setLive(!live)}>
            {live ? '暂停' : '继续'}
          </Button>
          <button
            className="icon-button"
            aria-label="刷新日志"
            onClick={() => {
              void refresh();
            }}
          >
            <RefreshCw size={16} />
          </button>
        </div>
        <div className="logs-toolbar">
          <div className="field-search">
            <Search size={15} />
            <input
              aria-label="搜索日志"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="搜索日志内容…"
            />
          </div>
          <Select value={level} onChange={setLevel} label="日志级别">
            <option value="all">全部级别</option>
            <option value="info">INFO</option>
            <option value="warn">WARN</option>
            <option value="error">ERROR</option>
          </Select>
          <Button
            onClick={async () => {
              await run('logs.write', { level: 'info', message: '来自诊断工作台的一条教学日志' });
              await refresh();
            }}
          >
            写入测试日志
          </Button>
        </div>
        <div className="log-table">
          <div className="log-table-header">
            <span>时间</span>
            <span>级别</span>
            <span>消息</span>
          </div>
          {filtered.map((log, i) => (
            <button
              className={'log-row ' + (selected === log ? 'selected' : '')}
              key={log.timestamp + i}
              onClick={() => setSelected(selected === log ? null : log)}
            >
              <span>{new Date(log.timestamp).toLocaleTimeString('zh-CN')}</span>
              <span className={'log-level ' + log.level}>{log.level.toUpperCase()}</span>
              <span>{log.message}</span>
            </button>
          ))}
        </div>
        {filtered.length === 0 && (
          <Empty
            icon={<Terminal size={26} />}
            title="还没有匹配的日志"
            text="运行一项原生实验，或写入一条教学日志。"
          />
        )}
        {path && (
          <div className="log-path">
            <FolderOpen size={13} />
            <code>{path}</code>
          </div>
        )}
        {selected && <ResultView value={selected} action="日志详情" />}
      </section>
      {crashes.length > 0 && (
        <section className="panel">
          <div className="panel-title">
            <Bug size={18} />
            <h2>最近的错误记录</h2>
          </div>
          <div className="crash-records">
            {crashes.slice(0, 8).map((crash, i) => (
              <div key={i}>
                <Bug size={17} />
                <div>
                  <h3>
                    {String(crash.type || 'render-process-gone')}
                    {Boolean(crash.simulation) && <Tag tone="orange">教学模拟</Tag>}
                  </h3>
                  <p>{String(crash.message || crash.reason || JSON.stringify(simplify(crash)))}</p>
                  <small>{String(crash.timestamp || '')}</small>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
export function Events({
  events,
  clear,
  run,
}: {
  events: LabEvent[];
  clear: () => void;
  run: PageProps['run'];
}) {
  const [paused, setPaused] = useState(false),
    [snapshot, setSnapshot] = useState<LabEvent[]>([]),
    [query, setQuery] = useState(''),
    [selected, setSelected] = useState<LabEvent | null>(null);
  const source = paused ? snapshot : events;
  const filtered = source.filter((event) =>
    (event.topic + JSON.stringify(simplify(event.data)))
      .toLowerCase()
      .includes(query.toLowerCase()),
  );
  return (
    <div className="page-enter">
      <PageHeading
        eyebrow="WATCH THE CONNECTIONS"
        title="事件监视器"
        description="主进程、窗口与系统事件，在同一条时间线上变得可见。"
      >
        <Button
          onClick={() => {
            setSnapshot(events);
            setPaused(!paused);
          }}
        >
          {paused ? <Play size={14} /> : <Clock3 size={14} />}
          {paused ? '恢复实时' : '暂停观察'}
        </Button>
        <Button onClick={clear}>
          <Trash2 size={14} />
          清空视图
        </Button>
        <Button
          onClick={() => {
            void run('file.export', {
              fileName: 'electron-lab-events.json',
              content: JSON.stringify(simplify(source), null, 2),
            });
          }}
        >
          <ArrowDownToLine size={14} />
          导出事件
        </Button>
      </PageHeading>
      <div className="event-overview">
        <span className={'status-dot ' + (paused ? 'pending' : '')} />
        <strong>{paused ? '观察已暂停' : '正在监听事件'}</strong>
        <span>{source.length} 条事件 · 最多保留 180 条</span>
        <Button
          variant="ghost"
          onClick={() => {
            void run('ipc.port');
          }}
        >
          <Activity size={14} />
          MessagePort 回环
        </Button>
        <Button
          variant="ghost"
          onClick={() => {
            void run('window.broadcast', { message: 'Hello from the event monitor' });
          }}
        >
          发送窗口广播
        </Button>
      </div>
      <div className="field-search event-search">
        <Search size={16} />
        <input
          aria-label="过滤事件"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="过滤事件名称或内容…"
        />
      </div>
      <div className="events-layout">
        <div className="event-list">
          {filtered.map((event, i) => (
            <button
              key={event.timestamp + i}
              className={'event-row ' + (selected === event ? 'active' : '')}
              onClick={() => setSelected(event)}
            >
              <span
                className={
                  'event-marker ' +
                  (event.topic.includes('error') || event.topic.startsWith('crash')
                    ? 'error'
                    : event.topic.startsWith('action')
                      ? 'action'
                      : '')
                }
              />
              <div>
                <h3>{event.topic}</h3>
                <p>{JSON.stringify(simplify(event.data))?.slice(0, 130)}</p>
              </div>
              <time>{new Date(event.timestamp).toLocaleTimeString('zh-CN')}</time>
              <ArrowRight size={14} />
            </button>
          ))}
          {filtered.length === 0 && (
            <Empty
              icon={<Activity size={32} />}
              title="等待第一个事件"
              text="创建窗口、发送通知或运行实验，观察真实事件在这里出现。"
            />
          )}
        </div>
        <aside className="panel event-inspector">
          {selected ? (
            <>
              <div className="panel-title">
                <Code2 size={17} />
                <h2>事件详情</h2>
              </div>
              <ResultView value={selected} action={selected.topic} />
            </>
          ) : (
            <>
              <Activity size={30} />
              <h3>每个事件，都有上下文</h3>
              <p>选择左侧事件，查看时间、主题与结构化数据。</p>
              <div className="event-topic-guide">
                <code>window:*</code>
                <span>窗口生命周期与广播</span>
                <code>power:*</code>
                <span>电源与系统状态</span>
                <code>update:state</code>
                <span>真实 / 模拟更新状态</span>
                <code>action:*</code>
                <span>调用与结果，无敏感参数</span>
              </div>
            </>
          )}
        </aside>
      </div>
    </div>
  );
}
export function SettingsPage({ workspace, save, run }: PageProps) {
  const settings = workspace.settings;
  const [feed, setFeed] = useState(settings.updateFeed),
    [shortcut, setShortcut] = useState(settings.shortcut),
    [busy, setBusy] = useState('');
  async function update(patch: Partial<Settings>) {
    setBusy(Object.keys(patch)[0] || 'settings');
    const result = await run('settings.update', { settings: patch }, true);
    if (result.ok && result.data) save({ settings: result.data as Settings });
    setBusy('');
  }
  return (
    <div className="settings-page page-enter">
      <PageHeading
        eyebrow="MAKE THIS WORKSPACE YOURS"
        title="偏好设置"
        description="界面偏好保存在本地。系统设置会经过真实的平台检查与确认。"
      />
      <div className="settings-columns">
        <div className="settings-main">
          <section className="panel settings-panel">
            <div className="panel-title">
              <Monitor size={18} />
              <h2>外观与编辑</h2>
            </div>
            <div className="setting-row">
              <div>
                <h3>应用主题</h3>
                <p>选择外观，或让客户端跟随操作系统。</p>
              </div>
            </div>
            <div className="theme-options">
              {[
                { value: 'system', title: '跟随系统', icon: Monitor },
                { value: 'light', title: '浅色', icon: Sun },
                { value: 'dark', title: '深色', icon: Moon },
              ].map((item) => (
                <button
                  key={item.value}
                  className={
                    'theme-option ' + item.value + (settings.theme === item.value ? ' active' : '')
                  }
                  onClick={() => {
                    void update({ theme: item.value as Settings['theme'] });
                  }}
                >
                  <div className="theme-preview">
                    <i />
                    <span />
                    <span />
                  </div>
                  <span>
                    <item.icon size={14} />
                    {item.title}
                    {settings.theme === item.value && <Check size={14} />}
                  </span>
                </button>
              ))}
            </div>
            <div className="setting-row">
              <div>
                <h3>笔记字号</h3>
                <p>调整编辑区文字大小。</p>
              </div>
              <Select
                label="笔记字号"
                value={String(settings.editorFontSize)}
                onChange={(value) => {
                  void update({ editorFontSize: Number(value) });
                }}
              >
                {[13, 14, 15, 16, 18, 20].map((size) => (
                  <option key={size} value={size}>
                    {size} px
                  </option>
                ))}
              </Select>
            </div>
          </section>
          <section className="panel settings-panel">
            <div className="panel-title">
              <Settings2 size={18} />
              <h2>桌面行为</h2>
            </div>
            <div className="setting-row">
              <div>
                <h3>关闭窗口时保留在托盘</h3>
                <p>启用时会先创建可用的托盘与退出菜单。</p>
              </div>
              <Switch
                label="关闭时隐藏到托盘"
                checked={settings.closeToTray}
                disabled={busy === 'closeToTray'}
                onChange={(value) => {
                  void update({ closeToTray: value });
                }}
              />
            </div>
            <div className="setting-row">
              <div>
                <h3>系统通知</h3>
                <p>允许本应用发送教学提醒与任务通知。</p>
              </div>
              <Switch
                label="允许系统通知"
                checked={settings.notifications}
                onChange={(value) => {
                  void update({ notifications: value });
                }}
              />
            </div>
            <div className="setting-row">
              <div>
                <h3>登录后自动启动</h3>
                <p>只在安装后的 macOS / Windows 应用中生效。</p>
              </div>
              <Switch
                label="开机自动启动"
                checked={settings.launchAtLogin}
                disabled={busy === 'launchAtLogin'}
                onChange={(value) => {
                  void update({ launchAtLogin: value });
                }}
              />
            </div>
            <div className="setting-row vertical">
              <div>
                <h3>全局快捷键</h3>
                <p>切换到其他应用后，仍可快速唤起学习工作台。</p>
              </div>
              <div className="input-action">
                <input
                  aria-label="设置全局快捷键"
                  value={shortcut}
                  maxLength={100}
                  onChange={(e) => setShortcut(e.target.value)}
                />
                <Button
                  onClick={async () => {
                    const result = await run('shortcuts.register', { accelerator: shortcut });
                    if (result.ok) await update({ shortcut });
                  }}
                >
                  注册并保存
                </Button>
              </div>
            </div>
          </section>
          <section className="panel settings-panel">
            <div className="panel-title">
              <RefreshCw size={18} />
              <h2>更新偏好</h2>
            </div>
            <div className="setting-row">
              <div>
                <h3>启动时检查更新</h3>
                <p>安装版启动时检查 GitHub Releases 或自定义源；下载和安装分别确认。</p>
              </div>
              <Switch
                label="启动时检查更新"
                checked={settings.autoCheckUpdates}
                onChange={(value) => {
                  void update({ autoCheckUpdates: value });
                }}
              />
            </div>
            <div className="setting-row vertical">
              <div>
                <h3>可选的自定义更新地址</h3>
                <p>
                  留空默认使用公开 GitHub Releases。自定义源使用 HTTPS；教学测试可用
                  http://127.0.0.1:8848/。
                </p>
              </div>
              <div className="input-action">
                <input
                  aria-label="更新源地址"
                  placeholder="留空使用 GitHub Releases"
                  value={feed}
                  onChange={(e) => setFeed(e.target.value)}
                />
                <Button
                  busy={busy === 'updateFeed'}
                  onClick={() => {
                    void update({ updateFeed: feed.trim() });
                  }}
                >
                  保存地址
                </Button>
                <Button
                  onClick={() => {
                    setFeed('');
                    void update({ updateFeed: '' });
                  }}
                >
                  恢复 GitHub 默认源
                </Button>
              </div>
            </div>
          </section>
        </div>
        <aside>
          <section className="panel about-card">
            <img src="./logo.svg" alt="Electron Lab" />
            <h2>Electron Lab</h2>
            <span>你的桌面应用开发实验室</span>
            <Tag tone="mint">v{APP_VERSION}</Tag>
            <div className="about-runtime">
              <span>
                Electron<strong>{bridge.versions.electron || '45.8.1'}</strong>
              </span>
              <span>
                Chromium<strong>{bridge.versions.chrome || '桌面运行时可查'}</strong>
              </span>
              <span>
                Node.js<strong>{bridge.versions.node || '桌面运行时可查'}</strong>
              </span>
              <span>
                运行模式<strong>{isDesktop ? bridge.platform : '浏览器学习预览'}</strong>
              </span>
            </div>
            <Button
              onClick={() => {
                void run('app.about');
              }}
            >
              关于应用
              <Info size={14} />
            </Button>
          </section>
          <section className="panel settings-tip">
            <ShieldCheck size={21} />
            <h3>可观察的本地数据</h3>
            <p>
              设置、笔记、任务与学习进度保存在应用数据目录。你可以查看文件、导出备份并阅读持久化实现。
            </p>
            <Button
              variant="ghost"
              onClick={() => {
                void run('file.openData');
              }}
            >
              打开数据目录
              <ArrowRight size={14} />
            </Button>
          </section>
          <section className="panel shortcuts-card">
            <div className="panel-title">
              <Terminal size={17} />
              <h2>快速操作</h2>
            </div>
            {[
              ['搜索课程与命令', '⌘ / Ctrl K'],
              ['新建笔记', '⌘ / Ctrl N'],
              ['保存笔记', '⌘ / Ctrl S'],
              ['概览 / 实验 / 笔记', '⌘ / Ctrl 1–3'],
              ['偏好设置', '⌘ / Ctrl ,'],
              ['关闭浮层 / 网页视图', 'Esc'],
            ].map(([label, keys]) => (
              <div key={label}>
                <span>{label}</span>
                <kbd>{keys}</kbd>
              </div>
            ))}
          </section>
        </aside>
      </div>
    </div>
  );
}
