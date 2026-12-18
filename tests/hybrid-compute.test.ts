import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import path from 'node:path';
import wabtFactory from 'wabt';
import {
  calculateWasm,
  instantiateComputeWasm,
  summarizeJavaScript,
  validateComputeValues,
} from '../src/hybrid/compute';
const root = process.cwd(),
  wasmPath = path.join(root, 'resources/hybrid/compute.wasm');

test('compute inputs reject sparse arrays, invalid numbers, excessive counts and arbitrary payload objects', () => {
  assert.deepEqual(validateComputeValues(), [1, 2, 3, 4, 5]);
  assert.deepEqual(validateComputeValues([0, -1.5, 1e9]), [0, -1.5, 1e9]);
  for (const value of [
    [],
    Array(3),
    [NaN],
    [Infinity],
    [-Infinity],
    [1e9 + 1],
    ['1'],
    { values: [1] },
    Array(100001).fill(1),
  ])
    assert.throws(() => validateComputeValues(value));
  const original = [1, 2];
  const snapshot = validateComputeValues(original);
  snapshot[0] = 9;
  assert.equal(original[0], 1);
});
test('the JavaScript baseline calculates population variance and compensated sums', () => {
  assert.deepEqual(summarizeJavaScript([1, 2, 3, 4, 5]), {
    count: 5,
    sum: 15,
    mean: 3,
    min: 1,
    max: 5,
    variance: 2,
  });
  assert.deepEqual(summarizeJavaScript([-2, 0, 2]), {
    count: 3,
    sum: 0,
    mean: 0,
    min: -2,
    max: 2,
    variance: 8 / 3,
  });
  assert.equal(summarizeJavaScript([1e9, 1, -1e9]).sum, 1);
});
test('the shipped WASM binary exactly reproduces its WAT source and exports real memory/functions', async () => {
  const bytes = await readFile(wasmPath);
  assert.deepEqual([...bytes.subarray(0, 8)], [0, 97, 115, 109, 1, 0, 0, 0]);
  assert.equal(WebAssembly.validate(bytes), true);
  const wabt = await wabtFactory();
  const module = wabt.parseWat(
    'compute.wat',
    await readFile(path.join(root, 'resources/hybrid/compute.wat'), 'utf8'),
  );
  try {
    module.resolveNames();
    module.validate();
    const built = module.toBinary({ canonicalize_lebs: true, write_debug_names: false });
    assert.deepEqual(bytes, Buffer.from(built.buffer));
  } finally {
    module.destroy();
  }
  const exports = await instantiateComputeWasm(bytes);
  assert.ok(exports.memory instanceof WebAssembly.Memory);
  assert.equal(typeof exports.sum, 'function');
  assert.equal(typeof exports.mean, 'function');
});
test('real WASM performs compensated f64 arithmetic and grows linear memory for a bounded dataset', async () => {
  const exports = await instantiateComputeWasm(await readFile(wasmPath));
  for (const values of [
    [1, 2, 3, 4, 5],
    [-2.5, 0, 5.25],
    [1e9, 1, -1e9],
  ]) {
    const result = calculateWasm(exports, values);
    assert.equal(result.verified, true);
    assert.equal(result.sum, summarizeJavaScript(values).sum);
  }
  const values = Array.from({ length: 100000 }, (_, i) => (i % 20) - 10),
    result = calculateWasm(exports, values);
  assert.equal(result.verified, true);
  assert.equal(result.count, 100000);
  assert.equal(result.sum, -50000);
  assert.equal(result.mean, -0.5);
  assert.ok(result.memoryBytes >= 800000);
  assert.equal(exports.sum(0, 0), 0);
  assert.equal(Number.isNaN(exports.mean(0, 0)), true);
});
test('invalid or unrelated WASM modules are rejected rather than replaced by JavaScript', async () => {
  await assert.rejects(instantiateComputeWasm(new Uint8Array([0, 1, 2])), /不是有效/);
  await assert.rejects(
    instantiateComputeWasm(new Uint8Array([0, 97, 115, 109, 1, 0, 0, 0])),
    /缺少/,
  );
});
test('a built Node-API addon really runs and matches the independent numerical baseline', async (t) => {
  const filename = path.join(root, 'resources/hybrid/compute.node');
  let build: { platform?: string; arch?: string };
  try {
    build = JSON.parse(
      await readFile(path.join(root, 'resources/hybrid/compute-build.json'), 'utf8'),
    );
  } catch {
    t.skip(
      'Run npm run build:native to verify this platform-specific binary. WASM tests always run.',
    );
    return;
  }
  if (build.platform !== process.platform || build.arch !== process.arch) {
    t.skip('Native binary targets another platform/architecture.');
    return;
  }
  const require = createRequire(import.meta.url),
    addon = require(filename) as { summarize(values: unknown): Record<string, number> };
  for (const values of [
    [1, 2, 3, 4, 5],
    [-10.5, 2, 2.5, 6],
    [1e9, 1, -1e9],
    Array(100000).fill(0.25),
  ]) {
    const actual = addon.summarize(values),
      expected = summarizeJavaScript(values);
    assert.equal(actual.nodeApiVersion, 8);
    for (const [key, number] of Object.entries(expected))
      assert.equal(
        Math.abs(actual[key] - number) <= Math.max(1, Math.abs(number)) * 1e-12,
        true,
        key,
      );
  }
  for (const value of [[], [NaN], [Infinity], ['1'], Array(3), [1e9 + 1]])
    assert.throws(() => addon.summarize(value));
});
