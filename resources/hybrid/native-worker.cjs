// Fixed Electron UtilityProcess entry. Renderer requests never choose modules or source code.
'use strict';
const port = process.parentPort;
if (!port) throw new Error('native-worker.cjs must run in an Electron UtilityProcess.');
const addonPath = process.argv[2];
if (
  !addonPath ||
  !require('node:path').isAbsolute(addonPath) ||
  !addonPath.endsWith('compute.node')
) {
  throw new Error('Native module path must be the fixed compute.node artifact.');
}
let used = false;
port.on('message', ({ data }) => {
  if (used) return;
  used = true;
  try {
    const addon = require(addonPath);
    const started = performance.now();
    const summary = addon.summarize(data.values);
    port.postMessage({
      type: 'result',
      summary,
      nativeDurationMs: performance.now() - started,
      processId: process.pid,
      arch: process.arch,
      platform: process.platform,
      node: process.versions.node,
      nodeApi: process.versions.napi,
      implementation: 'C++ / Node-API 8 in Electron UtilityProcess',
    });
  } catch (error) {
    port.postMessage({
      type: 'error',
      message: error instanceof Error ? error.message : String(error),
    });
  } finally {
    setTimeout(() => process.exit(0), 20);
  }
});
