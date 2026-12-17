import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  BookOpen,
  Check,
  CheckCircle2,
  ChevronRight,
  Clock3,
  Code2,
  ExternalLink,
  FlaskConical,
  Lightbulb,
  Play,
  Search,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { categories, learningPaths, lessons, type Lesson } from '../data/curriculum';
import {
  Button,
  CodeBlock,
  Empty,
  ExternalButton,
  PageHeading,
  ResultView,
  Select,
  Tag,
} from '../components/ui';
import { CategoryIcon } from '../components/icons';
import type { LabResult } from '../../shared/contracts';
import type { PageProps } from '../types';
export const coverageLabels: Record<string, string> = {
  interactive: '交互实验',
  conditional: '需要系统条件',
  engineering: '工程实践',
  extension: '拓展实践',
};
export function Lessons({
  selectedId,
  workspace,
  save,
  upsertNote,
  deleteNote,
  requestedNoteId,
  run,
  navigate,
}: PageProps & { selectedId?: string }) {
  const [category, setCategory] = useState(
    selectedId?.startsWith('category:') ? selectedId.slice(9) : 'all',
  );
  const [query, setQuery] = useState('');
  const [level, setLevel] = useState('all');
  const [mode, setMode] = useState('all');
  const [pathId, setPathId] = useState(selectedId?.startsWith('path:') ? selectedId.slice(5) : '');
  const learningPath = learningPaths.find((item) => item.id === pathId);
  useEffect(() => {
    if (selectedId?.startsWith('category:')) {
      setCategory(selectedId.slice(9));
      setPathId('');
    }
    if (selectedId?.startsWith('path:')) {
      setPathId(selectedId.slice(5));
      setCategory('all');
    }
  }, [selectedId]);
  const selected = lessons.find((item) => item.id === selectedId);
  const filtered = useMemo(
    () =>
      lessons.filter(
        (item) =>
          (category === 'all' || item.category === category) &&
          (!learningPath || learningPath.lessons.includes(item.id)) &&
          (level === 'all' || item.level === level) &&
          (mode === 'all' ||
            (mode === 'bookmarked' && workspace.bookmarks.includes(item.id)) ||
            (mode === 'completed' && workspace.completedLessons.includes(item.id)) ||
            (mode === 'interactive' && item.actions.length > 0)) &&
          (item.title + item.description + item.apis.join(' '))
            .toLowerCase()
            .includes(query.toLowerCase()),
      ),
    [category, level, mode, query, workspace, learningPath],
  );
  function bookmark(id: string) {
    save({
      bookmarks: workspace.bookmarks.includes(id)
        ? workspace.bookmarks.filter((item) => item !== id)
        : [...workspace.bookmarks, id],
    });
  }
  if (selected)
    return (
      <LessonDetail
        lesson={selected}
        workspace={workspace}
        save={save}
        upsertNote={upsertNote}
        deleteNote={deleteNote}
        requestedNoteId={requestedNoteId}
        run={run}
        navigate={navigate}
      />
    );
  return (
    <div className="page-enter">
      <PageHeading
        eyebrow="EXPLORE THE POSSIBILITIES"
        title="能力实验室"
        description={lessons.length + ' 项实验，串起从进程到发布的完整桌面开发链。'}
      >
        <Tag tone="mint">
          <FlaskConical size={13} />
          在真实客户端中实践
        </Tag>
      </PageHeading>
      <div className="learning-route-grid">
        {learningPaths.map((path, index) => (
          <button
            key={path.id}
            className={pathId === path.id ? 'active' : ''}
            onClick={() => {
              setPathId(pathId === path.id ? '' : path.id);
              setCategory('all');
              setQuery('');
            }}
          >
            <span className="learning-route-number">{'0' + (index + 1)}</span>
            <div>
              <strong>{path.title}</strong>
              <p>{path.description}</p>
              <small>{path.lessons.length} 项推荐实验</small>
            </div>
            <ArrowRight size={15} />
          </button>
        ))}
      </div>
      <div className="library-toolbar">
        <div className="field-search">
          <Search size={17} />
          <input
            aria-label="搜索实验"
            placeholder="搜索实验、API 或关键字…"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
          <kbd>/</kbd>
        </div>
        <Select label="实验难度" value={level} onChange={setLevel}>
          <option value="all">全部难度</option>
          <option>入门</option>
          <option>进阶</option>
          <option>高级</option>
        </Select>
        <Select label="实验状态" value={mode} onChange={setMode}>
          <option value="all">全部实验</option>
          <option value="interactive">可交互演示</option>
          <option value="bookmarked">我的收藏</option>
          <option value="completed">已完成</option>
        </Select>
      </div>
      <div className="category-tabs">
        <button
          className={category === 'all' ? 'active' : ''}
          onClick={() => {
            setCategory('all');
            setPathId('');
          }}
        >
          全部能力<span>{lessons.length}</span>
        </button>
        {categories.map((item) => (
          <button
            key={item.id}
            className={category === item.id ? 'active' : ''}
            onClick={() => {
              setCategory(item.id);
              setPathId('');
            }}
          >
            <CategoryIcon category={item.id} size={14} />
            {item.title}
          </button>
        ))}
      </div>
      <div className="library-count">
        <span>
          共 <strong>{filtered.length}</strong> 项实验
        </span>
        <span className="muted">从“入门”开始，或选择你感兴趣的能力。</span>
      </div>
      <div className="lesson-grid">
        {filtered.map((lesson, index) => (
          <article
            className={
              'lesson-card ' + (workspace.completedLessons.includes(lesson.id) ? 'is-complete' : '')
            }
            key={lesson.id}
          >
            <div className="lesson-card-top">
              <span className={'category-icon ' + lesson.category}>
                <CategoryIcon category={lesson.category} size={21} />
              </span>
              <div className="lesson-tags">
                <Tag
                  tone={lesson.level === '入门' ? 'mint' : lesson.level === '高级' ? 'purple' : ''}
                >
                  {lesson.level}
                </Tag>
                <button
                  className={
                    'icon-button bookmark-button ' +
                    (workspace.bookmarks.includes(lesson.id) ? 'bookmarked' : '')
                  }
                  aria-label={
                    (workspace.bookmarks.includes(lesson.id) ? '取消收藏 ' : '收藏 ') + lesson.title
                  }
                  onClick={() => bookmark(lesson.id)}
                >
                  <Bookmark
                    size={16}
                    fill={workspace.bookmarks.includes(lesson.id) ? 'currentColor' : 'none'}
                  />
                </button>
              </div>
            </div>
            <button className="lesson-card-body" onClick={() => navigate('lessons', lesson.id)}>
              <h3>{lesson.title}</h3>
              <p>{lesson.description}</p>
              <div className="api-chips">
                {lesson.apis.slice(0, 3).map((api) => (
                  <code key={api}>{api}</code>
                ))}
              </div>
              <div className="lesson-card-footer">
                <span>
                  <Clock3 size={13} />
                  {lesson.duration} 分钟
                </span>
                <span className={lesson.actions.length ? 'interactive-label' : 'muted'}>
                  {workspace.completedLessons.includes(lesson.id) ? (
                    <>
                      <Check size={13} />
                      已完成
                    </>
                  ) : (
                    <>
                      {coverageLabels[lesson.coverage]}
                      <ArrowRight size={14} />
                    </>
                  )}
                </span>
              </div>
            </button>
          </article>
        ))}
      </div>
      {filtered.length === 0 && (
        <Empty
          icon={<Search size={30} />}
          title="这里还没有匹配的实验"
          text="换一个关键字，或试试其他学习路径。"
          action={
            <Button
              onClick={() => {
                setQuery('');
                setCategory('all');
                setMode('all');
                setPathId('');
                setLevel('all');
              }}
            >
              重置筛选
            </Button>
          }
        />
      )}
      <div className="library-note">
        <BookOpen size={17} />
        <p>
          交互实验会调用真实的 Electron
          API；硬件、商店与发布能力配有源码和实践路径，需要对应的设备、平台或签名环境。
        </p>
      </div>
    </div>
  );
}
function LessonDetail({
  lesson,
  workspace,
  save,
  upsertNote,
  deleteNote,
  requestedNoteId,
  run,
  navigate,
}: PageProps & { lesson: Lesson }) {
  const [tab, setTab] = useState('demo');
  const [result, setResult] = useState<{ action: string; value: LabResult } | null>(null);
  const [busy, setBusy] = useState('');
  const done = workspace.completedLessons.includes(lesson.id);
  const bookmarked = workspace.bookmarks.includes(lesson.id);
  const category = categories.find((item) => item.id === lesson.category);
  useEffect(() => {
    setResult(null);
    setTab('demo');
  }, [lesson.id]);
  async function execute(action: string, payload?: Record<string, unknown>) {
    setBusy(action);
    const value = await run(action, payload, true);
    setResult({ action, value });
    setBusy('');
  }
  const next = lessons[lessons.findIndex((item) => item.id === lesson.id) + 1];
  return (
    <div className="lesson-detail page-enter">
      <button
        className="back-link"
        onClick={() => navigate('lessons', 'category:' + lesson.category)}
      >
        <ArrowLeft size={15} />
        能力实验室
        <ChevronRight size={12} />
        {category?.title}
      </button>
      <div className="detail-heading">
        <div className={'category-icon large ' + lesson.category}>
          <CategoryIcon category={lesson.category} size={30} />
        </div>
        <div>
          <div className="detail-meta">
            <Tag tone={lesson.level === '入门' ? 'mint' : 'purple'}>{lesson.level}</Tag>
            <span>
              <Clock3 size={13} />
              {lesson.duration} 分钟
            </span>
            <span>{coverageLabels[lesson.coverage]}</span>
          </div>
          <h1>{lesson.title}</h1>
          <p>{lesson.description}</p>
        </div>
        <button
          className={'icon-button detail-bookmark ' + (bookmarked ? 'bookmarked' : '')}
          aria-label={bookmarked ? '取消收藏此实验' : '收藏此实验'}
          onClick={() =>
            save({
              bookmarks: bookmarked
                ? workspace.bookmarks.filter((id) => id !== lesson.id)
                : [...workspace.bookmarks, lesson.id],
            })
          }
        >
          <Bookmark size={20} fill={bookmarked ? 'currentColor' : 'none'} />
        </button>
      </div>
      <div className="detail-tabs">
        <button className={tab === 'demo' ? 'active' : ''} onClick={() => setTab('demo')}>
          <Play size={15} />
          动手实验
        </button>
        <button className={tab === 'code' ? 'active' : ''} onClick={() => setTab('code')}>
          <Code2 size={16} />
          原理与源码
        </button>
        <button className={tab === 'challenge' ? 'active' : ''} onClick={() => setTab('challenge')}>
          <Sparkles size={16} />
          练习与思考
        </button>
        <ExternalButton
          onClick={() => {
            void run('shell.external', { url: lesson.source });
          }}
        />
      </div>
      <div className="detail-columns">
        <div className="detail-main">
          {tab === 'demo' && (
            <>
              <section className="panel lesson-principle">
                <div className="panel-title">
                  <Lightbulb size={18} />
                  <h2>先理解，再动手</h2>
                </div>
                <p>{lesson.principle}</p>
              </section>
              <section className="panel experiment-panel">
                <div className="panel-title">
                  <FlaskConical size={18} />
                  <h2>{lesson.actions.length ? '运行这个实验' : '准备实践环境'}</h2>
                  <Tag tone="mint">{coverageLabels[lesson.coverage]}</Tag>
                </div>
                <p className="muted">
                  {lesson.actions.length
                    ? '点击按钮，观察原生行为和返回的数据。所有动作通过隔离的 IPC 桥接执行。'
                    : lesson.production ||
                      '这项能力需要额外平台或设备条件。查看源码并按照下方步骤在对应环境中实践。'}
                </p>
                <div className="experiment-actions">
                  {lesson.actions.map((action, i) => (
                    <Button
                      key={action.action + i}
                      variant={
                        action.tone === 'danger'
                          ? 'danger'
                          : action.tone === 'primary' || i === 0
                            ? 'primary'
                            : 'default'
                      }
                      busy={busy === action.action}
                      onClick={() => {
                        void execute(action.action, action.payload);
                      }}
                    >
                      <Play size={14} />
                      {action.label}
                    </Button>
                  ))}
                </div>
                {result ? (
                  <ResultView action={result.action} value={result.value} />
                ) : (
                  lesson.actions.length > 0 && (
                    <div className="experiment-idle">
                      <TerminalIcon />
                      <span>运行实验后，在这里查看主进程的真实返回结果。</span>
                    </div>
                  )
                )}
              </section>
              <section className="panel">
                <div className="panel-title">
                  <CheckCircle2 size={18} />
                  <h2>实验步骤</h2>
                </div>
                <div className="experiment-steps">
                  {lesson.steps.map((step, i) => (
                    <div key={i}>
                      <span>{i + 1}</span>
                      <p>{step}</p>
                    </div>
                  ))}
                </div>
              </section>
            </>
          )}
          {tab === 'code' && (
            <>
              <section className="panel lesson-principle">
                <div className="panel-title">
                  <LayersIcon />
                  <h2>它是怎么工作的</h2>
                </div>
                <p>{lesson.principle}</p>
                <div className="call-flow">
                  <span>Renderer</span>
                  <ArrowRight size={14} />
                  <span>Preload</span>
                  <ArrowRight size={14} />
                  <span>Main</span>
                  <ArrowRight size={14} />
                  <span>Native API</span>
                </div>
              </section>
              <CodeBlock
                code={lesson.code}
                label={lesson.category === 'distribution' ? '工程示例' : 'TypeScript · 核心实现'}
              />
              <div className="source-note">
                <Code2 size={17} />
                <p>
                  示例用于理解这项 API。应用的完整实现位于
                  electron/，包含参数验证、来源校验、资源清理与错误处理。
                </p>
              </div>
            </>
          )}
          {tab === 'challenge' && (
            <>
              <section className="panel challenge-panel">
                <Tag tone="mint">
                  <Sparkles size={12} />
                  把能力变成你的作品
                </Tag>
                <h2>试着完成这个挑战</h2>
                <p>{lesson.challenge}</p>
                <Button
                  onClick={async () => {
                    const id = crypto.randomUUID();
                    const result = await upsertNote(
                      {
                        id,
                        title: lesson.title + ' · 实验记录',
                        body:
                          '# ' +
                          lesson.title +
                          String.fromCharCode(10, 10) +
                          '## 我的挑战' +
                          String.fromCharCode(10) +
                          lesson.challenge +
                          String.fromCharCode(10, 10) +
                          '## 实验观察' +
                          String.fromCharCode(10) +
                          String.fromCharCode(10) +
                          '## 我的理解' +
                          String.fromCharCode(10),
                        updatedAt: new Date().toISOString(),
                        tags: [category?.title || '实验'],
                      },
                      'create',
                    );
                    if (result.ok) navigate('notes');
                  }}
                >
                  <BookOpen size={15} />
                  新建实验笔记
                  <ArrowRight size={14} />
                </Button>
              </section>
              <section className="panel">
                <div className="panel-title">
                  <ShieldCheck size={18} />
                  <h2>这些细节容易被忽略</h2>
                </div>
                <ul className="pitfall-list">
                  {lesson.pitfalls.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </section>
            </>
          )}
        </div>
        <aside className="detail-aside">
          <section className="panel">
            <div className="eyebrow">IN THIS EXPERIMENT</div>
            <h3>你将接触的 API</h3>
            <div className="api-reference">
              {lesson.apis.map((api) => (
                <div key={api}>
                  <code>{api}</code>
                  <Code2 size={13} />
                </div>
              ))}
            </div>
            {lesson.platforms && (
              <>
                <h3 className="aside-subtitle">平台支持</h3>
                <div className="platform-tags">
                  {lesson.platforms.map((platform) => (
                    <Tag key={platform}>{platform}</Tag>
                  ))}
                </div>
              </>
            )}
            {lesson.production && (
              <div className="production-note">
                <ShieldCheck size={15} />
                <p>{lesson.production}</p>
              </div>
            )}
          </section>
          <section className="panel completion-panel">
            <CheckCircle2 size={24} />
            <h3>{done ? '你已完成这个实验' : '理解了？记录你的进度'}</h3>
            <p>完成操作、阅读源码，再用自己的话说明调用链。</p>
            <Button
              variant={done ? 'default' : 'primary'}
              onClick={() =>
                save({
                  completedLessons: done
                    ? workspace.completedLessons.filter((id) => id !== lesson.id)
                    : [...workspace.completedLessons, lesson.id],
                })
              }
            >
              <Check size={15} />
              {done ? '标记为未完成' : '标记为已完成'}
            </Button>
          </section>
          {next && (
            <button className="next-lesson" onClick={() => navigate('lessons', next.id)}>
              <span>
                下一个实验
                <ArrowRight size={14} />
              </span>
              <strong>{next.title}</strong>
              <p>
                {next.duration} 分钟 · {next.level}
              </p>
            </button>
          )}
        </aside>
      </div>
    </div>
  );
}
function TerminalIcon() {
  return <Code2 size={22} />;
}
function LayersIcon() {
  return <FlaskConical size={18} />;
}
