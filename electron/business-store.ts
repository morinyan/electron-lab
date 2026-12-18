import { promises as fs } from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import type {
  BusinessBookmark,
  BusinessCalendarEvent,
  BusinessData,
  BusinessEditor,
  BusinessEditorVersion,
  BusinessMessage,
  BusinessMessageStatus,
  BusinessPeer,
  BusinessSheet,
} from '../shared/business-contracts';
import { businessSheetSample } from '../shared/business-seeds';
import {
  assertExpectedRevision,
  BUSINESS_LIMITS,
  businessBookmarkURL,
  BusinessError,
  businessId,
  businessInstant,
  businessPeer,
  businessRecord,
  businessRevision,
  businessText,
  validateCalendarInput,
  validateSheetCells,
} from './business-policy';

export function defaultBusinessData(now = new Date().toISOString()): BusinessData {
  const tomorrow = new Date(now);
  tomorrow.setUTCDate(tomorrow.getUTCDate() + 1);
  tomorrow.setUTCHours(1, 0, 0, 0);
  const start = tomorrow.toISOString();
  const end = new Date(tomorrow.getTime() + 30 * 60 * 1000).toISOString();
  const editor: BusinessEditorVersion = {
    id: 'editor-welcome',
    title: '业务实验学习记录',
    text: '# Electron 业务实验\n\n从表格、日历、聊天和编辑器开始，观察同一套主进程能力如何支撑不同产品场景。\n\n## 编辑器实验\n修改这份文本并点击保存，查看真实持久化的历史版本。',
    revision: 0,
    updatedAt: now,
  };
  return {
    schemaVersion: 1,
    revision: 0,
    updatedAt: now,
    sheet: {
      cells: structuredClone(businessSheetSample),
      revision: 0,
      updatedAt: now,
    },
    editor: {
      title: editor.title,
      text: editor.text,
      revision: 0,
      updatedAt: now,
      history: [editor],
    },
    bookmarks: [
      {
        id: 'electron-docs',
        title: 'Electron 官方文档',
        url: 'https://www.electronjs.org/docs/latest/',
        updatedAt: now,
      },
      {
        id: 'mdn-docs',
        title: 'MDN Web 技术',
        url: 'https://developer.mozilla.org/zh-CN/',
        updatedAt: now,
      },
    ],
    calendar: [
      {
        id: 'calendar-welcome',
        uid: 'calendar-welcome@electron-lab.local',
        title: '体验日历与 ICS 导出',
        start,
        end,
        description: '这是可编辑的种子日程。提醒只有在本次运行中点击开启后才会调度。',
        revision: 0,
        updatedAt: now,
      },
    ],
    messages: [],
    nextMessageSequence: 1,
  };
}

const revisionValue = (value: unknown): number => businessRevision(value)!;
const boundedList = (value: unknown, maximum: number, label: string): unknown[] => {
  if (!Array.isArray(value) || value.length > maximum)
    throw new BusinessError('RECORD_LIMIT', `${label}最多保存 ${maximum} 项。`);
  return value;
};
const unique = (values: string[], label: string) => {
  if (new Set(values).size !== values.length)
    throw new BusinessError('INVALID_ARGUMENT', `${label}存在重复 ID。`);
};

function validatedEditor(
  input: unknown,
  withHistory: boolean,
): BusinessEditor & { history?: BusinessEditorVersion[] } {
  const source = businessRecord(
    input,
    ['title', 'text', 'revision', 'updatedAt', ...(withHistory ? ['history'] : ['id'])],
    BUSINESS_LIMITS.fileBytes,
  );
  const editor: BusinessEditor & { history?: BusinessEditorVersion[] } = {
    title: businessText(source.title, '文档标题', 200),
    text: businessText(source.text, '文档内容', BUSINESS_LIMITS.editorText, true),
    revision: revisionValue(source.revision),
    updatedAt: businessInstant(source.updatedAt, '保存时间'),
  };
  if (withHistory) {
    const history = boundedList(source.history, BUSINESS_LIMITS.editorHistory, '文档历史').map(
      (value): BusinessEditorVersion => {
        const version = businessRecord(
          value,
          ['id', 'title', 'text', 'revision', 'updatedAt'],
          BUSINESS_LIMITS.fileBytes,
        );
        const checked = validatedEditor(version, false);
        return {
          id: businessId(version.id, '历史版本 ID'),
          title: checked.title,
          text: checked.text,
          revision: checked.revision,
          updatedAt: checked.updatedAt,
        };
      },
    );
    unique(
      history.map((version) => version.id),
      '文档历史',
    );
    if (
      history.length === 0 ||
      history.some((version, i) => i > 0 && version.revision >= history[i - 1].revision)
    )
      throw new BusinessError('INVALID_ARGUMENT', '文档历史版本必须按新到旧排列。');
    const newest = history[0];
    if (
      newest.revision !== editor.revision ||
      newest.title !== editor.title ||
      newest.text !== editor.text ||
      newest.updatedAt !== editor.updatedAt
    )
      throw new BusinessError('INVALID_ARGUMENT', '文档与最新历史版本不一致。');
    editor.history = history;
  }
  return editor;
}

