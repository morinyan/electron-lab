import test from 'node:test';
import assert from 'node:assert/strict';
import { promises as fs } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import {
  assertHybridPayload,
  boundedText,
  checkedLocalModels,
  discoverExecutable,
  HybridError,
  HYBRID_LIMITS,
  isLocalModelName,
  ownedJobIds,
  parseBoundedJSON,
  requireCheckedModel,
  resolveHybridResourceRoot,
  resolveHybridScript,
} from '../electron/hybrid-policy';
import { runBoundedProcess } from '../electron/hybrid-process';

const requireResource = createRequire(path.join(process.cwd(), 'package.json'));
const runSqliteJob = (
  requireResource('./resources/hybrid/sqlite.cjs') as {
    runSqliteJob(input: Record<string, unknown>): {
      indexed?: number;
      fts5?: boolean;
      unicode?: boolean;
      sqliteVersion: string;
      engine: string;
      total?: number;
      hits?: Array<{ id: string; title: string; snippet: string }>;
    };
  }
).runSqliteJob;

test('hybrid payloads never accept caller command, module, file or service addresses', () => {
  assert.doesNotThrow(() => assertHybridPayload({ text: 'print("data only")' }, ['text']));
  for (const payload of [
    { script: '/tmp/task.py' },
    { executable: '/bin/sh' },
    { command: 'echo unsafe' },
    { url: 'https://example.com' },
    { ownerId: 42 },
  ])
    assert.throws(() => assertHybridPayload(payload, []), HybridError);
  assert.throws(() => boundedText('教'.repeat(30_000), '文本', HYBRID_LIMITS.textBytes), /字节/);
  assert.throws(() => boundedText(String.fromCharCode(0xd800), '文本', 100), /Unicode/);
  assert.throws(() => parseBoundedJSON('[]'), /对象/);
  assert.throws(() => parseBoundedJSON('{"a":1}', 2), /限制/);
});

test('packaged scripts resolve from resources instead of working directory or app.asar', () => {
  const development = resolveHybridResourceRoot({
    packaged: false,
    appPath: '/Projects/Electron Lab',
    resourcesPath: '/unused/resources',
  });
  assert.equal(development, path.join('/Projects/Electron Lab', 'resources', 'hybrid'));
  const packaged = resolveHybridResourceRoot({
    packaged: true,
    appPath: '/Applications/Electron Lab.app/Contents/Resources/app.asar',
    resourcesPath: '/Applications/Electron Lab.app/Contents/Resources',
  });
  assert.equal(
    resolveHybridScript(packaged, 'sqlite'),
    path.join('/Applications/Electron Lab.app/Contents/Resources', 'hybrid', 'sqlite.cjs'),
  );
  assert.equal(
    resolveHybridScript(packaged, 'python'),
    path.join('/Applications/Electron Lab.app/Contents/Resources', 'hybrid', 'python_worker.py'),
  );
  assert.throws(() => resolveHybridScript(packaged, '../../worker' as 'python'), /未开放/);
  assert.throws(() => resolveHybridScript(packaged, 'constructor' as 'python'), /未开放/);
});

test('model selection uses the detected list and excludes remote or malformed model names', () => {
  const models = checkedLocalModels([
    { name: 'qwen3:0.6b', size: 1_000 },
    { name: 'qwen3:0.6b', size: 1_000 },
    { name: 'library/llama3.2:latest', size: 2_000 },
    { name: 'gpt-oss:120b-cloud', size: 1_000 },
    { name: 'remote:latest', size: 1_000, remote_host: 'https://remote.example.com' },
    { name: '../../shell', size: 1_000 },
  ]);
  assert.deepEqual(
    models.map((model) => model.name),
    ['qwen3:0.6b', 'library/llama3.2:latest'],
  );
  assert.equal(isLocalModelName('qwen3:0.6b'), true);
  assert.equal(isLocalModelName('qwen3:cloud'), false);
  const names = new Set(models.map((model) => model.name));
  assert.equal(requireCheckedModel('qwen3:0.6b', names), 'qwen3:0.6b');
  assert.throws(() => requireCheckedModel('unseen:latest', names), /先检测/);
});

test('cancellation cannot select another window job even if its UUID is known', () => {
  const a = '00000000-0000-4000-8000-000000000001';
  const b = '00000000-0000-4000-8000-000000000002';
  const jobs = [
    { id: a, ownerId: 7 },
    { id: b, ownerId: 8 },
  ];
  assert.deepEqual(ownedJobIds(jobs, 7), [a]);
  assert.deepEqual(ownedJobIds(jobs, 7, b), []);
  assert.deepEqual(ownedJobIds(jobs, 8, b), [b]);
  assert.throws(() => ownedJobIds(jobs, 7, '../../pid'), /格式/);
});

