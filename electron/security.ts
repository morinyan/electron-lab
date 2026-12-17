import path from 'node:path';
import type { IpcMainInvokeEvent } from 'electron';

export function isAllowedUpdateFeed(raw: string): boolean {
  if (!raw) return true;
  try {
    const url = new URL(raw);
    if (url.username || url.password || url.hash) return false;
    return (
      url.protocol === 'https:' ||
      (url.protocol === 'http:' && ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname))
    );
  } catch {
    return false;
  }
}
export function isTrustedAppURL(raw: string, devURL?: string): boolean {
  try {
    const url = new URL(raw);
    if (url.username || url.password) return false;
    if (devURL)
      return url.origin === new URL(devURL).origin && ['/', '/index.html'].includes(url.pathname);
    return (
      url.protocol === 'lab:' &&
      url.hostname === 'app' &&
      !url.port &&
      url.pathname === '/index.html'
    );
  } catch {
    return false;
  }
}
export function assertTrustedSender(
  event: IpcMainInvokeEvent,
  knownContents: Set<number>,
  devURL?: string,
): void {
  if (
    event.sender.isDestroyed() ||
    !knownContents.has(event.sender.id) ||
    event.senderFrame !== event.sender.mainFrame ||
    !isTrustedAppURL(event.senderFrame?.url ?? '', devURL)
  ) {
    throw new Error('此请求来自未授权的页面或子框架，IPC 已拒绝。');
  }
}
export function assertRecord(
  input: unknown,
  maximumBytes = 1_500_000,
): asserts input is Record<string, unknown> {
  if (!input || typeof input !== 'object' || Array.isArray(input))
    throw new Error('参数必须是普通对象。');
  const serialized = JSON.stringify(input);
  if (Buffer.byteLength(serialized, 'utf8') > maximumBytes)
    throw new Error(
      `IPC 参数超过 ${Math.round((maximumBytes / 1_000_000) * 10) / 10} MB 限制，请缩小数据。`,
    );
  if (Object.keys(input).some((key) => ['__proto__', 'constructor', 'prototype'].includes(key)))
    throw new Error('参数包含不安全的字段。');
}
export function textValue(value: unknown, fallback = '', max = 10000): string {
  if (value === undefined || value === null) return fallback;
  if (typeof value !== 'string' || value.length > max)
    throw new Error(`文本参数必须是字符串且不超过 ${max} 字符。`);
  return value;
}
export function safeProtocolResource(root: string, raw: string): string | null {
  try {
    const url = new URL(raw);
    if (url.protocol !== 'lab:' || url.host !== 'app' || url.username || url.password) return null;
    const requested = decodeURIComponent(url.pathname);
    if (requested.includes('\0') || requested.includes('\\')) return null;
    const file = path.resolve(root, '.' + (requested === '/' ? '/index.html' : requested));
    return file.startsWith(path.resolve(root) + path.sep) ? file : null;
  } catch {
    return null;
  }
}
export function parseDeepLink(raw: string): { lesson: string; url: string } | null {
  try {
    if (!/^electron-lab:\/\/lesson\/[a-z0-9][a-z0-9-]{0,79}$/.test(raw)) return null;
    const url = new URL(raw);
    if (
      url.protocol !== 'electron-lab:' ||
      url.host !== 'lesson' ||
      url.username ||
      url.password ||
      url.search ||
      url.hash
    )
      return null;
    const lesson = decodeURIComponent(url.pathname.slice(1));
    if (!/^[a-z0-9][a-z0-9-]{0,79}$/.test(lesson)) return null;
    return { lesson, url: url.toString() };
  } catch {
    return null;
  }
}
