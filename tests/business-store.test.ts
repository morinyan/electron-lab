import test from 'node:test';
import assert from 'node:assert/strict';
import { promises as fs } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  BusinessStore,
  defaultBusinessData,
  validateBusinessData,
} from '../electron/business-store';
import { BUSINESS_LIMITS } from '../electron/business-policy';
import type { BusinessMessage } from '../shared/business-contracts';

async function fixture(t: { after(fn: () => Promise<void>): void }): Promise<BusinessStore> {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'electron-lab-business-'));
  t.after(() => fs.rm(directory, { recursive: true, force: true }));
  const store = new BusinessStore(directory);
  await store.initialize();
  return store;
}

test('business.json starts with schema 1 and leaves the original workspace untouched', async (t) => {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'electron-lab-business-isolated-'));
  t.after(() => fs.rm(directory, { recursive: true, force: true }));
  const original = '{"notes":[{"id":"user-note","body":"keep my existing data"}]}';
  await fs.writeFile(path.join(directory, 'workspace.json'), original);
  const store = new BusinessStore(directory);
  await store.initialize();
  assert.equal(await fs.readFile(path.join(directory, 'workspace.json'), 'utf8'), original);
  const saved = JSON.parse(await fs.readFile(store.filename, 'utf8'));
  assert.equal(saved.schemaVersion, 1);
  assert.equal(saved.revision, 0);
  assert.equal(saved.sheet.cells.length, 5);
  assert.equal(saved.sheet.cells[0].length, 6);
  assert.equal(saved.messages.length, 0);
  assert.equal(saved.nextMessageSequence, 1);
  const another = new BusinessStore(directory);
  await another.initialize();
  assert.deepEqual(another.get(), store.get());
});

test('concurrent independent operations preserve all changes and monotonic revisions', async (t) => {
  const store = await fixture(t);
  const cells = store.get().sheet.cells;
  cells[1][1] = '9';
  await Promise.all([
    store.saveSheet({ cells, expectedRevision: 0 }),
    store.saveEditor({ title: 'Concurrent edit', text: '保存的实际文档', expectedRevision: 0 }),
    store.saveBookmark({ title: 'Node docs', url: 'https://nodejs.org/api/' }),
    store.sendMessage('alice', { clientId: 'client-first', to: 'bob', text: '离线消息' }),
  ]);
  const persisted = JSON.parse(await fs.readFile(store.filename, 'utf8'));
  assert.equal(persisted.revision, 4);
  assert.equal(persisted.sheet.cells[1][1], '9');
  assert.equal(persisted.editor.text, '保存的实际文档');
  assert.ok(persisted.bookmarks.some((item: { title: string }) => item.title === 'Node docs'));
  assert.equal(persisted.messages[0].text, '离线消息');
  assert.deepEqual(persisted, store.get());
  assert.equal(
    (await fs.readdir(store.directory)).some((file) => file.endsWith('.tmp')),
    false,
  );
});

test('a stale sheet/editor revision fails and a later valid write can still commit', async (t) => {
  const store = await fixture(t);
  const cells = store.get().sheet.cells;
  cells[1][1] = '8';
  await store.saveSheet({ cells, expectedRevision: 0 });
  const stale = structuredClone(cells);
  stale[1][1] = '42';
  await assert.rejects(store.saveSheet({ cells: stale, expectedRevision: 0 }), /另一个窗口/);
  await store.saveEditor({ title: 'Version A', text: 'A', expectedRevision: 0 });
  await assert.rejects(
    store.saveEditor({ title: 'Stale', text: 'stale', expectedRevision: 0 }),
    /另一个窗口/,
  );
  await store.saveEditor({ title: 'Version B', text: 'B', expectedRevision: 1 });
  assert.equal(store.get().sheet.cells[1][1], '8');
  assert.equal(store.get().editor.text, 'B');
  assert.equal(store.get().revision, 3);
  await assert.rejects(store.saveSheet({ cells: [['too small']] }), /5 行/);
  assert.equal(store.get().revision, 3);
});

