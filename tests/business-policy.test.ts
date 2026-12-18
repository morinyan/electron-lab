import test from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { promises as fs } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { LabEvent } from '../shared/contracts';
import { defaultWorkspace } from '../shared/contracts';
import {
  BUSINESS_LIMITS,
  businessBookmarkURL,
  businessInstant,
  businessRecord,
  businessTerminalCommand,
  createCalendarICS,
  escapeICSText,
  fixedTerminalRecipe,
  foldICSLine,
  LocalAgentPlans,
  LocalChatPeers,
  validateCalendarInput,
  validateSheetCells,
} from '../electron/business-policy';
import { runBoundedProcess } from '../electron/hybrid-process';

const slash = String.fromCharCode(92);
const crlf = String.fromCharCode(13, 10);
const newline = String.fromCharCode(10);
const windowsRoot = 'C:' + slash + 'Windows';

class FakeSender extends EventEmitter {
  destroyed = false;
  events: Array<{ channel: string; event: LabEvent }> = [];
  constructor(readonly id: number) {
    super();
  }
  isDestroyed(): boolean {
    return this.destroyed;
  }
  send(channel: string, event: LabEvent): void {
    if (this.destroyed) throw new Error('closed');
    this.events.push({ channel, event: structuredClone(event) });
  }
  destroy(): void {
    this.destroyed = true;
    this.emit('destroyed');
  }
}

test('business payloads reject unknown fields, unsafe prototypes and invalid cell grids', () => {
  assert.throws(
    () => businessRecord({ command: 'date', executable: '/tmp/code' }, ['command']),
    /未开放/,
  );
  assert.throws(() => businessRecord(Object.create({ ownerId: 2 }), []), /普通对象/);
  assert.throws(() => businessRecord([], []), /普通对象/);
  assert.throws(() => businessRecord({ text: 'x'.repeat(20) }, ['text'], 10), /大小限制/);
  assert.throws(
    () => validateSheetCells(Array.from({ length: 5 }, () => Array(6).fill(1))),
    /单元格/,
  );
  assert.throws(
    () => validateSheetCells(Array.from({ length: 5 }, () => Array(6).fill('x'.repeat(501)))),
    /500/,
  );
});

test('calendar instants require explicit timezone and a real date; end must be later', () => {
  assert.equal(businessInstant('2027-01-01T09:30:00+08:00', '时间'), '2027-01-01T01:30:00.000Z');
  for (const invalid of [
    '2027-02-30T09:00:00Z',
    '2027-01-01T09:00:00',
    '2027-01-01T24:00:00Z',
    '2027-13-01T00:00:00Z',
    'not-a-date',
  ])
    assert.throws(() => businessInstant(invalid, '时间'));
  assert.throws(
    () =>
      validateCalendarInput({
        title: 'Invalid end',
        start: '2027-01-01T09:00:00Z',
        end: '2027-01-01T09:00:00Z',
      }),
    /晚于/,
  );
  assert.throws(
    () =>
      validateCalendarInput({
        title: 'Injection',
        start: '2027-01-01T09:00:00Z',
        end: '2027-01-01T10:00:00Z',
        command: 'delete',
      }),
    /未开放/,
  );
});

test('ICS exports legal UTC events with escaped TEXT, CRLF, UID and UTF-8 octet folding', () => {
  const title = '中文标题'.repeat(40) + ',a;b:c' + slash + 'd';
  const description = 'First line' + crlf + 'Second,line;slash' + slash + 'end';
  const ics = createCalendarICS([
    {
      id: 'valid-id',
      uid: 'valid-id@electron-lab.local',
      title,
      start: '2027-01-01T09:00:00+08:00',
      end: '2027-01-01T10:00:00+08:00',
      description,
      revision: 3,
      updatedAt: '2026-12-18T00:00:00.000Z',
    },
  ]);
  assert.ok(ics.endsWith('END:VCALENDAR' + crlf));
  for (const line of ics.split(crlf)) {
    assert.ok(Buffer.byteLength(line, 'utf8') <= 75);
    assert.equal(line.includes(newline), false);
  }
  assert.equal(ics.includes(String.fromCharCode(0)), false);
  const unfolded = ics.split(crlf + ' ').join('');
  assert.ok(unfolded.includes('UID:valid-id@electron-lab.local' + crlf));
  assert.ok(unfolded.includes('DTSTART:20270101T010000Z' + crlf));
  assert.ok(unfolded.includes('DTEND:20270101T020000Z' + crlf));
  assert.ok(unfolded.includes('DTSTAMP:20261218T000000Z' + crlf));
  assert.ok(unfolded.includes('SEQUENCE:3' + crlf));
  assert.ok(unfolded.includes('SUMMARY:' + escapeICSText(title) + crlf));
  assert.ok(
    unfolded.includes(
      'DESCRIPTION:First line' +
        slash +
        'nSecond' +
        slash +
        ',line' +
        slash +
        ';slash' +
        slash +
        slash +
        'end' +
        crlf,
    ),
  );
  assert.ok(unfolded.includes('b:c'));
  assert.throws(
    () =>
      createCalendarICS([
        {
          id: 'valid-id',
          uid: 'valid-id' + crlf + 'ATTENDEE:injected',
          title: 'X',
          start: '2027-01-01T09:00:00Z',
          end: '2027-01-01T10:00:00Z',
          description: '',
          revision: 0,
          updatedAt: '2026-12-18T00:00:00Z',
        },
      ]),
    /UID/,
  );
});

