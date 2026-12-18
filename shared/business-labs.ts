/** Product-sized learning examples. The catalog maps individual capabilities to these labs. */
export interface BusinessLabDefinition {
  id: string;
  title: string;
  description: string;
  steps: string[];
  limits: string[];
  sourceFiles: string[];
}
export const businessLabDefinitions: BusinessLabDefinition[] = [
  {
    id: 'spreadsheet',
    title: '办公 · 报价表',
    description: '编辑小型工作表，计算单元格公式并保存或导出，理解输入、依赖重算和持久化。',
    steps: [
      '编辑报价和数量',
      '解析公式与单元格依赖',
      '重新计算并显示错误',
      '保存带版本的表格',
      '导出 CSV 并核对结果',
    ],
    limits: [
      '教学表格限制为 5 行 6 列，支持的公式有明确边界。',
      '不执行 JavaScript，也不宣称兼容全部 Excel 格式。',
    ],
    sourceFiles: [
      'src/pages/BusinessLab.tsx',
      'src/business/SpreadsheetEditor.tsx',
      'src/business/engines.ts',
      'shared/business-seeds.ts',
      'electron/business.ts',
      'electron/business-store.ts',
    ],
  },
  {
    id: 'chat',
    title: '通信 · 双窗口会话',
    description: '两个本地窗口分别扮演 Alice 和 Bob，观察排队、送达、已读与重试去重。',
    steps: [
      '为窗口绑定会话身份',
      '生成客户端请求 ID',
      '先持久化消息再返回',
      '向已连接的接收窗口投递',
      '确认送达 / 已读并恢复离线队列',
    ],
    limits: [
      '通信在本机应用窗口与主进程之间发生，不是互联网 IM。',
      '远程账号、网络协议、端到端加密和群聊需要额外服务器实现。',
    ],
    sourceFiles: [
      'src/pages/BusinessLab.tsx',
      'src/business/ConnectedLabs.tsx',
      'electron/business.ts',
      'electron/business-store.ts',
      'shared/business-contracts.ts',
    ],
  },
  {
    id: 'calendar',
    title: '日历 · 日程与提醒',
    description: '创建有起止时间的日程，保存、导出 iCalendar，并明确提醒的运行条件。',
    steps: [
      '输入标题与起止时间',
      '验证时区和时间范围',
      '保存带 UID 的日程',
      '明确开启本次运行提醒',
      '导出 ICS 并验证字段',
    ],
    limits: [
      '提醒只在应用运行且明确开启时生效，不是操作系统永久计划任务。',
      '共享日历、冲突预约、重复规则与 CalDAV 同步属于进一步接入。',
    ],
    sourceFiles: [
      'src/pages/BusinessLab.tsx',
      'src/business/ConnectedLabs.tsx',
      'electron/business-policy.ts',
      'electron/business.ts',
    ],
  },
  {
    id: 'editor',
    title: '编辑器 · 文本与版本',
    description: '编辑文本、查找替换并保存版本，观察当前草稿和已保存历史的区别。',
    steps: [
      '修改文本草稿',
      '执行字面查找和替换',
      '保存当前修订',
      '查看有限版本历史',
      '恢复内容后再次保存',
    ],
    limits: [
      '示例使用文本编辑与版本机制，不包含语言服务器或完整 IDE。',
      '多光标、协同 CRDT、插件与项目索引可作为后续扩展。',
    ],
    sourceFiles: [
      'src/pages/BusinessLab.tsx',
      'src/business/SpreadsheetEditor.tsx',
      'src/business/engines.ts',
      'electron/business-store.ts',
    ],
  },
  {
    id: 'browser',
    title: '浏览器 · 文档与书签',
    description: '打开允许的文档站点，保存书签，学习可信应用和远程网页的权限边界。',
    steps: [
      '选择可信 HTTPS 文档',
      '校验 URL 与主机',
      '在独立 WebContentsView 加载',
      '保存或移除书签',
      '关闭网页并回到工作台',
    ],
    limits: [
      '示例为单网页视图和本地书签，不是通用浏览器内核实现。',
      '远程页面没有应用的本地 IPC 权限；任意地址会被拒绝。',
    ],
    sourceFiles: [
      'src/pages/BusinessLab.tsx',
      'src/business/ConnectedLabs.tsx',
      'electron/native.ts',
      'electron/native-policy.ts',
      'electron/business.ts',
    ],
  },
  {
    id: 'canvas',
    title: '图片 · 画板与编辑',
    description: '绘制笔触、撤销重做、处理用户选择的图片，并导出实际 PNG。',
    steps: [
      '创建固定尺寸画布',
      '记录指针笔触',
      '应用颜色或图像操作',
      '维护有限撤销历史',
      '导出真实图像并释放资源',
    ],
    limits: [
      '示例是栅格画布，不提供完整矢量、图层、色彩管理或 PSD 兼容。',
      '图片只由用户选择，不自动上传或读取其他本机文件。',
    ],
    sourceFiles: [
      'src/pages/BusinessLab.tsx',
      'src/business/CanvasMedia.tsx',
      'src/business/engines.ts',
    ],
  },
  {
    id: 'media',
    title: '影音 · 本地播放列表',
    description: '使用本地音视频文件和教学 WAV，体验播放、定位、速率、音量与列表切换。',
    steps: [
      '选择本地媒体或生成样例',
      '创建受控 Blob URL',
      '读取媒体元数据',
      '控制播放和时间轴',
      '切换列表并释放媒体资源',
    ],
    limits: [
      '格式支持由 Chromium 解码器决定，不是完整专业播放器。',
      '视频剪辑、字幕编辑和导出转码可对照 FFmpeg 技术融合实验。',
    ],
    sourceFiles: [
      'src/pages/BusinessLab.tsx',
      'src/business/CanvasMedia.tsx',
      'src/business/engines.ts',
      'src/pages/Hybrid.tsx',
    ],
  },
  {
    id: 'game',
    title: '游戏 · 翻牌配对',
    description: '运行一个有状态、规则、计分和重开的小游戏，学习交互与状态机。',
    steps: [
      '生成固定规则牌组',
      '执行翻牌操作',
      '判断配对与锁定状态',
      '累计步数和进度',
      '重开并释放定时器',
    ],
    limits: ['示例是单机教学游戏，不包含联机、支付、反作弊或大型游戏引擎。'],
    sourceFiles: [
      'src/pages/BusinessLab.tsx',
      'src/business/GameLab.tsx',
      'src/business/engines.ts',
    ],
  },
  {
    id: 'terminal',
    title: '终端 · 受限诊断',
    description: '执行固定的只读诊断命令，观察输出、失败、取消与进程限制。',
    steps: [
      '选择已开放诊断命令',
      '主进程验证命令名称',
      '构造固定参数运行',
      '收集有界输出和退出码',
      '完成或取消后清理任务',
    ],
    limits: [
      '这是受限诊断终端，不能执行任意 shell、PTY、SSH 或 sudo。',
      '工作区列表只读取应用管理的数据目录，不提供系统清理。',
    ],
    sourceFiles: [
      'src/pages/BusinessLab.tsx',
      'src/business/ConnectedLabs.tsx',
      'electron/business.ts',
      'electron/business-policy.ts',
    ],
  },
  {
    id: 'agent',
    title: 'Agent · 受控学习工作流',
    description: '先查看计划，再明确批准固定工具执行，生成一份基于本地工作区的学习摘要。',
    steps: [
      '读取当前笔记与任务摘要',
      '生成有限且可审查的计划',
      '明确批准创建内容',
      '执行固定工具并反馈步骤',
      '验证新笔记及取消 / 重放处理',
    ],
    limits: [
      '示例是确定性的受控工作流，不是大模型自主 Agent。',
      '模型、MCP、远程工具和执行策略需要单独接入与审核。',
    ],
    sourceFiles: [
      'src/pages/BusinessLab.tsx',
      'src/business/ConnectedLabs.tsx',
      'electron/business.ts',
      'electron/store.ts',
    ],
  },
];