test('editor histories are durable, limited to 20 distinct versions, and can restore an older text', async (t) => {
  const store = await fixture(t);
  for (let version = 1; version <= 24; version++)
    await store.saveEditor({
      title: 'History document',
      text: 'version ' + version,
      expectedRevision: version - 1,
    });
  const history = store.get().editor.history;
  assert.equal(history.length, BUSINESS_LIMITS.editorHistory);
  assert.equal(history[0].text, 'version 24');
  assert.equal(history.at(-1)!.text, 'version 5');
  assert.equal(new Set(history.map((item) => item.id)).size, 20);
  const reloaded = new BusinessStore(store.directory);
  await reloaded.initialize();
  assert.deepEqual(reloaded.get().editor.history, history);
  await reloaded.saveEditor({
    title: history.at(-1)!.title,
    text: history.at(-1)!.text,
    expectedRevision: 24,
  });
  assert.equal(reloaded.get().editor.revision, 25);
  assert.equal(reloaded.get().editor.history[0].text, 'version 5');
  assert.equal(reloaded.get().editor.history.length, 20);
  await reloaded.saveEditor({ title: 'History document', text: 'version 5', expectedRevision: 25 });
  assert.equal(reloaded.get().editor.revision, 25);
});

test('calendar edits retain UID and reject stale saves or resurrecting a deleted event', async (t) => {
  const store = await fixture(t);
  const entry = await store.saveCalendar({
    title: 'UTC event',
    start: '2027-01-01T09:00:00+08:00',
    end: '2027-01-01T10:00:00+08:00',
    description: 'First',
  });
  assert.equal(entry.start, '2027-01-01T01:00:00.000Z');
  assert.equal(entry.uid, entry.id + '@electron-lab.local');
  const changed = await store.saveCalendar({
    id: entry.id,
    title: 'Edited',
    start: entry.start,
    end: entry.end,
    expectedRevision: 0,
  });
  assert.equal(changed.uid, entry.uid);
  assert.equal(changed.revision, 1);
  await assert.rejects(
    store.saveCalendar({
      id: entry.id,
      title: 'Stale',
      start: entry.start,
      end: entry.end,
      expectedRevision: 0,
    }),
    /另一个窗口/,
  );
  assert.deepEqual(await store.removeCalendar(entry.id), { removed: true });
  assert.deepEqual(await store.removeCalendar(entry.id), { removed: false });
  await assert.rejects(
    store.saveCalendar({ id: entry.id, title: 'Late save', start: entry.start, end: entry.end }),
    /已删除/,
  );
  assert.equal(
    store.get().calendar.some((item) => item.id === entry.id),
    false,
  );
});

test('message retries deduplicate in the queue and recipients alone persist monotonic receipts', async (t) => {
  const store = await fixture(t);
  const payload = { clientId: 'stable-retry-id', to: 'bob', text: 'Same real message' };
  const [first, retried] = await Promise.all([
    store.sendMessage('alice', payload),
    store.sendMessage('alice', payload),
  ]);
  assert.equal(first.id, retried.id);
  assert.equal(first.sequence, 1);
  assert.equal(first.status, 'queued');
  assert.equal(store.get().messages.length, 1);
  assert.equal(store.get().revision, 1);
  await assert.rejects(
    store.sendMessage('alice', { ...payload, text: 'A different message' }),
    /已用于其他内容/,
  );
  await assert.rejects(
    store.acknowledgeMessage('alice', { id: first.id, status: 'read' }),
    /收件角色/,
  );
  await assert.rejects(
    store.acknowledgeMessage('bob', { id: first.id, status: 'queued' }),
    /回执状态/,
  );
  const delivered = await store.acknowledgeMessage('bob', { id: first.id, status: 'delivered' });
  assert.equal(delivered.status, 'delivered');
  assert.ok(delivered.deliveredAt);
  const read = await store.acknowledgeMessage('bob', { id: first.id, status: 'read' });
  assert.equal(read.status, 'read');
  assert.ok(read.readAt);
  const oldAck = await store.acknowledgeMessage('bob', { id: first.id, status: 'delivered' });
  assert.deepEqual(oldAck, read);
  assert.equal(store.get().revision, 3);
  const reloaded = new BusinessStore(store.directory);
  await reloaded.initialize();
  assert.deepEqual(await reloaded.sendMessage('alice', payload), read);
  const response = await reloaded.sendMessage('bob', {
    clientId: 'stable-retry-id',
    to: 'alice',
    text: 'Other peer may use own client ID',
  });
  assert.equal(response.sequence, 2);
});

