# 业务实验：主进程、数据与接入流程

业务实验把同一套 Electron 能力放进不同产品场景：表格需要数据保存与并发冲突，编辑器需要版本历史，日历需要标准文件和提醒，聊天需要窗口身份与回执，诊断终端需要受限子进程，学习工作流需要计划、确认和一次执行。应用中的画板、媒体、游戏等实验由渲染进程实现，可与本页的后端能力对照学习。

本页对应已实现的主进程服务。所有示例都通过现有 `window.electronLab` 安全桥接调用；浏览器预览不能代替 Electron 原生能力验证。

## 1. 阅读顺序与代码入口

| 文件                                                                 | 学习重点                                                   |
| -------------------------------------------------------------------- | ---------------------------------------------------------- |
| [shared/business-contracts.ts](../../shared/business-contracts.ts)   | 可序列化 DTO、固定动作列表、渲染视图与持久化结构的区别     |
| [electron/business-policy.ts](../../electron/business-policy.ts)     | 参数校验、ICS 序列化、聊天身份、固定子进程参数、拥有者计划 |
| [electron/business-store.ts](../../electron/business-store.ts)       | 独立 schema、串行事务、原子替换、冲突检查、消息去重        |
| [electron/business.ts](../../electron/business.ts)                   | IPC 注册、原生对话框、定向事件、通知、退出清理             |
| [tests/business-store.test.ts](../../tests/business-store.test.ts)   | 真实临时文件、并发写入、重启恢复、失败写入与回执测试       |
| [tests/business-policy.test.ts](../../tests/business-policy.test.ts) | ICS 规范、窗口身份隔离、计划权限、真实固定诊断子进程       |

接入顺序是：定义 DTO → 在固定动作名单中声明能力 → 实现纯策略和存储 → 在主进程注册 → 渲染进程调用并处理失败 → 验证真实 Electron 行为。

`registerBusinessLabs(ctx)` 是异步初始化函数，主进程先等待它完成，再接收业务请求。返回值包含 `store` 和幂等 `dispose()`，服务也注册了应用退出时的清理。原有安全入口继续验证窗口、主框架与可信应用地址，业务服务再校验具体字段。

## 2. 独立数据文件与并发保存

应用在 `app.getPath('userData')` 下创建 `business.json`，格式版本为 `schemaVersion: 1`。原来的 `workspace.json` 继续保存笔记、任务和设置；此实验不会把旧工作区迁移为新结构。工作流经确认创建的学习笔记仍使用原有笔记存储。

`BusinessData` 保存表格、编辑器及历史、书签、日程、聊天消息与下一个消息序号。`BusinessState` 是给界面的视图：不包含编辑器完整历史；未加入聊天角色的窗口也不会得到聊天正文。

| 数据     | 当前边界                                                               |
| -------- | ---------------------------------------------------------------------- |
| 表格     | 固定 5 行 × 6 列；每个单元格最多 500 字符                              |
| 编辑器   | 标题最多 200 字符，正文最多 40,000 字符，最近 20 个版本                |
| 日程     | 最多 200 项，描述最多 4,000 字符                                       |
| 书签     | 最多 100 项，地址最多 2,048 字符，共用教学 HTTPS 白名单                |
| 本地聊天 | 最多 500 条，每条最多 2,000 字符；满队列明确拒绝新消息，保留未送达内容 |
| 文件     | UTF-8 序列化后最多 10 MB                                               |

一次修改在队列内读取最新状态、验证、增加 `revision`，再写入同目录唯一临时文件。临时文件完成 `sync` 和关闭后，通过 `rename` 替换正式文件；成功后才更新内存。无效参数、版本冲突或写入失败不会影响之后的事务。这个队列解决同一主进程内多个窗口的并发写入，不提供跨设备协同或跨进程数据库事务。

损坏的 JSON、无效结构或不支持的格式版本会先完整保留为 `business.json.corrupt-时间-UUID`，再创建种子数据。无法保存原件、权限错误和普通 IO 错误会导致初始化失败，不会静默覆盖原件。

