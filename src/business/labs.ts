import type { BusinessState } from '../../shared/business-contracts';
import type { LabResult } from '../../shared/contracts';
import type { PageProps } from '../types';

export const labIds = [
  'spreadsheet',
  'chat',
  'calendar',
  'editor',
  'browser',
  'canvas',
  'media',
  'game',
  'terminal',
  'agent',
] as const;
export type BusinessLabId = (typeof labIds)[number];
export interface BusinessLabContext {
  state?: BusinessState;
  execute: <T = unknown>(
    action: string,
    payload?: Record<string, unknown>,
  ) => Promise<LabResult<T>>;
  refresh: () => Promise<void>;
  navigate: PageProps['navigate'];
}
export const labGuides: Record<
  BusinessLabId,
  {
    title: string;
    purpose: string;
    result: string;
    limits: string;
    entry: string;
    steps: string[];
  }
> = {
  spreadsheet: {
    title: '办公 · 报价表',
    purpose: '输入单价和数量，自动计算小计、优惠与汇总；对照办公表格的数据依赖。',
    result: '可编辑的 5×6 单元格、真实公式重算、持久化保存和安全 CSV 导出。',
    entry: 'src/business/engines.ts → SpreadsheetEditor.tsx → business.sheet.save',
    steps: [
      '编辑 B2 的单价或 C2 的数量',
      '词法解析将表达式拆成数字、运算符和引用',
      '递归下降按优先级解析，逐格追踪依赖',
      '查看循环引用、越界和除零的显式错误',
      '通过 IPC 保存原始公式，导出计算后的 CSV',
    ],
    limits:
      '教学表格支持 + − × ÷、括号、单元格引用、SUM(A1:B2) 与 AVG；没有 XLSX、图表、宏或多人协作。',
  },
  chat: {
    title: '通信 · 双窗口会话',
    purpose: '观察消息排队、发送、送达和已读，理解即时通信的身份与状态。',
    result: 'Alice 主窗口和 Bob 独立窗口之间的本机 IPC 消息、持久化历史及回执。',
    entry: 'ConnectedLabs.tsx → business.chat.* → electron/business.ts',
    steps: [
      '每个窗口加入一个固定角色',
      '主窗口打开 Bob 会话窗口',
      '消息使用 clientId 去重并由主进程确定发送者',
      '接收窗口确认送达，再明确标记已读',
      '关闭接收窗口后发送，再打开观察离线消息',
    ],
    limits: '这是真实的本机双窗口通信，尚未接入互联网消息服务器、账号系统、加密传输、附件或群聊。',
  },
  calendar: {
    title: '日历 · 日程与提醒',
    purpose: '安排日程、按日期检索、修改事件并与其他日历交换数据。',
    result: '可持久化的事件 CRUD、时间校验、ICS 文件导出与当次运行的可选提醒。',
    entry: 'ConnectedLabs.tsx → business.calendar.* → electron/business-store.ts',
    steps: [
      '选择日期，填写事件标题和开始/结束时间',
      '提交给主进程校验时间与版本',
      '从列表编辑或删除现有事件',
      '主动开启当前运行期间的提醒',
      '通过系统保存对话框导出 ICS',
    ],
    limits: '没有 CalDAV、云端同步、周期规则或关闭应用后的后台提醒；时间按本机时区显示。',
  },
  editor: {
    title: '编辑器 · 文本与版本',
    purpose: '写作、查找和替换内容，保存版本并恢复历史文本。',
    result: '真实文本编辑、选区查找/替换、撤销/重做、行数统计和磁盘版本历史。',
    entry: 'SpreadsheetEditor.tsx → business.editor.save/history → electron/business-store.ts',
    steps: [
      '修改文本，观察行数和字数',
      '查找下一处并选中匹配内容',
      '替换当前匹配，撤销或重做修改',
      '保存时传 expectedRevision 避免覆盖其他窗口',
      '加载历史版本为草稿，再显式保存',
    ],
    limits:
      '预览安全地显示原文本，没有执行 HTML；不包含 LSP、语法诊断、协同编辑或完整 Markdown 排版。',
  },
  browser: {
    title: '浏览器 · 文档与书签',
    purpose: '在桌面客户端阅读外部文档，同时学习远程页面与本地权限隔离。',
    result: '沙箱 WebContentsView 载入教学 HTTPS 白名单，书签可保存和删除。',
    entry: 'ConnectedLabs.tsx → web.view → electron/native.ts / native-policy.ts',
    steps: [
      '选择教学站点或输入同站 HTTPS 路径',
      '前端检查协议、域名和凭据',
      '主进程再次校验后创建沙箱 WebContentsView',
      '按 Escape 或顶栏关闭按钮回到应用',
      '保存/删除书签，重启后检查持久化结果',
    ],
    limits: '采用固定教学白名单；没有通用地址导航、扩展商店、多标签浏览器或网页中的本地 IPC。',
  },
  canvas: {
    title: '图片 · 画板与编辑',
    purpose: '画笔绘制、基础图片处理、撤销操作并保存最终图像。',
    result: 'Canvas2D 像素绘制、用户图片导入、缩放/中心裁剪/旋转/灰度与 PNG 导出。',
    entry: 'CanvasMedia.tsx → Canvas2D / Pointer Events / createImageBitmap / toBlob',
    steps: [
      '拖动画笔绘制，改变颜色和线宽',
      '导入用户选择的 ≤5 MB PNG/JPEG',
      '调整输出尺寸或中心裁剪，再旋转/灰度',
      '在最多 20 个像素快照之间撤销/重做',
      'toBlob 编码真实 PNG，经保存对话框导出',
    ],
    limits:
      '这是位图编辑，旋转会适配固定画布并可能留白；没有矢量对象、图层、滤镜链或大型图像编辑。',
  },
  media: {
    title: '影音 · 本地播放列表',
    purpose: '选择本地音视频，控制播放、进度、音量、倍速和循环。',
    result: 'HTMLMediaElement 真实播放；无需文件也可试听纯 JS 生成的 2 秒 PCM WAV。',
    entry: 'CanvasMedia.tsx → File / Blob URL / HTMLMediaElement; engines.ts → PCM WAV',
    steps: [
      '选择本地文件或生成 440 Hz WAV 音调',
      '创建 Blob URL 并交给 audio/video',
      '播放暂停，拖动进度并调节音量和倍速',
      '切换列表和循环，在卸载时释放 URL',
      '进入技术融合实验对照 FFmpeg 转码/剪辑接入',
    ],
    limits:
      '文件留在本机，不上传；格式取决于 Electron 解码支持。本页未实现剪辑，FFmpeg 接入另见技术融合。',
  },
  game: {
    title: '游戏 · 翻牌配对',
    purpose: '从交互状态、规则和得分入手，学习一个可玩的桌面小游戏。',
    result: '12 张确定性洗牌的卡片、真实翻牌/配对、步数和完成状态，支持键盘。',
    entry: 'GameLab.tsx → engines.ts newMemoryGame / flipMemoryCard',
    steps: [
      '根据固定种子生成成对牌组',
      '鼠标或键盘选中一张牌',
      '第二张触发配对判定并增加步数',
      '不匹配的牌短暂停留后重新盖住',
      '完成全部配对或重开新局，对照纯规则测试',
    ],
    limits: '这是 DOM 渲染的本地小游戏，没有完整游戏引擎、联网对战、物理系统或存档服务器。',
  },
  terminal: {
    title: '终端 · 受限诊断',
    purpose: '执行可审计的只读诊断命令，理解桌面终端与进程输出。',
    result: 'help/version/date/list-workspace 的真实受限输出，包含耗时、退出码和任务标识。',
    entry: 'ConnectedLabs.tsx → business.terminal.run → electron/business.ts',
    steps: [
      '输入允许的只读命令',
      'IPC 校验命令名和当前窗口',
      '主进程运行固定诊断逻辑',
      '查看受限 stdout、stderr 与退出码',
      '对照完整终端所需的 PTY、终端模拟器与权限设计',
    ],
    limits: '这不是任意 shell 或 PTY；不接受自定义可执行文件、路径、管道和写入命令。',
  },
  agent: {
    title: 'Agent · 受控学习工作流',
    purpose: '先规划、再审批、再执行，用事实和结果理解客户端 Agent 的工具调用边界。',
    result: '主进程生成计划、显示步骤、明确批准后一次性创建学习笔记，支持取消。',
    entry: 'ConnectedLabs.tsx → business.agent.plan/run/cancel → electron/business.ts',
    steps: [
      '从真实工作区笔记与任务创建固定计划',
      '审阅步骤和拟写入的笔记内容',
      '勾选批准本次写入，再执行 planId',
      '主进程校验来源、有效期与一次性状态',
      '查看新建笔记或取消未执行计划',
    ],
    limits: '这是受控本地工作流，没有调用 LLM、MCP 或互联网 API；本地模型接入可对照技术融合页。',
  },
};

/** A user initiated download has a finite object URL lifetime. */
export function downloadBlob(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob),
    link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
