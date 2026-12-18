# 架构与教学设计

应用采用 Electron 主进程 + 隔离 preload + React 渲染端。系统能力集中在主进程，课程内容与工作区界面在渲染端。远程网页使用独立 WebContentsView，并独立配置会话、权限和导航。

```mermaid
flowchart LR
  R[React 教学界面] -->|有限动作与参数| P[隔离 preload]
  P -->|IPC invoke| V[来源与动作校验]
  V --> C[主进程能力服务]
  C --> S[系统菜单 / 窗口 / 通知]
  C --> F[授权文件与本地工作区]
  C --> W[Worker / Utility 进程]
  C --> U[更新状态机]
  C -->|带时间的事件| P
  P -->|订阅与取消| R
  D[随包的课程 / 场景 / 企业产品资料] -->|只读索引| R
  M[远程 WebContentsView] --> Q[独立会话与默认拒绝权限]
```

## 一次操作的完整链路

例如“导出笔记”：页面构造短文本参数 → preload 调用白名单动作 → 主进程验证 sender、frame 与参数大小 → 显示原生保存对话框 → 用户选择位置 → 主进程写文件 → 返回结果与授权令牌 → 页面显示实际路径与状态 → 记录不含正文秘密的本地事件。取消、磁盘不足和权限错误都有返回路径。

LabResult 统一描述成功、数据与错误；LabEvent 统一描述 topic、data 与 timestamp。每个 onEvent 订阅返回取消函数，React 卸载时调用。页面不接触 IpcRendererEvent，不能直接访问 Node API。

## 窗口与共享数据

主窗口、笔记窗口、课程窗口、无边框窗口和模态窗口复用同一渲染构建，以明确的 query 表示类型。主进程持有引用并监听关闭、焦点、边界与渲染进程退出。多窗口共享 Workspace，保存通过串行队列和原子替换完成，再广播完整 workspace 更新。

笔记使用 notes.upsert / notes.delete：WorkspaceStore.mutate 在队列内读取最新快照，按 ID 合并后验证和持久化，避免两个窗口传整数组互相覆盖。创建使用 mode:create，普通编辑使用 mode:update；更新已经删除或不存在的笔记会失败，不复活旧内容。普通 UI 的新建、编辑、导入、课程笔记和独立窗口均走同一事务入口。

渲染端将权威快照与未确认操作分开，收到完整事件后重放 pending 草稿，旧响应不覆盖较新状态。编辑器仅保存 dirty 内容，等待实际响应后清理 dirty，并在无本地修改时同步远端内容。独立笔记窗口固定文档 ID，避免其他窗口新建文档时切换编辑目标。

文件 grant 由原生选择器或导出操作签发，绑定发送窗口、读写模式与期限；页面只持有令牌。数据恢复时先校验结构，不把未验证 JSON 与设置对象直接合并。默认数据包括设置、笔记、任务、课程完成 ID 与收藏 ID。

## 独立任务与资源回收

CPU 实验支持 node:worker_threads 和 Electron utilityProcess。任务输入只有有限次数和机制选择，不接受任意源码或可执行路径。任务有超时、消息校验、退出处理和取消；窗口关闭与应用退出释放线程/进程。MessageChannelMain 演示专用端口传输，结束后关闭端口。

托盘引用、快捷键、提醒定时器、powerSaveBlocker、文件 watcher、内容追踪、WebContentsView 和下载任务也需要明确清理。资源生命周期属于对应服务或窗口，不能只依赖 React 组件卸载。

## 信任边界

应用页面使用安全 lab://app 来源；开发模式仅信任本机 Vite 来源。主进程检查顶层 frame 与已注册窗口，再按 ACTIONS 查找服务。远程页面没有应用 preload，默认拒绝弹窗和设备权限。外部链接解析为 URL 后校验 HTTPS 与 host；教学网络请求限制来源、时间和大小。

