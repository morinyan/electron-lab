import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import {
  Activity,
  ArrowRight,
  Bell,
  BookOpen,
  Check,
  ChevronRight,
  Code2,
  Command,
  FileText,
  FlaskConical,
  FolderOpen,
  Layers3,
  LayoutDashboard,
  LibraryBig,
  BriefcaseBusiness,
  Building2,
  ListTodo,
  Loader2,
  Maximize2,
  Minus,
  Monitor,
  Moon,
  PanelLeftClose,
  PanelTop,
  Plus,
  Rocket,
  Search,
  Settings2,
  ShieldCheck,
  Sparkles,
  Sun,
  Terminal,
  Wifi,
  X,
  type LucideIcon,
} from 'lucide-react';
import { bridge, isDesktop } from './bridge';
import { Button, Empty, Modal, ResultView, Tag } from './components/ui';
import { categories, lessons } from './data/curriculum';
import { useClassroom } from './hooks/useClassroom';
import { Dashboard } from './pages/Dashboard';
import { Lessons } from './pages/Lessons';
import { Files, NoteEditor, Notes, Tasks } from './pages/Workspace';
import { System, Windows } from './pages/Native';
import { Diagnostics, Events, SettingsPage, Updates } from './pages/Engineering';
import type { Page, PageProps } from './types';
import { APP_VERSION } from './version';
import { Hybrid } from './pages/Hybrid';
import { Business } from './pages/Business';
import { BusinessLab } from './pages/BusinessLab';
import { Products } from './pages/Products';
interface NavItem {
  id: Page;
  title: string;
  icon: LucideIcon;
  count?: boolean;
  badge?: string;
}
const navGroups: { label: string; items: NavItem[] }[] = [
  {
    label: '学习',
    items: [
      { id: 'dashboard', title: '学习概览', icon: LayoutDashboard },
      { id: 'lessons', title: '能力实验室', icon: FlaskConical, count: true },
      { id: 'hybrid', title: '技术融合', icon: Layers3 },
      { id: 'business', title: '业务场景地图', icon: LibraryBig },
      { id: 'businessLab', title: '业务实战', icon: BriefcaseBusiness },
      { id: 'products', title: '企业产品库', icon: Building2 },
    ],
  },
  {
    label: '我的工作台',
    items: [
      { id: 'notes', title: '学习笔记', icon: FileText },
      { id: 'tasks', title: '任务清单', icon: ListTodo },
      { id: 'files', title: '文件工作台', icon: FolderOpen },
    ],
  },
  {
    label: '原生实验',
    items: [
      { id: 'windows', title: '窗口管理', icon: PanelTop },
      { id: 'system', title: '系统与桌面', icon: Monitor },
      { id: 'events', title: '事件监视器', icon: Activity, badge: 'LIVE' },
    ],
  },
  {
    label: '工程与发布',
    items: [
      { id: 'updates', title: '发布与更新', icon: Rocket },
      { id: 'diagnostics', title: '诊断与日志', icon: Terminal },
      { id: 'settings', title: '偏好设置', icon: Settings2 },
    ],
  },
];
const pageTitles = Object.fromEntries(
  navGroups.flatMap((group) => group.items.map((item) => [item.id, item.title])),
) as Record<Page, string>;
export function App() {
  const kind = new URLSearchParams(window.location.search).get('window');
  if (kind === 'business-chat')
    return <DesktopApp initialPage="businessLab" initialDetail="chat" />;
  return kind && kind !== 'main' ? <MiniWindow kind={kind} /> : <DesktopApp />;
}
function DesktopApp({
  initialPage = 'dashboard',
  initialDetail,
}: {
  initialPage?: Page;
  initialDetail?: string;
}) {
  const [page, setPage] = useState<Page>(initialPage),
    [lessonId, setLessonId] = useState<string | undefined>(initialDetail),
    [palette, setPalette] = useState(false),
    [resultOpen, setResultOpen] = useState(false),
    [viewOpen, setViewOpen] = useState(false),
    [online, setOnline] = useState(navigator.onLine);
  const content = useRef<HTMLDivElement>(null);
  const navigate = useCallback((next: Page, id?: string) => {
    if (!pageTitles[next]) return;
    setPage(next);
    setLessonId(id);
    setPalette(false);
    setResultOpen(false);
    requestAnimationFrame(() => content.current?.scrollTo({ top: 0 }));
  }, []);
  const classroom = useClassroom(navigate);
  const { workspace, save, run, ready, events, toasts, saving, lastResult, saveError } = classroom;
  const props: PageProps = {
    workspace,
    save,
    run,
    navigate,
    upsertNote: classroom.upsertNote,
    deleteNote: classroom.deleteNote,
    requestedNoteId: classroom.requestedNoteId,
  };
  useEffect(() => {
    const handler = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setPalette((value) => !value);
      }
      if (event.key === 'Escape') {
        setPalette(false);
        setResultOpen(false);
      }
      if (!isDesktop && (event.metaKey || event.ctrlKey)) {
        const shortcutPages: Record<string, Page> = {
          '1': 'dashboard',
          '2': 'lessons',
          '3': 'notes',
          '4': 'tasks',
          ',': 'settings',
        };
        if (shortcutPages[event.key]) {
          event.preventDefault();
          navigate(shortcutPages[event.key]);
        }
      }
      if (
        event.key === '/' &&
        !['INPUT', 'TEXTAREA', 'SELECT'].includes((event.target as HTMLElement).tagName)
      ) {
        event.preventDefault();
        setPalette(true);
      }
    };
    window.addEventListener('keydown', handler);
    const net = () => setOnline(navigator.onLine);
    window.addEventListener('online', net);
    window.addEventListener('offline', net);
    const unsubscribe = bridge.onEvent((event) => {
      if (event.topic === 'webview:opened') setViewOpen(true);
      if (event.topic === 'webview:closed') setViewOpen(false);
    });
    return () => {
      window.removeEventListener('keydown', handler);
      window.removeEventListener('online', net);
      window.removeEventListener('offline', net);
      unsubscribe();
    };
  }, [navigate]);
  useEffect(() => {
    if (lastResult?.action === 'web.view' && lastResult.result.ok) setViewOpen(true);
    if (lastResult?.action === 'web.viewClose' && lastResult.result.ok) setViewOpen(false);
  }, [lastResult]);
  const completed = workspace.completedLessons.length;
  const percent = Math.round((completed / Math.max(lessons.length, 1)) * 100);
  const lesson = lessons.find((item) => item.id === lessonId);
  let body: ReactNode;
  switch (page) {
    case 'lessons':
      body = <Lessons {...props} selectedId={lessonId} />;
      break;
    case 'hybrid':
      body = <Hybrid {...props} technologyId={lessonId} />;
      break;
    case 'business':
      body = <Business {...props} scenarioId={lessonId} />;
      break;
    case 'businessLab':
      body = <BusinessLab {...props} labId={lessonId} />;
      break;
    case 'products':
      body = <Products {...props} />;
      break;
    case 'notes':
      body = <Notes {...props} />;
      break;
    case 'tasks':
      body = <Tasks {...props} />;
      break;
    case 'files':
      body = <Files {...props} />;
      break;
    case 'windows':
      body = <Windows {...props} />;
      break;
    case 'system':
      body = <System {...props} />;
      break;
    case 'events':
      body = <Events events={events} clear={() => classroom.setEvents([])} run={run} />;
      break;
    case 'updates':
      body = <Updates {...props} />;
      break;
    case 'diagnostics':
      body = <Diagnostics {...props} />;
      break;
    case 'settings':
      body = <SettingsPage {...props} />;
      break;
    default:
      body = <Dashboard {...props} />;
  }
  return (
    <div className="app-shell">
      <div className="app-chrome">
        <div className={'chrome-left ' + (isDesktop && bridge.platform === 'darwin' ? 'mac' : '')}>
          {(!isDesktop || bridge.platform !== 'darwin') && <img src="./logo.svg" alt="" />}
          <span>
            Electron Lab<span className="chrome-separator">/</span>桌面开发实验室
          </span>
        </div>
        <div className="chrome-center">
          <span className="status-dot" />
          LOCAL LEARNING WORKSPACE
        </div>
        <div className="chrome-right">
          {viewOpen && (
            <button
              className="chrome-close-view"
              onClick={async () => {
                await run('web.viewClose', {}, true);
                setViewOpen(false);
              }}
            >
              <X size={13} />
              关闭网页视图
            </button>
          )}
          <button
            onClick={() => {
              void run('shell.external', { url: 'https://www.electronjs.org/docs/latest/' });
            }}
          >
            <BookOpen size={13} />
            官方文档
            <ArrowRight size={12} />
          </button>
          <span>v{APP_VERSION}</span>
        </div>
      </div>
      <aside className="sidebar">
        <button className="brand" onClick={() => navigate('dashboard')}>
          <img src="./logo.svg" alt="Electron Lab" />
          <div>
            <strong>
              electron<span> lab</span>
              <i />
            </strong>
            <span>桌面应用实验室</span>
          </div>
        </button>
        <div className="sidebar-navigation">
          {navGroups.map((group) => (
            <div className="nav-group" key={group.label}>
              <div className="nav-group-label">{group.label}</div>
              {group.items.map((item) => (
                <button
                  key={item.id}
                  className={'nav-item ' + (page === item.id ? 'active' : '')}
                  onClick={() => navigate(item.id)}
                >
                  <item.icon size={17} strokeWidth={1.7} />
                  <span>{item.title}</span>
                  {item.count && <span className="nav-count">{lessons.length}</span>}
                  {item.badge && (
                    <span className="live-badge">
                      <i />
                      {item.badge}
                    </span>
                  )}
                  {page === item.id && <span className="nav-active-dot" />}
                </button>
              ))}
            </div>
          ))}
        </div>
        <div className="sidebar-progress">
          <div>
            <Sparkles size={14} />
            <span>属于你的学习旅程</span>
            <strong>{percent}%</strong>
          </div>
          <div className="progress-track">
            <i style={{ width: percent + '%' }} />
          </div>
          <p>
            {completed} / {lessons.length} 项实验已完成
            <button onClick={() => navigate('lessons')}>
              继续探索
              <ArrowRight size={12} />
            </button>
          </p>
        </div>
        <button className="sidebar-profile" onClick={() => navigate('settings')}>
          <span className="profile-avatar">EL</span>
          <div>
            <strong>本地学习工作区</strong>
            <span>
              <span className="status-dot" />
              {isDesktop ? '原生客户端已连接' : '浏览器学习预览'}
            </span>
          </div>
          <Settings2 size={15} />
        </button>
      </aside>
      <main className="main-area">
        <header className="content-toolbar">
          <div className="breadcrumbs">
            <span>工作区</span>
            <ChevronRight size={12} />
            <strong>{pageTitles[page]}</strong>
            {lesson && (
              <>
                <ChevronRight size={12} />
                <span className="breadcrumb-lesson">{lesson.title}</span>
              </>
            )}
          </div>
          <div className="toolbar-right">
            <button className="global-search" onClick={() => setPalette(true)}>
              <Search size={15} />
              <span>搜索课程、API 或操作</span>
              <kbd>{bridge.platform === 'darwin' ? '⌘ K' : 'Ctrl K'}</kbd>
            </button>
            <div className="toolbar-divider" />
            <button
              className="icon-button"
              aria-label="切换主题"
              onClick={async () => {
                const theme = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
                const result = await run('settings.update', { settings: { theme } }, true);
                if (result.ok && result.data)
                  save({ settings: result.data as typeof workspace.settings });
              }}
            >
              <Sun size={18} />
            </button>
            <button
              className="icon-button toolbar-notifications"
              aria-label="查看事件通知"
              onClick={() => navigate('events')}
            >
              <Bell size={18} />
              {events.length > 0 && <i />}
            </button>
            <span className="toolbar-avatar">EL</span>
          </div>
        </header>
        <div className="content-scroll" ref={content}>
          {ready ? (
            body
          ) : (
            <div className="loading-classroom">
              <Loader2 className="spin" size={28} />
              <span>正在打开你的学习工作区…</span>
            </div>
          )}
        </div>
      </main>
      <footer className="statusbar">
        <div>
          <span className={'status-dot ' + (!isDesktop ? 'pending' : '')} />
          <span>
            {isDesktop ? 'Electron runtime connected' : '浏览器预览 · 原生实验请运行 npm run dev'}
          </span>
          <span className="statusbar-divider" />
          {isDesktop && (
            <>
              <Code2 size={12} />
              <span>Electron {bridge.versions.electron}</span>
            </>
          )}
        </div>
        <div>
          <button onClick={() => navigate('events')}>
            <Activity size={12} />
            {events.length} events
          </button>
          <span className="statusbar-divider" />
          <span className={saveError ? 'save-error' : ''}>
            {saveError ? (
              '本地保存失败'
            ) : saving ? (
              '正在保存…'
            ) : (
              <>
                <Check size={12} />
                本地工作区
              </>
            )}
          </span>
          <button
            className={lastResult ? 'has-result' : ''}
            disabled={!lastResult}
            onClick={() => setResultOpen(!resultOpen)}
          >
            <Terminal size={12} />
            执行结果{lastResult && <i />}
          </button>
          {!online && (
            <span className="offline-indicator">
              <Wifi size={12} />
              离线
            </span>
          )}
        </div>
      </footer>
      {palette && (
        <CommandPalette onClose={() => setPalette(false)} navigate={navigate} run={run} />
      )}
      {resultOpen && lastResult && (
        <aside className="result-drawer">
          <header>
            <div>
              <Terminal size={17} />
              <h2>原生调用结果</h2>
            </div>
            <button
              className="icon-button"
              aria-label="关闭结果面板"
              onClick={() => setResultOpen(false)}
            >
              <X size={18} />
            </button>
          </header>
          <ResultView value={lastResult.result} action={lastResult.action} />
        </aside>
      )}
      <div className="toast-stack" aria-live="polite">
        {toasts.map((toast) => (
          <div className={'toast ' + (toast.error ? 'error' : '')} key={toast.id}>
            {toast.error ? <InfoIcon /> : <Check size={17} />}
            <span>{toast.text}</span>
            <button
              aria-label="关闭提示"
              onClick={() => classroom.notify('', false)}
              style={{ display: 'none' }}
            />
          </div>
        ))}
      </div>
    </div>
  );
}
function CommandPalette({
  onClose,
  navigate,
  run,
}: {
  onClose: () => void;
  navigate: PageProps['navigate'];
  run: PageProps['run'];
}) {
  const [query, setQuery] = useState('');
  const pages = navGroups
    .flatMap((group) => group.items)
    .filter((item) => item.title.includes(query));
  const matched = lessons
    .filter((lesson) =>
      (lesson.title + lesson.apis.join(' ')).toLowerCase().includes(query.toLowerCase()),
    )
    .slice(0, query ? 10 : 4);
  return (
    <div
      className="palette-backdrop"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <section
        className="command-palette"
        role="dialog"
        aria-label="搜索课程与快捷操作"
        aria-modal="true"
      >
        <div className="palette-input">
          <Search size={21} />
          <input
            autoFocus
            aria-label="搜索课程与命令"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="你想探索什么能力？"
          />
          <kbd onClick={onClose}>esc</kbd>
        </div>
        <div className="palette-results">
          {pages.length > 0 && (
            <>
              <div className="palette-section-label">工作区导航</div>
              {pages.slice(0, query ? 11 : 4).map((item) => (
                <button
                  key={item.id}
                  onClick={() => {
                    navigate(item.id);
                    onClose();
                  }}
                >
                  <item.icon size={17} />
                  <span>{item.title}</span>
                  <ArrowRight size={14} />
                </button>
              ))}
            </>
          )}
          <div className="palette-section-label">{query ? '匹配的学习实验' : '推荐实验'}</div>
          {matched.map((lesson) => (
            <button
              key={lesson.id}
              onClick={() => {
                navigate('lessons', lesson.id);
                onClose();
              }}
            >
              <FlaskConical size={17} />
              <div>
                <strong>{lesson.title}</strong>
                <span>{lesson.apis.slice(0, 3).join(' · ')}</span>
              </div>
              <Tag>{lesson.level}</Tag>
            </button>
          ))}
          {!query && (
            <>
              <div className="palette-section-label">快捷操作</div>
              {[
                { title: '新建独立笔记窗口', action: 'window.create', payload: { kind: 'notes' } },
                { title: '发送一条系统通知', action: 'notification.show' },
                { title: '查看当前进程指标', action: 'app.metrics' },
              ].map((item) => (
                <button
                  key={item.action}
                  onClick={() => {
                    void run(item.action, item.payload);
                    onClose();
                  }}
                >
                  <Command size={16} />
                  <span>{item.title}</span>
                  <ArrowRight size={14} />
                </button>
              ))}
            </>
          )}
          {query && matched.length === 0 && pages.length === 0 && (
            <Empty
              icon={<Search size={28} />}
              title="没有找到结果"
              text="试试 Window、IPC、通知、更新等关键字。"
            />
          )}
        </div>
        <footer>
          <span>
            <Search size={12} />
            搜索课程标题与 Electron API
          </span>
          <span>
            <kbd>esc</kbd>关闭
          </span>
        </footer>
      </section>
    </div>
  );
}
function MiniWindow({ kind }: { kind: string }) {
  const navigate = useCallback(() => {}, []);
  const { workspace, upsertNote, run, ready, events } = useClassroom(navigate);
  const [fixedNoteId, setFixedNoteId] = useState('');
  useEffect(() => {
    if (!fixedNoteId && ready && workspace.notes[0]) setFixedNoteId(workspace.notes[0].id);
  }, [fixedNoteId, ready, workspace.notes]);
  const note = workspace.notes.find((item) => item.id === fixedNoteId);
  const title =
    kind === 'notes'
      ? '独立学习笔记'
      : kind === 'inspector'
        ? '事件观察窗口'
        : kind === 'crash'
          ? '隔离的崩溃实验'
          : kind === 'frameless'
            ? '无边框窗口'
            : kind === 'transparent'
              ? '透明桌面窗口'
              : kind === 'modal'
                ? '原生模态窗口'
                : '独立学习窗口';
  useEffect(() => {
    document.title = title + ' · Electron Lab';
    if (kind === 'transparent') {
      document.body.style.background = 'transparent';
      document.documentElement.style.background = 'transparent';
    }
  }, [kind, title]);
  return (
    <div className={'mini-window ' + kind}>
      <header className="mini-titlebar">
        <img src="./logo.svg" alt="" />
        <span>{title}</span>
        <div>
          <button
            aria-label="最小化当前窗口"
            onClick={() => {
              void run('window.action', { operation: 'minimize' });
            }}
          >
            <Minus size={15} />
          </button>
          <button
            aria-label="置顶当前窗口"
            onClick={() => {
              void run('window.action', { operation: 'alwaysOnTop' });
            }}
          >
            <PanelTop size={14} />
          </button>
          <button
            aria-label="关闭当前窗口"
            onClick={() => {
              void run('window.action', { operation: 'close' });
            }}
          >
            <X size={16} />
          </button>
        </div>
      </header>
      <div className="mini-content">
        {ready && kind === 'notes' && note ? (
          <NoteEditor
            key={note.id}
            note={note}
            run={run}
            fontSize={workspace.settings.editorFontSize}
            onSave={upsertNote}
          />
        ) : kind === 'inspector' ? (
          <Events events={events} clear={() => {}} run={run} />
        ) : (
          <div className="mini-welcome">
            <img src="./logo.svg" alt="Electron Lab" />
            <Tag tone="mint">BROWSERWINDOW · {kind.toUpperCase()}</Tag>
            <h1>{kind === 'crash' ? '在这里，安全地研究失败。' : '一个窗口，一个新的世界。'}</h1>
            <p>
              {kind === 'crash'
                ? '这个窗口使用独立的非持久会话，与主界面的渲染进程隔离。实际终止渲染器时，主窗口应保持响应，并记录 render-process-gone。'
                : '这是一个真正的 Electron 子窗口。它拥有独立的 WebContents、窗口状态与生命周期，通过主进程与其他窗口通信。'}
            </p>
            <div className="mini-native-actions">
              <Button
                variant="primary"
                onClick={() => {
                  void run('window.broadcast', {
                    message: '你好，这是来自 ' + title + ' 的消息。',
                  });
                }}
              >
                <Activity size={15} />
                向所有窗口发送消息
              </Button>
              <Button
                onClick={() => {
                  void run('window.action', { operation: 'alwaysOnTop' });
                }}
              >
                切换置顶
              </Button>
            </div>
            <div className="mini-events">
              {events
                .filter((event) => event.topic === 'window:message')
                .slice(0, 5)
                .map((event, i) => (
                  <ResultView key={i} value={event.data} action="window:message" />
                ))}
            </div>
          </div>
        )}
      </div>
      <footer className="mini-status">
        <span className="status-dot" />
        {isDesktop ? 'Isolated renderer · Secure IPC bridge' : '学习预览'}
        <span>{bridge.platform}</span>
      </footer>
    </div>
  );
}
function InfoIcon() {
  return <ShieldCheck size={18} />;
}
