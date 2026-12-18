import path from 'node:path';
import { randomUUID } from 'node:crypto';
import type { LabEvent, Workspace } from '../shared/contracts';
import type {
  BusinessAgentPlan,
  BusinessCalendarEvent,
  BusinessChatEvent,
  BusinessPeer,
  BusinessTerminalCommand,
} from '../shared/business-contracts';
import { validateExternalUrl } from './native-policy';

export const BUSINESS_LIMITS = Object.freeze({
  calendar: 200,
  bookmarks: 100,
  messages: 500,
  editorHistory: 20,
  editorText: 40000,
  messageText: 2000,
  calendarDescription: 4000,
  sheetRows: 5,
  sheetColumns: 6,
  sheetCell: 500,
  fileBytes: 10_000_000,
  terminalOutputBytes: 32 * 1024,
  terminalTimeoutMs: 3000,
  planLifetimeMs: 5 * 60 * 1000,
});

export class BusinessError extends Error {
  constructor(
    readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = 'BusinessError';
  }
}

export function businessRecord(
  input: unknown,
  fields: readonly string[],
  maximumBytes = 200_000,
): Record<string, unknown> {
  if (
    !input ||
    typeof input !== 'object' ||
    Array.isArray(input) ||
    ![Object.prototype, null].includes(Object.getPrototypeOf(input))
  )
    throw new BusinessError('INVALID_ARGUMENT', '业务参数必须是普通对象。');
  const source = input as Record<string, unknown>;
  if (Object.keys(source).some((key) => !fields.includes(key)))
    throw new BusinessError('INVALID_ARGUMENT', '业务参数包含未开放的字段。');
  if (Buffer.byteLength(JSON.stringify(source), 'utf8') > maximumBytes)
    throw new BusinessError('INPUT_LIMIT', '业务参数超过大小限制。');
  return source;
}

export function businessText(
  value: unknown,
  label: string,
  maximum: number,
  allowEmpty = false,
): string {
  if (
    typeof value !== 'string' ||
    value.length > maximum ||
    value.includes('\0') ||
    /[\u0001-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(value) ||
    (!allowEmpty && !value.trim())
  )
    throw new BusinessError('INVALID_ARGUMENT', `${label}必须是最多 ${maximum} 个字符的文本。`);
  return value;
}

export function businessId(value: unknown, label = 'ID'): string {
  if (typeof value !== 'string' || !/^[A-Za-z0-9_-]{1,120}$/.test(value))
    throw new BusinessError('INVALID_ARGUMENT', `${label}格式无效。`);
  return value;
}

export function businessPeer(value: unknown): BusinessPeer {
  if (value !== 'alice' && value !== 'bob')
    throw new BusinessError('INVALID_ARGUMENT', '本地聊天角色只能是 alice 或 bob。');
  return value;
}

export function businessRevision(value: unknown, optional = false): number | undefined {
  if (optional && value === undefined) return undefined;
  if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < 0)
    throw new BusinessError('INVALID_ARGUMENT', '版本号必须是非负安全整数。');
  return value;
}

export function assertExpectedRevision(expected: unknown, actual: number): void {
  const revision = businessRevision(expected, true);
  if (revision !== undefined && revision !== actual)
    throw new BusinessError('CONFLICT', '内容已在另一个窗口修改，请读取最新版本后再保存。');
}

