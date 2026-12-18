import wabtFactory from 'wabt';
import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const source = path.join(root, 'resources/hybrid/compute.wat');
const target = path.join(root, 'resources/hybrid/compute.wasm');
const wabt = await wabtFactory();
const module = wabt.parseWat('compute.wat', await readFile(source, 'utf8'));
try {
  module.resolveNames();
  module.validate();
  const { buffer } = module.toBinary({ canonicalize_lebs: true, write_debug_names: false });
  if (!WebAssembly.validate(buffer))
    throw new Error('Compiled WASM failed WebAssembly validation.');
  await writeFile(target, buffer);
  console.log(
    'Built real WASM: ' +
      buffer.length +
      ' bytes, SHA256 ' +
      createHash('sha256').update(buffer).digest('hex'),
  );
} finally {
  module.destroy();
}
