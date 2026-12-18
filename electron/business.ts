import { app, BrowserWindow, dialog, Notification } from 'electron';
import { constants, promises as fs } from 'node:fs';
import { randomUUID } from 'node:crypto';
import type { ServiceContext } from '../shared/contracts';
import type {
  BusinessChatState,
  BusinessState,
  BusinessTerminalResult,
} from '../shared/business-contracts';
import { BusinessStore } from './business-store';
import {
  BUSINESS_LIMITS,
  BUSINESS_TERMINAL_COMMANDS,
  businessId,
  businessPeer,
  businessRecord,
  businessTerminalCommand,
  BusinessError,
  createCalendarICS,
  fixedTerminalRecipe,
  LocalAgentPlans,
  LocalChatPeers,
} from './business-policy';
import { runBoundedProcess } from './hybrid-process';
import { upsertNotePatch } from './store';

interface TerminalJob {
  id: string;
  ownerId: number;
  controller: AbortController;
}
interface CalendarReminder {
  ownerId: number;
  eventId: string;
  timer: ReturnType<typeof setTimeout>;
  sender: Electron.WebContents;
}

/** Independent business persistence and opt-in, owner-scoped native experiments. */
export async function registerBusinessLabs(ctx: ServiceContext): Promise<{
  store: BusinessStore;
  dispose(): void;
}> {
  const store = new BusinessStore(ctx.dataDir);
  await store.initialize();
  if (store.recovery.recovered)
    ctx.log('warn', 'Business data recovered; original preserved', store.recovery);
  const chat = new LocalChatPeers();
  const plans = new LocalAgentPlans();
  const terminalJobs = new Map<string, TerminalJob>();
  const reminders = new Map<string, CalendarReminder>();
  const notifications = new Set<Notification>();
  const owners = new Map<number, { sender: Electron.WebContents; onDestroyed: () => void }>();
  let disposed = false;

  const send = (sender: Electron.WebContents, topic: string, data: unknown) => {
    if (sender.isDestroyed()) return;
    try {
      sender.send('lab:event', { topic, data, timestamp: new Date().toISOString() });
    } catch {
      /* Window lifetime races never change a durable receipt or a committed transaction. */
    }
  };
  const clearReminders = (eventId?: string, ownerId?: number) => {
    for (const [key, reminder] of reminders) {
      if (
        (eventId !== undefined && reminder.eventId !== eventId) ||
        (ownerId !== undefined && reminder.ownerId !== ownerId)
      )
        continue;
      clearTimeout(reminder.timer);
      reminders.delete(key);
    }
  };
  const track = (sender: Electron.WebContents) => {
    if (disposed || sender.isDestroyed())
      throw new BusinessError('CANCELLED', '调用窗口已关闭，或应用正在退出。');
    if (owners.has(sender.id)) return;
    const onDestroyed = () => {
      chat.unbind(sender.id);
      plans.cancelOwner(sender.id);
      clearReminders(undefined, sender.id);
      for (const job of terminalJobs.values())
        if (job.ownerId === sender.id) job.controller.abort();
      owners.delete(sender.id);
    };
    owners.set(sender.id, { sender, onDestroyed });
    sender.once('destroyed', onDestroyed);
  };
  const changed = () => ctx.emit('business:changed', { revision: store.get().revision });
  const chatState = (senderId: number): BusinessChatState => {
    const peer = chat.peek(senderId);
    return { peer, messages: peer ? store.getMessages(peer) : [], onlinePeers: chat.online() };
  };

  ctx.register('business.get', (payload, event): BusinessState => {
    businessRecord(payload, []);
    const { messages: _messages, nextMessageSequence: _sequence, editor, ...data } = store.get();
    const { history: _history, ...document } = editor;
    return {
      ...data,
      editor: document,
      chat: chatState(event.sender.id),
      terminal: { label: '受限诊断终端', commands: [...BUSINESS_TERMINAL_COMMANDS] },
    };
  });
  ctx.register('business.sheet.save', async (payload) => {
    const result = await store.saveSheet(payload);
    changed();
    return result;
  });
  ctx.register('business.editor.save', async (payload) => {
    const result = await store.saveEditor(payload);
    changed();
    return result;
  });
  ctx.register('business.editor.history', (payload) => {
    businessRecord(payload, []);
    return store.get().editor.history;
  });
  ctx.register('business.bookmarks.save', async (payload) => {
    const result = await store.saveBookmark(payload);
    changed();
    return result;
  });
  ctx.register('business.bookmarks.remove', async (payload) => {
    const source = businessRecord(payload, ['id']);
    const result = await store.removeBookmark(source.id);
    changed();
    return result;
  });
  ctx.register('business.calendar.save', async (payload) => {
    const result = await store.saveCalendar(payload);
    // Editing a schedule requires a fresh explicit reminder click for the new time.
    clearReminders(result.id);
    changed();
    return result;
  });
  ctx.register('business.calendar.remove', async (payload) => {
    const source = businessRecord(payload, ['id']);
    const id = businessId(source.id);
    const result = await store.removeCalendar(id);
    clearReminders(id);
    changed();
    return result;
  });
  ctx.register('business.calendar.export', async (payload, event) => {
    const source = businessRecord(payload, ['ids']);
    let entries = store.get().calendar;
    if (source.ids !== undefined) {
      if (!Array.isArray(source.ids) || source.ids.length > BUSINESS_LIMITS.calendar)
        throw new BusinessError('INVALID_ARGUMENT', '导出 ID 必须是有限的日程列表。');
      const ids = new Set(source.ids.map((id) => businessId(id)));
      if ([...ids].some((id) => !entries.some((item) => item.id === id)))
        throw new BusinessError('NOT_FOUND', '导出列表包含不存在的日程。');
      entries = entries.filter((item) => ids.has(item.id));
    }
    const body = createCalendarICS(entries);
    const owner = BrowserWindow.fromWebContents(event.sender) ?? ctx.getMainWindow();
    const options: Electron.SaveDialogOptions = {
      title: '导出标准日历文件',
      defaultPath: 'electron-lab-calendar.ics',
      filters: [{ name: 'iCalendar', extensions: ['ics'] }],
    };
    const selected = owner
      ? await dialog.showSaveDialog(owner, options)
      : await dialog.showSaveDialog(options);
    if (selected.canceled || !selected.filePath) return { cancelled: true };
    // Only the native dialog grants a write destination. Renderer-selected paths are not accepted.
    await fs.writeFile(selected.filePath, body, { encoding: 'utf8', mode: 0o600 });
    return { cancelled: false, path: selected.filePath, bytes: Buffer.byteLength(body, 'utf8') };
  });
  ctx.register('business.calendar.remind', (payload, event) => {
    const source = businessRecord(payload, ['id', 'enabled']);
    const id = businessId(source.id);
    if (typeof source.enabled !== 'boolean')
      throw new BusinessError('INVALID_ARGUMENT', '提醒 enabled 必须是布尔值。');
    track(event.sender);
    clearReminders(id, event.sender.id);
    if (!source.enabled) return { enabled: false, state: 'disabled' };
    const entry = store.get().calendar.find((item) => item.id === id);
    if (!entry) throw new BusinessError('NOT_FOUND', '日程不存在。');
    if (!ctx.getWorkspace().settings.notifications)
      return { enabled: false, state: 'unavailable', reason: '全局通知设置已关闭。' };
    if (!Notification.isSupported())
      return { enabled: false, state: 'unavailable', reason: '当前平台不支持系统通知。' };
    const delay = Date.parse(entry.start) - Date.now();
    if (delay <= 0 || delay > 24 * 60 * 60 * 1000)
      throw new BusinessError(
        'REMINDER_RANGE',
        '本次运行提醒仅支持未来 24 小时内的日程；应用和开启提醒的窗口需要保持运行。',
      );
    if (reminders.size >= 16) throw new BusinessError('BUSY', '本次运行最多启用 16 条提醒。');
    const key = `${event.sender.id}:${id}`;
    const timer = setTimeout(() => {
      reminders.delete(key);
      if (disposed || event.sender.isDestroyed() || !ctx.getWorkspace().settings.notifications)
        return;
      const current = store.get().calendar.find((item) => item.id === id);
      if (!current || current.revision !== entry.revision) return;
      try {
        const notification = new Notification({
          title: 'Electron Lab 日历提醒',
          body: current.title,
        });
        notifications.add(notification);
        notification.once('close', () => notifications.delete(notification));
        notification.once('failed', (_failed, error) => {
          notifications.delete(notification);
          send(event.sender, 'business:calendar', { id, state: 'failed', reason: error });
        });
        notification.show();
        send(event.sender, 'business:calendar', { id, state: 'fired' });
      } catch (error) {
        send(event.sender, 'business:calendar', {
          id,
          state: 'failed',
          reason: error instanceof Error ? error.message : '系统通知发送失败。',
        });
      }
    }, delay);
    timer.unref();
    reminders.set(key, { ownerId: event.sender.id, eventId: id, timer, sender: event.sender });
    return {
      enabled: true,
      state: 'scheduled',
      reason: '仅在本次应用运行且此窗口存活时提醒；退出、编辑或删除日程会取消。',
    };
  });

  ctx.register('business.chat.join', (payload, event) => {
    const source = businessRecord(payload, ['peer']);
    const peer = businessPeer(source.peer);
    track(event.sender);
    chat.bind(event.sender, peer);
    // Rejoining replays unfinished deliveries. Merely sending an IPC event never marks them read.
    for (const message of store.getMessages(peer))
      if (message.to === peer && message.status !== 'read')
        chat.send(peer, { kind: 'message', message });
    return chatState(event.sender.id);
  });
  ctx.register('business.chat.leave', (payload, event) => {
    businessRecord(payload, []);
    return { left: chat.unbind(event.sender.id) };
  });
  ctx.register('business.chat.send', async (payload, event) => {
    const from = chat.require(event.sender.id);
    const message = await store.sendMessage(from, payload);
    // Do not use ctx.emit here: the teaching event monitor and unjoined windows must not see bodies.
    if (message.status !== 'read') chat.send(message.to, { kind: 'message', message });
    changed();
    return message;
  });
  ctx.register('business.chat.ack', async (payload, event) => {
    const recipient = chat.require(event.sender.id);
    const message = await store.acknowledgeMessage(recipient, payload);
    chat.send(message.from, { kind: 'receipt', message });
    chat.send(message.to, { kind: 'receipt', message });
    changed();
    return message;
  });

  ctx.register('business.terminal.run', async (payload, event): Promise<BusinessTerminalResult> => {
    const source = businessRecord(payload, ['command']);
    const command = businessTerminalCommand(source.command);
    track(event.sender);
    if (
      terminalJobs.size >= 4 ||
      [...terminalJobs.values()].some((job) => job.ownerId === event.sender.id)
    )
      throw new BusinessError('BUSY', '此窗口已有诊断任务，请等待或取消。');
    const job: TerminalJob = {
      id: randomUUID(),
      ownerId: event.sender.id,
      controller: new AbortController(),
    };
    terminalJobs.set(job.id, job);
    const started = Date.now();
    send(event.sender, 'business:terminal', { jobId: job.id, command, state: 'running' });
    try {
      let result: { stdout: string; stderr: string };
      if (command === 'help')
        result = {
          stdout:
            '受限诊断终端\nhelp：显示固定命令\nversion：显示 Electron / Chromium / Node 版本\ndate：运行固定系统程序读取 UTC 时间\nlist-workspace：仅列出应用数据目录的直接条目\n不支持自由 shell、PTY、任意参数或路径。',
          stderr: '',
        };
      else if (command === 'version')
        result = {
          stdout: `Electron ${process.versions.electron ?? 'unknown'}\nChromium ${process.versions.chrome ?? 'unknown'}\nNode ${process.versions.node}\nPlatform ${process.platform} ${process.arch}`,
          stderr: '',
        };
      else {
        const recipe = fixedTerminalRecipe(
          command,
          process.platform,
          ctx.dataDir,
          process.env.SystemRoot ?? 'C:\\Windows',
        );
        let executable: string | undefined;
        for (const candidate of recipe.executables) {
          try {
            await fs.access(
              candidate,
              process.platform === 'win32' ? constants.F_OK : constants.X_OK,
            );
            if ((await fs.stat(candidate)).isFile()) {
              executable = candidate;
              break;
            }
          } catch {
            /* Only compiled system locations are checked; PATH and renderer arguments are unused. */
          }
        }
        if (!executable)
          throw new BusinessError(
            'PROCESS_UNAVAILABLE',
            '未找到固定系统诊断程序，当前平台不可执行此命令。',
          );
        result = await runBoundedProcess({
          executable,
          args: recipe.args,
          signal: job.controller.signal,
          timeoutMs: BUSINESS_LIMITS.terminalTimeoutMs,
          maximumOutputBytes: BUSINESS_LIMITS.terminalOutputBytes,
        });
      }
      if (job.controller.signal.aborted) throw new BusinessError('CANCELLED', '诊断任务已取消。');
      send(event.sender, 'business:terminal', { jobId: job.id, command, state: 'completed' });
      return {
        jobId: job.id,
        command,
        label: '受限诊断终端',
        stdout: result.stdout,
        stderr: result.stderr,
        durationMs: Date.now() - started,
        exitCode: 0,
      };
    } catch (error) {
      send(event.sender, 'business:terminal', {
        jobId: job.id,
        command,
        state: job.controller.signal.aborted ? 'cancelled' : 'failed',
      });
      throw error;
    } finally {
      terminalJobs.delete(job.id);
    }
  });
  ctx.register('business.terminal.cancel', (payload, event) => {
    const source = businessRecord(payload, ['jobId']);
    const jobId = source.jobId === undefined ? undefined : businessId(source.jobId, '任务 ID');
    const cancelled: string[] = [];
    for (const job of terminalJobs.values())
      if (job.ownerId === event.sender.id && (!jobId || job.id === jobId)) {
        job.controller.abort();
        cancelled.push(job.id);
      }
    return { cancelled };
  });

  ctx.register('business.agent.plan', (payload, event) => {
    businessRecord(payload, []);
    track(event.sender);
    return plans.create(event.sender.id, ctx.getWorkspace());
  });
  ctx.register('business.agent.cancel', (payload, event) => {
    const source = businessRecord(payload, ['planId']);
    const plan = plans.cancel(source.planId, event.sender.id);
    send(event.sender, 'business:agent', { planId: plan.id, state: plan.status });
    return { planId: plan.id, status: plan.status };
  });
  ctx.register('business.agent.run', async (payload, event) => {
    const source = businessRecord(payload, ['planId', 'approve']);
    track(event.sender);
    const item = plans.start(source.planId, event.sender.id, source.approve);
    const noteId = `business-agent-${randomUUID()}`;
    send(event.sender, 'business:agent', {
      planId: item.plan.id,
      state: 'running',
      message: '执行已确认的固定笔记创建步骤。',
    });
    try {
      // Yield once so cancellation or window destruction can take effect before the queued write.
      await new Promise<void>((resolve) => setImmediate(resolve));
      const workspace = await ctx.mutateWorkspace((latest) => {
        if (item.controller.signal.aborted || event.sender.isDestroyed())
          throw new BusinessError('CANCELLED', '工作流已取消，尚未创建笔记。');
        const patch = upsertNotePatch(
          latest,
          {
            id: noteId,
            title: item.plan.noteTitle,
            body: item.plan.noteBody,
            tags: ['业务实验', '本地工作流'],
            updatedAt: new Date().toISOString(),
          },
          'create',
        );
        item.committing = true;
        return patch;
      });
      item.plan.status = 'completed';
      ctx.emit('workspace:changed', workspace);
      ctx.emit('notes:created', { id: noteId });
      send(event.sender, 'business:agent', { planId: item.plan.id, state: 'completed', noteId });
      return { planId: item.plan.id, status: 'completed', noteId, title: item.plan.noteTitle };
    } catch (error) {
      item.plan.status =
        item.controller.signal.aborted && !item.committing ? 'cancelled' : 'failed';
      send(event.sender, 'business:agent', { planId: item.plan.id, state: item.plan.status });
      throw error;
    } finally {
      item.committing = false;
    }
  });

  const dispose = () => {
    if (disposed) return;
    disposed = true;
    clearReminders();
    for (const job of terminalJobs.values()) job.controller.abort();
    for (const notification of notifications) notification.close();
    notifications.clear();
    for (const { sender, onDestroyed } of owners.values())
      sender.removeListener('destroyed', onDestroyed);
    owners.clear();
    chat.dispose();
    plans.dispose();
    app.removeListener('before-quit', dispose);
  };
  app.once('before-quit', dispose);
  return { store, dispose };
}
