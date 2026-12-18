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

## 混合技术边界

技术融合页复用现有 preload 与动作白名单。hybrid-runtime.ts 验证参数，只运行随包的固定 SQLite / Python 脚本和已检测的 FFmpeg / ffprobe 程序；renderer 不能传入命令、脚本路径、SQL 或服务 URL。SQLite 事务在独立 Utility 进程执行，笔记原始工作区继续由 WorkspaceStore 管理，全文索引放在 userData/hybrid 下。Python 通过有界 JSON 标准输入输出通信，FFmpeg 输出固定两秒 WAV 并由 ffprobe 校验。

hybrid-compute.ts 在固定 Utility 进程加载平台匹配的 Node-API 插件；WASM 同时提供主进程和 Chromium 渲染端样例。GLSL 着色器与 WebGPU 适配器检测在 renderer 本地进行。生产 CSP 仅新增 wasm-unsafe-eval，继续禁止任意 JavaScript eval；远程 WebContentsView 没有这些本地权限。

Ollama 只有用户点击检测或生成时访问 127.0.0.1:11434 的固定 API。只允许最近检测到的本地模型，拒绝重定向和云模型标记，不下载模型。所有异步工作设输入、输出、时间和并发上限，窗口销毁、取消或退出时回收；Utility / Sidecar 是故障边界，并不自动成为执行任意第三方代码的沙箱。

固定脚本、WASM 和原生模块作为 resources/hybrid 单独进入安装资源目录。C++ 必须按目标平台/架构构建，CI 的每个 runner 在打包前执行 hybrid:prepare。参考路线及进一步接入步骤见 [HYBRID_TECHNOLOGIES](HYBRID_TECHNOLOGIES.md)。
