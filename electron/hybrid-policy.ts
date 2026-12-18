import { constants, promises as fs } from 'node:fs';
import path from 'node:path';

export const HYBRID_LIMITS = {
  textBytes: 64 * 1024,
  promptBytes: 16 * 1024,
  indexBytes: 8 * 1024 * 1024,
  outputBytes: 256 * 1024,
  audioBytes: 256 * 1024,
  searchResults: 20,
  modelResults: 100,
} as const;

export class HybridError extends Error {
  constructor(
    readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = 'HybridError';
  }
}

export function assertHybridPayload(
  payload: Record<string, unknown>,
  allowed: readonly string[],
): void {
  if (Object.keys(payload).some((key) => !allowed.includes(key))) {
    throw new HybridError(
      'INVALID_ARGUMENT',
      '参数包含未开放字段；不能指定命令、脚本、路径或服务地址。',
    );
  }
}

export function boundedText(
  value: unknown,
  label: string,
  maximumBytes: number,
  allowEmpty = false,
): string {
  if (
    typeof value !== 'string' ||
    (!allowEmpty && !value.trim()) ||
    Buffer.byteLength(value, 'utf8') > maximumBytes
  ) {
    throw new HybridError(
      'INVALID_ARGUMENT',
      label + '必须是非空文本且不超过 ' + maximumBytes + ' 字节。',
    );
  }
  if (/[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/.test(value)) {
    throw new HybridError('INVALID_ARGUMENT', label + '包含不完整的 Unicode 字符。');
  }
  return value;
}

export function parseBoundedJSON(
  raw: string,
  maximumBytes = HYBRID_LIMITS.outputBytes,
): Record<string, unknown> {
  if (!raw || Buffer.byteLength(raw, 'utf8') > maximumBytes)
    throw new HybridError('OUTPUT_LIMIT', '运行结果为空或超过输出限制。');
  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch {
    throw new HybridError('INVALID_OUTPUT', '运行程序未返回有效 JSON。');
  }
  if (!value || typeof value !== 'object' || Array.isArray(value))
    throw new HybridError('INVALID_OUTPUT', '运行程序必须返回 JSON 对象。');
  return value as Record<string, unknown>;
}

const scriptNames = { sqlite: 'sqlite.cjs', python: 'python_worker.py' } as const;
export function resolveHybridResourceRoot(options: {
  packaged: boolean;
  appPath: string;
  resourcesPath: string;
}): string {
  return options.packaged
    ? path.join(options.resourcesPath, 'hybrid')
    : path.join(options.appPath, 'resources', 'hybrid');
}
export function resolveHybridScript(root: string, kind: keyof typeof scriptNames): string {
  if (!Object.prototype.hasOwnProperty.call(scriptNames, kind))
    throw new HybridError('INVALID_RESOURCE', '未开放此运行脚本。');
  return path.join(root, scriptNames[kind]);
}

export type ExecutableKind = 'python' | 'ffmpeg' | 'ffprobe';
export async function discoverExecutable(
  kind: ExecutableKind,
  options: { envPath?: string; platform?: string } = {},
): Promise<string | null> {
  if (!['python', 'ffmpeg', 'ffprobe'].includes(kind))
    throw new HybridError('INVALID_RUNTIME', '未开放此执行程序。');
  const platform = options.platform ?? process.platform;
  const rawPath = options.envPath ?? process.env.PATH ?? '';
  const names = kind === 'python' ? ['python3', 'python'] : [kind];
  const extension = platform === 'win32' ? '.exe' : '';
  const directories = [
    ...rawPath.split(path.delimiter),
    '/opt/homebrew/bin',
    '/usr/local/bin',
    '/usr/bin',
    '/bin',
  ].filter(path.isAbsolute);
  const candidates = [...new Set(directories)].slice(0, 80);
  for (const directory of candidates)
    for (const name of names) {
      const candidate = path.join(directory, name + extension);
      try {
        const resolved = await fs.realpath(candidate);
        if (kind === 'python' && platform === 'darwin' && resolved === '/usr/bin/python3') continue;
        if (!(await fs.stat(resolved)).isFile()) continue;
        await fs.access(resolved, platform === 'win32' ? constants.F_OK : constants.X_OK);
        return resolved;
      } catch {
        /* Continue checking known executable names; renderer paths are never accepted. */
      }
    }
  return null;
}

export function isLocalModelName(value: unknown): value is string {
  if (
    typeof value !== 'string' ||
    value.length > 160 ||
    !/^[A-Za-z0-9][A-Za-z0-9_.-]*(?:\/[A-Za-z0-9][A-Za-z0-9_.-]*)*(?::[A-Za-z0-9][A-Za-z0-9_.-]*)?$/.test(
      value,
    )
  )
    return false;
  return (
    !value.split(/[/:]/).some((part) => part === '.' || part === '..') &&
    !/(?:^|[:/._-])cloud(?:$|[:/._-])/i.test(value)
  );
}

export function checkedLocalModels(value: unknown): Array<{ name: string; size: number }> {
  if (!Array.isArray(value) || value.length > HYBRID_LIMITS.modelResults)
    throw new HybridError('INVALID_OUTPUT', '本地模型列表格式或数量超过限制。');
  const models: Array<{ name: string; size: number }> = [];
  const seen = new Set<string>();
  for (const item of value) {
    if (!item || typeof item !== 'object' || Array.isArray(item))
      throw new HybridError('INVALID_OUTPUT', '本地模型记录格式无效。');
    const record = item as Record<string, unknown>;
    if (record.remote_model || record.remote_host || !isLocalModelName(record.name)) continue;
    if (
      typeof record.size !== 'number' ||
      !Number.isFinite(record.size) ||
      record.size < 0 ||
      record.size > 1e14
    )
      throw new HybridError('INVALID_OUTPUT', '本地模型大小格式无效。');
    if (!seen.has(record.name)) {
      seen.add(record.name);
      models.push({ name: record.name, size: record.size });
    }
  }
  return models;
}

export function requireCheckedModel(value: unknown, names: ReadonlySet<string>): string {
  if (!isLocalModelName(value) || !names.has(value))
    throw new HybridError('MODEL_NOT_CHECKED', '请先检测本地模型，再选择检测列表中的模型。');
  return value;
}

export function ownedJobIds(
  jobs: ReadonlyArray<{ id: string; ownerId: number }>,
  ownerId: number,
  selected?: unknown,
): string[] {
  if (
    selected !== undefined &&
    (typeof selected !== 'string' ||
      !/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/.test(selected))
  )
    throw new HybridError('INVALID_ARGUMENT', '任务 ID 格式无效。');
  return jobs
    .filter((job) => job.ownerId === ownerId && (selected === undefined || selected === job.id))
    .map((job) => job.id);
}
