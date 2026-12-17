# Electron Lab · 桌面开发实验课堂

这是一个可运行的 Electron 教学客户端。它把常用桌面能力、现代 Electron API 和发布工程放进同一份项目：每个课程都有原理、操作步骤、代码、易错点、挑战和官方文档。除了实验，应用还提供本地学习笔记、任务、课程进度、收藏、系统设置和诊断工具。

项目包含 **70 个课程、10 个能力类别和 4 条学习路线**。核心功能调用真实 Electron/系统 API；需要特定操作系统、签名、设备或服务端的部分会明确显示条件。能力地图覆盖主要 Electron API 模块与完整桌面开发链；它不是“每个方法、每种平台组合全部实现”的声明。[能力矩阵](docs/CAPABILITIES.md) 区分互动演示、条件能力、工程操作与扩展源码。

## 启动

需要 Node.js 24 或更高版本和 npm。项目固定使用 Electron 45.8.1、React 19、TypeScript 7、Vite 8 / electron-vite 6；具体补丁版本以 package-lock.json 为准。

```sh
npm install
npm run electron:install
npm run dev
```

`npm run dev` 会启动真实桌面窗口，同时热更新渲染端。Electron 45 的 npm 包按需下载二进制：npm install 安装包元数据，`npm run electron:install` 可以提前显式下载并按内置 checksum 校验；如果尚未下载，第一次启动也会触发下载。不要修改全局 npm 缓存权限来解决项目安装问题；本项目的 .npmrc 把缓存放在 .cache/npm。网络环境无法访问官方源时，可为该安装命令配置可信 ELECTRON_MIRROR；仍保留校验，不使用无校验替代。

```sh
npm run dev:web    # 只预览 React 界面，不提供原生系统功能
npm run check      # TypeScript 与核心测试
npm run test:e2e   # 桌面 smoke / UI 流程；需要可用的 Electron 与 GUI 环境
npm run test:ui    # 真实窗口点击、搜索、笔记自动保存、任务和模拟更新
npm run build      # 编译 main、preload 和 renderer
npm run preview    # 使用构建产物启动 Electron
npm run pack       # 生成本机应用目录
npm run test:package # 验证已生成的 macOS arm64 目录包、ASAR、Fuses 与重启持久化
npm run dist       # 生成本机安装包，不自动发布
```

浏览器预览里的原生按钮会说明需要 Electron，不能把浏览器预览当作桌面能力的验证。没有系统授权时，请在应用里查看实际返回结果与本地日志。

## 应用里可以做什么

- 学习中心：按类别、难度或关键词浏览课程，阅读代码与官方来源，运行对应实验，记录完成进度和收藏。
- 桌面实验：原生菜单、右键菜单、消息/文件弹窗，多窗口、模态窗、无边框窗、透明窗、全屏与置顶。
- 系统集成：通知与提醒、托盘/状态栏、Dock 角标、任务栏进度、快捷键、系统主题、电源状态、登录启动与深链接。
- 工作区：本地笔记编辑、任务列表、自动保存，Markdown / JSON 导出与文本导入，数据目录查看。
- 浏览器与媒体：独立 WebContentsView 文档视图、会话/Cookie、网络请求、真实文件下载、页面查找和缩放、打印/PDF、页面/桌面截图、媒体权限。
- 开发诊断：进程指标、工作线程与 Utility 进程、端口通信、内容追踪、本地轮转日志、隔离窗口崩溃与恢复。
- 发布实验：更新状态机演示，以及受条件限制的真实更新检查、下载和安装；打包、签名、公证、CI 和升级回归的工程指南。

## 推荐学习方式

先跟随“从网页走进桌面”路线，把生命周期 → 进程模型 → preload/contextBridge → IPC → 窗口 → 菜单 → 对话框 → 本地笔记走通。每学一项，把代码里的主进程、预加载和页面职责用自己的话写到笔记里。

接着学习“常用桌面能力”，完成一个真正可日常使用的笔记工具：多窗口、快捷键、通知、状态栏、设置和深链接。再跟随“走向正式发布”路线，验证安全、日志、崩溃、打包和升级。高级路线里的硬件、商店和 Push 需要对应环境，可以先阅读源码与数据流。

