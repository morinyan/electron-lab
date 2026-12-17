import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { mkdir, writeFile } from 'node:fs/promises';
import { deflateSync } from 'node:zlib';

const directory = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../build');
const crcTable = Array.from({ length: 256 }, (_, index) => {
  let crc = index;
  for (let bit = 0; bit < 8; bit++) crc = crc & 1 ? 0xedb88320 ^ (crc >>> 1) : crc >>> 1;
  return crc >>> 0;
});
function crc32(buffer) {
  let crc = 0xffffffff;
  for (const value of buffer) crc = crcTable[(crc ^ value) & 255] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}
function chunk(type, data) {
  const name = Buffer.from(type);
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([name, data])));
  return Buffer.concat([length, name, data, crc]);
}
function png(size, pixels) {
  const header = Buffer.alloc(13);
  header.writeUInt32BE(size, 0);
  header.writeUInt32BE(size, 4);
  header[8] = 8;
  header[9] = 6;
  const scanlines = Buffer.alloc((size * 4 + 1) * size);
  for (let y = 0; y < size; y++)
    pixels.copy(scanlines, y * (size * 4 + 1) + 1, y * size * 4, (y + 1) * size * 4);
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', header),
    chunk('IDAT', deflateSync(scanlines)),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}
function paint(size, tray = false) {
  const pixels = Buffer.alloc(size * size * 4);
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const nx = ((x + 0.5) / size) * 2 - 1;
      const ny = ((y + 0.5) / size) * 2 - 1;
      const index = (y * size + x) * 4;
      const rx = Math.max(Math.abs(nx) - 0.65, 0);
      const ry = Math.max(Math.abs(ny) - 0.65, 0);
      if (!tray && Math.sqrt(rx * rx + ry * ry) > 0.25) continue;
      let orbit = Math.sqrt(nx * nx + ny * ny) < 0.065;
      for (const angle of [0, Math.PI / 3, (Math.PI * 2) / 3]) {
        const ox = nx * Math.cos(angle) + ny * Math.sin(angle);
        const oy = -nx * Math.sin(angle) + ny * Math.cos(angle);
        const distance = Math.sqrt((ox / 0.6) ** 2 + (oy / 0.22) ** 2);
        if (Math.abs(distance - 1) < (tray ? 0.085 : 0.035)) orbit = true;
      }
      if (tray) {
        if (orbit) pixels[index + 3] = 255;
        continue;
      }
      const gradient = (nx + ny + 2) / 4;
      pixels[index] = orbit ? 248 : Math.round(90 + 37 * gradient);
      pixels[index + 1] = orbit ? 249 : Math.round(85 - 28 * gradient);
      pixels[index + 2] = orbit ? 255 : Math.round(237 + 12 * gradient);
      pixels[index + 3] = 255;
    }
  return pixels;
}
await mkdir(directory, { recursive: true });
await writeFile(path.join(directory, 'icon.png'), png(1024, paint(1024)));
const icnsEntries = [
  [16, 'icp4'],
  [32, 'icp5'],
  [64, 'icp6'],
  [128, 'ic07'],
  [256, 'ic08'],
  [512, 'ic09'],
  [1024, 'ic10'],
].map(([size, type]) => {
  const image = png(size, paint(size));
  const header = Buffer.alloc(8);
  header.write(type, 0, 4, 'ascii');
  header.writeUInt32BE(image.length + 8, 4);
  return Buffer.concat([header, image]);
});
const icnsHeader = Buffer.alloc(8);
icnsHeader.write('icns', 0, 4, 'ascii');
icnsHeader.writeUInt32BE(8 + icnsEntries.reduce((total, entry) => total + entry.length, 0), 4);
await writeFile(path.join(directory, 'icon.icns'), Buffer.concat([icnsHeader, ...icnsEntries]));
const windowsPng = png(256, paint(256));
const icoHeader = Buffer.alloc(22);
icoHeader.writeUInt16LE(1, 2);
icoHeader.writeUInt16LE(1, 4);
icoHeader.writeUInt16LE(1, 10);
icoHeader.writeUInt16LE(32, 12);
icoHeader.writeUInt32LE(windowsPng.length, 14);
icoHeader.writeUInt32LE(22, 18);
await writeFile(path.join(directory, 'icon.ico'), Buffer.concat([icoHeader, windowsPng]));
await writeFile(path.join(directory, 'trayTemplate.png'), png(32, paint(32, true)));
console.log(
  'Generated build/icon.png (1024), icon.icns (16-1024), icon.ico (256), trayTemplate.png (32).',
);
