import { promises as fs } from 'node:fs';
import path from 'node:path';
import {
  defaultWorkspace,
  type Workspace,
  type Settings,
  type Note,
  type Task,
} from '../shared/contracts';
import { isAllowedUpdateFeed } from './security';

const cloneDefaults = (): Workspace => structuredClone(defaultWorkspace);
const strings = (input: unknown, name: string, limit = 1000): string[] => {
  if (
    !Array.isArray(input) ||
    input.length > limit ||
    input.some((v) => typeof v !== 'string' || v.length > 120)
  )
    throw new Error(`${name} 必须是有限的字符串列表。`);
  return Array.from(new Set(input));
};
const validDate = (v: unknown): v is string =>
  typeof v === 'string' && Number.isFinite(Date.parse(v));
const validID = (v: unknown): v is string =>
  typeof v === 'string' && /^[a-zA-Z0-9_-]{1,120}$/.test(v);
export function validateSettings(
  input: unknown,
  previous: Settings = defaultWorkspace.settings,
): Settings {
  if (!input || typeof input !== 'object' || Array.isArray(input))
    throw new Error('设置必须是对象。');
  const source = input as Record<string, unknown>;
  const allowed = Object.keys(defaultWorkspace.settings);
  if (Object.keys(source).some((k) => !allowed.includes(k))) throw new Error('设置包含未知字段。');
  const next = { ...previous, ...source } as Settings;
  if (!['system', 'light', 'dark'].includes(next.theme))
    throw new Error('主题必须是 system、light 或 dark。');
  for (const key of ['closeToTray', 'notifications', 'autoCheckUpdates', 'launchAtLogin'] as const)
    if (typeof next[key] !== 'boolean') throw new Error(`${key} 必须是布尔值。`);
  if (
    typeof next.shortcut !== 'string' ||
    next.shortcut.length > 100 ||
    !/^[A-Za-z0-9+ -]+$/.test(next.shortcut)
  )
    throw new Error('快捷键格式无效。');
  if (
    !Number.isInteger(next.editorFontSize) ||
    next.editorFontSize < 12 ||
    next.editorFontSize > 24
  )
    throw new Error('编辑器字号范围是 12–24。');
  if (
    typeof next.updateFeed !== 'string' ||
    next.updateFeed.length > 2048 ||
    !isAllowedUpdateFeed(next.updateFeed)
  )
    throw new Error('更新源必须使用 HTTPS，或本机 HTTP。');
  return next;
}
export function validateWorkspacePatch(input: unknown, previous: Workspace): Partial<Workspace> {
  if (!input || typeof input !== 'object' || Array.isArray(input))
    throw new Error('工作区更新必须是对象。');
  const source = input as Record<string, unknown>;
  if (Object.keys(source).some((k) => !Object.keys(defaultWorkspace).includes(k)))
    throw new Error('工作区包含未知字段。');
  const patch: Partial<Workspace> = {};
  if ('settings' in source) patch.settings = validateSettings(source.settings, previous.settings);
  if ('notes' in source) {
    if (!Array.isArray(source.notes) || source.notes.length > 500)
      throw new Error('最多保存 500 份笔记。');
    const seen = new Set<string>();
    patch.notes = source.notes.map((item: unknown) => {
      const n = item as Note;
      if (
        !n ||
        !validID(n.id) ||
        seen.has(n.id) ||
        typeof n.title !== 'string' ||
        n.title.length > 200 ||
        typeof n.body !== 'string' ||
        n.body.length > 500000 ||
        !validDate(n.updatedAt)
      )
        throw new Error('笔记格式无效或 ID 重复。');
      seen.add(n.id);
      return {
        id: n.id,
        title: n.title,
        body: n.body,
        updatedAt: n.updatedAt,
        tags: strings(n.tags, '笔记标签', 20),
      };
    });
  }
  if ('tasks' in source) {
    if (!Array.isArray(source.tasks) || source.tasks.length > 2000)
      throw new Error('最多保存 2000 项任务。');
    const seen = new Set<string>();
    patch.tasks = source.tasks.map((item: unknown) => {
      const t = item as Task;
      if (
        !t ||
        !validID(t.id) ||
        seen.has(t.id) ||
        typeof t.title !== 'string' ||
        t.title.length > 500 ||
        typeof t.done !== 'boolean' ||
        !validDate(t.createdAt)
      )
        throw new Error('任务格式无效或 ID 重复。');
      seen.add(t.id);
      return { id: t.id, title: t.title, done: t.done, createdAt: t.createdAt };
    });
  }
  if ('completedLessons' in source)
    patch.completedLessons = strings(source.completedLessons, '学习进度');
  if ('bookmarks' in source) patch.bookmarks = strings(source.bookmarks, '收藏');
  return patch;
}
/** Build a mutation from the latest state inside the store queue, never from a stale renderer snapshot. */
export function upsertNotePatch(
  latest: Workspace,
  input: unknown,
  mode: unknown = 'update',
  expectedUpdatedAt?: unknown,
): Partial<Workspace> {
  if (mode !== 'create' && mode !== 'update') throw new Error('笔记操作必须是 create 或 update。');
  const note = validateWorkspacePatch({ notes: [input] }, latest).notes![0];
  const existing = latest.notes.find((item) => item.id === note.id);
  if (mode === 'create') {
    if (existing) throw new Error('笔记 ID 已存在，请为新笔记生成独立 ID。');
    return { notes: [note, ...latest.notes] };
  }
  if (!existing) throw new Error('笔记已删除或不存在，迟到的自动保存不能重新创建它。');
  if (
    expectedUpdatedAt !== undefined &&
    (!validDate(expectedUpdatedAt) || existing.updatedAt !== expectedUpdatedAt)
  )
    throw new Error('笔记已在其他窗口修改，请读取最新内容后再保存。');
  return { notes: latest.notes.map((item) => (item.id === note.id ? note : item)) };
}
export function deleteNotePatch(latest: Workspace, id: unknown): Partial<Workspace> {
  if (!validID(id)) throw new Error('笔记 ID 格式无效。');
  return { notes: latest.notes.filter((note) => note.id !== id) };
}
export class WorkspaceStore {
  private workspace = cloneDefaults();
  private tail: Promise<unknown> = Promise.resolve();
  readonly filename: string;
  constructor(readonly directory: string) {
    this.filename = path.join(directory, 'workspace.json');
  }
  async initialize(): Promise<void> {
    await fs.mkdir(this.directory, { recursive: true });
    try {
      const raw = await fs.readFile(this.filename, 'utf8');
      if (raw.length > 10_000_000) throw new Error('工作区超过 10 MB。');
      this.workspace = {
        ...cloneDefaults(),
        ...validateWorkspacePatch(JSON.parse(raw), this.workspace),
      };
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT')
        await fs
          .rename(this.filename, `${this.filename}.corrupt-${Date.now()}`)
          .catch(() => undefined);
      await this.save({});
    }
  }
  get(): Workspace {
    return structuredClone(this.workspace);
  }
  save(input: unknown): Promise<Workspace> {
    return this.transact(() => input);
  }
  mutate(transform: (latest: Workspace) => Partial<Workspace>): Promise<Workspace> {
    return this.transact(transform);
  }
  private transact(transform: (latest: Workspace) => unknown): Promise<Workspace> {
    const operation = this.tail.then(async () => {
      const input = transform(this.get());
      const patch = validateWorkspacePatch(input, this.workspace);
      const next = { ...this.workspace, ...patch };
      const raw = JSON.stringify(next, null, 2);
      if (raw.length > 10_000_000) throw new Error('工作区超过 10 MB，建议将大文件独立保存。');
      const temporary = `${this.filename}.${process.pid}.tmp`;
      await fs.writeFile(temporary, raw, { encoding: 'utf8', mode: 0o600 });
      await fs.rename(temporary, this.filename);
      this.workspace = next;
      return this.get();
    });
    this.tail = operation.catch(() => undefined);
    return operation;
  }
}