每个实验都应验证四件事：调用是否成功、用户实际看到了什么、资源是否释放、重启/失败后状态如何恢复。系统返回不支持或未授权也是需要理解的真实结果。

## 目录与数据

```text
electron/                 主进程、系统服务、预加载与后台任务
shared/contracts.ts       页面与主进程共享的类型、动作白名单和默认工作区
src/                      React 界面、课程、笔记、实验和设置
src/data/curriculum.ts     70 个课程与 4 条学习路线
docs/                     能力矩阵、架构和发布指南
scripts/                  图标生成与本地更新服务器
build/                    生成图标与 macOS entitlements
tests/                    核心安全/数据逻辑和桌面流程验证
dist/                     渲染端构建结果
dist-electron/            main.cjs、preload.cjs 等 Electron 构建结果
release/                  本机打包结果与更新元数据
.runtime/                 开发模式的工作区、日志与教学会话
```

开发数据默认保存在项目的 .runtime/，已经忽略版本控制。可用 ELECTRON_LAB_DATA_DIR 指定独立测试目录；打包版使用操作系统 userData。界面中的“数据目录”与“应用路径”会报告真实运行路径。[架构说明](docs/ARCHITECTURE.md) 解释窗口、IPC、存储和资源的生命周期。

普通笔记使用 notes.upsert / notes.delete 按 ID 更新，主进程在同一保存事务里读取最新工作区再合并，两个窗口修改不同笔记会保留各自结果。已删除笔记的迟到更新会被拒绝。渲染端保留未确认草稿并等待保存响应；workspace.save 用于其他工作区字段与显式备份导入，不作为普通笔记自动保存入口。

## 安全设计

所有应用窗口使用 contextIsolation、sandbox 和关闭 nodeIntegration 的配置。preload 暴露有限的 invoke/onEvent 契约；主进程校验顶层受信任窗口、动作白名单和参数。远程文档视图不加载应用的特权 preload，默认拒绝弹出新窗口和未知权限。生产页面使用严格 CSP 与安全资源协议 lab://。

文件操作使用用户通过原生对话框授权的令牌，主进程限制大小、模式和生命周期；页面没有任意文件路径读写、任意 shell 命令或任意脚本执行接口。教学网络会话与真实外部浏览器分离，清理动作只清理教学 partition。本地日志避免记录秘密，崩溃 reporter 默认不上传。

Electron 45 的剪贴板采用异步 read/write 与 ClipboardItem；课程示例已经使用当前版本 API。旧的同步 readImage/writeImage/readHTML/availableFormats 教程不能直接照抄到本项目。

## 打包、签名与真实更新

```sh
npm run icons       # 用 Node 生成 PNG、ICNS、ICO 和状态栏模板图像
npm run dist:mac     # 在 macOS 生成 DMG / ZIP
npm run dist:win     # 在 Windows 构建 NSIS 安装包
npm run dist:linux   # 在 Linux 生成 AppImage / deb
npm run update:server
```

安装包位于 release/。默认 electron-builder.yml 创建教学包，mac.identity:null，不使用本机私人开发证书，也不配置发布 feed。打包时关闭 RunAsNode、Node 环境选项和主进程 Inspector，启用 Cookie 加密、ASAR 完整性与仅从 ASAR 加载；macOS 修改 Fuses 后重置 ad hoc 签名以便本机启动。这不等于 Developer ID 签名或 Apple 公证。

正式构建使用单独的 electron-builder.release.yml，继承教学配置并显式选择 Developer ID Application 与环境变量更新源。配置自己的签名身份、公证凭据和可信 URL 后执行：

```sh
ELECTRON_LAB_UPDATE_URL=https://updates.your-domain.example/stable/ npm run dist:release
```

该命令构建本机安装包与对应更新元数据，保持 --publish never，不自动上传或发布。普通 npm run dist 不生成发布 feed；真实更新所需的 latest*.yml 使用正式配置生成。各平台优先使用对应系统 CI runner，macOS 目录包不能证明 Windows/Linux 可用。macOS 自动更新需要正式签名安装版，Linux AppImage 从真实包运行，deb 由系统包管理更新。