test('ICS folding preserves Unicode boundaries and accounts for continuation spaces', () => {
  const original = 'SUMMARY:' + '🙂中文'.repeat(100);
  const folded = foldICSLine(original);
  assert.equal(folded.split(crlf + ' ').join(''), original);
  for (const line of folded.split(crlf)) {
    assert.ok(Buffer.byteLength(line, 'utf8') <= 75);
    assert.equal(Buffer.from(line, 'utf8').toString('utf8'), line);
  }
});

test('bookmarks use the same teaching HTTPS allowlist as the native WebContentsView', () => {
  assert.equal(
    businessBookmarkURL('https://www.electronjs.org/docs/latest/'),
    'https://www.electronjs.org/docs/latest/',
  );
  assert.equal(
    businessBookmarkURL('https://developer.mozilla.org/zh-CN/'),
    'https://developer.mozilla.org/zh-CN/',
  );
  for (const denied of [
    'http://www.electronjs.org/',
    'javascript:alert(1)',
    'file:///etc/passwd',
    'https://localhost/',
    'https://unknown.example/',
    'https://user:pass@github.com/',
    'https://github.com:444/',
    'https://github.com.evil.example/',
  ])
    assert.throws(() => businessBookmarkURL(denied), /教学白名单/);
});

test('local chat relays bodies only to the joined recipient; unrelated windows never receive them', () => {
  const peers = new LocalChatPeers();
  const alice = new FakeSender(10);
  const bob = new FakeSender(20);
  const observer = new FakeSender(30);
  peers.bind(alice, 'alice');
  peers.bind(bob, 'bob');
  alice.events = [];
  bob.events = [];
  const message = {
    id: 'server-message',
    clientId: 'client-id',
    from: 'alice' as const,
    to: 'bob' as const,
    sequence: 1,
    text: 'Private lab message',
    sentAt: '2026-12-18T00:00:00.000Z',
    status: 'queued' as const,
  };
  assert.equal(peers.send('bob', { kind: 'message', message }), true);
  assert.equal(bob.events.length, 1);
  assert.equal(bob.events[0].channel, 'lab:event');
  assert.equal(bob.events[0].event.topic, 'business:chat');
  assert.deepEqual(bob.events[0].event.data, { kind: 'message', message });
  assert.equal(alice.events.length, 0);
  assert.equal(observer.events.length, 0);
  bob.destroy();
  assert.equal(peers.peek(20), null);
  assert.equal(peers.send('bob', { kind: 'message', message }), false);
  const rejoined = new FakeSender(21);
  peers.bind(rejoined, 'bob');
  assert.equal(peers.send('bob', { kind: 'message', message }), true);
  assert.ok(
    rejoined.events.some(({ event }) => (event.data as { kind: string }).kind === 'message'),
  );
  peers.dispose();
  assert.deepEqual(peers.online(), []);
});

test('each chat window has one peer, occupied peers reject a second window, destruction releases it', () => {
  const peers = new LocalChatPeers();
  const first = new FakeSender(1);
  const second = new FakeSender(2);
  peers.bind(first, 'alice');
  assert.throws(() => peers.bind(second, 'alice'), /另一个窗口/);
  assert.equal(peers.require(1), 'alice');
  assert.throws(() => peers.require(2), /先加入/);
  peers.bind(second, 'bob');
  assert.throws(() => peers.bind(first, 'bob'), /另一个窗口/);
  assert.equal(peers.require(1), 'alice');
  second.destroy();
  peers.bind(first, 'bob');
  assert.equal(peers.require(1), 'bob');
  assert.deepEqual(peers.online(), ['bob']);
  assert.equal(peers.unbind(1), true);
  assert.equal(peers.unbind(1), false);
  assert.throws(() => peers.require(1), /先加入/);
});