企业产品研究的外部资料沿用同一桌面打开边界：[desktopResearchHosts](../shared/desktop-products/index.ts) 从随包企业官网、产品官网和来源 URL 提取去重 host，[native-policy.ts](../electron/native-policy.ts) 将其加入现有教学白名单。校验使用精确 host 匹配，只允许 HTTPS，拒绝用户名、密码和非 443 端口；不使用通配符，也不因收到远程页面内容扩大白名单。通过校验的桌面资料链接交给外部浏览器打开；应用内部的远程网页继续遵守前述 preload 与权限隔离。

崩溃实验使用独立会话与无特权静态窗口，使实验渲染进程不与主课堂共享。crashReporter 默认 uploadToServer:false；JS 错误模拟、真实渲染退出事件和 minidump 是三种不同结果。

## 学习内容与实际实现

curriculum.ts 的每项课程拥有独立 id、类别、API、原理、步骤、易错点、挑战、核心代码、source 和动作。coverage 标识 interactive、conditional、engineering 或 extension：

- interactive：应用里有调用真实服务的演示入口。
- conditional：入口存在，但需要系统、授权或安装条件；也可能只展示该课程的一部分。
- engineering：需要从项目或 CI 执行的构建、签名和回归步骤。
- extension：提供真实 API 源码和练习，需要设备、商店或额外集成。

示例代码是解释关键 API 的教学摘录；有些代码跨 main/preload/renderer 三个文件，不能整段粘到单个进程运行。应用的完整安全实现以 electron/ 和 shared/contracts.ts 为准。

## 业务场景、功能与实战

业务学习有两层。shared/business-catalog.ts 定义场景、规范功能、多对多关系、实现状态和官方来源；Business.tsx 将同一数据渲染为三张表及并排矩阵，并生成真实 CSV / JSON 导出。目录的关系角色表达业务作用，功能的实现状态表达当前源码范围，两者可以独立筛选。表中每个功能通过稳定 ID 关联 Electron 课程、融合技术和代表实验，完整快照见 [业务场景指南](BUSINESS_SCENARIOS.md)。

BusinessLab.tsx 组织十个业务实验。公式解析、文本撤销、Canvas2D、HTMLMediaElement 和翻牌状态在渲染端执行；窗口、受授权导出、持久化、日历、消息投递和子进程通过 19 个 business.* 动作执行。shared/business-seeds.ts 给 UI 和持久化工作区提供同一份报价样例，避免教学步骤与首次启动数据不一致。

BusinessStore 在 userData/business.json 保存 schema 1 的报价表、文本及历史、书签、日程和消息，与原来的 workspace.json 独立。写入排队，在最新状态上验证修订号，原子替换后提交内存快照；失败不报告保存成功。编辑器保留最近 20 个版本。目录数据是只读教学资料，不随用户修改而变化。

本机 Alice / Bob 聊天把 sender 绑定到一个参与者，消息使用序号和 clientId 去重。未加入窗口不会从 business.get 获取正文；聊天正文与回执只定向发送给加入的窗口，不经公共事件总线广播。接收者才能确认送达 / 已读；离开、关闭和再次加入处理离线重放。它用于学习窗口通信和消息状态，远端产品还需要独立身份认证与服务端协议。

日历使用稳定 UID 和 UTC 事件导出标准 ICS，包含 CRLF、文本转义和按 UTF-8 字节折行。提醒必须主动开启，只在窗口和应用本次运行期生效；编辑、删除、关闭和退出会清理计时器。诊断终端只接收四个固定只读命令，不接收 shell 文本。Agent 的固定三步计划受发送窗口、有效期和一次性审批约束，批准后通过现有笔记事务创建真实笔记，并处理取消。具体调用与失败流程见 [业务后端实验](business/BACKEND_LABS.md)。

## 企业与桌面产品研究

企业产品库是当前 main 源码新增的只读资料模块，**尚未进入正式 Release，v1.1.0 安装包未包含它**。[shared/desktop-products/schema.ts](../shared/desktop-products/schema.ts) 定义企业、产品、资料来源和技术声明；[china.ts](../shared/desktop-products/china.ts) 与 [us.ts](../shared/desktop-products/us.ts) 提供研究记录；[index.ts](../shared/desktop-products/index.ts) 统一创建 ID 索引、统计、筛选和导出函数。资料随应用构建加载，页面查阅使用本地数组，不扫描用户安装的软件，也不在搜索时发起在线采集。