/** Require a timezone and a real calendar date. Date.parse alone normalizes dates such as Feb 30. */
export function businessInstant(value: unknown, label: string): string {
  if (typeof value !== 'string')
    throw new BusinessError('INVALID_ARGUMENT', `${label}必须是带时区的 ISO 时间。`);
  const match = value.match(
    /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})(?:\.\d{1,3})?(Z|[+-]\d{2}:\d{2})$/,
  );
  const time = Date.parse(value);
  if (!match || !Number.isFinite(time))
    throw new BusinessError('INVALID_ARGUMENT', `${label}必须是带时区的 ISO 时间。`);
  const [, y, m, d, h, minute, second, zone] = match;
  const year = Number(y);
  const month = Number(m);
  const day = Number(d);
  const days = new Date(Date.UTC(year, month, 0)).getUTCDate();
  if (
    year < 1970 ||
    year > 9999 ||
    month < 1 ||
    month > 12 ||
    day < 1 ||
    day > days ||
    Number(h) > 23 ||
    Number(minute) > 59 ||
    Number(second) > 59 ||
    (zone !== 'Z' && (Number(zone.slice(1, 3)) > 23 || Number(zone.slice(4)) > 59))
  )
    throw new BusinessError('INVALID_ARGUMENT', `${label}包含无效日期或时间。`);
  const instant = new Date(time);
  if (instant.getUTCFullYear() < 1970 || instant.getUTCFullYear() > 9999)
    throw new BusinessError('INVALID_ARGUMENT', `${label}的 UTC 年份必须在 1970–9999 范围内。`);
  return instant.toISOString();
}

export function validateSheetCells(value: unknown): string[][] {
  if (
    !Array.isArray(value) ||
    value.length !== BUSINESS_LIMITS.sheetRows ||
    value.some((row) => !Array.isArray(row) || row.length !== BUSINESS_LIMITS.sheetColumns)
  )
    throw new BusinessError('INVALID_ARGUMENT', '学习表格必须是 5 行 × 6 列的字符串数组。');
  return value.map((row: unknown[]) =>
    row.map((cell) => businessText(cell, '单元格', BUSINESS_LIMITS.sheetCell, true)),
  );
}

export function businessBookmarkURL(value: unknown): string {
  const text = businessText(value, '书签地址', 2048);
  try {
    return validateExternalUrl(text).href;
  } catch {
    throw new BusinessError('URL_DENIED', '书签只允许教学白名单中的 HTTPS 地址。');
  }
}

export function validateCalendarInput(input: unknown): {
  id?: string;
  title: string;
  start: string;
  end: string;
  description: string;
  expectedRevision?: number;
} {
  const source = businessRecord(input, [
    'id',
    'title',
    'start',
    'end',
    'description',
    'expectedRevision',
  ]);
  const start = businessInstant(source.start, '开始时间');
  const end = businessInstant(source.end, '结束时间');
  if (Date.parse(end) <= Date.parse(start))
    throw new BusinessError('INVALID_ARGUMENT', '结束时间必须晚于开始时间。');
  return {
    ...(source.id === undefined ? {} : { id: businessId(source.id) }),
    title: businessText(source.title, '日程标题', 200),
    start,
    end,
    description: businessText(
      source.description ?? '',
      '日程描述',
      BUSINESS_LIMITS.calendarDescription,
      true,
    ),
    expectedRevision: businessRevision(source.expectedRevision, true),
  };
}

export function escapeICSText(value: string): string {
  return value
    .replace(/\\/g, '\\\\')
    .replace(/\r\n|\r|\n/g, '\\n')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,');
}

/** RFC 5545: 75 octets per physical line; continuation begins with a single space. */
export function foldICSLine(line: string): string {
  const lines: string[] = [];
  let current = '';
  let bytes = 0;
  for (const character of line) {
    const size = Buffer.byteLength(character, 'utf8');
    if (bytes + size > 75) {
      lines.push(current);
      current = ' ';
      bytes = 1;
    }
    current += character;
    bytes += size;
  }
  lines.push(current);
  return lines.join('\r\n');
}

const icsInstant = (value: string) =>
  businessInstant(value, '日程时间')
    .replace(/[-:]/g, '')
    .replace(/\.\d{3}Z$/, 'Z');

