import test from 'node:test';
import assert from 'node:assert/strict';
import { promises as fs } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { defaultWorkspace } from '../shared/contracts';
import {
  deleteNotePatch,
  upsertNotePatch,
  validateSettings,
  validateWorkspacePatch,
  WorkspaceStore,
} from '../electron/store';

test('settings retain previous values on a partial update and reject unsafe update feeds', () => {
  const previous = { ...defaultWorkspace.settings, notifications: false };
  const next = validateSettings({ theme: 'dark' }, previous);
  assert.equal(next.notifications, false);
  assert.equal(next.theme, 'dark');
  assert.throws(() => validateSettings({ updateFeed: 'http://untrusted.example.com/' }));
  assert.throws(() => validateSettings({ editorFontSize: 100 }));
  assert.throws(() => validateSettings({ unknown: true }));
});
test('workspace validation rejects duplicate note IDs and preserves only declared fields', () => {
  const note = defaultWorkspace.notes[0];
  assert.throws(() => validateWorkspacePatch({ notes: [note, note] }, defaultWorkspace));
  assert.throws(() => validateWorkspacePatch({ admin: true }, defaultWorkspace));
  const patched = validateWorkspacePatch(
    { notes: [{ ...note, unexpected: 'ignored' }] },
    defaultWorkspace,
  );
  assert.equal('unexpected' in patched.notes![0], false);
});
test('serial writes preserve independent patches and an invalid write does not poison the queue', async (t) => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'electron-lab-store-'));
  t.after(async () => {
    await fs.rm(dir, { recursive: true, force: true });
  });
  const store = new WorkspaceStore(dir);
  await store.initialize();
  const first = store.save({ completedLessons: ['windows'] });
  const second = store.save({ bookmarks: ['ipc'] });
  await Promise.all([first, second]);
  assert.deepEqual(store.get().completedLessons, ['windows']);
  assert.deepEqual(store.get().bookmarks, ['ipc']);
  await assert.rejects(store.save({ settings: { editorFontSize: -1 } }));
  await store.save({ completedLessons: ['windows', 'ipc'] });
  const persisted = JSON.parse(await fs.readFile(store.filename, 'utf8'));
  assert.deepEqual(persisted.completedLessons, ['windows', 'ipc']);
  assert.deepEqual(persisted.bookmarks, ['ipc']);
  assert.equal(
    (await fs.readdir(dir)).some((filename) => filename.endsWith('.tmp')),
    false,
  );
});
test('corrupted persistence is preserved for recovery before writing defaults', async (t) => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'electron-lab-corrupt-'));
  t.after(async () => {
    await fs.rm(dir, { recursive: true, force: true });
  });
  await fs.writeFile(path.join(dir, 'workspace.json'), '{broken');
  const store = new WorkspaceStore(dir);
  await store.initialize();
  assert.equal(store.get().notes.length, 1);
  const backup = (await fs.readdir(dir)).find((filename) => filename.includes('.corrupt-'));
  assert.ok(backup);
  assert.equal(await fs.readFile(path.join(dir, backup), 'utf8'), '{broken');
});
test('get returns snapshots so renderer mutations cannot change unsaved state', async (t) => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'electron-lab-snapshot-'));
  t.after(async () => {
    await fs.rm(dir, { recursive: true, force: true });
  });
  const store = new WorkspaceStore(dir);
  await store.initialize();
  const snapshot = store.get();
  snapshot.settings.theme = 'dark';
  snapshot.notes.length = 0;
  assert.equal(store.get().settings.theme, 'system');
  assert.equal(store.get().notes.length, 1);
});
test('two stale client snapshots update different notes without losing either edit', async (t) => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'electron-lab-note-merge-'));
  t.after(async () => {
    await fs.rm(dir, { recursive: true, force: true });
  });
  const store = new WorkspaceStore(dir);
  await store.initialize();
  const a = { ...defaultWorkspace.notes[0], id: 'window-a', title: 'Window A' };
  const b = { ...defaultWorkspace.notes[0], id: 'window-b', title: 'Window B' };
  await Promise.all([
    store.mutate((latest) => upsertNotePatch(latest, a, 'create')),
    store.mutate((latest) => upsertNotePatch(latest, b, 'create')),
  ]);
  const clientA = store.get().notes.find((note) => note.id === a.id)!;
  const clientB = store.get().notes.find((note) => note.id === b.id)!;
  await Promise.all([
    store.mutate((latest) => upsertNotePatch(latest, { ...clientA, body: 'Saved by window A' })),
    store.save({ bookmarks: ['same-transaction-queue'] }),
    store.mutate((latest) => upsertNotePatch(latest, { ...clientB, body: 'Saved by window B' })),
  ]);
  const persisted = JSON.parse(await fs.readFile(store.filename, 'utf8'));
  assert.equal(
    persisted.notes.find((note: { id: string }) => note.id === a.id).body,
    'Saved by window A',
  );
  assert.equal(
    persisted.notes.find((note: { id: string }) => note.id === b.id).body,
    'Saved by window B',
  );
  assert.deepEqual(persisted.bookmarks, ['same-transaction-queue']);
});
test('deletion survives an unrelated note edit and rejects a late autosave of the deleted note', async (t) => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'electron-lab-note-delete-'));
  t.after(async () => {
    await fs.rm(dir, { recursive: true, force: true });
  });
  const store = new WorkspaceStore(dir);
  await store.initialize();
  const a = { ...defaultWorkspace.notes[0], id: 'deleted-a' };
  const b = { ...defaultWorkspace.notes[0], id: 'remaining-b' };
  await store.mutate((latest) => upsertNotePatch(latest, a, 'create'));
  await store.mutate((latest) => upsertNotePatch(latest, b, 'create'));
  const results = await Promise.allSettled([
    store.mutate((latest) => deleteNotePatch(latest, a.id)),
    store.mutate((latest) => upsertNotePatch(latest, { ...b, body: 'Edited after A was deleted' })),
    store.mutate((latest) => upsertNotePatch(latest, { ...a, body: 'Late autosave must fail' })),
  ]);
  assert.equal(results[0].status, 'fulfilled');
  assert.equal(results[1].status, 'fulfilled');
  assert.equal(results[2].status, 'rejected');
  if (results[2].status === 'rejected') assert.match(results[2].reason.message, /已删除/);
  await store.mutate((latest) => deleteNotePatch(latest, a.id));
  assert.equal(
    store.get().notes.some((note) => note.id === a.id),
    false,
  );
  assert.equal(
    store.get().notes.find((note) => note.id === b.id)!.body,
    'Edited after A was deleted',
  );
});
test('note version conflicts and duplicate creates leave the transaction queue usable', async (t) => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'electron-lab-note-conflict-'));
  t.after(async () => {
    await fs.rm(dir, { recursive: true, force: true });
  });
  const store = new WorkspaceStore(dir);
  await store.initialize();
  const a = {
    ...defaultWorkspace.notes[0],
    id: 'versioned-note',
    updatedAt: '2026-12-17T01:00:00.000Z',
  };
  await store.mutate((latest) => upsertNotePatch(latest, a, 'create'));
  const updated = { ...a, body: 'Newer edit', updatedAt: '2026-12-17T02:00:00.000Z' };
  await store.mutate((latest) => upsertNotePatch(latest, updated, 'update', a.updatedAt));
  await assert.rejects(
    store.mutate((latest) =>
      upsertNotePatch(latest, { ...a, body: 'Stale edit' }, 'update', a.updatedAt),
    ),
    /其他窗口/,
  );
  await assert.rejects(
    store.mutate((latest) => upsertNotePatch(latest, a, 'create')),
    /已存在/,
  );
  await store.mutate((latest) =>
    upsertNotePatch(
      latest,
      { ...updated, body: 'A later valid edit' },
      'update',
      updated.updatedAt,
    ),
  );
  assert.equal(store.get().notes.find((note) => note.id === a.id)!.body, 'A later valid edit');
});