研究日期 2026-12-18 的目录包括 113 个企业分组、278 条产品、263 条来源：中国 46 / 125，美国 67 / 153。41 款产品至少有一条技术资料声明；258 条来源已读取、4 条仅为检索线索、1 条待核实。企业按开发运营主体与集团关系分组，品牌、收购与跨境说明放在企业记录；产品以平台列表合并多个系统版本，并区分独立客户端、套件组件、PWA、CLI 和历史状态。技术声明保留技术层次、证据类别、适用平台或版本范围、来源 ID，避免将某个组件或旧版本的技术推广到整个产品。

[Products.tsx](../src/pages/Products.tsx) 在“企业产品库”中渲染企业覆盖表、产品表和资料详情，组合关键词、国家、企业、企业类型、领域、平台、交付形式、产品状态、技术名称、技术证据和来源读取级别筛选。分页展示当前查询，最多选择四款产品并列比较。筛选条件匹配产品中的技术声明或关联资料；列表汇总的技术证据类别与单条声明的证据保留区别，详情展示各自范围。

产品的 `scenarioIds` 指向 [业务目录](../shared/business-catalog.ts) 的稳定场景 ID。产品详情导航至业务地图时传递场景 ID，[Business.tsx](../src/pages/Business.tsx) 据此选中场景和相应关系，学习者可以继续查看功能、课程、技术路线与实验。公开产品目录提供研究参考，业务目录提供需求拆分，两者不表示专业产品的所有能力已经在实验中实现。

导出使用纯函数构造数据，再复用现有 `file.export` 动作、隔离 preload、发送者与参数校验以及原生保存对话框。CSV 包含全部当前筛选产品，使用 UTF-8 BOM、CRLF、引号转义和公式前缀保护；完整 JSON 包含 `schemaVersion`、研究日期、口径说明及全部企业、产品和来源，包含集团归属等独立资料。目录与 `workspace.json`、`business.json` 分开，导出不会改写用户的课程进度、笔记或实验状态。

[update-desktop-products-docs.ts](../scripts/update-desktop-products-docs.ts) 通过 `npm run docs:products` 从同一数据重建统计、企业表、两国产品表与来源索引，并按项目 Prettier 配置格式化。完整字段、核查方法、离线快照和补充研究流程见 [DESKTOP_PRODUCTS](DESKTOP_PRODUCTS.md)。

## 混合技术边界

技术融合页复用现有 preload 与动作白名单。hybrid-runtime.ts 验证参数，只运行随包的固定 SQLite / Python 脚本和已检测的 FFmpeg / ffprobe 程序；renderer 不能传入命令、脚本路径、SQL 或服务 URL。SQLite 事务在独立 Utility 进程执行，笔记原始工作区继续由 WorkspaceStore 管理，全文索引放在 userData/hybrid 下。Python 通过有界 JSON 标准输入输出通信，FFmpeg 输出固定两秒 WAV 并由 ffprobe 校验。

hybrid-compute.ts 在固定 Utility 进程加载平台匹配的 Node-API 插件；WASM 同时提供主进程和 Chromium 渲染端样例。GLSL 着色器与 WebGPU 适配器检测在 renderer 本地进行。生产 CSP 仅新增 wasm-unsafe-eval，继续禁止任意 JavaScript eval；远程 WebContentsView 没有这些本地权限。

Ollama 只有用户点击检测或生成时访问 127.0.0.1:11434 的固定 API。只允许最近检测到的本地模型，拒绝重定向和云模型标记，不下载模型。所有异步工作设输入、输出、时间和并发上限，窗口销毁、取消或退出时回收；Utility / Sidecar 是故障边界，并不自动成为执行任意第三方代码的沙箱。

固定脚本、WASM 和原生模块作为 resources/hybrid 单独进入安装资源目录。C++ 必须按目标平台/架构构建，CI 的每个 runner 在打包前执行 hybrid:prepare。参考路线及进一步接入步骤见 [HYBRID_TECHNOLOGIES](HYBRID_TECHNOLOGIES.md)。