/** Validate the complete persisted schema, not just a caller-selected property. */
export function validateBusinessData(input: unknown): BusinessData {
  const source = businessRecord(
    input,
    [
      'schemaVersion',
      'revision',
      'updatedAt',
      'sheet',
      'editor',
      'bookmarks',
      'calendar',
      'messages',
      'nextMessageSequence',
    ],
    BUSINESS_LIMITS.fileBytes,
  );
  if (source.schemaVersion !== 1)
    throw new BusinessError('SCHEMA_UNSUPPORTED', '业务数据仅支持 schemaVersion 1。');
  const sheet = businessRecord(source.sheet, ['cells', 'revision', 'updatedAt']);
  const bookmarks = boundedList(source.bookmarks, BUSINESS_LIMITS.bookmarks, '书签').map(
    (value): BusinessBookmark => {
      const item = businessRecord(value, ['id', 'title', 'url', 'updatedAt']);
      return {
        id: businessId(item.id),
        title: businessText(item.title, '书签标题', 200),
        url: businessBookmarkURL(item.url),
        updatedAt: businessInstant(item.updatedAt, '书签时间'),
      };
    },
  );
  const calendar = boundedList(source.calendar, BUSINESS_LIMITS.calendar, '日程').map(
    (value): BusinessCalendarEvent => {
      const item = businessRecord(value, [
        'id',
        'uid',
        'title',
        'start',
        'end',
        'description',
        'revision',
        'updatedAt',
      ]);
      const id = businessId(item.id);
      const checked = validateCalendarInput({
        title: item.title,
        start: item.start,
        end: item.end,
        description: item.description,
      });
      if (item.uid !== `${id}@electron-lab.local`)
        throw new BusinessError('INVALID_ARGUMENT', '日程 UID 必须对应服务端 ID。');
      return {
        id,
        uid: item.uid,
        title: checked.title,
        start: checked.start,
        end: checked.end,
        description: checked.description,
        revision: revisionValue(item.revision),
        updatedAt: businessInstant(item.updatedAt, '日程保存时间'),
      };
    },
  );
  const messages = boundedList(source.messages, BUSINESS_LIMITS.messages, '本地聊天消息').map(
    (value): BusinessMessage => {
      const item = businessRecord(value, [
        'id',
        'clientId',
        'sequence',
        'from',
        'to',
        'text',
        'sentAt',
        'status',
        'deliveredAt',
        'readAt',
      ]);
      const from = businessPeer(item.from);
      const to = businessPeer(item.to);
      const sequence = revisionValue(item.sequence);
      const sentAt = businessInstant(item.sentAt, '发送时间');
      if (
        sequence < 1 ||
        from === to ||
        !['queued', 'delivered', 'read'].includes(String(item.status))
      )
        throw new BusinessError('INVALID_ARGUMENT', '聊天顺序、角色或状态无效。');
      const status = item.status as BusinessMessageStatus;
      const deliveredAt =
        item.deliveredAt === undefined ? undefined : businessInstant(item.deliveredAt, '送达时间');
      const readAt =
        item.readAt === undefined ? undefined : businessInstant(item.readAt, '已读时间');
      if (
        (status === 'queued' && (deliveredAt !== undefined || readAt !== undefined)) ||
        (status === 'delivered' && (!deliveredAt || readAt !== undefined)) ||
        (status === 'read' && (!deliveredAt || !readAt)) ||
        (deliveredAt && Date.parse(deliveredAt) < Date.parse(sentAt)) ||
        (readAt && Date.parse(readAt) < Date.parse(deliveredAt!))
      )
        throw new BusinessError(
          'INVALID_ARGUMENT',
          '消息回执必须保持 queued → delivered → read 的顺序。',
        );
      return {
        id: businessId(item.id),
        clientId: businessId(item.clientId, '客户端消息 ID'),
        sequence,
        from,
        to,
        text: businessText(item.text, '消息', BUSINESS_LIMITS.messageText),
        sentAt,
        status,
        ...(deliveredAt ? { deliveredAt } : {}),
        ...(readAt ? { readAt } : {}),
      };
    },
  );
  unique(
    bookmarks.map((item) => item.id),
    '书签',
  );
  unique(
    calendar.map((item) => item.id),
    '日程',
  );
  unique(
    messages.map((item) => item.id),
    '聊天',
  );
  unique(
    messages.map((item) => `${item.from}:${item.clientId}`),
    '客户端消息',
  );
  if (
    messages.some((message, index) => index > 0 && message.sequence <= messages[index - 1].sequence)
  )
    throw new BusinessError('INVALID_ARGUMENT', '聊天消息顺序必须递增。');
  const nextMessageSequence = revisionValue(source.nextMessageSequence);
  if (nextMessageSequence < 1 || nextMessageSequence <= (messages.at(-1)?.sequence ?? 0))
    throw new BusinessError('INVALID_ARGUMENT', '下一个消息序号无效。');
  const editor = validatedEditor(source.editor, true);
  return {
    schemaVersion: 1,
    revision: revisionValue(source.revision),
    updatedAt: businessInstant(source.updatedAt, '业务数据时间'),
    sheet: {
      cells: validateSheetCells(sheet.cells),
      revision: revisionValue(sheet.revision),
      updatedAt: businessInstant(sheet.updatedAt, '表格保存时间'),
    },
    editor: { ...editor, history: editor.history! },
    bookmarks,
    calendar,
    messages,
    nextMessageSequence,
  };
}

