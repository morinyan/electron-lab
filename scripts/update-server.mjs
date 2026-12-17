import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createReadStream } from 'node:fs';
import { mkdir, realpath, readdir, stat } from 'node:fs/promises';

const releaseDirectory = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../release');
const types = new Map([
  ['.yml', 'application/yaml'],
  ['.yaml', 'application/yaml'],
  ['.zip', 'application/zip'],
  ['.dmg', 'application/octet-stream'],
  ['.exe', 'application/octet-stream'],
  ['.msi', 'application/octet-stream'],
  ['.blockmap', 'application/octet-stream'],
  ['.nupkg', 'application/octet-stream'],
  ['.appimage', 'application/octet-stream'],
  ['.deb', 'application/octet-stream'],
  ['.rpm', 'application/octet-stream'],
]);

/** Local development server: serves release artifacts, never workspace source or user data. */
export async function createUpdateServer({ directory = releaseDirectory } = {}) {
  await mkdir(directory, { recursive: true });
  const root = await realpath(directory);
  const withinRoot = (value) => value.startsWith(root + path.sep);
  return http.createServer(async (request, response) => {
    const send = (status, message, headers = {}) => {
      const body = Buffer.from(message);
      response.writeHead(status, {
        'Content-Type': 'text/plain; charset=utf-8',
        'Content-Length': body.length,
        'X-Content-Type-Options': 'nosniff',
        'Cache-Control': 'no-store',
        ...headers,
      });
      response.end(request.method === 'HEAD' ? undefined : body);
    };
    try {
      if (!['GET', 'HEAD'].includes(request.method)) {
        send(405, 'Only GET and HEAD are allowed.', { Allow: 'GET, HEAD' });
        return;
      }
      const url = new URL(request.url ?? '/', 'http://127.0.0.1');
      let pathname;
      try {
        pathname = decodeURIComponent(url.pathname);
      } catch {
        send(400, 'Malformed URL encoding.');
        return;
      }
      if (pathname.includes(String.fromCharCode(0)) || pathname.includes('\\')) {
        send(400, 'Invalid artifact path.');
        return;
      }
      if (pathname === '/health') {
        send(200, 'Electron Lab update server is ready.');
        return;
      }
      if (pathname === '/') {
        const entries = await readdir(root, { withFileTypes: true });
        const names = entries
          .filter((entry) => entry.isFile() && types.has(path.extname(entry.name).toLowerCase()))
          .map((entry) => entry.name);
        send(
          200,
          [
            'Electron Lab local update server',
            'Only release artifacts are exposed.',
            '',
            ...names,
          ].join(String.fromCharCode(10)),
        );
        return;
      }
      const candidate = path.resolve(root, '.' + pathname);
      if (!withinRoot(candidate) || !types.has(path.extname(candidate).toLowerCase())) {
        send(403, 'Only release artifacts are allowed.');
        return;
      }
      let file;
      try {
        file = await realpath(candidate);
      } catch {
        send(404, 'Artifact not found.');
        return;
      }
      if (!withinRoot(file) || !types.has(path.extname(file).toLowerCase())) {
        send(403, 'Artifact is outside release directory or has unsupported type.');
        return;
      }
      const info = await stat(file);
      if (!info.isFile()) {
        send(403, 'Directories cannot be downloaded.');
        return;
      }
      let start = 0;
      let end = Math.max(0, info.size - 1);
      let status = 200;
      const range = request.headers.range;
      if (range) {
        const match = /^bytes=(\d*)-(\d*)$/.exec(range);
        if (!match || (!match[1] && !match[2]) || info.size === 0) {
          send(416, 'Unsupported byte range.', { 'Content-Range': 'bytes */' + info.size });
          return;
        }
        if (!match[1]) {
          const suffix = Number(match[2]);
          if (!Number.isSafeInteger(suffix) || suffix < 1) {
            send(416, 'Invalid suffix range.');
            return;
          }
          start = Math.max(0, info.size - suffix);
        } else {
          start = Number(match[1]);
          if (match[2]) end = Math.min(end, Number(match[2]));
        }
        if (
          !Number.isSafeInteger(start) ||
          !Number.isSafeInteger(end) ||
          start < 0 ||
          start > end ||
          start >= info.size
        ) {
          send(416, 'Range is not satisfiable.', { 'Content-Range': 'bytes */' + info.size });
          return;
        }
        status = 206;
      }
      const headers = {
        'Content-Type': types.get(path.extname(file).toLowerCase()),
        'Content-Length': info.size === 0 ? 0 : end - start + 1,
        'Accept-Ranges': 'bytes',
        'X-Content-Type-Options': 'nosniff',
        'Cache-Control': ['.yml', '.yaml'].includes(path.extname(file))
          ? 'no-store'
          : 'public, max-age=3600',
      };
      if (status === 206) headers['Content-Range'] = 'bytes ' + start + '-' + end + '/' + info.size;
      response.writeHead(status, headers);
      if (request.method === 'HEAD' || info.size === 0) {
        response.end();
        return;
      }
      const stream = createReadStream(file, { start, end });
      stream.on('error', () => response.destroy());
      response.on('close', () => stream.destroy());
      stream.pipe(response);
    } catch {
      if (!response.headersSent) send(500, 'Unable to read release artifact.');
      else response.destroy();
    }
  });
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const port = Number(process.env.ELECTRON_LAB_UPDATE_PORT ?? 8848);
  if (!Number.isSafeInteger(port) || port < 1 || port > 65535)
    throw new Error('Invalid ELECTRON_LAB_UPDATE_PORT');
  const server = await createUpdateServer();
  server.listen(port, '127.0.0.1', () => {
    console.log('Electron Lab update server: http://127.0.0.1:' + port);
    console.log('Release artifacts: ' + releaseDirectory);
  });
  server.on('error', (error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
  for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => server.close());
}
