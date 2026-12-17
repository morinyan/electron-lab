import { spawn } from 'node:child_process';
const raw = process.env.ELECTRON_LAB_UPDATE_URL;
let url;
try {
  url = new URL(raw || '');
} catch {
  throw new Error('正式构建请先设置 ELECTRON_LAB_UPDATE_URL 为真实 HTTPS 更新服务地址。');
}
if (
  url.protocol !== 'https:' ||
  url.username ||
  url.password ||
  /(^|[.])example[.]com$/.test(url.hostname)
)
  throw new Error('更新源需要不含凭据的真实 HTTPS 地址。');
const platform =
  process.argv[2] ||
  (process.platform === 'darwin' ? 'mac' : process.platform === 'win32' ? 'win' : 'linux');
if (!['mac', 'win', 'linux'].includes(platform))
  throw new Error('发布平台参数必须是 mac、win 或 linux。');
const child = spawn(
  'electron-builder',
  ['--config', 'electron-builder.release.yml', '--' + platform, '--publish', 'never'],
  { env: process.env, stdio: 'inherit', shell: process.platform === 'win32' },
);
child.on('error', (error) => {
  console.error(error.message);
  process.exitCode = 1;
});
child.on('exit', (code) => {
  process.exitCode = code ?? 1;
});
