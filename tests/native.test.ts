import test from 'node:test';
import assert from 'node:assert/strict';
import { Worker } from 'node:worker_threads';
import {
  isAllowedShortcut,
  validateExternalUrl,
  validateLabDeepLink,
} from '../electron/native-policy';
import { WORKER_SOURCE } from '../electron/worker';
import { businessReferenceSources, businessScenarios } from '../shared/business-catalog';

test('external URLs allow only authenticated-free HTTPS teaching hosts', () => {
  assert.equal(
    validateExternalUrl('https://www.electronjs.org/docs/latest').hostname,
    'www.electronjs.org',
  );
  assert.equal(validateExternalUrl(undefined).protocol, 'https:');
  for (const url of [
    'file:///etc/passwd',
    'javascript:alert(1)',
    'http://www.electronjs.org',
    'https://localhost',
    'https://www.electronjs.org.evil.example',
    'https://evil.example@www.electronjs.org',
    'https://www.electronjs.org:8443',
    'electron-lab://lesson/ipc',
    123,
  ])
    assert.throws(() => validateExternalUrl(url), String(url));
});

test('business research references open only on their explicitly allowed HTTPS hosts', () => {
  const urls = new Set([
    ...businessReferenceSources.map((source) => source.url),
    ...businessScenarios.flatMap((scenario) => scenario.examples.map((example) => example.url)),
  ]);
  for (const value of urls) {
    const url = new URL(value);
    assert.equal(validateExternalUrl(value).href, url.href);
    assert.throws(() => validateExternalUrl('https://' + url.hostname + '.evil.example/'));
  }
});

test('global shortcut validation accepts modifier separators and rejects naked or malformed keys', () => {
  for (const accelerator of [
    'CommandOrControl+Shift+L',
    'Ctrl+Alt+F12',
    'CmdOrCtrl+Space',
    'Super+K',
  ])
    assert.equal(isAllowedShortcut(accelerator), true, accelerator);
  for (const accelerator of [
    'L',
    'CommandOrControlShiftL',
    'Ctrl++L',
    'Ctrl+F13',
    'Ctrl+A+B',
    'Ctrl+Enter',
    'Cmd+Shift+Alt+Ctrl+Super+L',
    '',
    42,
  ])
    assert.equal(isAllowedShortcut(accelerator), false, String(accelerator));
});

test('deep links carry a bounded lesson ID and never an executable target or path', () => {
  assert.equal(validateLabDeepLink('electron-lab://lesson/secure-ipc').pathname, '/secure-ipc');
  for (const url of [
    'electron-lab://lesson/../../etc/passwd',
    'electron-lab://lesson/../ipc',
    'electron-lab://lesson/-dash',
    'electron-lab://lesson/ipc?command=open',
    'electron-lab://lesson/ipc#exec',
    'electron-lab://admin/ipc',
    'electron-lab://user@lesson/ipc',
    'https://lesson/ipc',
    'electron-lab://lesson/%2Fetc%2Fpasswd',
    `electron-lab://lesson/${'a'.repeat(81)}`,
  ])
    assert.throws(() => validateLabDeepLink(url), url);
});

test('fixed worker code runs in a real background thread, emits progress, and releases its thread', async () => {
  const worker = new Worker(WORKER_SOURCE, { eval: true, workerData: { iterations: 50000 } });
  let progressCount = 0;
  let result: Record<string, unknown> | undefined;
  await new Promise<void>((resolve, reject) => {
    const timer = setTimeout(() => {
      void worker.terminate();
      reject(new Error('Worker test timed out'));
    }, 5000);
    worker.on('message', (message) => {
      if (message.type === 'progress') progressCount++;
      if (message.type === 'result') result = message;
    });
    worker.once('error', (error) => {
      clearTimeout(timer);
      reject(error);
    });
    worker.once('exit', (code) => {
      clearTimeout(timer);
      assert.equal(code, 0);
      resolve();
    });
  });
  assert.ok(progressCount > 1);
  assert.equal(result?.iterations, 50000);
  assert.ok(Number.isFinite(result?.checksum));
  assert.ok(Number(result?.threadId) > 0);
});

test('background work can be terminated without taking down the application process', async () => {
  const worker = new Worker(WORKER_SOURCE, { eval: true, workerData: { iterations: 10000000000 } });
  const code = await worker.terminate();
  assert.ok(Number.isInteger(code));
  assert.equal(typeof process.pid, 'number');
});
