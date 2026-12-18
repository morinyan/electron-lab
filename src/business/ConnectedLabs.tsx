import { useEffect, useRef, useState } from 'react';
import {
  CalendarDays,
  CheckCheck,
  Download,
  ExternalLink,
  Plus,
  Save,
  Send,
  Square,
  Terminal,
  Trash2,
} from 'lucide-react';
import type {
  BusinessAgentPlan,
  BusinessCalendarEvent,
  BusinessChatEvent,
  BusinessChatState,
  BusinessMessage,
  BusinessPeer,
  BusinessTerminalResult,
} from '../../shared/business-contracts';
import { bridge, isDesktop } from '../bridge';
import { Button, Tag } from '../components/ui';
import type { BusinessLabContext } from './labs';

function mergeMessage(chat: BusinessChatState, message: BusinessMessage): BusinessChatState {
  const previous = chat.messages.find((item) => item.id === message.id);
  const rank = { queued: 0, delivered: 1, read: 2 };
  const latest = previous && rank[previous.status] > rank[message.status] ? previous : message;
  return {
    ...chat,
    messages: [...chat.messages.filter((item) => item.id !== message.id), latest]
      .sort((left, right) => left.sequence - right.sequence)
      .slice(-500),
  };
}
export function ChatLab({ execute, state }: BusinessLabContext) {
  const peer: BusinessPeer =
    new URLSearchParams(location.search).get('window') === 'business-chat' ? 'bob' : 'alice';
  const receiver: BusinessPeer = peer === 'alice' ? 'bob' : 'alice';
  const [chat, setChat] = useState<BusinessChatState>({
    peer: null,
    messages: [],
    onlinePeers: [],
  });
  const [text, setText] = useState('你好，我们正在本机学习消息回执。'),
    [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('先加入当前角色，再打开另一位参与者的窗口。');
  const joined = useRef(false),
    mounted = useRef(false),
    sending = useRef(false);
  async function receipt(message: BusinessMessage, status: 'delivered' | 'read') {
    if (!joined.current || message.to !== peer) return;
    if (status === 'delivered' && message.status !== 'queued') return;
    const result = await bridge.invoke<BusinessMessage>('business.chat.ack', {
      id: message.id,
      status,
    });
    if (mounted.current && result.ok && result.data)
      setChat((current) => mergeMessage(current, result.data!));
  }
  useEffect(() => {
    mounted.current = true;
    const unsubscribe = bridge.onEvent((event) => {
      if (event.topic !== 'business:chat' || !joined.current) return;
      const update = event.data as BusinessChatEvent;
      if (update.onlinePeers)
        setChat((current) => ({ ...current, onlinePeers: update.onlinePeers! }));
      if (update.message) {
        setChat((current) => mergeMessage(current, update.message!));
        if (update.kind === 'message') void receipt(update.message, 'delivered');
      }
    });
    return () => {
      mounted.current = false;
      unsubscribe();
      if (joined.current) {
        joined.current = false;
        void bridge.invoke('business.chat.leave');
      }
    };
  }, [peer]);
  useEffect(() => {
    if (state?.chat.peer === peer && joined.current)
      setChat((current) =>
        state.chat.messages.reduce(mergeMessage, {
          ...current,
          onlinePeers: state.chat.onlinePeers,
        }),
      );
  }, [state?.chat, peer]);
  async function join() {
    if (busy || joined.current) return;
    setBusy(true);
    try {
      const result = await execute<BusinessChatState>('business.chat.join', { peer });
      if (!mounted.current || !result.ok || !result.data) return;
      joined.current = true;
      setChat(result.data);
      setNotice('已加入 ' + peer + '；这个窗口只能使用这一身份。');
      for (const message of result.data.messages)
        if (message.to === peer && message.status === 'queued') void receipt(message, 'delivered');
    } finally {
      if (mounted.current) setBusy(false);
    }
  }
  async function send() {
    if (!joined.current || sending.current || !text.trim()) return;
    sending.current = true;
    setBusy(true);
    try {
      const result = await execute<BusinessMessage>('business.chat.send', {
        clientId: crypto.randomUUID(),
        to: receiver,
        text: text.trim(),
      });
      if (mounted.current && result.ok && result.data) {
        setChat((current) => mergeMessage(current, result.data!));
        setText('');
        setNotice('消息已由主进程持久化，观察队列、送达与已读状态。');
      }
    } finally {
      sending.current = false;
      if (mounted.current) setBusy(false);
    }
  }
  return (
    <section className="biz-card">
      <div className="biz-toolbar">
        <h2>{peer === 'alice' ? 'Alice 主窗口' : 'Bob 会话窗口'}</h2>
        <Tag tone={chat.peer ? 'green' : ''}>{chat.peer ? '已加入' : '未加入'}</Tag>
        <Tag>
          {receiver} {chat.onlinePeers.includes(receiver) ? '在线' : '离线'}
        </Tag>
        <Button
          variant="primary"
          busy={busy}
          disabled={!isDesktop || chat.peer !== null}
          onClick={() => void join()}
        >
          加入 {peer} 会话
        </Button>
        {peer === 'alice' && (
          <Button
            disabled={!isDesktop}
            onClick={() => void execute('window.create', { kind: 'business-chat' })}
          >
            <ExternalLink size={15} />
            打开 Bob 会话窗口
          </Button>
        )}
      </div>
      <p className="biz-hint">
        这是本机两个 Electron
        窗口之间的通信。双方各点击加入会话；接收时自动确认送达，已读由你手动确认。关闭 Bob
        后消息会排队。
      </p>
      <div className="biz-chat-list" aria-label="本机消息历史">
        {chat.messages.length ? (
          chat.messages.map((message) => (
            <article key={message.id} className={message.from === peer ? 'mine' : ''}>
              <div>
                <strong>
                  {message.from} → {message.to}
                </strong>
                <span>{new Date(message.sentAt).toLocaleTimeString()}</span>
              </div>
              <p>{message.text}</p>
              <footer>
                <Tag>{{ queued: '排队中', delivered: '已送达', read: '已读' }[message.status]}</Tag>
                <small>序号 {message.sequence}</small>
                {message.to === peer && message.status !== 'read' && (
                  <Button onClick={() => void receipt(message, 'read')}>
                    <CheckCheck size={14} />
                    标记已读
                  </Button>
                )}
              </footer>
            </article>
          ))
        ) : (
          <p className="biz-hint">还没有会话消息。</p>
        )}
      </div>
      <form
        className="biz-toolbar"
        onSubmit={(event) => {
          event.preventDefault();
          void send();
        }}
      >
        <label className="biz-field biz-grow">
          发送给 {receiver}
          <textarea
            aria-label="本机聊天消息"
            disabled={busy}
            value={text}
            maxLength={2000}
            onChange={(event) => setText(event.target.value)}
          />
        </label>
        <Button
          type="submit"
          variant="primary"
          busy={busy}
          disabled={!isDesktop || !chat.peer || !text.trim()}
        >
          <Send size={15} />
          发送本机消息
        </Button>
      </form>
      <p className="biz-hint" role="status">
        {notice}
      </p>
    </section>
  );
}

function localDateTime(date: Date): string {
  const shifted = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
  return shifted.toISOString().slice(0, 16);
}
type CalendarDraft = {
  id?: string;
  title: string;
  start: string;
  end: string;
  description: string;
  expectedRevision?: number;
};
function newCalendarDraft(day = localDateTime(new Date()).slice(0, 10)): CalendarDraft {
  return {
    title: 'Electron 学习时间',
    start: day + 'T14:00',
    end: day + 'T15:00',
    description: '完成一个业务实验并记录实现过程。',
  };
}
export function CalendarLab({ execute, refresh, state }: BusinessLabContext) {
  const [day, setDay] = useState(() => localDateTime(new Date()).slice(0, 10));
  const [draft, setDraft] = useState<CalendarDraft>(() => newCalendarDraft());
  const [busy, setBusy] = useState(false),
    [notice, setNotice] = useState('先选择日期，再保存日程。');
  const [reminded, setReminded] = useState<string[]>([]);
  const reminderRevisions = useRef(new Map<string, number>());
  useEffect(() => {
    return bridge.onEvent((event) => {
      if (event.topic !== 'business:calendar') return;
      const update = event.data as { id?: string; state?: string; reason?: string };
      if (!update.id || !['fired', 'failed'].includes(update.state ?? '')) return;
      reminderRevisions.current.delete(update.id);
      setReminded((ids) => ids.filter((id) => id !== update.id));
      setNotice(
        update.state === 'fired'
          ? '本次日程提醒已触发，计时任务已经结束。'
          : '提醒未能显示：' + (update.reason ?? '系统通知不可用。'),
      );
    });
  }, []);
  useEffect(() => {
    if (!state?.calendar) return;
    for (const [id, revision] of reminderRevisions.current) {
      if (state.calendar.find((event) => event.id === id)?.revision !== revision)
        reminderRevisions.current.delete(id);
    }
    setReminded((ids) => {
      const active = ids.filter((id) => reminderRevisions.current.has(id));
      return active.length === ids.length ? ids : active;
    });
  }, [state?.calendar]);
  const events = (state?.calendar ?? [])
    .filter((item) => localDateTime(new Date(item.start)).slice(0, 10) === day)
    .sort((left, right) => left.start.localeCompare(right.start));
  function edit(event: BusinessCalendarEvent) {
    setDraft({
      id: event.id,
      title: event.title,
      start: localDateTime(new Date(event.start)),
      end: localDateTime(new Date(event.end)),
      description: event.description,
      expectedRevision: event.revision,
    });
  }
  async function save() {
    const start = new Date(draft.start),
      end = new Date(draft.end);
    if (
      !draft.title.trim() ||
      !Number.isFinite(start.getTime()) ||
      !Number.isFinite(end.getTime()) ||
      end <= start
    ) {
      setNotice('标题不能为空，结束时间需晚于开始时间。');
      return;
    }
    setBusy(true);
    try {
      const result = await execute<BusinessCalendarEvent>('business.calendar.save', {
        ...draft,
        title: draft.title.trim(),
        start: start.toISOString(),
        end: end.toISOString(),
      });
      if (result.ok && result.data) {
        if (draft.id) {
          reminderRevisions.current.delete(draft.id);
          setReminded((ids) => ids.filter((id) => id !== draft.id));
        }
        setDay(localDateTime(start).slice(0, 10));
        setDraft(newCalendarDraft(localDateTime(start).slice(0, 10)));
        await refresh();
        setNotice('日程已保存到本机。修改后的日程需要重新开启提醒。');
      }
    } finally {
      setBusy(false);
    }
  }
  async function remove(event: BusinessCalendarEvent) {
    const result = await execute('business.calendar.remove', { id: event.id });
    if (result.ok) {
      if (draft.id === event.id) setDraft(newCalendarDraft(day));
      reminderRevisions.current.delete(event.id);
      setReminded((ids) => ids.filter((id) => id !== event.id));
      await refresh();
    }
  }
  async function remind(event: BusinessCalendarEvent) {
    const enabled = !reminded.includes(event.id);
    const result = await execute<{ enabled: boolean; state: string; reason?: string }>(
      'business.calendar.remind',
      { id: event.id, enabled },
    );
    if (result.ok && result.data) {
      if (result.data.enabled) reminderRevisions.current.set(event.id, event.revision);
      else reminderRevisions.current.delete(event.id);
      setReminded((ids) =>
        result.data!.enabled
          ? [...ids.filter((id) => id !== event.id), event.id]
          : ids.filter((id) => id !== event.id),
      );
      setNotice(
        result.data.reason ?? '提醒状态：' + result.data.state + '。只在当前应用运行期间有效。',
      );
    }
  }
  return (
    <section className="biz-card">
      <div className="biz-toolbar">
        <h2>本机日程</h2>
        <Tag>{state?.calendar.length ?? 0} 个事件</Tag>
        <label className="biz-field">
          查看日期
          <input
            type="date"
            aria-label="日程查看日期"
            value={day}
            onChange={(event) => {
              setDay(event.target.value);
              setDraft(newCalendarDraft(event.target.value));
            }}
          />
        </label>
        <Button
          disabled={!isDesktop || !state?.calendar.length}
          onClick={() => void execute('business.calendar.export', {})}
        >
          <Download size={15} />
          导出全部 ICS
        </Button>
        <Button onClick={() => setDraft(newCalendarDraft(day))}>
          <Plus size={15} />
          新日程草稿
        </Button>
      </div>
      <div className="biz-calendar-layout">
        <form
          className="biz-form"
          onSubmit={(event) => {
            event.preventDefault();
            void save();
          }}
        >
          <h3>{draft.id ? '编辑日程' : '新建日程'}</h3>
          <label className="biz-field">
            事件标题
            <input
              aria-label="日程标题"
              required
              value={draft.title}
              maxLength={120}
              onChange={(event) => setDraft({ ...draft, title: event.target.value })}
            />
          </label>
          <label className="biz-field">
            开始时间
            <input
              aria-label="日程开始时间"
              type="datetime-local"
              required
              value={draft.start}
              onChange={(event) => setDraft({ ...draft, start: event.target.value })}
            />
          </label>
          <label className="biz-field">
            结束时间
            <input
              aria-label="日程结束时间"
              type="datetime-local"
              required
              value={draft.end}
              onChange={(event) => setDraft({ ...draft, end: event.target.value })}
            />
          </label>
          <label className="biz-field">
            描述
            <textarea
              aria-label="日程描述"
              value={draft.description}
              maxLength={2000}
              onChange={(event) => setDraft({ ...draft, description: event.target.value })}
            />
          </label>
          <Button type="submit" variant="primary" disabled={!isDesktop} busy={busy}>
            <Save size={15} />
            {draft.id ? '保存日程修改' : '创建日程'}
          </Button>
        </form>
        <div className="biz-event-list">
          <h3>
            {day || '选择日期'} · {events.length} 个事件
          </h3>
          {events.map((item) => (
            <article key={item.id}>
              <h4>
                <CalendarDays size={16} />
                {item.title}
              </h4>
              <p>
                {new Date(item.start).toLocaleTimeString()} —{' '}
                {new Date(item.end).toLocaleTimeString()}
              </p>
              <p>{item.description}</p>
              <div className="biz-toolbar">
                <Button onClick={() => edit(item)}>编辑日程</Button>
                <Button onClick={() => void remind(item)}>
                  {reminded.includes(item.id) ? '取消当前提醒' : '开启本次提醒'}
                </Button>
                <Button
                  variant="danger"
                  aria-label={'删除日程 ' + item.title}
                  onClick={() => void remove(item)}
                >
                  <Trash2 size={15} />
                  删除
                </Button>
              </div>
            </article>
          ))}
          {!events.length && <p className="biz-hint">这一天还没有日程。</p>}
        </div>
      </div>
      <p className="biz-hint" role="status">
        {notice}
      </p>
    </section>
  );
}

const teachingSites = [
  { title: 'Electron 文档', url: 'https://www.electronjs.org/docs/latest/' },
  { title: 'MDN Web 技术', url: 'https://developer.mozilla.org/zh-CN/' },
  { title: 'SQLite 文档', url: 'https://www.sqlite.org/docs.html' },
  { title: 'Node.js 文档', url: 'https://nodejs.org/api/' },
  { title: 'Electron Lab 源码', url: 'https://github.com/morinyan/electron-lab' },
];
export function validateBrowserAddress(address: string): string {
  const url = new URL(address);
  const hosts = teachingSites.map((site) => new URL(site.url).hostname);
  if (
    url.protocol !== 'https:' ||
    !hosts.includes(url.hostname) ||
    url.username ||
    url.password ||
    (url.port && url.port !== '443')
  )
    throw new Error('仅接受列表中教学站点的 HTTPS 地址，不能带账号、密码或其他端口。');
  return url.href;
}
export function BrowserLab({ state, execute, refresh }: BusinessLabContext) {
  const [address, setAddress] = useState(teachingSites[0].url),
    [title, setTitle] = useState(teachingSites[0].title);
  const [notice, setNotice] = useState('输入教学白名单站点的 HTTPS 地址。'),
    [busy, setBusy] = useState(false);
  useEffect(
    () => () => {
      if (isDesktop) void bridge.invoke('web.viewClose');
    },
    [],
  );
  async function open() {
    try {
      const url = validateBrowserAddress(address);
      setBusy(true);
      const result = await execute('web.view', { url });
      setNotice(
        result.ok
          ? '原生视图已打开；按 Escape 或顶栏「关闭嵌入视图」恢复。'
          : (result.error ?? '载入失败。'),
      );
    } catch (error) {
      setNotice(error instanceof Error ? error.message : '地址格式错误。');
    } finally {
      setBusy(false);
    }
  }
  async function bookmark() {
    try {
      const url = validateBrowserAddress(address);
      if (!title.trim()) throw new Error('书签标题不能为空。');
      const result = await execute('business.bookmarks.save', { title: title.trim(), url });
      if (result.ok) {
        await refresh();
        setNotice('书签已持久化。');
      }
    } catch (error) {
      setNotice(error instanceof Error ? error.message : '地址格式错误。');
    }
  }
  return (
    <section className="biz-card">
      <div className="biz-toolbar">
        <h2>隔离的文档浏览器</h2>
        <Tag>WebContentsView</Tag>
        <Button disabled={!isDesktop} onClick={() => void execute('web.viewClose')}>
          <Square size={15} />
          关闭嵌入视图
        </Button>
      </div>
      <div className="biz-sites">
        {teachingSites.map((site) => (
          <Button
            key={site.url}
            onClick={() => {
              setAddress(site.url);
              setTitle(site.title);
            }}
          >
            {site.title}
          </Button>
        ))}
      </div>
      <form
        className="biz-toolbar"
        onSubmit={(event) => {
          event.preventDefault();
          void open();
        }}
      >
        <label className="biz-field biz-grow">
          教学 HTTPS 地址
          <input
            aria-label="教学浏览器地址"
            type="url"
            value={address}
            maxLength={2000}
            onChange={(event) => setAddress(event.target.value)}
          />
        </label>
        <Button type="submit" variant="primary" disabled={!isDesktop} busy={busy}>
          <ExternalLink size={15} />
          在沙箱中打开
        </Button>
      </form>
      <div className="biz-toolbar">
        <label className="biz-field biz-grow">
          书签名称
          <input
            aria-label="业务书签名称"
            value={title}
            maxLength={120}
            onChange={(event) => setTitle(event.target.value)}
          />
        </label>
        <Button disabled={!isDesktop} onClick={() => void bookmark()}>
          <Save size={15} />
          保存书签
        </Button>
      </div>
      <p className="biz-hint" role="status">
        {notice}
      </p>
      <div className="biz-bookmarks">
        <h3>我的文档书签</h3>
        {(state?.bookmarks ?? []).map((item) => (
          <article key={item.id}>
            <button
              onClick={() => {
                setAddress(item.url);
                setTitle(item.title);
              }}
            >
              <strong>{item.title}</strong>
              <small>{item.url}</small>
            </button>
            <Button
              variant="danger"
              aria-label={'删除书签 ' + item.title}
              onClick={() =>
                void execute('business.bookmarks.remove', { id: item.id }).then((result) =>
                  result.ok ? refresh() : undefined,
                )
              }
            >
              <Trash2 size={15} />
            </Button>
          </article>
        ))}
      </div>
    </section>
  );
}

export function TerminalLab({ state, execute }: BusinessLabContext) {
  const [command, setCommand] = useState('help'),
    [results, setResults] = useState<BusinessTerminalResult[]>([]);
  const [busy, setBusy] = useState(false);
  const [job, setJob] = useState<{ jobId: string; state: string }>();
  const mounted = useRef(false),
    jobReference = useRef<{ jobId: string; state: string } | undefined>(undefined);
  useEffect(() => {
    mounted.current = true;
    const unsubscribe = bridge.onEvent((event) => {
      if (event.topic !== 'business:terminal') return;
      const update = event.data as { jobId: string; state: string };
      jobReference.current = update;
      setJob(update);
    });
    return () => {
      mounted.current = false;
      unsubscribe();
      if (jobReference.current?.state === 'running')
        void bridge.invoke('business.terminal.cancel', { jobId: jobReference.current.jobId });
    };
  }, []);
  const commands = state?.terminal.commands ?? ['help', 'version', 'date', 'list-workspace'];
  async function runCommand() {
    if (busy) return;
    setBusy(true);
    try {
      const result = await execute<BusinessTerminalResult>('business.terminal.run', {
        command: command.trim(),
      });
      if (mounted.current && result.ok && result.data)
        setResults((items) => [...items, result.data!].slice(-12));
    } finally {
      if (mounted.current) setBusy(false);
    }
  }
  return (
    <section className="biz-card">
      <div className="biz-toolbar">
        <h2>受限诊断终端</h2>
        <Tag>只读 · 12 条输出上限</Tag>
        <Button onClick={() => setResults([])}>清空显示</Button>
        <Button
          disabled={!job || job.state !== 'running'}
          onClick={() => void execute('business.terminal.cancel', { jobId: job?.jobId })}
        >
          <Square size={15} />
          取消当前诊断
        </Button>
      </div>
      <p className="biz-hint">
        仅支持固定命令；这里没有任意 shell 或
        PTY，禁止管道、参数、文件写入和自定义路径。结果来自主进程的真实诊断。
      </p>
      <div className="biz-sites">
        {commands.map((item) => (
          <Button key={item} onClick={() => setCommand(item)}>
            {item}
          </Button>
        ))}
      </div>
      <form
        className="biz-toolbar"
        onSubmit={(event) => {
          event.preventDefault();
          void runCommand();
        }}
      >
        <label className="biz-field biz-grow">
          诊断命令
          <input
            aria-label="受限诊断命令"
            value={command}
            maxLength={100}
            onChange={(event) => setCommand(event.target.value)}
            autoComplete="off"
            spellCheck={false}
          />
        </label>
        <Button
          type="submit"
          variant="primary"
          disabled={!isDesktop || !command.trim()}
          busy={busy}
        >
          <Terminal size={15} />
          执行诊断
        </Button>
      </form>
      {job && (
        <p className="biz-hint" role="status">
          任务 {job.jobId.slice(0, 8)} · {job.state}
        </p>
      )}
      <div className="biz-terminal" aria-label="只读诊断输出" aria-live="polite">
        {results.length ? (
          results.map((result) => (
            <div key={result.jobId}>
              <p>$ {result.command}</p>
              <pre>{result.stdout}</pre>
              {result.stderr && <pre className="biz-error">{result.stderr}</pre>}
              <small>
                退出码 {result.exitCode} · {result.durationMs.toFixed(1)} ms · job {result.jobId}
              </small>
            </div>
          ))
        ) : (
          <p>输入 help 开始查看支持的命令。</p>
        )}
      </div>
    </section>
  );
}

export function AgentLab({ execute, navigate }: BusinessLabContext) {
  const [plan, setPlan] = useState<BusinessAgentPlan>(),
    [approved, setApproved] = useState(false);
  const [busy, setBusy] = useState(false),
    [notice, setNotice] = useState('创建计划后，先查看拟写入内容。');
  const [noteId, setNoteId] = useState('');
  const mounted = useRef(false),
    planReference = useRef<BusinessAgentPlan | undefined>(undefined);
  useEffect(() => {
    mounted.current = true;
    const unsubscribe = bridge.onEvent((event) => {
      if (event.topic !== 'business:agent') return;
      const update = event.data as { planId: string; state: BusinessAgentPlan['status'] };
      const current = planReference.current;
      if (!current || current.id !== update.planId) return;
      const next = { ...current, status: update.state };
      planReference.current = next;
      setPlan(next);
      if (update.state === 'cancelled') {
        setApproved(false);
        setNotice('工作流已在写入前取消。');
      }
      if (update.state === 'failed') setNotice('工作流执行失败；请查看下方真实结果。');
    });
    return () => {
      mounted.current = false;
      unsubscribe();
      if (planReference.current && ['planned', 'running'].includes(planReference.current.status))
        void bridge.invoke('business.agent.cancel', { planId: planReference.current.id });
    };
  }, []);
  async function createPlan() {
    setBusy(true);
    setApproved(false);
    setNoteId('');
    try {
      if (plan?.status === 'planned')
        await bridge.invoke('business.agent.cancel', { planId: plan.id });
      const result = await execute<BusinessAgentPlan>('business.agent.plan');
      if (mounted.current && result.ok && result.data) {
        setPlan(result.data);
        planReference.current = result.data;
        setNotice('计划来自本地工作区的事实；审阅后明确批准本次创建笔记。');
      }
    } finally {
      if (mounted.current) setBusy(false);
    }
  }
  async function executePlan() {
    if (!plan || !approved || busy) return;
    setBusy(true);
    try {
      const result = await execute<{
        planId: string;
        status: 'completed';
        noteId: string;
        title: string;
      }>('business.agent.run', { planId: plan.id, approve: true });
      if (mounted.current && result.ok && result.data) {
        const finished = { ...plan, status: 'completed' as const };
        setPlan(finished);
        planReference.current = finished;
        setNoteId(result.data.noteId);
        setApproved(false);
        setNotice('工作流已完成，已创建真实本地笔记：' + result.data.title);
      }
    } finally {
      if (mounted.current) setBusy(false);
    }
  }
  async function cancel() {
    if (!plan || !['planned', 'running'].includes(plan.status)) return;
    const result = await execute('business.agent.cancel', { planId: plan.id });
    if (result.ok) {
      const cancelled = { ...plan, status: 'cancelled' as const };
      setPlan(cancelled);
      planReference.current = cancelled;
      setApproved(false);
      setNotice('计划已取消，没有执行拟议写入。');
    }
  }
  return (
    <section className="biz-card">
      <div className="biz-toolbar">
        <h2>本地学习工作流</h2>
        <Tag>固定工具 · 显式批准</Tag>
        <Button
          variant="primary"
          disabled={!isDesktop}
          busy={busy}
          onClick={() => void createPlan()}
        >
          生成学习计划
        </Button>
      </div>
      <p className="biz-hint">
        此实验演示 plan → approval → tool →
        result。没有调用大模型或云端服务；拟议副作用仅是创建一份本地学习笔记。
      </p>
      {plan && (
        <div className="biz-agent-plan">
          <div className="biz-toolbar">
            <h3>计划 {plan.id.slice(0, 8)}</h3>
            <Tag>{plan.status}</Tag>
          </div>
          <p>{plan.summary}</p>
          <ol>
            {plan.steps.map((step) => (
              <li key={step.id}>
                <strong>{step.title}</strong>
                <p>{step.detail}</p>
              </li>
            ))}
          </ol>
          <div className="biz-plain-preview">
            <h3>拟创建笔记：{plan.noteTitle}</h3>
            <pre>{plan.noteBody}</pre>
          </div>
          <p className="biz-hint">
            计划有效至 {new Date(plan.expiresAt).toLocaleString()}，且只允许执行一次。
          </p>
          <label className="biz-approval">
            <input
              type="checkbox"
              checked={approved}
              disabled={plan.status !== 'planned' || busy}
              onChange={(event) => setApproved(event.target.checked)}
            />
            我已查看计划，批准本次创建这份本地笔记
          </label>
          <div className="biz-toolbar">
            <Button
              variant="primary"
              busy={busy}
              disabled={!approved || plan.status !== 'planned'}
              onClick={() => void executePlan()}
            >
              批准后执行一次
            </Button>
            <Button
              disabled={!['planned', 'running'].includes(plan.status)}
              onClick={() => void cancel()}
            >
              <Square size={15} />
              取消计划
            </Button>
            {noteId && (
              <Button onClick={() => navigate('notes', noteId)}>查看生成的学习笔记</Button>
            )}
          </div>
        </div>
      )}
      <p className="biz-hint" role="status">
        {notice}
      </p>
    </section>
  );
}