test('diagnostic commands are exact names; system recipes never interpolate arbitrary shell input', () => {
  for (const command of ['help', 'version', 'date', 'list-workspace'])
    assert.equal(businessTerminalCommand(command), command);
  for (const denied of [
    'ls',
    'date; rm -rf /',
    'date --set=...',
    'list-workspace /',
    'node -e code',
    '$(whoami)',
    'help' + newline + 'version',
  ])
    assert.throws(() => businessTerminalCommand(denied), /仅支持/);
  const recipe = fixedTerminalRecipe(
    'list-workspace',
    'darwin',
    '/tmp/electron data;$(echo ignored)',
  );
  assert.deepEqual(recipe.executables, ['/bin/ls', '/usr/bin/ls']);
  assert.deepEqual(recipe.args, ['-1', '--', '/tmp/electron data;$(echo ignored)']);
  assert.throws(() => fixedTerminalRecipe('list-workspace', 'darwin', '../outside'), /数据目录/);
  const hostilePath = 'C:' + slash + 'Users' + slash + 'test' + slash + "quote';$(echo forbidden)";
  const windows = fixedTerminalRecipe('list-workspace', 'win32', hostilePath, windowsRoot);
  assert.equal(
    windows.executables[0],
    path.win32.join(windowsRoot, 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe'),
  );
  assert.ok(windows.args.includes('-EncodedCommand'));
  const source = Buffer.from(windows.args.at(-1)!, 'base64').toString('utf16le');
  assert.equal(source.includes(hostilePath), false);
  assert.ok(source.includes('[IO.Directory]::EnumerateFileSystemEntries($p)'));
  const encodedPath = source.split("FromBase64String('")[1]?.split("')")[0];
  assert.ok(encodedPath);
  assert.equal(Buffer.from(encodedPath, 'base64').toString('utf16le'), hostilePath);
});

test('a real fixed diagnostic subprocess lists filenames without reading file contents', async (t) => {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'electron-lab-business-terminal-'));
  t.after(() => fs.rm(directory, { recursive: true, force: true }));
  await fs.writeFile(path.join(directory, 'visible.txt'), 'CONTENTS-MUST-NOT-BE-READ');
  const recipe = fixedTerminalRecipe(
    'list-workspace',
    process.platform,
    directory,
    process.env.SystemRoot ?? windowsRoot,
  );
  let executable: string | undefined;
  for (const candidate of recipe.executables) {
    try {
      await fs.access(candidate);
      executable = candidate;
      break;
    } catch {
      /* Use only the same fixed candidates as production. */
    }
  }
  if (!executable) {
    t.skip('Fixed platform diagnostic executable is unavailable');
    return;
  }
  const result = await runBoundedProcess({
    executable,
    args: recipe.args,
    signal: new AbortController().signal,
    timeoutMs: BUSINESS_LIMITS.terminalTimeoutMs,
    maximumOutputBytes: BUSINESS_LIMITS.terminalOutputBytes,
  });
  assert.ok(result.stdout.includes('visible.txt'));
  assert.equal(result.stdout.includes('CONTENTS-MUST-NOT-BE-READ'), false);
});

test('workflow plans use local facts and need explicit approval from their owning window', () => {
  const plans = new LocalAgentPlans();
  const workspace = structuredClone(defaultWorkspace);
  const now = Date.parse('2026-12-18T00:00:00Z');
  const plan = plans.create(10, workspace, now);
  assert.equal(plan.status, 'planned');
  assert.equal(plan.steps.length, 3);
  assert.ok(plan.summary.includes('1 份笔记'));
  assert.ok(plan.noteBody.includes('创建第一个子窗口'));
  assert.ok(plan.noteBody.includes('没有调用大模型'));
  assert.throws(() => plans.start(plan.id, 20, true, now), /不属于此窗口/);
  assert.throws(() => plans.start(plan.id, 10, false, now), /显式确认/);
  assert.throws(() => plans.start('renderer-created-fake-plan', 10, true, now), /不存在/);
  const running = plans.start(plan.id, 10, true, now);
  assert.equal(running.plan.status, 'running');
  assert.throws(() => plans.start(plan.id, 10, true, now), /已执行或取消/);
  assert.throws(() => plans.cancel(plan.id, 20), /不属于此窗口/);
  running.committing = true;
  assert.throws(() => plans.cancel(plan.id, 10), /开始保存/);
  running.plan.status = 'completed';
  running.committing = false;
  assert.throws(() => plans.cancel(plan.id, 10), /已创建/);
});

test('workflow cancellation aborts only the owner; expired or cancelled plans cannot execute', () => {
  const plans = new LocalAgentPlans();
  const now = Date.parse('2026-12-18T00:00:00Z');
  const first = plans.create(1, defaultWorkspace, now);
  const second = plans.create(2, defaultWorkspace, now);
  plans.cancelOwner(1);
  assert.equal(plans.owned(first.id, 1).controller.signal.aborted, true);
  assert.equal(plans.owned(second.id, 2).controller.signal.aborted, false);
  assert.throws(() => plans.start(first.id, 1, true, now), /已执行或取消/);
  assert.throws(
    () => plans.start(second.id, 2, true, now + BUSINESS_LIMITS.planLifetimeMs),
    /已过期/,
  );
  const cancelled = plans.cancel(second.id, 2);
  assert.equal(cancelled.status, 'cancelled');
  assert.throws(() => plans.start(second.id, 2, true, now), /已执行或取消/);
  plans.dispose();
});