export class BusinessStore {
  private data = defaultBusinessData();
  private tail: Promise<unknown> = Promise.resolve();
  private initialization: Promise<void> | undefined;
  private initialized = false;
  readonly filename: string;
  recovery: { recovered: boolean; backupPath?: string } = { recovered: false };

  constructor(readonly directory: string) {
    this.filename = path.join(directory, 'business.json');
  }

  initialize(): Promise<void> {
    return (this.initialization ??= this.load());
  }

  private async load(): Promise<void> {
    await fs.mkdir(this.directory, { recursive: true });
    let raw: string;
    try {
      const stat = await fs.stat(this.filename);
      if (!stat.isFile()) throw new BusinessError('FILE_INVALID', '业务数据路径不是普通文件。');
      if (stat.size > BUSINESS_LIMITS.fileBytes)
        throw new BusinessError('FILE_LIMIT', '业务数据超过 10 MB。');
      raw = await fs.readFile(this.filename, 'utf8');
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
        await this.write(this.data);
        this.initialized = true;
        return;
      }
      // An oversized file is a recoverable data error. Permission/IO errors must not overwrite it.
      if (!(error instanceof BusinessError) || error.code !== 'FILE_LIMIT') throw error;
      await this.preserveCorrupt();
      await this.write(this.data);
      this.initialized = true;
      return;
    }
    try {
      this.data = validateBusinessData(JSON.parse(raw));
    } catch {
      await this.preserveCorrupt();
      await this.write(this.data);
    }
    this.initialized = true;
  }

  private async preserveCorrupt(): Promise<void> {
    const backupPath = `${this.filename}.corrupt-${Date.now()}-${randomUUID()}`;
    // If preservation fails, startup fails too: never silently replace the user's damaged original.
    await fs.rename(this.filename, backupPath);
    this.recovery = { recovered: true, backupPath };
  }

  get(): BusinessData {
    if (!this.initialized) throw new BusinessError('NOT_READY', '业务数据尚未初始化。');
    return structuredClone(this.data);
  }

  getMessages(peer: BusinessPeer): BusinessMessage[] {
    businessPeer(peer);
    return this.get().messages.filter((message) => message.from === peer || message.to === peer);
  }

  async saveSheet(input: unknown): Promise<BusinessSheet> {
    const source = businessRecord(input, ['cells', 'expectedRevision']);
    const cells = validateSheetCells(source.cells);
    return this.transact((latest, now) => {
      assertExpectedRevision(source.expectedRevision, latest.sheet.revision);
      if (JSON.stringify(cells) === JSON.stringify(latest.sheet.cells))
        return { result: latest.sheet };
      const sheet = { cells, revision: latest.sheet.revision + 1, updatedAt: now };
      return { next: { ...latest, sheet }, result: sheet };
    });
  }

  async saveEditor(input: unknown): Promise<BusinessEditor> {
    const source = businessRecord(input, ['title', 'text', 'expectedRevision']);
    const title = businessText(source.title, '文档标题', 200);
    const text = businessText(source.text, '文档内容', BUSINESS_LIMITS.editorText, true);
    return this.transact((latest, now) => {
      assertExpectedRevision(source.expectedRevision, latest.editor.revision);
      const { history: previousHistory, ...previous } = latest.editor;
      if (title === previous.title && text === previous.text) return { result: previous };
      const editor = { title, text, revision: previous.revision + 1, updatedAt: now };
      const history = [{ id: randomUUID(), ...editor }, ...previousHistory].slice(
        0,
        BUSINESS_LIMITS.editorHistory,
      );
      return { next: { ...latest, editor: { ...editor, history } }, result: editor };
    });
  }

  async saveBookmark(input: unknown): Promise<BusinessBookmark> {
    const source = businessRecord(input, ['id', 'title', 'url']);
    const id = source.id === undefined ? undefined : businessId(source.id);
    const title = businessText(source.title, '书签标题', 200);
    const url = businessBookmarkURL(source.url);
    return this.transact((latest, now) => {
      if (id && !latest.bookmarks.some((item) => item.id === id))
        throw new BusinessError('NOT_FOUND', '书签已删除或不存在。');
      if (!id && latest.bookmarks.length >= BUSINESS_LIMITS.bookmarks)
        throw new BusinessError('RECORD_LIMIT', '最多保存 100 条书签。');
      const bookmark = { id: id ?? randomUUID(), title, url, updatedAt: now };
      const bookmarks = id
        ? latest.bookmarks.map((item) => (item.id === id ? bookmark : item))
        : [bookmark, ...latest.bookmarks];
      return { next: { ...latest, bookmarks }, result: bookmark };
    });
  }

  async removeBookmark(idValue: unknown): Promise<{ removed: boolean }> {
    const id = businessId(idValue);
    return this.transact((latest) => {
      const bookmarks = latest.bookmarks.filter((item) => item.id !== id);
      const removed = bookmarks.length !== latest.bookmarks.length;
      return { ...(removed ? { next: { ...latest, bookmarks } } : {}), result: { removed } };
    });
  }

  async saveCalendar(input: unknown): Promise<BusinessCalendarEvent> {
    const source = validateCalendarInput(input);
    return this.transact((latest, now) => {
      const existing = source.id
        ? latest.calendar.find((item) => item.id === source.id)
        : undefined;
      if (source.id && !existing) throw new BusinessError('NOT_FOUND', '日程已删除或不存在。');
      if (existing) assertExpectedRevision(source.expectedRevision, existing.revision);
      else {
        assertExpectedRevision(source.expectedRevision, 0);
        if (latest.calendar.length >= BUSINESS_LIMITS.calendar)
          throw new BusinessError('RECORD_LIMIT', '最多保存 200 项日程。');
      }
      const id = existing?.id ?? randomUUID();
      const event: BusinessCalendarEvent = {
        id,
        uid: `${id}@electron-lab.local`,
        title: source.title,
        start: source.start,
        end: source.end,
        description: source.description,
        revision: existing ? existing.revision + 1 : 0,
        updatedAt: now,
      };
      const calendar = (
        existing
          ? latest.calendar.map((item) => (item.id === id ? event : item))
          : [...latest.calendar, event]
      ).sort((a, b) => a.start.localeCompare(b.start));
      return { next: { ...latest, calendar }, result: event };
    });
  }

  async removeCalendar(idValue: unknown): Promise<{ removed: boolean }> {
    const id = businessId(idValue);
    return this.transact((latest) => {
      const calendar = latest.calendar.filter((item) => item.id !== id);
      const removed = calendar.length !== latest.calendar.length;
      return { ...(removed ? { next: { ...latest, calendar } } : {}), result: { removed } };
    });
  }

  async sendMessage(fromValue: unknown, input: unknown): Promise<BusinessMessage> {
    const from = businessPeer(fromValue);
    const source = businessRecord(input, ['clientId', 'to', 'text']);
    const clientId = businessId(source.clientId, '客户端消息 ID');
    const to = businessPeer(source.to);
    if (from === to)
      throw new BusinessError('INVALID_ARGUMENT', '请向另一个本地聊天角色发送消息。');
    const text = businessText(source.text, '消息', BUSINESS_LIMITS.messageText);
    return this.transact((latest, now) => {
      const existing = latest.messages.find(
        (message) => message.from === from && message.clientId === clientId,
      );
      if (existing) {
        if (existing.to !== to || existing.text !== text)
          throw new BusinessError('CLIENT_ID_CONFLICT', '此客户端消息 ID 已用于其他内容。');
        return { result: existing };
      }
      if (latest.messages.length >= BUSINESS_LIMITS.messages)
        throw new BusinessError(
          'RECORD_LIMIT',
          '本地教学对话最多保存 500 条消息；队列已满，未送达消息不会被丢弃。',
        );
      const message: BusinessMessage = {
        id: randomUUID(),
        clientId,
        sequence: latest.nextMessageSequence,
        from,
        to,
        text,
        sentAt: now,
        status: 'queued',
      };
      return {
        next: {
          ...latest,
          messages: [...latest.messages, message],
          nextMessageSequence: latest.nextMessageSequence + 1,
        },
        result: message,
      };
    });
  }

  async acknowledgeMessage(recipientValue: unknown, input: unknown): Promise<BusinessMessage> {
    const recipient = businessPeer(recipientValue);
    const source = businessRecord(input, ['id', 'status']);
    const id = businessId(source.id);
    if (source.status !== 'delivered' && source.status !== 'read')
      throw new BusinessError('INVALID_ARGUMENT', '回执状态必须是 delivered 或 read。');
    const status = source.status;
    return this.transact((latest, now) => {
      const existing = latest.messages.find((message) => message.id === id);
      if (!existing) throw new BusinessError('NOT_FOUND', '消息不存在。');
      if (existing.to !== recipient)
        throw new BusinessError('RECEIPT_DENIED', '只有收件角色可以确认送达或已读。');
      if (existing.status === 'read' || existing.status === status) return { result: existing };
      const timestamp = new Date(
        Math.max(
          Date.parse(now),
          Date.parse(existing.sentAt),
          Date.parse(existing.deliveredAt ?? existing.sentAt),
        ),
      ).toISOString();
      const message: BusinessMessage = {
        ...existing,
        status,
        deliveredAt: existing.deliveredAt ?? timestamp,
        ...(status === 'read' ? { readAt: timestamp } : {}),
      };
      return {
        next: {
          ...latest,
          messages: latest.messages.map((item) => (item.id === id ? message : item)),
        },
        result: message,
      };
    });
  }

  flush(): Promise<void> {
    return this.tail.then(() => undefined);
  }

  private transact<T>(
    transform: (latest: BusinessData, now: string) => { next?: BusinessData; result: T },
  ): Promise<T> {
    const operation = this.tail.then(async () => {
      await this.initialize();
      const now = new Date().toISOString();
      const { next: candidate, result } = transform(this.get(), now);
      if (candidate) {
        const next = validateBusinessData({
          ...candidate,
          revision: this.data.revision + 1,
          updatedAt: now,
        });
        await this.write(next);
        this.data = next;
      }
      return structuredClone(result);
    });
    this.tail = operation.catch(() => undefined);
    return operation;
  }

  private async write(data: BusinessData): Promise<void> {
    const raw = JSON.stringify(data, null, 2);
    if (Buffer.byteLength(raw, 'utf8') > BUSINESS_LIMITS.fileBytes)
      throw new BusinessError('FILE_LIMIT', '业务数据超过 10 MB，请减少记录内容。');
    const temporary = `${this.filename}.${process.pid}.${randomUUID()}.tmp`;
    let handle: Awaited<ReturnType<typeof fs.open>> | undefined;
    try {
      handle = await fs.open(temporary, 'wx', 0o600);
      await handle.writeFile(raw, 'utf8');
      await handle.sync();
      await handle.close();
      handle = undefined;
      await fs.rename(temporary, this.filename);
    } finally {
      await handle?.close().catch(() => undefined);
      await fs.unlink(temporary).catch((error: NodeJS.ErrnoException) => {
        if (error.code !== 'ENOENT') throw error;
      });
    }
  }
}
