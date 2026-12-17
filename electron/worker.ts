/** Fixed, bounded CPU task: never execute renderer-provided source code. */
export const WORKER_SOURCE = String.raw`
const { parentPort, workerData } = require('node:worker_threads');
const started = Date.now();
let checksum = 0;
const count = workerData.iterations;
const step = Math.max(1, Math.floor(count / 10));
for (let i = 0; i < count; i++) {
  checksum += Math.sqrt(i) * Math.sin(i);
  if (i % step === 0) parentPort.postMessage({ type: 'progress', progress: i / count });
}
parentPort.postMessage({ type: 'result', iterations: count, checksum, durationMs: Date.now() - started, threadId: require('node:worker_threads').threadId });
`;

/** Electron UtilityProcess runs this fixed module with process.parentPort. */
export const UTILITY_WORKER_SOURCE = String.raw`
const port = process.parentPort;
if (!port) throw new Error('This module must run in an Electron UtilityProcess.');
port.on('message', ({ data }) => {
  const iterations = data.iterations;
  if (!Number.isInteger(iterations) || iterations < 1000 || iterations > 10000000) {
    port.postMessage({ type: 'error', message: 'Invalid iteration limit' });
    return;
  }
  const started = Date.now();
  const step = Math.max(1, Math.floor(iterations / 10));
  let checksum = 0;
  for (let i = 0; i < iterations; i++) {
    checksum += Math.sqrt(i) * Math.sin(i);
    if (i % step === 0) port.postMessage({ type: 'progress', progress: i / iterations });
  }
  port.postMessage({ type: 'result', iterations, checksum, durationMs: Date.now() - started, pid: process.pid });
  setTimeout(() => process.exit(0), 50);
});
`;
