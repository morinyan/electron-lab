import {
  ArrowDownToLine,
  ArrowRight,
  Bell,
  BookOpen,
  Check,
  ChevronRight,
  Clock3,
  Code2,
  Command,
  Copy,
  ExternalLink,
  Layers3,
  Monitor,
  Play,
  Plus,
  Rocket,
  Sparkles,
  Terminal,
  Timer,
  WandSparkles,
} from 'lucide-react';
import { categories, lessons } from '../data/curriculum';
import { Button, Tag } from '../components/ui';
import { CategoryIcon } from '../components/icons';
import { bridge, isDesktop } from '../bridge';
import type { PageProps } from '../types';
function ArchitectureArt() {
  return (
    <div className="architecture-art" aria-label="Renderer 经 Preload 与 Main 通信的三层架构">
      <div className="art-orbit one" />
      <div className="art-orbit two" />
      <div className="art-glow" />
      <div className="arch-chip chip-renderer">
        <span className="chip-dot purple" />
        RENDERER<span className="chip-caption">React · UI</span>
        <div className="chip-ui">
          <i />
          <i />
          <i />
          <div />
          <div />
        </div>
      </div>
      <div className="arch-chip chip-preload">
        <span className="chip-dot blue" />
        PRELOAD<span className="chip-caption">contextBridge</span>
        <div className="chip-bridge">
          {'{ '}
          <span>invoke</span>
          {' }'}
          <span className="bridge-line" />
        </div>
      </div>
      <div className="arch-chip chip-main">
        <span className="chip-dot mint" />
        MAIN<span className="chip-caption">Node.js · Native API</span>
        <div className="chip-native">
          <Monitor size={18} />
          <Bell size={18} />
          <Layers3 size={18} />
          <Terminal size={18} />
        </div>
      </div>
      <div className="art-node n1" />
      <div className="art-node n2" />
      <div className="art-label">
        <span className="status-dot" />
        ONE APP. THREE WORLDS.
      </div>
    </div>
  );
}
export function Dashboard({ workspace, navigate, run }: PageProps) {
  const completed = workspace.completedLessons.length;
  const next = lessons.find((item) => !workspace.completedLessons.includes(item.id)) || lessons[0];
  const percent = Math.round((completed / Math.max(lessons.length, 1)) * 100);
  const interactive = lessons.filter((item) => item.actions.length > 0).length;
  const quick = [
    {
      icon: PanelsIcon,
      title: '新建窗口',
      detail: '独立的学习空间',
      action: 'window.create',
      payload: { kind: 'notes' },
    },
    {
      icon: Bell,
      title: '系统通知',
      detail: '桌面上的第一声问候',
      action: 'notification.show',
      payload: { title: '你好，Electron！', body: '这是来自 Electron Lab 的原生桌面通知。' },
    },
    {
      icon: Command,
      title: '原生弹窗',
      detail: '调用操作系统对话框',
      action: 'dialog.message',
      payload: {
        title: '你的第一项原生实验',
        message: '这是操作系统提供的原生对话框。',
        detail: '界面按钮 → preload → ipcMain → dialog.showMessageBox',
      },
    },
    {
      icon: Copy,
      title: '剪贴板',
      detail: '跨应用分享内容',
      action: 'clipboard.write',
      payload: { text: 'Hello from Electron Lab 🧪' },
    },
  ];
  return (
    <div className="dashboard page-enter">
      <div className="dashboard-intro">
        <div>
          <div className="eyebrow">
            <span className="status-dot" />
            YOUR DESKTOP JOURNEY STARTS HERE
          </div>
          <h1>
            你好，桌面开发者<span className="hello-dot">.</span>
          </h1>
          <p>从一次点击开始，探索 Electron 的每一种可能。</p>
        </div>
        <button className="text-link" onClick={() => navigate('lessons')}>
          查看学习地图
          <ArrowRight size={15} />
        </button>
      </div>
      <section className="hero-card">
        <div className="hero-copy">
          <Tag tone="mint">
            <Sparkles size={12} />
            交互式桌面开发课堂
          </Tag>
          <h2>
            把网页能力，
            <br />
            带到<span>桌面。</span>
          </h2>
          <p>
            不止阅读 API。亲手创建窗口、连接系统、
            <br className="desktop-break" />
            构建并发布属于你的桌面应用。
          </p>
          <div className="hero-actions">
            <Button variant="primary" onClick={() => navigate('lessons', next.id)}>
              <Play size={15} fill="currentColor" />
              {completed ? '继续学习' : '开始第一个实验'}
              <ArrowRight size={16} />
            </Button>
            <Button variant="ghost" onClick={() => navigate('lessons')}>
              探索全部能力
            </Button>
          </div>
          <div className="hero-stack">
            <span>Electron {bridge.versions.electron || '45'}</span>
            <i />
            <span>React 19</span>
            <i />
            <span>TypeScript</span>
            <span className="stack-platform">
              {isDesktop
                ? bridge.platform === 'darwin'
                  ? 'macOS'
                  : bridge.platform === 'win32'
                    ? 'Windows'
                    : 'Linux'
                : '浏览器学习预览'}
            </span>
          </div>
        </div>
        <ArchitectureArt />
      </section>
      <div className="stats-grid">
        <div>
          <div className="stat-icon">
            <BookOpen size={20} />
          </div>
          <span className="stat-value">
            {lessons.length}
            <small>项</small>
          </span>
          <span className="stat-label">完整学习实验</span>
        </div>
        <div>
          <div className="stat-icon blue">
            <Code2 size={20} />
          </div>
          <span className="stat-value">
            {interactive}
            <small>项</small>
          </span>
          <span className="stat-label">可交互的能力演示</span>
        </div>
        <div>
          <div className="stat-icon purple">
            <Layers3 size={20} />
          </div>
          <span className="stat-value">
            {categories.length}
            <small>条</small>
          </span>
          <span className="stat-label">系统化学习路径</span>
        </div>
        <div>
          <div className="stat-icon orange">
            <Timer size={20} />
          </div>
          <span className="stat-value">
            {completed.toString().padStart(2, '0')}
            <small> / {lessons.length}</small>
          </span>
          <span className="stat-label">已完成的学习实验</span>
        </div>
      </div>
      <div className="dashboard-columns">
        <div className="dashboard-primary">
          <div className="section-title">
            <h2>选择一条学习路径</h2>
            <button className="text-link" onClick={() => navigate('lessons')}>
              全部路径
              <ChevronRight size={14} />
            </button>
          </div>
          <div className="path-grid">
            {categories.slice(0, 3).map((category, index) => (
              <button
                className={'path-card path-' + index}
                key={category.id}
                onClick={() => navigate('lessons', 'category:' + category.id)}
              >
                <div className="path-icon">
                  <CategoryIcon category={category.id} size={22} />
                  <ArrowRight size={17} />
                </div>
                <h3>{category.title}</h3>
                <p>{category.description}</p>
                <div className="path-footer">
                  <span>{lessons.filter((l) => l.category === category.id).length} 项实验</span>
                  <span>{index === 0 ? '从零开始' : index === 1 ? '界面交互' : '原生能力'}</span>
                </div>
              </button>
            ))}
          </div>
          <div className="section-title recommended-title">
            <h2>从这里开始</h2>
            <span className="muted small">为你的第一次桌面之旅准备</span>
          </div>
          <div className="recommended-list">
            {lessons.slice(0, 3).map((lesson, index) => (
              <button
                key={lesson.id}
                className="recommended-item"
                onClick={() => navigate('lessons', lesson.id)}
              >
                <span className="lesson-number">{'0' + (index + 1)}</span>
                <div>
                  <h3>
                    {lesson.title}
                    {workspace.completedLessons.includes(lesson.id) && <Check size={14} />}
                  </h3>
                  <p>{lesson.description}</p>
                </div>
                <Tag>{lesson.level}</Tag>
                <span className="lesson-time">
                  <Clock3 size={13} />
                  {lesson.duration} 分钟
                </span>
                <ChevronRight size={17} />
              </button>
            ))}
          </div>
        </div>
        <aside className="learning-card">
          <div className="section-title">
            <h2>你的学习旅程</h2>
            <Rocket size={17} />
          </div>
          <div className="progress-ring">
            <svg viewBox="0 0 120 120">
              <circle cx="60" cy="60" r="49" />
              <circle
                cx="60"
                cy="60"
                r="49"
                className="ring-fill"
                strokeDasharray={percent * 3.079 + ' 307.9'}
              />
            </svg>
            <div>
              <strong>
                {percent}
                <small>%</small>
              </strong>
              <span>持续探索，每天进步</span>
            </div>
          </div>
          <div className="progress-caption">
            <span>学习进度</span>
            <strong>
              {completed} / {lessons.length}
            </strong>
          </div>
          <div className="progress-track">
            <i style={{ width: percent + '%' }} />
          </div>
          <div className="learning-checklist">
            {['理解进程与通信', '掌握窗口与原生交互', '构建可靠的数据层', '从开发到发布'].map(
              (title, i) => (
                <div key={title}>
                  <span className={i === 0 ? 'step-marker active' : 'step-marker'}>{i + 1}</span>
                  <span>{title}</span>
                  {i === 0 && <Tag tone="mint">推荐起点</Tag>}
                </div>
              ),
            )}
          </div>
          <div className="learning-note">
            <WandSparkles size={17} />
            <p>
              每个实验都有源码与挑战。
              <br />
              按你的节奏，把知识变成实践。
            </p>
          </div>
          <button className="text-link" onClick={() => navigate('notes')}>
            记录我的学习笔记
            <ArrowRight size={14} />
          </button>
        </aside>
      </div>
      <div className="section-title quick-title">
        <h2>试试桌面能做什么</h2>
        <Tag tone={isDesktop ? 'mint' : ''}>
          {isDesktop ? '原生能力 · 实时调用' : '在 Electron 中运行原生实验'}
        </Tag>
      </div>
      <div className="quick-grid">
        {quick.map((item) => (
          <button
            key={item.title}
            className="quick-card"
            onClick={() => {
              void run(item.action, item.payload);
            }}
          >
            <span className="quick-icon">
              <item.icon size={19} />
            </span>
            <div>
              <h3>{item.title}</h3>
              <p>{item.detail}</p>
            </div>
            <ArrowRight size={15} />
          </button>
        ))}
      </div>
      <div className="dashboard-footnote">
        <ShieldIcon />
        <span>安全是默认能力：进程隔离、沙箱、有限 IPC 与来源校验，贯穿每一个实验。</span>
        <button onClick={() => navigate('lessons', 'category:security')}>
          了解安全模型
          <ExternalLink size={12} />
        </button>
      </div>
    </div>
  );
}
function PanelsIcon(props: { size?: number }) {
  return <Monitor {...props} />;
}
function ShieldIcon() {
  return (
    <span className="footnote-shield">
      <Check size={11} />
    </span>
  );
}