界面读取 `business.get` 后，把当前对象的 `revision` 作为 `expectedRevision` 保存；发生冲突时重新读取并让用户决定如何合并。表格和编辑器的版本独立于整个文件的版本，避免保存一个书签也让文档编辑产生冲突。

```ts
const current = await window.electronLab.invoke<BusinessState>('business.get');
if (!current.ok || !current.data) throw new Error(current.error);
const cells = structuredClone(current.data.sheet.cells);
cells[1][1] = '5';
const saved = await window.electronLab.invoke('business.sheet.save', {
  cells,
  expectedRevision: current.data.sheet.revision,
});
if (!saved.ok) console.error(saved.error); // 显示给用户，保留未保存的编辑内容
```

表格后端只保存字符串，公式由渲染进程的受控解析器计算。后端不会执行单元格中的 JavaScript。编辑器恢复旧版本时，先读取 `business.editor.history`，把所选版本的标题和正文作为一次新的保存，使用当前编辑器版本作冲突检查；历史不被回拨或删除。

## 3. 日历：真实日程、ICS 与本次运行提醒

`business.calendar.save` 接受 `{ id?, title, start, end, description?, expectedRevision? }`。开始、结束时间必须带时区且有效；服务归一化为 UTC，并要求结束时间晚于开始时间。新日程由主进程生成 ID 和稳定 UID；修改日程保留 UID 并增加版本号。已删除日程不能被迟到的保存重新创建。

```ts
const created = await window.electronLab.invoke<BusinessCalendarEvent>('business.calendar.save', {
  title: 'Electron 学习计划',
  start: new Date('2027-01-01T09:00:00+08:00').toISOString(),
  end: new Date('2027-01-01T10:00:00+08:00').toISOString(),
  description: '练习本地保存、UTC 时间和标准日历导出。',
});
if (created.ok && created.data) {
  await window.electronLab.invoke('business.calendar.export', { ids: [created.data.id] });
}
```

导出使用原生保存对话框授予的路径，参数不接收自由文件路径。输出包含 `VCALENDAR`、`VERSION:2.0`、`PRODID`、`VEVENT`、`UID`、`DTSTAMP`、`DTSTART`、`DTEND`、`SEQUENCE` 和文本属性。时间使用 UTC，内容行使用 CRLF，反斜杠、逗号、分号与换行按 TEXT 规范转义；物理行以 UTF-8 字节计数，在字符边界折为最多 75 字节，续行以一个空格开头。