test('fixed SQLite worker creates real FTS5 and searches English, Chinese and literal wildcards', async (t) => {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'hybrid-sqlite-test-'));
  t.after(() => fs.rm(directory, { recursive: true, force: true }));
  const probe = runSqliteJob({ op: 'probe' });
  assert.equal(probe.fts5, true);
  assert.equal(probe.unicode, true);
  const notes = [
    {
      id: 'a',
      title: 'Electron 中文安全教程',
      body: '安全的 prepared 事务，支持中文安全与 literal % 和 _',
      updatedAt: new Date().toISOString(),
    },
    {
      id: 'b',
      title: 'Python Notes',
      body: 'Background workers with Python',
      updatedAt: new Date().toISOString(),
    },
  ];
  const indexed = runSqliteJob({ op: 'index', dataDir: directory, notes });
  assert.equal(indexed.indexed, 2);
  for (const query of ['electron', '中文安全', '安全', '%', '_']) {
    const found = runSqliteJob({ op: 'search', dataDir: directory, query });
    assert.equal(found.total, 1, query);
    assert.equal(found.hits![0].id, 'a', query);
    assert.match(found.engine, query.length < 3 ? /LIKE/ : /FTS5/);
  }
  const injection = runSqliteJob({ op: 'search', dataDir: directory, query: '" OR 1=1 --' });
  assert.equal(injection.total, 0);
  runSqliteJob({ op: 'index', dataDir: directory, notes: [notes[1]] });
  assert.equal(runSqliteJob({ op: 'search', dataDir: directory, query: '安全' }).total, 0);
  assert.throws(
    () => runSqliteJob({ op: 'search', dataDir: directory, query: 'a'.repeat(201) }),
    /200/,
  );
  assert.throws(
    () => runSqliteJob({ op: 'index', dataDir: directory, notes: [notes[1], notes[1]] }),
    /格式/,
  );
  assert.equal(runSqliteJob({ op: 'search', dataDir: directory, query: 'Python' }).total, 1);
});

test('fixed Python worker treats executable-looking input as data and produces actual statistics', async (t) => {
  const executable = await discoverExecutable('python');
  if (!executable) {
    t.skip('No independent Python runtime installed');
    return;
  }
  const filename = resolveHybridScript(
    resolveHybridResourceRoot({ packaged: false, appPath: process.cwd(), resourcesPath: '' }),
    'python',
  );
  const text = 'Hello hello\n中文中文 __import__("os").system("never_execute")';
  const result = await runBoundedProcess({
    executable,
    args: ['-I', '-S', '-X', 'utf8', filename],
    input: JSON.stringify({ text }),
    signal: new AbortController().signal,
    timeoutMs: 5000,
    maximumOutputBytes: 64 * 1024,
  });
  const statistics = parseBoundedJSON(result.stdout);
  assert.equal(statistics.characters, Array.from(text).length);
  assert.equal(statistics.lines, 2);
  const top = statistics.topWords as Array<{ word: string; count: number }>;
  assert.equal(top.find((item) => item.word === 'hello')!.count, 2);
  assert.equal(top.find((item) => item.word === '中')!.count, 2);
  assert.match(String(statistics.pythonVersion), /^3\./);
  await assert.rejects(
    runBoundedProcess({
      executable,
      args: ['-I', '-S', '-X', 'utf8', filename],
      input: JSON.stringify({ text: 'x', script: '/tmp/arbitrary.py' }),
      signal: new AbortController().signal,
      timeoutMs: 5000,
      maximumOutputBytes: 64 * 1024,
    }),
    /未成功完成/,
  );
});

test('bounded runner terminates output overflow, timeout and explicit cancellation', async () => {
  const options = {
    executable: process.execPath,
    signal: new AbortController().signal,
    maximumOutputBytes: 100,
    timeoutMs: 1000,
  };
  await assert.rejects(
    runBoundedProcess({ ...options, args: ['-e', "process.stdout.write('x'.repeat(1000))"] }),
    /输出限制/,
  );
  await assert.rejects(
    runBoundedProcess({ ...options, timeoutMs: 50, args: ['-e', 'setInterval(()=>{},1000)'] }),
    /时间限制/,
  );
  const controller = new AbortController();
  const running = runBoundedProcess({
    ...options,
    signal: controller.signal,
    args: ['-e', 'setInterval(()=>{},1000)'],
  });
  controller.abort();
  await assert.rejects(running, /取消/);
  await assert.rejects(
    runBoundedProcess({ ...options, executable: 'python3', args: [] }),
    /绝对路径/,
  );
});
