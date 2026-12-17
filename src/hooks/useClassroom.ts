import { useCallback, useEffect, useRef, useState } from 'react';
import { bridge, isDesktop } from '../bridge';
import {
  defaultWorkspace,
  type LabEvent,
  type LabResult,
  type Note,
  type Workspace,
} from '../../shared/contracts';
import type { Page, RunAction } from '../types';
export interface Toast {
  id: string;
  text: string;
  error: boolean;
}
type PendingOperation = {
  sequence: number;
  patch?: Partial<Workspace>;
  note?: Note;
  deletedNote?: string;
};
export function useClassroom(navigate: (page: Page, lessonId?: string) => void) {
  const [workspace, setWorkspace] = useState<Workspace>(() => structuredClone(defaultWorkspace));
  const authoritative = useRef(workspace),
    operations = useRef(new Map<number, PendingOperation>()),
    sequence = useRef(0),
    generation = useRef(0);
  const [ready, setReady] = useState(false),
    [events, setEvents] = useState<LabEvent[]>([]),
    [toasts, setToasts] = useState<Toast[]>([]),
    [busy, setBusy] = useState('');
  const [lastResult, setLastResult] = useState<{ action: string; result: LabResult } | null>(null),
    [saving, setSaving] = useState(false),
    [saveError, setSaveError] = useState(''),
    [requestedNoteId, setRequestedNoteId] = useState('');
  const saveQueue = useRef<Promise<unknown>>(Promise.resolve());
  const notify = useCallback((text: string, error = false) => {
    const id = crypto.randomUUID();
    setToasts((current) => [...current.slice(-3), { id, text, error }]);
    setTimeout(
      () => setToasts((current) => current.filter((toast) => toast.id !== id)),
      error ? 8000 : 4500,
    );
  }, []);
  const addEvent = useCallback(
    (event: LabEvent) => setEvents((current) => [event, ...current].slice(0, 180)),
    [],
  );
  const projectWorkspace = useCallback(() => {
    let projected = authoritative.current;
    for (const operation of operations.current.values()) {
      if (operation.patch) projected = { ...projected, ...operation.patch };
      if (operation.note) {
        const note = operation.note;
        projected = {
          ...projected,
          notes: projected.notes.some((item) => item.id === note.id)
            ? projected.notes.map((item) => (item.id === note.id ? note : item))
            : [note, ...projected.notes],
        };
      }
      if (operation.deletedNote)
        projected = {
          ...projected,
          notes: projected.notes.filter((note) => note.id !== operation.deletedNote),
        };
    }
    setWorkspace(projected);
    setSaving(operations.current.size > 0);
  }, []);
  const commit = useCallback(
    (
      action: string,
      payload: Record<string, unknown>,
      operation: Omit<PendingOperation, 'sequence'>,
    ): Promise<LabResult<Workspace>> => {
      const id = ++sequence.current;
      operations.current.set(id, { sequence: id, ...operation });
      generation.current++;
      projectWorkspace();
      const transaction = saveQueue.current.then(async () => {
        const requestGeneration = generation.current;
        let result: LabResult<Workspace>;
        try {
          result = await bridge.invoke<Workspace>(action, payload);
        } catch (error) {
          result = { ok: false, error: error instanceof Error ? error.message : String(error) };
        }
        // A complete workspace event may arrive before this ACK. Never replace that
        // newer authority with a stale response; replay all still-pending operations.
        if (result.ok && result.data && (generation.current === requestGeneration || !isDesktop)) {
          authoritative.current = result.data;
          generation.current++;
        }
        operations.current.delete(id);
        projectWorkspace();
        if (!result.ok) {
          setSaveError(result.error || '本地保存失败');
          notify(result.error || '本地保存失败', true);
        } else setSaveError('');
        return result;
      });
      saveQueue.current = transaction.catch(() => undefined);
      return transaction;
    },
    [notify, projectWorkspace],
  );
  const save = useCallback(
    (patch: Partial<Workspace>) => {
      void commit('workspace.save', { patch }, { patch });
    },
    [commit],
  );
  const upsertNote = useCallback(
    (note: Note, mode: 'create' | 'update' = 'update') =>
      commit('notes.upsert', { note, mode }, { note }),
    [commit],
  );
  const deleteNote = useCallback(
    (id: string) => commit('notes.delete', { id }, { deletedNote: id }),
    [commit],
  );
  const run: RunAction = useCallback(
    async (action, payload = {}, quiet = false) => {
      setBusy(action);
      addEvent({ topic: 'action:start', data: { action }, timestamp: new Date().toISOString() });
      let result: LabResult;
      try {
        result = await bridge.invoke(action, payload);
      } catch (error) {
        result = { ok: false, error: error instanceof Error ? error.message : String(error) };
      }
      setLastResult({ action, result });
      setBusy('');
      addEvent({
        topic: result.ok ? 'action:result' : 'action:error',
        data: { action, ...(result.ok ? { status: '完成' } : { error: result.error }) },
        timestamp: new Date().toISOString(),
      });
      if (!quiet) {
        if (!result.ok) notify(result.error || '实验执行失败', true);
        else {
          const data = result.data as
            { message?: string; canceled?: boolean; cancelled?: boolean } | undefined;
          notify(
            data?.canceled || data?.cancelled
              ? '已取消操作'
              : data?.message || '实验已执行，点击底部「执行结果」查看详情。',
          );
        }
      }
      return result;
    },
    [addEvent, notify],
  );
  useEffect(() => {
    let active = true;
    const initialGeneration = generation.current;
    bridge
      .invoke<Workspace>('workspace.get')
      .then((result) => {
        if (!active) return;
        if (result.ok && result.data && generation.current === initialGeneration) {
          authoritative.current = result.data;
          generation.current++;
          projectWorkspace();
        } else if (!result.ok) notify(result.error || '读取工作区失败', true);
        setReady(true);
      })
      .catch((error) => {
        if (active) {
          notify(String(error), true);
          setReady(true);
        }
      });
    const unsubscribe = bridge.onEvent((event) => {
      addEvent(event);
      if (event.topic === 'workspace:changed') {
        authoritative.current = event.data as Workspace;
        generation.current++;
        projectWorkspace();
      }
      if (event.topic === 'notes:created') {
        const data = event.data as { id?: string };
        if (data.id) setRequestedNoteId(data.id);
      }
      if (event.topic === 'navigate') {
        const data = event.data as { page?: Page; lessonId?: string; lesson?: string };
        const aliases: Record<string, Page> = {
          overview: 'dashboard',
          labs: 'lessons',
          release: 'updates',
        };
        if (data.page) navigate(aliases[data.page] || data.page, data.lessonId || data.lesson);
      }
      if (event.topic === 'protocol:received') {
        const data = event.data as { lessonId?: string; lesson?: string };
        if (data.lessonId || data.lesson) navigate('lessons', data.lessonId || data.lesson);
      }
    });
    return () => {
      active = false;
      unsubscribe();
    };
  }, [addEvent, navigate, notify, projectWorkspace]);
  useEffect(() => {
    const theme = workspace.settings.theme,
      media = window.matchMedia('(prefers-color-scheme: dark)');
    const apply = () =>
      (document.documentElement.dataset.theme =
        theme === 'system' ? (media.matches ? 'dark' : 'light') : theme);
    apply();
    media.addEventListener('change', apply);
    return () => media.removeEventListener('change', apply);
  }, [workspace.settings.theme]);
  return {
    workspace,
    save,
    upsertNote,
    deleteNote,
    requestedNoteId,
    setRequestedNoteId,
    run,
    ready,
    events,
    setEvents,
    toasts,
    busy,
    saving,
    saveError,
    lastResult,
    notify,
  };
}