export function createCalendarICS(events: readonly BusinessCalendarEvent[]): string {
  if (events.length > BUSINESS_LIMITS.calendar)
    throw new BusinessError('RECORD_LIMIT', '最多导出 200 项日程。');
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Electron Lab//Business Calendar//ZH',
    'CALSCALE:GREGORIAN',
  ];
  for (const event of events) {
    // Revalidate before serialization, including imports or hand-edited storage.
    validateCalendarInput({
      title: event.title,
      start: event.start,
      end: event.end,
      description: event.description,
    });
    businessRevision(event.revision);
    if (event.uid !== `${businessId(event.id)}@electron-lab.local`)
      throw new BusinessError('INVALID_ARGUMENT', '日程 UID 格式无效。');
    lines.push(
      'BEGIN:VEVENT',
      `UID:${event.uid}`,
      `DTSTAMP:${icsInstant(event.updatedAt)}`,
      `DTSTART:${icsInstant(event.start)}`,
      `DTEND:${icsInstant(event.end)}`,
      `SEQUENCE:${event.revision}`,
      `SUMMARY:${escapeICSText(event.title)}`,
      `DESCRIPTION:${escapeICSText(event.description)}`,
      'END:VEVENT',
    );
  }
  lines.push('END:VCALENDAR');
  return lines.map(foldICSLine).join('\r\n') + '\r\n';
}

export const BUSINESS_TERMINAL_COMMANDS: BusinessTerminalCommand[] = [
  'help',
  'version',
  'date',
  'list-workspace',
];
export function businessTerminalCommand(value: unknown): BusinessTerminalCommand {
  if (
    typeof value !== 'string' ||
    !BUSINESS_TERMINAL_COMMANDS.includes(value as BusinessTerminalCommand)
  )
    throw new BusinessError(
      'UNSUPPORTED_COMMAND',
      '受限诊断终端仅支持 help、version、date、list-workspace，不支持任意命令或参数。',
    );
  return value as BusinessTerminalCommand;
}

export interface TerminalRecipe {
  executables: string[];
  args: string[];
}
/** The renderer selects a command name, never a binary, argv, directory or PowerShell source. */
export function fixedTerminalRecipe(
  command: 'date' | 'list-workspace',
  platform: NodeJS.Platform,
  dataDirectory: string,
  windowsDirectory = 'C:\\Windows',
): TerminalRecipe {
  businessTerminalCommand(command);
  if (command !== 'date' && command !== 'list-workspace')
    throw new BusinessError('INVALID_ARGUMENT', '此命令是内置只读诊断，不需要运行程序。');
  const nativePath = platform === 'win32' ? path.win32 : path;
  if (!nativePath.isAbsolute(dataDirectory) || dataDirectory.includes('\0'))
    throw new BusinessError('INVALID_ARGUMENT', '应用数据目录无效。');
  if (platform === 'win32') {
    if (!path.win32.isAbsolute(windowsDirectory) || windowsDirectory.includes('\0'))
      throw new BusinessError('INVALID_ARGUMENT', '系统目录无效。');
    // The data path is encoded as data, so even quotes, semicolons or dollar signs never become code.
    const encodedPath = Buffer.from(dataDirectory, 'utf16le').toString('base64');
    const script =
      command === 'date'
        ? "[Console]::WriteLine([DateTime]::UtcNow.ToString('o'))"
        : "$p=[Text.Encoding]::Unicode.GetString([Convert]::FromBase64String('" +
          encodedPath +
          "'));[IO.Directory]::EnumerateFileSystemEntries($p) | ForEach-Object { [Console]::WriteLine([IO.Path]::GetFileName($_)) }";
    return {
      executables: [
        path.win32.join(
          windowsDirectory,
          'System32',
          'WindowsPowerShell',
          'v1.0',
          'powershell.exe',
        ),
      ],
      args: [
        '-NoLogo',
        '-NoProfile',
        '-NonInteractive',
        '-EncodedCommand',
        Buffer.from(script, 'utf16le').toString('base64'),
      ],
    };
  }
  return command === 'date'
    ? { executables: ['/bin/date', '/usr/bin/date'], args: ['-u', '+%Y-%m-%dT%H:%M:%SZ'] }
    : { executables: ['/bin/ls', '/usr/bin/ls'], args: ['-1', '--', dataDirectory] };
}

