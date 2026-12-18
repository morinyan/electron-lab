<div align="center">
  <img src="public/logo.svg" width="80" alt="Electron Lab logo" />
  <h1>Electron Lab</h1>
  <p>把网页能力带到桌面。一个可以动手实验、阅读源码、构建和发布的 Electron 教学客户端。</p>
  <p>
    <a href="https://github.com/morinyan/electron-lab/actions/workflows/ci.yml"><img alt="CI" src="https://github.com/morinyan/electron-lab/actions/workflows/ci.yml/badge.svg" /></a>
    <a href="https://github.com/morinyan/electron-lab/releases"><img alt="GitHub Release" src="https://img.shields.io/github/v/release/morinyan/electron-lab" /></a>
    <a href="LICENSE"><img alt="MIT License" src="https://img.shields.io/badge/license-MIT-green.svg" /></a>
    <img alt="Electron 45" src="https://img.shields.io/badge/Electron-45-47848f.svg" />
  </p>
  <p>简体中文 · <a href="README.en.md">English</a></p>
  <p><a href="#快速开始">快速开始</a> · <a href="docs/BUSINESS_SCENARIOS.md">业务场景地图</a> · <a href="docs/CAPABILITIES.md">能力地图</a> · <a href="docs/GITHUB_RELEASES.md">发行与更新</a> · <a href="CONTRIBUTING.md">参与贡献</a></p>
</div>

![Electron Lab 学习工作台](docs/assets/overview.png)

## 为什么做这个项目

从前端页面到桌面应用，需要理解的不只是 BrowserWindow。还包括进程边界、系统集成、本地数据、权限、资源清理、错误恢复、安装包和更新链。

Electron Lab 将这些能力放进同一个真实客户端：**70 项课程、10 类能力、4 条推荐路线**。每项课程都有交互入口或明确的实践条件，并包含原理、核心代码、操作步骤、常见问题、练习与官方来源。应用本身也是一个可阅读的工程示例。

当前源码还包含 **15 条技术融合路线，以及 42 个业务场景、130 项去重功能、466 条场景与功能关系、10 个代表性实战**。你可以从 Electron API、接入技术或产品使用目的三个入口学习同一套实现。

适合已经了解 JavaScript / TypeScript 和基本前端开发，希望系统学习 Electron 的开发者。它覆盖主要现代 Electron API 模块与常见桌面工程链，**不宣称所有 API 方法、硬件或每种平台组合都已经实现和验证**。

## 快速开始

### 直接使用安装包