参考 [RFC 5545 内容行与折行](https://www.rfc-editor.org/rfc/rfc5545#section-3.1)、[TEXT 转义](https://www.rfc-editor.org/rfc/rfc5545#section-3.3.11) 和 [VEVENT](https://www.rfc-editor.org/rfc/rfc5545#section-3.6.1)。当前功能是本地 UTC 日程与标准文件导出；CalDAV 同步、重复规则和时区数据库属于后续扩展示例。

提醒必须由用户明确点击 `business.calendar.remind { id, enabled: true }` 开启，且全局通知设置已启用、平台支持通知。当前支持未来 24 小时内的事件。计时器只在本次应用运行、开启提醒的窗口存活时工作；启动时不恢复提醒。退出、关闭窗口、修改或删除日程会取消提醒，修改后需要重新开启。关闭提醒使用同一动作的 `enabled: false`。

收到调度成功意味着应用内计时器已建立；系统可能因通知权限或勿扰模式不展示通知，界面应区分 `scheduled` 与真正的展示结果。本实验不向操作系统注册后台计划任务。

## 4. 聊天：本机双窗口 IPC、离线队列和回执

这个实验连接同一应用中的两个窗口，用于学习客户端消息流程。当前没有远程聊天服务器、网络传输、账户认证或端到端加密。

1. 在主窗口选择 Alice，调用 `business.chat.join { peer: 'alice' }`。
2. 使用 `window.create { kind: 'business-chat' }` 打开第二窗口，在其中选择 Bob 并加入。
3. Alice 用稳定的 `clientId` 向 Bob 发送消息。主进程生成服务端 ID 与递增序号，先持久化再转发。
4. Bob 接到消息后确认 `delivered`；用户明确查看时确认 `read`。只有当前绑定的收件角色能提交回执。
5. 关闭 Bob 窗口继续发送。消息保持 `queued`；Bob 重开并加入后会取得历史和未完成送达的重放。

同一角色最多由一个活动窗口加入，每个窗口只能绑定一个角色。身份从受信任的 `event.sender.id` 查询，发送参数不能自行指定 `from` 或 `ownerId`。

```ts
await window.electronLab.invoke('business.chat.join', { peer: 'alice' });
const outgoing = { clientId: crypto.randomUUID(), to: 'bob', text: '你好，Bob' };
const sent = await window.electronLab.invoke<BusinessMessage>('business.chat.send', outgoing);
// 如果需要重试，复用 outgoing.clientId 与原内容，不重新生成 ID。

const off = window.electronLab.onEvent((event) => {
  if (event.topic !== 'business:chat') return;
  const data = event.data as BusinessChatEvent;
  if (data.kind === 'message' && data.message?.to === 'bob') {
    void window.electronLab.invoke('business.chat.ack', {
      id: data.message.id,
      status: 'delivered',
    });
  }
});
// 组件卸载时调用 off()。展示消息后由阅读操作发送 status: 'read'。
```

接收窗口加入后的返回数据也应处理未送达的收件消息，避免只监听事件造成初始化期间遗漏。`business.get` 只返回当前窗口加入的对话；未加入窗口的聊天正文为空。

`lab:event` 的 `business:chat` 事件通过接收者的 `webContents.send` 定向发送。聊天正文不会通过 `ctx.emit` 广播到教学事件监视器或无关窗口。`message` 只发给收件窗口，`receipt` 只发给对话双方，`presence` 只发给已经加入的角色。

同一发送角色与 `clientId` 的重试返回已有消息，相同 ID 用于不同内容会失败。回执在磁盘持久化并保持 `queued → delivered → read`，迟到的送达回执不能把已读退回。窗口销毁只解绑身份，不删除离线消息。500 条的教学容量是明确上限，生产产品可进一步引入数据库、已读归档、服务端去重记录和保留策略。

## 5. 浏览器书签：持久化与原生视图

`business.bookmarks.save { id?, title, url }` 和 `remove { id }` 保存、删除书签。地址复用 `native-policy.ts` 中的教学 HTTPS 白名单，拒绝自由网站、本机地址、文件协议、凭据和自定义端口。

选择书签后调用现有 `web.view { url }`，由隔离的 `WebContentsView` 加载。远程页面没有本地 preload、Node 权限或业务 IPC。地址校验仍由原生视图服务再次执行，书签不是绕过导航策略的入口。

## 6. 受限诊断终端：真实子进程与拥有者取消

| 命令             | 实现                                                                  |
| ---------------- | --------------------------------------------------------------------- |
| `help`           | 主进程返回固定命令说明                                                |
| `version`        | 主进程读取当前 Electron、Chromium、Node 和平台版本                    |
| `date`           | macOS/Linux 运行固定系统 `date`，Windows 运行固定 PowerShell UTC 查询 |
| `list-workspace` | 只列出 `ctx.dataDir` 的直接条目，不递归、不读取文件内容               |

`business.terminal.run { command }` 只接受四个精确名称。命令参数、可执行文件、cwd、路径和脚本都由主进程生成。macOS/Linux 仅检查固定的 `/bin`、`/usr/bin` 位置；Windows 使用系统目录中固定的 PowerShell 路径与编译好的 `-EncodedCommand`。Windows 数据目录先独立编码为数据，路径中的引号或其他符号不会成为代码。

真正的子进程使用 `spawn`、`shell: false`，每个输出流最多 32 KB，运行最多 3 秒。每个窗口同时最多一个诊断任务，应用最多四个。`business:terminal` 事件携带任务 ID；`business.terminal.cancel { jobId? }` 只取消当前窗口的任务，关闭窗口和退出应用也会中止它。

```ts
const output = await window.electronLab.invoke<BusinessTerminalResult>('business.terminal.run', {
  command: 'list-workspace',
});
if (output.ok) console.log(output.data?.stdout);
await window.electronLab.invoke('business.terminal.cancel'); // 无 ID 时只取消本窗口当前任务
```

这个实验称为“受限诊断终端”。交互 shell、PTY、自由文件管理和电脑清理没有被开放。打包后也不依赖 `process.execPath -e` 当作 Node；应用已关闭 RunAsNode fuse，应使用独立运行程序或 Electron 提供的专用进程能力。

## 7. 受控本地工作流：计划、确认、创建笔记

`business.agent.plan` 在主进程读取现有笔记数量和任务列表，返回固定三步计划：读取本地快照 → 生成摘要 → 经确认创建学习笔记。摘要和将创建的正文先展示给用户；计划存活 5 分钟，属于创建它的窗口。

`business.agent.run { planId, approve: true }` 只能执行服务器生成的有效计划，不能传入自定义工具、正文或操作。计划只能执行一次；再次执行或取消后执行都会失败。创建笔记使用原有 `ctx.mutateWorkspace` 和笔记校验，不替换整个工作区，所以不会覆盖同时发生的其他笔记编辑。

```ts
const result = await window.electronLab.invoke<BusinessAgentPlan>('business.agent.plan');
if (result.ok && result.data) {
  // 先展示 result.data.steps、noteTitle、noteBody。
  // 下面的动作由用户点击“确认创建笔记”触发。
  await window.electronLab.invoke('business.agent.run', { planId: result.data.id, approve: true });
}
```

取消只对拥有者窗口有效。进入工作区事务前取消会阻止笔记创建；已经开始保存或保存完成后会明确提示无法撤销，取消不会删除已创建的笔记。工作流读取的是计划生成时的快照，确认之前可以重新生成计划获得更新后的事实。

本实验没有调用大模型或第三方服务。它展示的是执行器边界、确认、幂等的一次执行与取消。接入 LLM 时还需要结构化工具协议、模型结果校验、权限与成本控制，不能把模型输出直接传给任意命令或文件接口。

## 8. 动作索引与验证

| 动作组                                        | 参数/返回要点                                                 |
| --------------------------------------------- | ------------------------------------------------------------- |
| `business.get`                                | 无参数；返回 `BusinessState`                                  |
| `business.sheet.save`                         | `cells, expectedRevision?`；返回 `BusinessSheet`              |
| `business.editor.save/history`                | 保存 `title, text, expectedRevision?`；读取最新在前的历史数组 |
| `business.bookmarks.save/remove`              | 保存 `id?, title, url`；删除 `id`；删除返回 `{ removed }`     |
| `business.calendar.save/remove/export/remind` | 日程、ID 列表、显式提醒；导出返回取消状态与实际路径           |
| `business.chat.join/send/ack/leave`           | 绑定角色、稳定客户端 ID、收件者回执、解绑                     |
| `business.terminal.run/cancel`                | 固定命令、当前窗口任务 ID                                     |
| `business.agent.plan/run/cancel`              | 服务端计划、显式批准、当前窗口取消                            |

所有 `invoke` 返回现有 `LabResult` 包装，先检查 `ok`，再使用 `data`；失败要在界面保留用户输入并说明原因。`business:changed` 仅广播文件版本号，其他窗口可据此刷新自己的数据视图。

运行后端验证：

```sh
npx tsx --test tests/business-store.test.ts tests/business-policy.test.ts
```

这些测试验证实际临时文件、重启读取、并发事务、20 版本、损坏保留、写入失败后继续、消息去重与收件人权限、CRLF/UTF-8 ICS、定向转发、固定诊断子进程、计划拥有者与批准边界。它们不代表系统通知已显示、原生保存对话框已点击、两个真实 Electron 窗口已操作或生成的安装包已验证。

手动验收建议：跨窗口保存同一表格观察冲突；保存超过 20 次后重启查看历史；导出包含中文和换行的 ICS 并用系统日历导入；设置一分钟后的事件并明确开启提醒；让 Bob 离线后重开验证 queued/delivered/read；运行四个诊断命令并尝试未知命令；展示工作流计划、取消，再重新计划确认创建并检查原有笔记列表。