export interface BusinessSender {
  id: number;
  isDestroyed(): boolean;
  send(channel: string, event: LabEvent): void;
  once(event: 'destroyed', listener: () => void): unknown;
  removeListener(event: 'destroyed', listener: () => void): unknown;
}

/** One identity per local window and one active window per identity. It never broadcasts chat bodies. */
export class LocalChatPeers {
  private peers = new Map<BusinessPeer, BusinessSender>();
  private owners = new Map<
    number,
    { peer: BusinessPeer; sender: BusinessSender; onDestroyed: () => void }
  >();

  bind(sender: BusinessSender, peer: BusinessPeer): void {
    businessPeer(peer);
    if (sender.isDestroyed()) throw new BusinessError('CANCELLED', '调用窗口已关闭。');
    const active = this.peers.get(peer);
    if (active && !active.isDestroyed() && active.id !== sender.id)
      throw new BusinessError('PEER_BUSY', '此角色已由另一个窗口加入，请选择另一个角色。');
    if (this.owners.get(sender.id)?.peer === peer) return;
    if (active?.isDestroyed()) this.unbind(active.id);
    this.unbind(sender.id);
    const onDestroyed = () => this.unbind(sender.id);
    this.peers.set(peer, sender);
    this.owners.set(sender.id, { peer, sender, onDestroyed });
    sender.once('destroyed', onDestroyed);
    this.publishPresence();
  }

  unbind(senderId: number): boolean {
    const binding = this.owners.get(senderId);
    if (!binding) return false;
    this.owners.delete(senderId);
    if (this.peers.get(binding.peer)?.id === senderId) this.peers.delete(binding.peer);
    binding.sender.removeListener('destroyed', binding.onDestroyed);
    this.publishPresence();
    return true;
  }

  peek(senderId: number): BusinessPeer | null {
    return this.owners.get(senderId)?.peer ?? null;
  }

  require(senderId: number): BusinessPeer {
    const peer = this.peek(senderId);
    if (!peer)
      throw new BusinessError('JOIN_REQUIRED', '此窗口必须先加入 alice 或 bob 本地聊天角色。');
    return peer;
  }

  online(): BusinessPeer[] {
    return (['alice', 'bob'] as const).filter((peer) => {
      const sender = this.peers.get(peer);
      return sender && !sender.isDestroyed();
    });
  }

  send(peer: BusinessPeer, data: BusinessChatEvent): boolean {
    const sender = this.peers.get(peer);
    if (!sender || sender.isDestroyed()) return false;
    try {
      sender.send('lab:event', {
        topic: 'business:chat',
        data,
        timestamp: new Date().toISOString(),
      });
      return true;
    } catch {
      // A window can close between isDestroyed and send. Durable messages remain queued until ACK.
      return false;
    }
  }

  private publishPresence(): void {
    const onlinePeers = this.online();
    for (const peer of onlinePeers) this.send(peer, { kind: 'presence', onlinePeers });
  }

  dispose(): void {
    for (const [id, binding] of this.owners) {
      binding.sender.removeListener('destroyed', binding.onDestroyed);
      this.owners.delete(id);
    }
    this.peers.clear();
  }
}

export interface OwnedBusinessPlan {
  ownerId: number;
  plan: BusinessAgentPlan;
  controller: AbortController;
  /** Once the workspace transaction starts committing, cancellation cannot claim rollback. */
  committing: boolean;
}

/** Fixed workflow plans, deliberately not LLM-generated tools or arbitrary instructions. */
export class LocalAgentPlans {
  private plans = new Map<string, OwnedBusinessPlan>();

