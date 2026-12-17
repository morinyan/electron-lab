import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { promises as fsp } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { LocalLogger } from '../electron/logging';

test('oversized diagnostics remain valid JSON lines and errors preserve useful stacks', async (t) => {
  const dir = await fsp.mkdtemp(path.join(os.tmpdir(), 'electron-lab-logs-'));
  t.after(async () => {
    await fsp.rm(dir, { recursive: true, force: true });
  });
  const logger = new LocalLogger(dir);
  logger.write('info', 'large diagnostic', { content: 'x'.repeat(150000) });
  logger.write('error', 'useful error', new Error('controlled failure'));
  const entries = logger.read(10);
  assert.equal(entries.length, 2);
  assert.equal((entries[0].data as { message: string }).message, 'controlled failure');
  assert.ok((entries[0].data as { stack: string }).stack.includes('controlled failure'));
  assert.equal((entries[1].data as { truncated: boolean }).truncated, true);
});
test('rotation keeps configured history and preserves unrelated files', async (t) => {
  const dir = await fsp.mkdtemp(path.join(os.tmpdir(), 'electron-lab-rotation-'));
  t.after(async () => {
    await fsp.rm(dir, { recursive: true, force: true });
  });
  const logger = new LocalLogger(dir);
  const unrelated = path.join(logger.directory, 'renderer.jsonl');
  fs.writeFileSync(unrelated, 'keep me');
  for (let cycle = 0; cycle < 5; cycle++) {
    fs.writeFileSync(logger.filename, 'x'.repeat(1_000_001));
    logger.write('info', 'rotate ' + cycle);
  }
  const files = await fsp.readdir(logger.directory);
  assert.equal(files.includes('main.jsonl.4'), false);
  assert.equal(files.filter((file) => file.startsWith('main.jsonl.')).length, 3);
  assert.equal(await fsp.readFile(unrelated, 'utf8'), 'keep me');
  assert.equal(logger.read()[0].message, 'rotate 4');
});
