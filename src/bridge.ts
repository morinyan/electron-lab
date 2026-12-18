import { defaultWorkspace, type LabBridge, type Note, type Workspace } from '../shared/contracts';
import { APP_VERSION } from './version';
const KEY = 'electron-lab-browser-preview-v1';
function previewWorkspace(): Workspace {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (
      raw &&
      raw.settings &&
      Array.isArray(raw.notes) &&
      Array.isArray(raw.tasks) &&
      Array.isArray(raw.completedLessons) &&
      Array.isArray(raw.bookmarks)
    )
      return raw;
  } catch {
    /* An interrupted browser write must not prevent the classroom from opening. */
  }
  return structuredClone(defaultWorkspace);
}
const preview: LabBridge = {
  platform: 'browser',
  versions: { electron: '', chrome: '', node: '' },
  onEvent: () => () => {},
  async invoke<T>(action: string, payload: Record<string, unknown> = {}) {
    if (action === 'workspace.get') return { ok: true, data: previewWorkspace() as T };
    if (action === 'notes.upsert' || action === 'notes.delete') {
      const current = previewWorkspace();
      if (action === 'notes.delete')
        current.notes = current.notes.filter((note) => note.id !== payload.id);
      else {
        const note = payload.note as Note;
        const exists = current.notes.some((item) => item.id === note.id);
        if (payload.mode !== 'create' && !exists)
          return { ok: false, error: '笔记已删除，草稿未覆盖本地数据。' };
        if (payload.mode === 'create' && exists) return { ok: false, error: '笔记已存在。' };
        current.notes = exists
          ? current.notes.map((item) => (item.id === note.id ? note : item))
          : [note, ...current.notes];
      }
      localStorage.setItem(KEY, JSON.stringify(current));
      return { ok: true, data: current as T };
    }
    if (action === 'workspace.save' || action === 'settings.update') {
      const current = previewWorkspace();
      const patch = (payload.patch || payload) as Partial<Workspace>;
      const settings = payload.settings || payload;
      const next =
        action === 'settings.update'
          ? { ...current, settings: { ...current.settings, ...settings } }
          : { ...current, ...patch };
      localStorage.setItem(KEY, JSON.stringify(next));
      return { ok: true, data: (action === 'settings.update' ? next.settings : next) as T };
    }
    if (action === 'app.info')
      return {
        ok: true,
        data: {
          name: 'Electron Lab',
          version: APP_VERSION,
          platform: 'browser',
          mode: '浏览器学习预览；原生能力需要通过 npm run dev 启动桌面客户端。',
        } as T,
      };
    return {
      ok: false,
      error:
        '当前是浏览器学习预览。请在项目目录运行 npm run dev，在 Electron 客户端中执行这项原生实验。',
      code: 'ELECTRON_REQUIRED',
    };
  },
};
export const bridge = window.electronLab ?? preview;
export const isDesktop = Boolean(window.electronLab);