  create(ownerId: number, workspace: Workspace, now = Date.now()): BusinessAgentPlan {
    for (const [id, item] of this.plans) {
      if (Date.parse(item.plan.expiresAt) <= now && item.plan.status !== 'running')
        this.plans.delete(id);
      else if (item.ownerId === ownerId && item.plan.status !== 'running') this.plans.delete(id);
    }
    if (
      this.plans.size >= 32 ||
      [...this.plans.values()].filter((item) => item.ownerId === ownerId).length >= 2
    )
      throw new BusinessError('BUSY', '请先完成或取消当前窗口的工作流。');
    const pending = workspace.tasks.filter((task) => !task.done);
    const summary = `当前工作区有 ${workspace.notes.length} 份笔记、${workspace.tasks.length} 项任务，其中 ${pending.length} 项未完成。`;
    const date = new Date(now).toISOString().slice(0, 10);
    const noteBody = [
      '# 受控本地学习工作流',
      '',
      summary,
      '',
      '## 待完成任务（最多 10 项）',
      ...pending.slice(0, 10).map((task) => `- ${task.title}`),
      '',
      '这份摘要来自主进程读取的本地快照，经用户确认后创建。它没有调用大模型或第三方服务。',
    ].join('\n');
    const plan: BusinessAgentPlan = {
      id: randomUUID(),
      steps: [
        {
          id: 'read',
          title: '读取本地工作区',
          detail: '只读取现有笔记数量和任务列表，生成固定快照。',
        },
        { id: 'summarize', title: '生成学习摘要', detail: summary },
        {
          id: 'create-note',
          title: '确认后创建笔记',
          detail: '仅执行已展示的笔记创建步骤，不接受自由工具或命令。',
        },
      ],
      summary,
      noteTitle: `学习工作流摘要 ${date}`,
      noteBody,
      expiresAt: new Date(now + BUSINESS_LIMITS.planLifetimeMs).toISOString(),
      status: 'planned',
    };
    this.plans.set(plan.id, {
      ownerId,
      plan,
      controller: new AbortController(),
      committing: false,
    });
    return structuredClone(plan);
  }

  owned(planId: unknown, ownerId: number): OwnedBusinessPlan {
    const id = businessId(planId, '计划 ID');
    const item = this.plans.get(id);
    if (!item || item.ownerId !== ownerId)
      throw new BusinessError('PLAN_DENIED', '计划不存在，或不属于此窗口。');
    return item;
  }

  start(planId: unknown, ownerId: number, approved: unknown, now = Date.now()): OwnedBusinessPlan {
    const item = this.owned(planId, ownerId);
    if (approved !== true)
      throw new BusinessError('APPROVAL_REQUIRED', '创建笔记前必须显式确认此计划。');
    if (Date.parse(item.plan.expiresAt) <= now)
      throw new BusinessError('PLAN_EXPIRED', '计划已过期，请重新生成。');
    if (item.plan.status !== 'planned')
      throw new BusinessError('PLAN_USED', '此计划已执行或取消，请生成新计划。');
    item.plan.status = 'running';
    return item;
  }

  cancel(planId: unknown, ownerId: number): BusinessAgentPlan {
    const item = this.owned(planId, ownerId);
    if (item.committing || item.plan.status === 'completed')
      throw new BusinessError('TOO_LATE', '笔记已经开始保存或已创建，取消不会删除已保存内容。');
    if (item.plan.status === 'failed') throw new BusinessError('PLAN_USED', '此计划已结束。');
    item.controller.abort();
    item.plan.status = 'cancelled';
    return structuredClone(item.plan);
  }

  cancelOwner(ownerId: number): void {
    for (const item of this.plans.values()) {
      if (item.ownerId !== ownerId || item.committing || item.plan.status === 'completed') continue;
      item.controller.abort();
      item.plan.status = 'cancelled';
    }
  }

  dispose(): void {
    for (const item of this.plans.values()) if (!item.committing) item.controller.abort();
    this.plans.clear();
  }
}