从 [最新稳定版 v1.0.2](https://github.com/morinyan/electron-lab/releases/tag/v1.0.2) 下载匹配系统与处理器的安装包。已经安装 [v1.0.1](https://github.com/morinyan/electron-lab/releases/tag/v1.0.1) 的使用者，可以直接从应用的“发布与更新”检查新版，体验 **v1.0.1 → v1.0.2**。GitHub 的 Source code 压缩包是源码，不是桌面安装器。

| 系统                        | 文件                           | 默认发行方式                            | 更新方式                                    |
| --------------------------- | ------------------------------ | --------------------------------------- | ------------------------------------------- |
| macOS Apple Silicon / Intel | 对应 arm64 / x64 的 DMG 或 ZIP | ad hoc 临时签名，无需 Developer ID 账号 | 检查版本、打开 Release 下载，退出后替换应用 |
| Windows x64                 | NSIS EXE                       | 未签名，直接分发                        | 确认下载，等待校验，再确认安装并重启        |
| Linux x64 / arm64           | AppImage                       | 无发行证书                              | 从实际 AppImage 启动，分别确认下载与安装    |
| Linux x64 / arm64           | DEB                            | 无发行证书，本地包安装                  | 下载新版后由系统包管理器安装                |

免发行证书并不意味着没有系统提示。macOS Gatekeeper、Windows SmartScreen / Smart App Control、企业策略、Linux 运行库和文件权限仍然生效。请阅读 [安装与签名说明](docs/SIGNING.md)，其中包含官方依据、手动安装步骤和各平台的限制。

在“发布与更新”点击“检查真实更新”，确认目标为 1.0.2。macOS 点击“到 Release 下载更新”，下载同架构 DMG / ZIP，验证来源后完全退出应用，把新版 `.app` 替换到原来的位置，再启动检查版本和本地数据。Windows NSIS 与真实 Linux AppImage 分别确认“下载”和“安装并重启”，等待下载与校验完成后再安装。

各公开版本均提供真实 GitHub OIDC / Sigstore 来源签名、校验清单与更新元数据。[安装与跨版本升级验证](docs/UPGRADE_TEST.md) 保留 1.0.0 → 1.0.1 的历史验签及 macOS arm64 数据保留实测，并说明如何检查笔记、任务、进度与设置。升级到 v1.0.2 后，可按同样方法核对本地数据并记录结果。

### 从源码运行

需要 **Node.js 24 LTS** 和 npm；支持 Node.js 22.12 及以上。建议使用仓库的 .nvmrc 固定本地环境。

```sh
git clone https://github.com/morinyan/electron-lab.git
cd electron-lab
npm ci
npm run electron:install
npm run hybrid:prepare
npm run dev
```

Electron 45 的 npm 包按需下载桌面运行时。electron:install 提前完成下载，仍使用内置校验；首次 dev 启动也可触发下载。网络受限时可为该安装命令设置可信 ELECTRON_MIRROR，项目不会关闭校验。

npm run dev 打开真实桌面窗口，并对渲染端启用热更新。只想浏览课程界面可运行 npm run dev:web；浏览器预览会明确说明原生实验需要 Electron。

hybrid:prepare 从 WAT 编译 WebAssembly，并使用 Electron 官方头文件编译当前平台的 C++ Node-API 插件。需要 macOS Command Line Tools、Linux 的 C/C++ 工具链或 Windows Visual Studio C++ 工具。Python、FFmpeg 和 Ollama 使用本机已有运行时，缺失时实验会明确说明条件。

打包前会校验原生模块的平台、架构、Electron 版本与源码 / 二进制摘要。默认命令构建当前主机目标；跨系统打包会被拒绝，避免生成携带错误原生插件的安装包。相同系统需要另一架构时，先使用 node scripts/build-native.mjs x64 或 arm64 构建该目标，再直接调用 electron-builder 对应架构；不能把不同架构的 .node 混用。

## 从业务目标学习客户端

在侧栏打开“业务场景地图”，可以查看 **场景表、功能表、场景与功能对照表**。地图从用户任务出发，覆盖办公与知识、通信与协作、设计与创作、影音阅读、开发与数据、智能与语言、文件与传输、系统与安全八组产品。完整研究、三张表和 34 个官方资料来源见 [业务场景与功能指南](docs/BUSINESS_SCENARIOS.md)。

![业务场景地图与三表入口](docs/assets/business-map.png)

三张表支持搜索、分类、场景、功能和实现范围筛选；对照表可以查看关系明细，或选择最多 8 个场景并排比较。功能详情包含业务流程、验收条件、源码入口和课程链接。可通过原生保存对话框导出当前筛选的 CSV，或导出包含三表、分类、来源和实验的完整 JSON。

功能按当前源码范围标注：30 项已有能力、22 项代表实验、16 项条件接入、62 项接入指南。核心、支撑、进阶表示功能在场景中的作用。表中的功能条目可在多个场景复用，项目实际实现的范围以功能说明和实验结果为准。

在“业务实战”中可以操作以下十个例子，每项都有接入教学流程、实际产出和实现范围：

![报价表业务实验](docs/assets/business-labs.png)

| 业务目标          | 可体验的功能                                                | 重点学习                                    |
| ----------------- | ----------------------------------------------------------- | ------------------------------------------- |
| 办公报价表        | 单元格、引用、SUM / AVG、重算、错误定位、保存、CSV          | 有限公式解析、依赖循环、领域状态与版本冲突  |
| 双窗口即时消息    | Alice / Bob、本机发送、离线队列、去重、送达与已读回执       | 窗口身份、定向 IPC、消息状态机              |
| 日历与日程        | 新建、编辑、删除、本次运行提醒、真实 ICS 导出               | 时间处理、标准格式、计时器与资源清理        |
| 文本编辑器        | 查找替换、撤销重做、保存、历史版本恢复                      | 编辑草稿、保存事务、历史和并发编辑          |
| 文档浏览器        | 允许的官方网页、隔离网页视图、本地书签                      | WebContentsView、安全导航、网页与客户端边界 |
| 图片与画板        | 画笔、历史、导入、缩放、裁剪、旋转、灰度、PNG 导出          | Canvas2D、图像坐标、用户文件与输出          |
| 音视频播放器      | 本地播放列表、播放 / 暂停、进度、速度、音量、循环、示例 WAV | HTMLMediaElement、Blob URL 与媒体释放       |
| 翻牌配对游戏      | 六对卡片、配对、步数、完成反馈与重新开始                    | 输入、有限游戏状态、渲染与计时清理          |
| 诊断终端          | help、version、date、list-workspace，输出、退出码与取消     | 固定子进程协议、输出上限与取消              |
| 受控 Agent 工作流 | 审阅计划、明确批准、执行三个固定步骤、生成真实学习笔记      | 工具审批、拥有者、一次性计划与取消          |

建议选“即时通信”场景，先看 messages / send-queue / receipts 的作用，再操作两窗口实验，最后阅读 [业务后端教学](docs/business/BACKEND_LABS.md)。也可以从报价表、画板或播放器开始，比较纯渲染端引擎与主进程持久化的职责。

聊天通过本机 IPC 转发；完整远程通信需要账号、服务端和网络协议。日历提醒只在主动开启后的本次运行中生效。终端是四个只读诊断命令；Agent 是固定本地工作流，模型接入可结合“技术融合”中的 Ollama 路线继续扩展。媒体列表、画板及游戏状态保留在当前页面，用户文件不上传。

这些业务与技术融合功能位于当前源码，**公开 v1.0.2 安装包尚未包含这批改动**。运行源码可以立即体验，之后发行的新版安装包才会包含。

## Electron 与其他技术一起开发

源码中新增加“技术融合”页面：**15 条接入路线、7 组实际实验**，每条包含常用功能、通信链路、接入步骤、源码入口、错误处理和练习。已公开的 v1.0.2 是此前发行版；这些新功能需要从当前源码运行，后续版本发行后才包含在安装包里。

| 接入技术         | 可以动手体验                                | 常用客户端功能                     |
| ---------------- | ------------------------------------------- | ---------------------------------- |
| C++ / Node-API   | 独立 Utility 进程加载真实插件，计算统计结果 | 本机 SDK、算法、音视频处理、硬件库 |
| WebAssembly      | 主进程与 Chromium 渲染端运行真实模块        | 跨平台算法、解析、压缩、图像处理   |
| SQLite / FTS5    | 索引当前笔记，英文全文搜索与短中文检索      | 离线资料库、聊天记录、缓存、搜索   |
| WebGL2 / WebGPU  | 着色器计算并回读像素，检测真实适配器        | 图形、滤镜、3D 和 GPU 后端         |
| Python           | 固定 JSON 标准输入输出协议的文本分析        | OCR、文档、科学计算、数据清洗      |
| FFmpeg / ffprobe | 生成两秒音频、解析元数据并播放              | 转码、剪辑、缩略图、媒体导出       |
| Ollama           | 手动检测已有本机模型并生成文本              | 本地摘要、写作与文本处理           |

Rust、Go、.NET / C#、Swift / Objective-C、ONNX / TensorFlow.js、WebRTC 与设备、OAuth 同步和插件体系提供接入参考，当前未把这些参考路线标作已运行。完整比较与教学见 [混合技术指南](docs/HYBRID_TECHNOLOGIES.md)。

建议先运行 SQLite 索引，再用同一组数字比较 C++ / WASM 的结果，然后运行 Python 和 FFmpeg 实验，最后按本机条件尝试 GPU 与本地模型。每项先阅读“接入教学流程”，再看实际结果、错误和资源清理。npm run test:hybrid 可复测这些跨进程与渲染端接入。

## 可以学到什么

| 能力路径     | 课程与应用中的实践                                                      |
| ------------ | ----------------------------------------------------------------------- |
| 基础与进程   | 生命周期、主进程 / preload / 渲染进程、IPC、contextBridge、单实例       |
| 窗口与界面   | 菜单、对话框、多窗口、模态 / 无边框 / 透明窗口、WebContentsView         |
| 系统与桌面   | 通知、托盘、Dock / 任务栏、快捷键、主题、显示器、深链接、开机启动       |
| 文件与数据   | Markdown 笔记、任务、原子保存、文件授权、拖放、监听、备份、剪贴板、加密 |
| 网络与浏览器 | 独立 Session、Cookie、请求、下载、权限、查找、缩放、打印和 PDF          |
| 媒体与设备   | 截图、摄像头预览、屏幕录制，以及 USB / HID / 蓝牙 / 串口的条件实践      |
| 性能与诊断   | Worker、Utility 进程、进程指标、内容追踪、本地日志、真实崩溃与恢复      |
| 构建与发布   | ASAR、Fuses、跨平台安装器、GitHub Actions、GitHub Releases 与更新       |
| 安全与权限   | sandbox、来源与参数校验、CSP、窗口边界、设备授权与内容保护              |
| 高级集成     | Touch Bar、ShareMenu、扩展、Push、商店内购与本地 AI 集成的条件示例      |

应用还包括课程搜索、收藏、学习进度、笔记、任务、文件工作台、窗口管理、事件监视器、更新面板和设置。

**真实互动、条件互动、工程实践、拓展源码**分别标注。模拟更新始终显示 simulation；硬件、商店、签名和外部服务不会用假成功代替验证。详细范围见 [能力矩阵](docs/CAPABILITIES.md)。

## 推荐学习顺序

1. **从网页走进桌面**：理解进程与桥接，然后沿着窗口、菜单、对话框和本地笔记完成第一条调用链。
2. **常用桌面能力**：多窗口、通知、快捷键、状态栏、主题和深链接，让应用具备日常客户端行为。
3. **走向正式发布**：安全、日志、崩溃、后台任务、打包和更新，理解开发后的运行与维护。
4. **进阶实验路线**：Session、原生网页、媒体、设备和平台专属能力，按环境条件逐项探索。

每个实验都观察四件事：调用结果、用户实际看到的行为、资源是否释放、失败或重启后如何恢复。建议先执行实验，再阅读核心代码，最后在学习笔记里记录自己的解释。

## 阅读源码

```mermaid
flowchart LR
  UI[React 教学界面] --> P[隔离 preload]
  P --> IPC[受控 IPC 与来源校验]
  IPC --> Main[Electron 主进程服务]
  Main --> OS[窗口 / 系统能力]
  Main --> Store[本地数据与日志]
  Main --> Worker[Worker / Utility 进程]
  Main --> Update[GitHub Releases 更新]
  Main -->|结构化事件| P
  P --> UI
```

| 入口                                                     | 职责                                            |
| -------------------------------------------------------- | ----------------------------------------------- |
| [src/App.tsx](src/App.tsx)                               | 应用框架、导航、命令搜索与独立窗口              |
| [src/data/curriculum.ts](src/data/curriculum.ts)         | 70 项课程与推荐路线                             |
| [shared/contracts.ts](shared/contracts.ts)               | 桥接类型、动作白名单和默认工作区                |
| [electron/preload.ts](electron/preload.ts)               | contextBridge 与事件订阅                        |
| [electron/main.ts](electron/main.ts)                     | 启动、窗口、安全协议和 IPC 调度                 |
| [electron/core.ts](electron/core.ts)                     | 菜单、文件、工作区、日志与崩溃实验              |
| [electron/native.ts](electron/native.ts)                 | 原生系统、浏览器、媒体与后台能力                |
| [electron/store.ts](electron/store.ts)                   | 数据验证、串行事务和原子保存                    |
| [electron/updater.ts](electron/updater.ts)               | 真实 / 模拟更新、平台安装条件与确认             |
| [electron/hybrid-runtime.ts](electron/hybrid-runtime.ts) | SQLite、Python、FFmpeg 与本机模型的固定后端     |
| [electron/hybrid-compute.ts](electron/hybrid-compute.ts) | C++ Node-API 与 WebAssembly 计算服务            |
| [src/data/hybrid.ts](src/data/hybrid.ts)                 | 15 条融合技术路线与接入教学                     |
| [shared/business-catalog.ts](shared/business-catalog.ts) | 场景、去重功能、关系和官方来源的唯一数据源      |
| [src/pages/Business.tsx](src/pages/Business.tsx)         | 三表浏览、详情、筛选、并排对照与导出            |
| [src/pages/BusinessLab.tsx](src/pages/BusinessLab.tsx)   | 十个业务实验与教学流程                          |
| [electron/business.ts](electron/business.ts)             | 19 个业务动作、窗口聊天、日历、诊断与受控工作流 |
| [electron/business-store.ts](electron/business-store.ts) | 独立业务数据、原子保存、修订与消息状态          |
| [native/compute](native/compute)                         | C++ 源码与 Node-API 构建配置                    |
| [.github/workflows](.github/workflows)                   | CI、安装包构建与 Release 草稿                   |

更完整的调用链和资源生命周期见 [架构说明](docs/ARCHITECTURE.md)。

## GitHub 构建、发行与更新

默认更新源是公开的 morinyan/electron-lab GitHub Releases。使用者无需配置地址或登录 GitHub；客户端不包含 GH_TOKEN、GITHUB_TOKEN 或个人访问令牌。

正式发行还会免费生成 GitHub OIDC / Sigstore 数字签名证明，覆盖安装包、更新元数据和校验文件。下载 provenance.sigstore.json 后，可使用 gh attestation verify 验证仓库、工作流、标签和文件摘要。它证明构建来源，不替代操作系统发行证书；完整说明与可申请的 Windows 免费签名资料见 [FREE_SIGNING](docs/FREE_SIGNING.md)。

- 只有公开的稳定 Release 会进入默认更新流程。草稿、预发布、缺失安装文件或更新元数据都会明确反馈。
- 启动自动检查可在设置中启用。下载和安装分别确认，不会未经确认重启应用。
- macOS 默认免证书包提供手动更新；可选的 Developer ID 签名 / 公证发布流程满足条件后才启用 macOS 自动安装。
- Windows 使用 NSIS 更新链；Linux 自动安装仅适用于实际 AppImage。DEB 与开发模式使用手动 / 学习路径。
- 填写自定义更新地址时，使用 generic feed；清空该地址恢复 GitHub 默认源。本机 update:server 保留用于教学。

工作流在官方托管的对应平台 runner 上构建 macOS arm64 / x64、Windows x64、Linux x64 / arm64。安装文件、blockmap 和平台元数据经过汇总校验，PR 会生成只读的安装包附件用于验证；标签或手动发行才创建 **Release 草稿**，不会直接公开发布。

维护者准备发行时先保持 package.json 与锁文件版本一致，再推送匹配的稳定 vX.Y.Z 标签。等待完整构建成功，检查草稿附件与发行说明，最后在 GitHub 发布。具体命令、首发步骤、可选签名配置和失败恢复见 [GitHub Releases 指南](docs/GITHUB_RELEASES.md)。

Fork 后要修改 package.json 的 repository、相关 GitHub 链接和构建配置，使自己发行的客户端查询自己的仓库；生成的 release policy 与更新 provider 应保持一致。不要把原项目的发行权限或令牌复制到 fork。

## 常用开发命令

| 命令                                     | 用途                                                |
| ---------------------------------------- | --------------------------------------------------- |
| npm run dev                              | Electron 开发模式与渲染端热更新                     |
| npm run dev:web                          | 浏览器学习预览                                      |
| npm run check                            | 严格 TypeScript 与核心测试                          |
| npm run build                            | 构建 main / preload / renderer，并检查必需产物      |
| npm run format / format:check            | 统一代码格式 / 检查格式                             |
| npm run test:e2e                         | 真实 Electron 端到端测试                            |
| npm run test:ui                          | 界面、笔记、任务、搜索和模拟更新验收                |
| npm run pack                             | 当前平台的应用目录包                                |
| npm run dist:mac / dist:win / dist:linux | 对应平台的教学安装器，不上传                        |
| npm run dist:release                     | 构建 GitHub Releases 所需安装包与元数据，不公开发布 |
| npm run test:package                     | macOS 目录包、ASAR、Fuses 与重启持久化检查          |
| npm run update:server                    | 本机更新服务，仅监听 127.0.0.1                      |

跨平台产物优先由对应系统构建。CI 通过并不替代从互联网下载安装、系统权限、真实设备和跨版本升级验证。

## 数据与隐私

开发数据默认位于忽略版本控制的 .runtime/；可用 ELECTRON_LAB_DATA_DIR 指定独立目录。打包版使用系统 userData。笔记、任务和学习进度保存在本机，日志与崩溃记录默认不上传。

报价表、编辑器及历史、书签、日历和本机消息保存在同一目录下独立的 business.json。业务写入串行执行并原子替换，报价表和编辑器按修订号检查并发修改；损坏数据会保留原件用于排查。现有 workspace.json 的格式保持兼容。

笔记按 ID 在主进程事务中合并，不同文档的多窗口修改会保留；删除后的迟到保存被拒绝。同一笔记的并行编辑仍采用最后提交覆盖，不提供实时协同编辑。

摄像头、麦克风和录屏需要主动授权，媒体实验不上传内容。真实更新与官网网络实验会访问相应服务；开启自动检查后，会在启动时访问更新源。导出或上传诊断资料前请检查其中的用户内容。

生产默认开启进程隔离、沙箱、严格 CSP、受控文件授权和安全 Fuses。相关问题按 [安全政策](SECURITY.md) 报告。

## 贡献、支持与许可

欢迎 [提交问题](https://github.com/morinyan/electron-lab/issues)、修复、课程改进、平台验证、无障碍优化和翻译。先阅读 [贡献指南](CONTRIBUTING.md) 与 [行为准则](CODE_OF_CONDUCT.md)。

项目采用 [MIT License](LICENSE)。Electron、React 等依赖及第三方资料遵循各自的许可证；引用外部代码或资源时保留许可与署名。package.json 的 private:true 用于防止意外发布到 npm，不影响开源许可和 GitHub 发行。

验证结果与实际平台范围见 [交付记录](docs/VERIFICATION.md)。证书研究和安装限制见 [SIGNING](docs/SIGNING.md)。本地运行、打包与诊断细节见 [OPERATIONS](docs/OPERATIONS.md)。