test('offline queue survives restart and a full queue never silently drops an undelivered message', async (t) => {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'electron-lab-business-full-'));
  t.after(() => fs.rm(directory, { recursive: true, force: true }));
  const data = defaultBusinessData('2026-12-18T00:00:00.000Z');
  data.messages = Array.from({ length: BUSINESS_LIMITS.messages }, (_, i): BusinessMessage => ({
    id: 'server-' + i,
    clientId: 'client-' + i,
    from: 'alice',
    to: 'bob',
    sequence: i + 1,
    text: 'Queued ' + i,
    sentAt: data.updatedAt,
    status: 'queued',
  }));
  data.nextMessageSequence = BUSINESS_LIMITS.messages + 1;
  await fs.writeFile(path.join(directory, 'business.json'), JSON.stringify(data));
  const store = new BusinessStore(directory);
  await store.initialize();
  assert.equal(store.getMessages('bob').length, BUSINESS_LIMITS.messages);
  await assert.rejects(
    store.sendMessage('alice', {
      clientId: 'new-full',
      to: 'bob',
      text: 'Do not drop old messages',
    }),
    /队列已满/,
  );
  assert.equal(store.get().messages[0].id, 'server-0');
  const duplicate = await store.sendMessage('alice', {
    clientId: 'client-0',
    to: 'bob',
    text: 'Queued 0',
  });
  assert.equal(duplicate.id, 'server-0');
});

test('corrupt or unsupported schemas are preserved before recovery without workspace migration', async (t) => {
  for (const raw of ['{broken-json', '{"schemaVersion":999}']) {
    const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'electron-lab-business-corrupt-'));
    t.after(() => fs.rm(directory, { recursive: true, force: true }));
    await fs.writeFile(path.join(directory, 'business.json'), raw);
    const store = new BusinessStore(directory);
    await store.initialize();
    assert.equal(store.recovery.recovered, true);
    assert.equal(await fs.readFile(store.recovery.backupPath!, 'utf8'), raw);
    assert.equal(store.get().schemaVersion, 1);
    assert.equal(store.get().revision, 0);
  }
});

test('snapshots are detached and an IO failure leaves memory unchanged and the write queue usable', async (t) => {
  const store = await fixture(t);
  const before = store.get();
  const snapshot = store.get();
  snapshot.sheet.cells[0][0] = 'Unsaved';
  snapshot.editor.history.length = 0;
  assert.deepEqual(store.get(), before);
  const savedOriginal = path.join(store.directory, 'original-business.json');
  await fs.rename(store.filename, savedOriginal);
  await fs.mkdir(store.filename);
  await assert.rejects(
    store.saveEditor({ title: 'IO failure', text: 'Must not commit in memory' }),
  );
  assert.deepEqual(store.get(), before);
  assert.equal(
    (await fs.readdir(store.directory)).some((name) => name.endsWith('.tmp')),
    false,
  );
  await fs.rmdir(store.filename);
  await fs.rename(savedOriginal, store.filename);
  await store.saveEditor({ title: 'After IO failure', text: 'Later write succeeds' });
  assert.equal(store.get().editor.text, 'Later write succeeds');
  assert.deepEqual(JSON.parse(await fs.readFile(store.filename, 'utf8')), store.get());
});

test('schema validates bounds, duplicate IDs and coherent editor/message histories', () => {
  const seed = defaultBusinessData('2026-12-18T00:00:00.000Z');
  assert.deepEqual(validateBusinessData(seed), seed);
  assert.throws(() => validateBusinessData({ ...seed, schemaVersion: 2 }), /schemaVersion/);
  assert.throws(
    () => validateBusinessData({ ...seed, bookmarks: [seed.bookmarks[0], seed.bookmarks[0]] }),
    /重复/,
  );
  assert.throws(
    () =>
      validateBusinessData({ ...seed, editor: { ...seed.editor, text: 'History does not agree' } }),
    /最新历史/,
  );
  assert.throws(() => validateBusinessData({ ...seed, nextMessageSequence: 0 }), /下一个消息/);
  assert.throws(
    () =>
      validateBusinessData({
        ...seed,
        bookmarks: Array.from({ length: 101 }, () => seed.bookmarks[0]),
      }),
    /最多保存 100/,
  );
  assert.throws(
    () =>
      validateBusinessData({
        ...seed,
        calendar: [{ ...seed.calendar[0], uid: 'wrong@electron-lab.local' }],
      }),
    /UID/,
  );
  assert.throws(
    () => validateBusinessData({ ...seed, editor: { ...seed.editor, history: [] } }),
    /文档历史版本/,
  );
});
