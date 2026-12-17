import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import {
  ArrowDownToLine,
  ArrowRight,
  Bell,
  Check,
  CheckCheck,
  ChevronDown,
  Copy,
  Eye,
  FileCode2,
  FileText,
  Folder,
  FolderOpen,
  HardDrive,
  ListTodo,
  PencilLine,
  Plus,
  Search,
  Trash2,
  Upload,
} from 'lucide-react';
import { bridge } from '../bridge';
import { Button, Empty, Modal, PageHeading, Tag } from '../components/ui';
import type { LabResult, Note, Task, Workspace } from '../../shared/contracts';
import type { PageProps, RunAction } from '../types';
function makeNote(title = '未命名笔记', body = ''): Note {
  return { id: crypto.randomUUID(), title, body, tags: [], updatedAt: new Date().toISOString() };
}
export function Notes({
  workspace,
  upsertNote,
  deleteNote: removeNote,
  requestedNoteId,
  run,
}: PageProps) {
  const [selectedId, setSelectedId] = useState(workspace.notes[0]?.id || ''),
    [query, setQuery] = useState(''),
    [deleteNote, setDeleteNote] = useState<Note | null>(null);
  const selected = workspace.notes.find((note) => note.id === selectedId) || workspace.notes[0];
  const filtered = workspace.notes.filter((note) =>
    (note.title + note.body + note.tags.join(' ')).toLowerCase().includes(query.toLowerCase()),
  );
  async function create() {
    const note = makeNote();
    const result = await upsertNote(note, 'create');
    if (result.ok) setSelectedId(note.id);
  }
  const appliedSelection = useRef('');
  useEffect(() => {
    if (
      requestedNoteId &&
      appliedSelection.current !== requestedNoteId &&
      workspace.notes.some((note) => note.id === requestedNoteId)
    ) {
      appliedSelection.current = requestedNoteId;
      setSelectedId(requestedNoteId);
    }
  }, [requestedNoteId, workspace.notes]);
  async function importNote() {
    const result = await run('file.import');
    const data = result.data as { canceled?: boolean; content?: string; name?: string };
    if (result.ok && !data?.canceled && typeof data?.content === 'string') {
      const note = makeNote(data.name || '导入的笔记', data.content);
      const saved = await upsertNote(note, 'create');
      if (saved.ok) setSelectedId(note.id);
    }
  }
  return (
    <div className="page-enter">
      <PageHeading
        eyebrow="THINK. WRITE. REMEMBER."
        title="学习笔记"
        description="记录你的理解，让每一个实验都留下自己的答案。"
      >
        <Button
          onClick={() => {
            void run('window.create', { kind: 'notes' });
          }}
        >
          <FolderOpen size={15} />
          独立窗口
        </Button>
        <Button
          variant="primary"
          onClick={() => {
            void create();
          }}
        >
          <Plus size={15} />
          新建笔记
        </Button>
      </PageHeading>
      <div className="notes-layout">
        <aside className="note-list">
          <div className="field-search">
            <Search size={15} />
            <input
              aria-label="搜索笔记"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="搜索笔记…"
            />
          </div>
          <div className="note-list-label">
            <span>{filtered.length} 份笔记</span>
            <button
              className="icon-button"
              aria-label="导入笔记"
              onClick={() => {
                void importNote();
              }}
            >
              <Upload size={15} />
            </button>
          </div>
          <div className="note-items">
            {filtered.map((note) => (
              <button
                key={note.id}
                className={'note-item ' + (selected?.id === note.id ? 'active' : '')}
                onClick={() => setSelectedId(note.id)}
                onContextMenu={(e) => {
                  e.preventDefault();
                  void run('menu.context', { text: note.title });
                }}
              >
                <div>
                  <FileText size={15} />
                  <h3>{note.title || '未命名笔记'}</h3>
                </div>
                <p>{note.body.slice(0, 72) || '在这里写下你的第一行想法…'}</p>
                <span>
                  {new Date(note.updatedAt).toLocaleDateString('zh-CN', {
                    month: 'short',
                    day: 'numeric',
                  })}
                  <i />
                  {note.body.length} 字
                </span>
              </button>
            ))}
          </div>
          <div className="note-list-bottom">
            <HardDrive size={13} />
            本地保存 · 无需网络
          </div>
        </aside>
        {selected ? (
          <NoteEditor
            key={selected.id}
            note={selected}
            fontSize={workspace.settings.editorFontSize}
            onSave={upsertNote}
            run={run}
            removing={deleteNote?.id === selected.id}
            onDelete={() => setDeleteNote(selected)}
          />
        ) : (
          <Empty
            icon={<PencilLine size={34} />}
            title="给学习留一页空白"
            text="新建一份笔记，把实验中的发现记录下来。"
            action={
              <Button
                variant="primary"
                onClick={() => {
                  void create();
                }}
              >
                <Plus size={15} />
                新建笔记
              </Button>
            }
          />
        )}
      </div>
      {deleteNote && (
        <Modal title="删除这份笔记？" onClose={() => setDeleteNote(null)}>
          <p className="modal-description">
            「{deleteNote.title}」将从本地学习工作台移除。你可以先导出一份 Markdown 备份。
          </p>
          <div className="modal-actions">
            <Button onClick={() => setDeleteNote(null)}>取消</Button>
            <Button
              variant="danger"
              onClick={async () => {
                const result = await removeNote(deleteNote.id);
                if (result.ok) {
                  setSelectedId('');
                  setDeleteNote(null);
                }
              }}
            >
              删除笔记
            </Button>
          </div>
        </Modal>
      )}
    </div>
  );
}
export function NoteEditor({
  note,
  onSave,
  run,
  fontSize = 15,
  onDelete,
  removing = false,
}: {
  note: Note;
  onSave: (note: Note) => Promise<LabResult<Workspace>>;
  run: RunAction;
  fontSize?: number;
  onDelete?: () => void;
  removing?: boolean;
}) {
  const [title, setTitle] = useState(note.title),
    [body, setBody] = useState(note.body),
    [tags, setTags] = useState(note.tags.join('，'));
  const [preview, setPreview] = useState(false),
    [dirty, setDirty] = useState(false),
    [status, setStatus] = useState('saved'),
    [exportToken, setExportToken] = useState('');
  const draft = useRef(note),
    callback = useRef(onSave),
    dirtyRef = useRef(false),
    revision = useRef(0),
    skip = useRef(removing),
    inFlight = useRef<{ revision: number; promise: Promise<LabResult<Workspace>> } | null>(null);
  callback.current = onSave;
  skip.current = removing;
  const flush = useCallback((): Promise<LabResult<Workspace>> => {
    if (!dirtyRef.current || skip.current) return Promise.resolve({ ok: true });
    const currentRevision = revision.current;
    if (inFlight.current?.revision === currentRevision) return inFlight.current.promise;
    const snapshot = structuredClone(draft.current);
    setStatus('saving');
    const promise = callback
      .current(snapshot)
      .then((result) => {
        if (revision.current === currentRevision) {
          if (result.ok) {
            dirtyRef.current = false;
            setDirty(false);
            setStatus('saved');
          } else setStatus('error');
        }
        return result;
      })
      .catch((error) => {
        if (revision.current === currentRevision) setStatus('error');
        return { ok: false, error: String(error) } as LabResult<Workspace>;
      });
    inFlight.current = { revision: currentRevision, promise };
    void promise.finally(() => {
      if (inFlight.current?.promise === promise) inFlight.current = null;
    });
    return promise;
  }, []);
  function changed(patch: Partial<Note>) {
    draft.current = { ...draft.current, ...patch, updatedAt: new Date().toISOString() };
    revision.current++;
    dirtyRef.current = true;
    setDirty(true);
    setStatus('editing');
  }
  useEffect(() => {
    if (!dirty || removing) return;
    const timer = setTimeout(() => {
      void flush();
    }, 650);
    return () => clearTimeout(timer);
  }, [title, body, tags, dirty, removing, flush]);
  useEffect(
    () => () => {
      if (dirtyRef.current && !skip.current) void flush();
    },
    [flush],
  );
  useEffect(() => {
    if (dirtyRef.current) return;
    draft.current = note;
    setTitle(note.title);
    setBody(note.body);
    setTags(note.tags.join('，'));
  }, [note.title, note.body, note.updatedAt, note.tags.join(','), dirty]);
  useEffect(() => {
    const handler = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 's') {
        event.preventDefault();
        void flush();
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [flush]);
  async function exportNote() {
    const saved = await flush();
    if (!saved.ok) return;
    const result = await run('file.export', {
      content: draft.current.body,
      fileName: (draft.current.title || '学习笔记').replace(/[/:*?"<>|]/g, '-') + '.md',
    });
    const data = result.data as { token?: string };
    if (result.ok && data?.token) setExportToken(data.token);
  }
  return (
    <section className="note-editor">
      <div className="editor-toolbar">
        <div className="editor-mode">
          <button className={!preview ? 'active' : ''} onClick={() => setPreview(false)}>
            <PencilLine size={14} />
            编辑
          </button>
          <button className={preview ? 'active' : ''} onClick={() => setPreview(true)}>
            <Eye size={14} />
            预览
          </button>
        </div>
        <span className="editor-save">
          <span className={'status-dot ' + (status !== 'saved' ? 'pending' : '')} />
          {status === 'saving'
            ? '正在保存…'
            : status === 'error'
              ? '保存失败，草稿已保留'
              : status === 'editing'
                ? '正在编辑…'
                : '已保存到本地'}
        </span>
        <button
          className="icon-button"
          aria-label="复制笔记"
          onClick={() => {
            void run('clipboard.write', { text: body });
          }}
        >
          <Copy size={15} />
        </button>
        <button
          className="icon-button"
          aria-label="导出 Markdown"
          onClick={() => {
            void exportNote();
          }}
        >
          <ArrowDownToLine size={16} />
        </button>
        {onDelete && (
          <button className="icon-button" aria-label="删除当前笔记" onClick={onDelete}>
            <Trash2 size={15} />
          </button>
        )}
      </div>
      <div className="editor-title">
        <input
          aria-label="笔记标题"
          placeholder="未命名笔记"
          value={title}
          maxLength={180}
          onChange={(e) => {
            setTitle(e.target.value);
            changed({ title: e.target.value });
          }}
        />
        <div className="editor-tags">
          <span>标签</span>
          <input
            aria-label="笔记标签"
            value={tags}
            maxLength={300}
            placeholder="添加标签，用逗号分隔"
            onChange={(e) => {
              setTags(e.target.value);
              changed({
                tags: e.target.value
                  .split(/[,，]/)
                  .map((tag) => tag.trim())
                  .filter(Boolean)
                  .slice(0, 12),
              });
            }}
          />
        </div>
      </div>
      {preview ? (
        <div className="markdown-preview">
          <Markdown text={body} />
        </div>
      ) : (
        <textarea
          aria-label="笔记内容"
          className="editor-textarea"
          style={{ fontSize }}
          value={body}
          placeholder="从一个发现、一段代码，或一个还没想明白的问题开始…"
          spellCheck={false}
          onChange={(e) => {
            setBody(e.target.value);
            changed({ body: e.target.value });
          }}
        />
      )}
      <div className="editor-footer">
        <span>
          Markdown
          <ChevronDown size={12} />
        </span>
        <span>
          {body.length} 字<i />
          {body.split(String.fromCharCode(10)).length} 行
        </span>
        {status === 'error' && (
          <button
            onClick={() => {
              inFlight.current = null;
              void flush();
            }}
          >
            重试保存
          </button>
        )}
        {exportToken && (
          <button
            draggable
            onDragStart={(e) => {
              e.preventDefault();
              void run('file.drag', { token: exportToken });
            }}
          >
            把导出的文件拖到桌面
            <ArrowRight size={12} />
          </button>
        )}
        <kbd>⌘ / Ctrl + S</kbd>
      </div>
    </section>
  );
}
function Markdown({ text }: { text: string }) {
  const children: ReactNode[] = [];
  let code: string[] = [];
  let inCode = false;
  const inline = (line: string) =>
    line
      .split(/([*][*][^*]+[*][*])/)
      .map((part, i) =>
        part.startsWith('**') && part.endsWith('**') ? (
          <strong key={i}>{part.slice(2, -2)}</strong>
        ) : (
          part
        ),
      );
  text.split(String.fromCharCode(10)).forEach((line, i) => {
    if (line.startsWith(String.fromCharCode(96, 96, 96))) {
      if (inCode) {
        children.push(
          <pre key={i}>
            <code>{code.join(String.fromCharCode(10))}</code>
          </pre>,
        );
        code = [];
      }
      inCode = !inCode;
      return;
    }
    if (inCode) {
      code.push(line);
      return;
    }
    if (line.startsWith('### ')) children.push(<h3 key={i}>{inline(line.slice(4))}</h3>);
    else if (line.startsWith('## ')) children.push(<h2 key={i}>{inline(line.slice(3))}</h2>);
    else if (line.startsWith('# ')) children.push(<h1 key={i}>{inline(line.slice(2))}</h1>);
    else if (line.startsWith('- '))
      children.push(
        <p key={i} className="md-list">
          <span>•</span>
          {inline(line.slice(2))}
        </p>,
      );
    else if (line.startsWith('> '))
      children.push(<blockquote key={i}>{inline(line.slice(2))}</blockquote>);
    else
      children.push(line ? <p key={i}>{inline(line)}</p> : <div key={i} className="md-spacer" />);
  });
  if (code.length)
    children.push(
      <pre key="tail">
        <code>{code.join(String.fromCharCode(10))}</code>
      </pre>,
    );
  return <>{children.length ? children : <p className="muted">这份笔记还没有内容。</p>}</>;
}
export function Tasks({ workspace, save, run }: PageProps) {
  const [title, setTitle] = useState(''),
    [filter, setFilter] = useState('all');
  const done = workspace.tasks.filter((task) => task.done).length;
  const filtered = workspace.tasks.filter(
    (task) => filter === 'all' || (filter === 'done' ? task.done : !task.done),
  );
  function add() {
    if (!title.trim()) return;
    const task: Task = {
      id: crypto.randomUUID(),
      title: title.trim().slice(0, 300),
      done: false,
      createdAt: new Date().toISOString(),
    };
    save({ tasks: [...workspace.tasks, task] });
    setTitle('');
  }
  return (
    <div className="page-enter">
      <PageHeading
        eyebrow="ONE SMALL STEP AT A TIME"
        title="任务清单"
        description="把学习目标变成可以完成的小步骤。"
      >
        <Button
          onClick={() => {
            void run('file.export', {
              fileName: 'electron-learning-tasks.json',
              content: JSON.stringify(workspace.tasks, null, 2),
            });
          }}
        >
          <ArrowDownToLine size={15} />
          导出任务
        </Button>
      </PageHeading>
      <div className="task-summary">
        <div className="task-summary-icon">
          <ListTodo size={29} />
        </div>
        <div>
          <h2>今天，也向前一步</h2>
          <p>
            已完成 {done} 个任务，还有 {workspace.tasks.length - done} 个小目标等着你。
          </p>
        </div>
        <div className="task-summary-count">
          {done}
          <span> / {workspace.tasks.length}</span>
        </div>
      </div>
      <div className="panel tasks-panel">
        <div className="task-input">
          <Plus size={18} />
          <input
            aria-label="新任务标题"
            placeholder="添加一个学习目标，按 Enter 确认…"
            maxLength={300}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') add();
            }}
          />
          <Button variant="primary" onClick={add} disabled={!title.trim()}>
            添加任务
            <Plus size={14} />
          </Button>
        </div>
        <div className="task-tabs">
          <button className={filter === 'all' ? 'active' : ''} onClick={() => setFilter('all')}>
            全部<span>{workspace.tasks.length}</span>
          </button>
          <button
            className={filter === 'active' ? 'active' : ''}
            onClick={() => setFilter('active')}
          >
            进行中<span>{workspace.tasks.length - done}</span>
          </button>
          <button className={filter === 'done' ? 'active' : ''} onClick={() => setFilter('done')}>
            已完成<span>{done}</span>
          </button>
          {done > 0 && (
            <button
              className="clear-completed"
              onClick={() => save({ tasks: workspace.tasks.filter((task) => !task.done) })}
            >
              <CheckCheck size={14} />
              清理已完成
            </button>
          )}
        </div>
        <div className="task-list">
          {filtered.map((task) => (
            <div className={'task-row ' + (task.done ? 'done' : '')} key={task.id}>
              <button
                className="task-checkbox"
                aria-label={(task.done ? '标记为未完成 ' : '完成 ') + task.title}
                aria-pressed={task.done}
                onClick={() =>
                  save({
                    tasks: workspace.tasks.map((item) =>
                      item.id === task.id ? { ...item, done: !item.done } : item,
                    ),
                  })
                }
              >
                {task.done && <Check size={14} />}
              </button>
              <div>
                <span>{task.title}</span>
                <small>创建于 {new Date(task.createdAt).toLocaleDateString('zh-CN')}</small>
              </div>
              <button
                className="icon-button"
                aria-label={'提醒我 ' + task.title}
                onClick={() => {
                  void run('notification.schedule', {
                    title: '学习提醒',
                    body: task.title,
                    seconds: 10,
                  });
                }}
              >
                <Bell size={15} />
              </button>
              <button
                className="icon-button"
                aria-label={'删除任务 ' + task.title}
                onClick={() =>
                  save({ tasks: workspace.tasks.filter((item) => item.id !== task.id) })
                }
              >
                <Trash2 size={15} />
              </button>
            </div>
          ))}
        </div>
        {filtered.length === 0 && (
          <Empty
            icon={<CheckCheck size={30} />}
            title={filter === 'done' ? '第一个完成的任务，正在路上' : '清单是空的，可能性是无限的'}
            text="添加你的下一个学习目标，从一项小实验开始。"
          />
        )}
      </div>
      <div className="library-note">
        <Bell size={17} />
        <p>任务旁的铃铛会安排一条 10 秒后的原生通知；关闭应用后，进程内的计时器会被清理。</p>
      </div>
    </div>
  );
}
interface ImportedFile {
  name: string;
  path: string;
  token?: string;
  content?: string;
  canceled?: boolean;
}
export function Files({ workspace, upsertNote, run, navigate }: PageProps) {
  const [files, setFiles] = useState<ImportedFile[]>([]),
    [dragging, setDragging] = useState(false),
    [selected, setSelected] = useState<ImportedFile | null>(null),
    [info, setInfo] = useState<Record<string, unknown>>({});
  useEffect(() => {
    bridge.invoke<Record<string, unknown>>('app.paths').then((result) => {
      if (result.ok && result.data) setInfo(result.data);
    });
  }, []);
  async function importFile() {
    const result = await run('file.import');
    const data = result.data as ImportedFile;
    if (result.ok && data && !data.canceled) {
      setFiles((current) => [data, ...current.filter((item) => item.path !== data.path)]);
      setSelected(data);
    }
  }
  async function toNotes(file: ImportedFile) {
    if (typeof file.content !== 'string') return;
    const note = makeNote(file.name, file.content);
    const result = await upsertNote(note, 'create');
    if (result.ok) navigate('notes');
  }
  async function drop(file: File) {
    if (file.size > 2 * 1024 * 1024) {
      await run('dialog.error', { title: '文件过大', message: '文本导入最多支持 2 MB。' });
      return;
    }
    const extension = file.name.split('.').pop()?.toLowerCase();
    if (!['md', 'txt', 'json', 'csv', 'log'].includes(extension || '')) {
      await run('dialog.error', {
        title: '文件格式',
        message: '请拖入 Markdown、文本、JSON、CSV 或日志文件。',
      });
      return;
    }
    const data = { name: file.name, path: '通过拖放读取的文本文件', content: await file.text() };
    setFiles((current) => [data, ...current]);
    setSelected(data);
  }
  return (
    <div className="page-enter">
      <PageHeading
        eyebrow="LOCAL FILES. NATIVE WORKFLOWS."
        title="文件工作台"
        description="通过原生选择器与拖放，学习桌面应用如何安全读写文件。"
      >
        <Button
          onClick={() => {
            void run('file.openData');
          }}
        >
          <FolderOpen size={15} />
          应用数据目录
        </Button>
        <Button
          variant="primary"
          onClick={() => {
            void importFile();
          }}
        >
          <Upload size={15} />
          选择文本文件
        </Button>
      </PageHeading>
      <div
        className={'file-drop ' + (dragging ? 'dragging' : '')}
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          if (e.dataTransfer.files[0]) void drop(e.dataTransfer.files[0]);
        }}
      >
        <div className="drop-icon">
          <Folder size={31} />
        </div>
        <h2>把文件放到这里</h2>
        <p>Markdown、TXT、JSON、CSV、LOG · 最大 2 MB</p>
        <span>浏览器 File API 负责拖入内容，主进程负责原生文件授权。</span>
      </div>
      <div className="files-columns">
        <section className="panel">
          <div className="panel-title">
            <FileText size={18} />
            <h2>已打开的文件</h2>
            <Tag>{files.length}</Tag>
          </div>
          {files.length === 0 ? (
            <Empty
              icon={<FileText size={25} />}
              title="还没有打开文件"
              text="选择一个文件，查看内容或导入学习笔记。"
            />
          ) : (
            <div className="imported-files">
              {files.map((file, i) => (
                <button
                  className={selected === file ? 'active' : ''}
                  key={file.path + i}
                  onClick={() => setSelected(file)}
                >
                  <FileText size={18} />
                  <div>
                    <strong>{file.name}</strong>
                    <span>
                      {file.content?.length || 0} 字符 ·{' '}
                      {file.token ? '已获得文件授权' : '拖放文本'}
                    </span>
                  </div>
                  <ArrowRight size={14} />
                </button>
              ))}
            </div>
          )}
        </section>
        <section className="panel">
          <div className="panel-title">
            <HardDrive size={18} />
            <h2>本地数据与备份</h2>
          </div>
          <p className="muted">
            笔记、任务、设置与学习进度保存在同一份工作区中，采用主进程串行写入与原子替换。
          </p>
          <div className="data-summary">
            <span>
              <FileText size={16} />
              笔记<strong>{workspace.notes.length}</strong>
            </span>
            <span>
              <ListTodo size={16} />
              任务<strong>{workspace.tasks.length}</strong>
            </span>
            <span>
              <Check size={16} />
              实验进度<strong>{workspace.completedLessons.length}</strong>
            </span>
          </div>
          <Button
            onClick={() => {
              void run('file.export', {
                fileName: 'electron-lab-workspace.json',
                content: JSON.stringify(workspace, null, 2),
              });
            }}
          >
            <ArrowDownToLine size={15} />
            导出工作区备份
          </Button>
          {Object.keys(info).length > 0 && (
            <div className="path-summary">
              <span>应用数据路径</span>
              <code>{String(info.userData || info.dataDir || '在执行结果中查看 app.paths')}</code>
            </div>
          )}
        </section>
      </div>
      {selected && (
        <section className="panel file-preview">
          <div className="panel-title">
            <FileCode2 size={18} />
            <h2>{selected.name}</h2>
            <Button
              variant="ghost"
              onClick={() => {
                void toNotes(selected);
              }}
            >
              导入为笔记
              <ArrowRight size={14} />
            </Button>
            {selected.token && (
              <Button
                variant="ghost"
                onClick={() => {
                  void run('file.watch', { token: selected.token });
                }}
              >
                监听文件变化
              </Button>
            )}
          </div>
          <p className="file-path">{selected.path}</p>
          <pre>{selected.content?.slice(0, 18000)}</pre>
        </section>
      )}
    </div>
  );
}
