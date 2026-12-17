import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import os from 'node:os';
import {
  assertRecord,
  assertTrustedSender,
  isAllowedUpdateFeed,
  isTrustedAppURL,
  parseDeepLink,
  safeProtocolResource,
} from '../electron/security';

test('IPC trusted origins reject remote pages and non-entry pages', () => {
  assert.equal(isTrustedAppURL('lab://app/index.html?window=notes'), true);
  assert.equal(isTrustedAppURL('lab://evil/index.html'), false);
  assert.equal(isTrustedAppURL('lab://user:secret@app/index.html'), false);
  assert.equal(isTrustedAppURL('lab://app:1234/index.html'), false);
  assert.equal(isTrustedAppURL('https://www.electronjs.org/docs'), false);
  assert.equal(
    isTrustedAppURL('http://127.0.0.1:5173/?window=notes', 'http://127.0.0.1:5173'),
    true,
  );
  assert.equal(isTrustedAppURL('http://127.0.0.1:5174/', 'http://127.0.0.1:5173'), false);
  assert.equal(
    isTrustedAppURL('http://127.0.0.1:5173/private.html', 'http://127.0.0.1:5173'),
    false,
  );
});
test('protocol resource resolution cannot escape renderer root', () => {
  const root = path.resolve(os.tmpdir(), 'electron-lab-renderer');
  assert.equal(
    safeProtocolResource(root, 'lab://app/assets/app.js'),
    path.join(root, 'assets/app.js'),
  );
  assert.equal(safeProtocolResource(root, 'lab://app/%2e%2e%2fsecret'), null);
  assert.equal(safeProtocolResource(root, 'lab://app/%00secret'), null);
  assert.equal(safeProtocolResource(root, 'lab://app/%5csecret'), null);
  assert.equal(safeProtocolResource(root, 'file:///tmp/secret'), null);
  assert.equal(safeProtocolResource(root, 'lab://app/'), path.join(root, 'index.html'));
});
test('update endpoints allow HTTPS and literal loopback HTTP only', () => {
  for (const feed of [
    '',
    'https://updates.example.com/releases',
    'http://127.0.0.1:8787/',
    'http://localhost:8787/',
    'http://[::1]:8787/',
  ])
    assert.equal(isAllowedUpdateFeed(feed), true, feed);
  for (const feed of [
    'http://updates.example.com/',
    'file:///tmp/',
    'https://user:secret@example.com/',
    'https://example.com/#fragment',
    'http://127.0.0.1.example.com/',
    'not-a-url',
  ])
    assert.equal(isAllowedUpdateFeed(feed), false, feed);
});
test('deep links accept lessons and reject credentials, nested paths and extra parameters', () => {
  assert.deepEqual(parseDeepLink('electron-lab://lesson/windows'), {
    lesson: 'windows',
    url: 'electron-lab://lesson/windows',
  });
  for (const url of [
    'electron-lab://shell/command',
    'electron-lab://lesson/../../secret',
    'electron-lab://lesson/a?command=run',
    'electron-lab://lesson/a#b',
    'electron-lab://user:secret@lesson/a',
    'https://lesson/a',
  ])
    assert.equal(parseDeepLink(url), null, url);
});
test('IPC payloads reject oversized, array and pollution-shaped values', () => {
  assert.doesNotThrow(() => assertRecord({ message: 'hello' }));
  assert.throws(() => assertRecord(['a']));
  assert.throws(() => assertRecord({ message: 'x'.repeat(1_500_001) }));
  assert.throws(() => assertRecord({ message: '教'.repeat(600000) }));
  const hostile = Object.defineProperty({}, '__proto__', {
    value: { admin: true },
    enumerable: true,
  });
  assert.throws(() => assertRecord(hostile));
});
test('a trusted webContents still rejects IPC from its child frame', () => {
  const top = { url: 'lab://app/index.html' };
  const sender = { id: 7, isDestroyed: () => false, mainFrame: top };
  const known = new Set([7]);
  const valid = { sender, senderFrame: top } as unknown as Electron.IpcMainInvokeEvent;
  assert.doesNotThrow(() => assertTrustedSender(valid, known));
  const subframe = {
    sender,
    senderFrame: { url: 'lab://app/index.html' },
  } as unknown as Electron.IpcMainInvokeEvent;
  assert.throws(() => assertTrustedSender(subframe, known), /子框架/);
});
