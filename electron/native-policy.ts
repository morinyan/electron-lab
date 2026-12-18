/** Pure policy checks are separate from the Electron runtime and safe to test with Node. */
import { desktopResearchHosts } from '../shared/desktop-products';
const EXTERNAL_HOSTS = new Set([
  'www.electronjs.org',
  'electronjs.org',
  'www.electron.build',
  'electron.build',
  'github.com',
  'raw.githubusercontent.com',
  'developer.apple.com',
  'learn.microsoft.com',
  'nodejs.org',
  'www.sqlite.org',
  'sqlite.org',
  'docs.python.org',
  'ffmpeg.org',
  'docs.ollama.com',
  'developer.mozilla.org',
  'napi.rs',
  'go.dev',
  'onnxruntime.ai',
  'www.w3.org',
  'w3c.github.io',
  'www.rfc-editor.org',
  'datatracker.ietf.org',
  'webassembly.org',
  'emscripten.org',
  'www.chromium.org',
  'doc.rust-lang.org',
  'pkg.go.dev',
  'www.swift.org',
  'www.tensorflow.org',
  'js.tensorflow.org',
  'www.libreoffice.org',
  'code.visualstudio.com',
  'spec.matrix.org',
  'jitsi.github.io',
  'support.mozilla.org',
  'obsproject.com',
  'joplinapp.org',
  'docs.gimp.org',
  'docs.krita.org',
  'docs.videolan.me',
  'www.shotcut.org',
  'inkscape.org',
  'docs.blender.org',
  'docs.godotengine.org',
  'manual.calibre-ebook.com',
  'www.7-zip.org',
  'docs.syncthing.net',
  'rustdesk.com',
  'keepassxc.org',
  'dbeaver.com',
  'www.gnucash.org',
  'docs.qgis.org',
  'tesseract-ocr.github.io',
  'apps.ankiweb.net',
  'aria2.github.io',
  'argos-translate.readthedocs.io',
  'mozilla.github.io',
  'docs.clamav.net',
  ...desktopResearchHosts,
]);
const SHORTCUT_PATTERN =
  /^(?:(?:CommandOrControl|CmdOrCtrl|Command|Cmd|Control|Ctrl|Alt|Option|Shift|Super)[+]){1,4}(?:[A-Z0-9]|F(?:[1-9]|1[0-2])|Space)$/i;

export function validateExternalUrl(value: unknown, fallback = 'https://www.electronjs.org'): URL {
  if (value !== undefined && typeof value !== 'string') throw new Error('地址必须是字符串。');
  const url = new URL(value === undefined ? fallback : (value as string));
  if (
    url.protocol !== 'https:' ||
    !EXTERNAL_HOSTS.has(url.hostname) ||
    url.username ||
    url.password ||
    (url.port && url.port !== '443')
  )
    throw new Error('只允许打开教学白名单中的 HTTPS 地址。');
  return url;
}
export function isAllowedShortcut(value: unknown): value is string {
  return typeof value === 'string' && value.length <= 90 && SHORTCUT_PATTERN.test(value);
}
export function validateLabDeepLink(value: unknown): URL {
  if (value !== undefined && (typeof value !== 'string' || value.length > 300))
    throw new Error('深链必须是最多 300 个字符的字符串。');
  const raw = value === undefined ? 'electron-lab://lesson/ipc' : (value as string);
  if (!new RegExp('^electron-lab://lesson/[a-z0-9][a-z0-9-]{0,79}$').test(raw))
    throw new Error('深链只能包含一个有效的 lesson-id。');
  const url = new URL(raw);
  if (
    url.protocol !== 'electron-lab:' ||
    url.hostname !== 'lesson' ||
    !new RegExp('^/[a-z0-9-]{1,80}$').test(url.pathname) ||
    url.search ||
    url.hash ||
    url.username ||
    url.password ||
    url.port
  )
    throw new Error('深链格式为 electron-lab://lesson/<lesson-id>。');
  return url;
}