test:package 在独立临时用户目录启动已打包应用，仅在测试启动参数中开启 127.0.0.1 Chromium CDP，以验证页面、ASAR、Utility 进程和重启数据。日常启动不默认开放远程调试；主进程 Node Inspector 的 fuse 保持关闭。

`npm run update:server` 绑定 **127.0.0.1:8848**，只服务 release/ 中的安装和更新文件，支持 GET、HEAD 和单段 Range。它不暴露项目源码、数据目录或任意系统文件。应用设置里可以填入 `http://127.0.0.1:8848/` 作为本机更新 feed；正式服务使用 HTTPS。

教学模拟会明确标注 simulation，按状态演示“检查 → 可用 → 下载 → 完成”，不发起真实下载或安装。真实模式读取已配置 feed，依赖对应平台的 latest*.yml、安装文件和校验信息。下载与安装分别需要明确确认，应用不会自行退出安装。[运行与发布指南](docs/OPERATIONS.md) 给出完整的旧版安装 → 新版构建 → feed → 下载 → 验证流程。

## 平台与外部条件

macOS 专属：Dock、原生窗口标签、Touch Bar、ShareMenu、APNs 与 Mac App Store 内购；Touch Bar 还需要对应硬件。Windows 专属：任务栏覆盖图标、Jump List 和安装身份相关通知。Linux 托盘与快捷键依赖桌面环境，safeStorage 依赖系统钥匙环。

摄像头、麦克风、录屏、辅助功能由用户完成系统授权。WebUSB/WebHID、蓝牙与串口需要真实设备。APNs、内购、签名、公证和正式更新需要开发者身份或服务端；相关课程提供代码、原理和验证步骤，不伪造外部系统成功。

## 官方参考

- [Electron 进程模型](https://www.electronjs.org/docs/latest/tutorial/process-model)
- [Electron 安全建议](https://www.electronjs.org/docs/latest/tutorial/security)
- [contextBridge](https://www.electronjs.org/docs/latest/api/context-bridge)
- [WebContentsView](https://www.electronjs.org/docs/latest/api/web-contents-view)
- [应用分发](https://www.electronjs.org/docs/latest/tutorial/application-distribution)
- [更新应用](https://www.electronjs.org/docs/latest/tutorial/updates)
- [完整能力矩阵与课程来源](docs/CAPABILITIES.md)
- [Chrome 扩展、代理、OAuth 与本地模型扩展练习](docs/ADVANCED.md)

## 已完成的验证（2026-12-17）

详细结果、打包检查与未验证的外部条件见 [交付验证记录](docs/VERIFICATION.md)。项目还提供 .github/workflows/ci.yml 和 package.yml 作为三平台检查与教学安装包的 CI 模板；本次未向 GitHub 推送或触发云端任务。

在 macOS arm64、Electron 45.8.1 上完成了以下验证：

- npm run typecheck：整个工程通过 TypeScript 严格检查。
- npm test：21 项测试通过，覆盖文件与 IPC 安全边界、工作区原子保存、日志轮转、两个窗口独立笔记修改、删除后的迟到保存拒绝、版本冲突与后台线程。
- npm run test:e2e：15 项真实 Electron 端到端测试全部通过，包括完整教学主页、真正进程重启后的数据恢复、原生文件授权与实际读写、重复原子替换后的文件监听、媒体二进制导出、多窗口通信、真实编辑器自动保存与并发笔记更新、隔离渲染进程的真实崩溃和恢复、远程页面与子框架安全、系统菜单、私有 Session、MessagePort、线程和 Utility 进程、剪贴板、截图与 PDF、更新状态机。

端到端测试直接运行构建后的 Electron 客户端，通过 lab://app 载入界面；每项使用独立临时数据目录，并在结束时关闭进程、清理临时文件。文件选择器和确认对话框使用测试替身，文件读写、窗口、进程、IPC 和崩溃都是真实操作。剪贴板实验会完整恢复原内容。崩溃实验先等待窗口实际加载完成，验证主窗口与实验窗口 PID 不同，再验证终止、记录以及新进程恢复。
