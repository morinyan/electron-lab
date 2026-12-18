# Electron 能力覆盖矩阵

从产品使用目标学习时，可先打开“业务场景地图”和“业务实战”：42 个场景、130 项规范功能、466 条关系和十个代表实验。完整三表、官方来源、实验教学和当前实现范围见 [业务场景与功能指南](BUSINESS_SCENARIOS.md)。

本项目包含 70 个 Electron 课程、10 个类别，以及单独的 15 条技术融合路线。当前开放 143 个主进程动作（含 19 个业务动作）；WASM 与 GPU 的渲染端实验另由本地浏览器 API 执行。课程以功能和工程链组织，下面的状态表示本项目的实际实现范围。它覆盖主要现代 Electron API 模块与常见桌面功能，不宣称每个 API 方法、所有参数组合或每个操作系统都已验证。

技术融合页包含 C++ Node-API、WebAssembly、SQLite / FTS5、GPU、Python、FFmpeg 和 Ollama 的真实或条件实验；Rust、Go、.NET、Swift、ONNX、设备 / WebRTC、账号同步和插件提供参考接入。具体功能、源码、运行条件和教学步骤见 [混合技术指南](HYBRID_TECHNOLOGIES.md)。

| 覆盖方式 | 数量 | 含义                                                         |
| -------- | ---- | ------------------------------------------------------------ |
| 真实互动 | 41   | 有真实服务入口；仍需检查返回值与系统实际行为。               |
| 条件互动 | 16   | 有入口，但依赖系统、授权、安装条件，或只演示该课程的一部分。 |
| 工程操作 | 6    | 从项目或 CI 执行构建、签名、发布与回归，不由页面按钮代替。   |
| 扩展源码 | 7    | 提供真实 API 示例和练习，需硬件、商店、服务端或独立集成。    |

## 贯穿应用的真实功能

本地笔记、任务列表、设置、课程进度、收藏、原生导航菜单、日志与事件面板贯穿课堂。IPC 采用白名单契约；文件访问由原生选择器授权；笔记通过 notes.upsert / notes.delete 在主进程事务内按 ID 合并，删除后迟到更新被拒绝；远程文档视图无特权 preload。

Electron 45 采用异步 ClipboardItem 剪贴板 API；不推荐旧 BrowserView、remote 与 File.path。现代窗口组合使用 WebContentsView；本地文件路径通过 webUtils.getPathForFile。

## 模块与工程责任对应

| 模块 / 能力                                                                | 本项目范围                                                                                                                          |
| -------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| notes.upsert / notes.delete、WorkspaceStore.mutate                         | 普通 UI 全部迁移到按 ID 的主进程事务；双窗口修改不同笔记、并发创建与删除后迟到更新有真实回归验证。                                  |
| app、process、BrowserWindow、Menu、MenuItem、dialog                        | 生命周期、单实例、信息、窗口、应用/右键菜单与选择器真实实现。                                                                       |
| contextBridge、ipcMain、ipcRenderer、MessageChannelMain、MessagePortMain   | 安全桥接、请求响应、事件与端口实验真实实现。                                                                                        |
| BaseWindow、View、WebContentsView、webContents                             | 现代远程文档视图、页面查找/缩放、打印/PDF/截图/保存真实实现；复杂视图与历史工具栏提供扩展。                                         |
| clipboard、ClipboardItem、nativeImage、safeStorage、shell、webUtils        | 当前异步剪贴板、图像、系统加密、外部链接、受授权文件能力；原生拖出需真实拖动手势。                                                  |
| Notification、Tray、globalShortcut、nativeTheme、screen、systemPreferences | 系统桌面能力真实实现，返回平台与权限条件。                                                                                          |
| powerMonitor、powerSaveBlocker、utilityProcess、worker_threads             | 电源感知、防休眠、两种后台计算和取消真实实现。                                                                                      |
| net、session、Cookies、webRequest、DownloadItem、protocol                  | 有界网络、隔离会话、教学 Cookie/权限/请求头、下载、内部与外部协议真实实现。                                                         |
| contentTracing、netLog、crashReporter                                      | 内容追踪与本地崩溃收集真实实现；netLog 分析和远程符号化提供扩展实践。                                                               |
| autoUpdater / electron-updater                                             | 默认 GitHub Releases；NSIS / AppImage 下载校验与确认安装，macOS ad hoc 手动更新，签名版可自动安装；模拟始终标注 simulation。        |
| webFrame、webFrameMain、ServiceWorkers                                     | 提供 frame、资源和离线缓存的源码与进程边界说明，不暴露任意脚本执行。                                                                |
| TouchBar、ShareMenu、原生标签、Dock、Jump List、任务栏                     | 实际平台分支与入口；TouchBar 需要硬件，Jump List 等需 Windows。                                                                     |
| inAppPurchase、pushNotifications、WebUSB/HID、Bluetooth、Serial            | 源码和完整链路说明，依赖商店身份、APNs 服务或真实硬件，未模拟成功。                                                                 |
| LocalAIHandler、LanguageModelUtility、webContents.debugger                 | 实验性本地 AI 连接与受控 CDP 诊断源码；不附带模型或任意执行入口。                                                                   |
| ASAR、fuses、原生 ABI、签名、公证、CI、安装格式                            | 教学包启用安全 Fuses 与 ASAR；mac.identity:null 不用私人证书。正式 release 配置显式签名与更新源，生产身份和跨平台验证由使用者提供。 |

## 验证边界

应用内 invoke 成功表示调用流程完成；通知是否显示、屏幕权限是否接受、系统标签是否可见、签名更新是否安装，还需要检查系统实际结果。浏览器预览、教学模拟与 mock 不能替代这些证据。课程代码是按进程标明的关键摘录；完整安全实现以 electron/ 与 shared/contracts.ts 为准。

代码与官方链接在课程中配对。版本基线为 Electron 45.8.1；升级时先阅读 breaking changes，再更新类型、平台分支与回归。

## 基础与进程

生命周期、进程模型与安全通信。

| 课程                                                                                      | 主要 API                                        | 覆盖方式 | 演示与外部条件                                                                           |
| ----------------------------------------------------------------------------------------- | ----------------------------------------------- | -------- | ---------------------------------------------------------------------------------------- |
| [应用生命周期](https://www.electronjs.org/docs/latest/api/app)                            | app / process                                   | 真实互动 | 读取应用信息、关于应用                                                                   |
| [主进程、渲染进程与预加载](https://www.electronjs.org/docs/latest/tutorial/process-model) | BrowserWindow / process / webFrameMain          | 真实互动 | 查看进程指标、新建观察窗口                                                               |
| [安全的 contextBridge](https://www.electronjs.org/docs/latest/api/context-bridge)         | contextBridge / ipcRenderer                     | 真实互动 | 调用安全桥接                                                                             |
| [IPC 请求、响应与事件](https://www.electronjs.org/docs/latest/tutorial/ipc)               | ipcMain / ipcRenderer                           | 真实互动 | 广播学习消息                                                                             |
| [MessagePort 与消息通道](https://www.electronjs.org/docs/latest/api/message-channel-main) | MessageChannelMain / MessagePortMain            | 真实互动 | 端口往返演示                                                                             |
| [单实例与第二次启动](https://www.electronjs.org/docs/latest/api/app)                      | app.requestSingleInstanceLock / second-instance | 真实互动 | 查看协议状态、唤起教学深链接；开发模式下的内部路由演示与安装后操作系统协议注册分开验证。 |

## 窗口与界面

多窗口、菜单、原生视图与导航。

| 课程                                                                                       | 主要 API                                              | 覆盖方式 | 演示与外部条件                                                                |
| ------------------------------------------------------------------------------------------ | ----------------------------------------------------- | -------- | ----------------------------------------------------------------------------- |
| [创建原生窗口](https://www.electronjs.org/docs/latest/api/browser-window)                  | BrowserWindow / webContents                           | 真实互动 | 创建课程窗口、查看窗口列表                                                    |
| [多窗口协作](https://www.electronjs.org/docs/latest/api/browser-window)                    | BrowserWindow / webContents.send                      | 真实互动 | 打开笔记窗口、广播消息                                                        |
| [模态窗口与原生弹窗](https://www.electronjs.org/docs/latest/api/dialog)                    | BrowserWindow.parent / dialog                         | 真实互动 | 打开模态窗口、系统消息弹窗                                                    |
| [无边框与自定义标题栏](https://www.electronjs.org/docs/latest/tutorial/custom-title-bar)   | BrowserWindow.frame / titleBarStyle                   | 真实互动 | 打开无边框窗口                                                                |
| [透明窗口与离屏渲染](https://www.electronjs.org/docs/latest/tutorial/offscreen-rendering)  | BrowserWindow.transparent / offscreen / paint         | 条件互动 | 透明窗口演示；互动演示透明窗口；离屏渲染作为源码实验，需本机 GPU 与平台验证。 |
| [窗口控制与置顶](https://www.electronjs.org/docs/latest/api/browser-window)                | minimize / maximize / setFullScreen / setAlwaysOnTop  | 真实互动 | 切换最大化、恢复最小化窗口、切换全屏、切换置顶                                |
| [窗口位置与状态持久化](https://www.electronjs.org/docs/latest/api/screen)                  | getBounds / setBounds / screen                        | 真实互动 | 读取窗口边界、查看显示器                                                      |
| [原生应用菜单](https://www.electronjs.org/docs/latest/api/menu)                            | Menu / MenuItem                                       | 真实互动 | 重建应用菜单、查看关于                                                        |
| [右键菜单与操作上下文](https://www.electronjs.org/docs/latest/api/menu)                    | Menu.popup / context-menu                             | 真实互动 | 打开原生右键菜单                                                              |
| [WebContentsView 与组合视图](https://www.electronjs.org/docs/latest/api/web-contents-view) | BaseWindow / View / WebContentsView                   | 真实互动 | 打开官方文档视图、关闭文档视图                                                |
| [页面查找、缩放与开发工具](https://www.electronjs.org/docs/latest/api/web-contents)        | webContents.findInPage / setZoomFactor / openDevTools | 真实互动 | 查找 Electron、缩放 110%、恢复 100%、打开开发工具                             |

## 系统与桌面

通知、状态栏、Dock 与系统集成。

| 课程                                                                                  | 主要 API                                                 | 覆盖方式 | 演示与外部条件                                                                                                |
| ------------------------------------------------------------------------------------- | -------------------------------------------------------- | -------- | ------------------------------------------------------------------------------------------------------------- |
| [系统通知与定时提醒](https://www.electronjs.org/docs/latest/api/notification)         | Notification                                             | 条件互动 | 发送系统通知、5 秒学习提醒、取消提醒；通知显示取决于系统授权、勿扰模式和打包身份。                            |
| [状态栏与系统托盘](https://www.electronjs.org/docs/latest/api/tray)                   | Tray / Menu / nativeImage                                | 条件互动 | 切换状态栏图标、更新状态栏提示                                                                                |
| [Dock、任务栏与跳转列表](https://www.electronjs.org/docs/latest/api/app)              | app.dock / setProgressBar / setOverlayIcon / setJumpList | 条件互动 | Dock 角标 3、Dock 弹跳、任务栏进度 45%、清除进度、Windows 跳转列表                                            |
| [全局与窗口快捷键](https://www.electronjs.org/docs/latest/api/global-shortcut)        | globalShortcut / Menu.accelerator                        | 真实互动 | 注册学习快捷键、查看快捷键状态、注销快捷键                                                                    |
| [系统主题与强调色](https://www.electronjs.org/docs/latest/api/native-theme)           | nativeTheme / systemPreferences                          | 真实互动 | 深色主题、浅色主题、跟随系统、系统强调色                                                                      |
| [电源、休眠与后台任务](https://www.electronjs.org/docs/latest/api/power-monitor)      | powerMonitor / powerSaveBlocker                          | 真实互动 | 读取电源状态、防止应用休眠、停止阻止休眠                                                                      |
| [开机登录启动](https://www.electronjs.org/docs/latest/api/app)                        | getLoginItemSettings / setLoginItemSettings              | 条件互动 | 读取登录启动状态、开启登录启动、关闭登录启动；修改登录项需要打包安装并进行原生确认。                          |
| [自定义协议与深链接](https://www.electronjs.org/docs/latest/api/protocol)             | protocol / setAsDefaultProtocolClient / open-url         | 条件互动 | 查看协议状态、打开 IPC 深链接、注册系统协议；生产 handler 还要处理解码异常、符号链接和 MIME；本项目集中校验。 |
| [显示器与多屏适配](https://www.electronjs.org/docs/latest/api/screen)                 | screen                                                   | 真实互动 | 读取显示器信息                                                                                                |
| [辅助功能与可访问界面](https://www.electronjs.org/docs/latest/api/system-preferences) | app.accessibilitySupportEnabled / systemPreferences      | 真实互动 | 读取辅助功能状态                                                                                              |
| [外部链接与文件定位](https://www.electronjs.org/docs/latest/api/shell)                | shell                                                    | 真实互动 | 打开官方文档、打开数据目录、系统提示音                                                                        |

## 文件与数据

本地持久化、文件系统与剪贴板。

| 课程                                                                              | 主要 API                    | 覆盖方式 | 演示与外部条件                               |
| --------------------------------------------------------------------------------- | --------------------------- | -------- | -------------------------------------------- |
| [本地数据与学习笔记](https://www.electronjs.org/docs/latest/api/app)              | app.getPath / node:fs       | 真实互动 | 读取工作区、查看数据路径、打开数据目录       |
| [打开、保存与消息对话框](https://www.electronjs.org/docs/latest/api/dialog)       | dialog                      | 真实互动 | 消息弹窗、选择文件、选择保存位置             |
| [文件导入、导出与监听](https://www.electronjs.org/docs/latest/api/dialog)         | node:fs / dialog / fs.watch | 真实互动 | 导出 Markdown、导入文本、监听数据目录        |
| [剪贴板文本与图像](https://www.electronjs.org/docs/latest/api/clipboard)          | clipboard / nativeImage     | 真实互动 | 复制教学文本、读取文本、写入并读取图像       |
| [安全保存敏感信息](https://www.electronjs.org/docs/latest/api/safe-storage)       | safeStorage                 | 条件互动 | 检查加密后端、加密教学文本、解密上次教学文本 |
| [nativeImage 与图像变换](https://www.electronjs.org/docs/latest/api/native-image) | nativeImage                 | 真实互动 | 创建教学图像、缩放 128×128                   |

## 网络与浏览器

会话、Cookie、下载与浏览器能力。

| 课程                                                                              | 主要 API                                            | 覆盖方式 | 演示与外部条件                                                        |
| --------------------------------------------------------------------------------- | --------------------------------------------------- | -------- | --------------------------------------------------------------------- |
| [导航历史与加载生命周期](https://www.electronjs.org/docs/latest/api/web-contents) | navigationHistory / did-finish-load / did-fail-load | 条件互动 | 打开文档视图；本实验打开真实文档视图；历史工具栏作为扩展练习。        |
| [隔离会话与浏览数据](https://www.electronjs.org/docs/latest/api/session)          | session / partition                                 | 真实互动 | 读取教学会话、清理教学会话                                            |
| [Cookie 与持久登录](https://www.electronjs.org/docs/latest/api/cookies)           | session.cookies                                     | 真实互动 | 写入教学 Cookie、查看会话、清理教学 Cookie                            |
| [网络请求与请求拦截](https://www.electronjs.org/docs/latest/api/net)              | net / webRequest / session                          | 真实互动 | 检查网络状态、请求官方页面、启用请求头演示、关闭请求头演示            |
| [下载、进度与取消](https://www.electronjs.org/docs/latest/api/download-item)      | DownloadItem / session.will-download                | 条件互动 | 下载官方 README；需要访问 GitHub 原始文件域名，失败显示实际网络错误。 |
| [打印与 PDF 导出](https://www.electronjs.org/docs/latest/api/web-contents)        | webContents.print / printToPDF                      | 真实互动 | 导出 PDF、系统打印界面                                                |

## 媒体与设备

截图、音视频、USB 与蓝牙。

| 课程                                                                                | 主要 API                                        | 覆盖方式 | 演示与外部条件                                                                       |
| ----------------------------------------------------------------------------------- | ----------------------------------------------- | -------- | ------------------------------------------------------------------------------------ |
| [窗口截图与页面保存](https://www.electronjs.org/docs/latest/api/web-contents)       | capturePage / savePage                          | 真实互动 | 捕获页面、保存完整页面                                                               |
| [桌面源与屏幕捕获](https://www.electronjs.org/docs/latest/api/desktop-capturer)     | desktopCapturer / setDisplayMediaRequestHandler | 条件互动 | 检查媒体权限、枚举桌面来源、桌面预览截图；互动展示来源与截图，录像管线属于扩展实验。 |
| [摄像头与麦克风授权](https://www.electronjs.org/docs/latest/api/system-preferences) | systemPreferences / mediaDevices                | 条件互动 | 读取媒体权限、请求摄像头、请求麦克风                                                 |

## 性能与诊断

后台任务、性能、日志与崩溃。

| 课程                                                                                      | 主要 API                                             | 覆盖方式 | 演示与外部条件                                                                                       |
| ----------------------------------------------------------------------------------------- | ---------------------------------------------------- | -------- | ---------------------------------------------------------------------------------------------------- |
| [webFrame 与页面资源](https://www.electronjs.org/docs/latest/api/web-frame)               | webFrame / webFrameMain / process                    | 真实互动 | 查看进程指标、打开开发工具                                                                           |
| [后台 Worker 与 Utility 进程](https://www.electronjs.org/docs/latest/api/utility-process) | worker_threads / utilityProcess / process.parentPort | 真实互动 | 运行工作线程、运行 Utility 进程、取消计算                                                            |
| [CPU、内存与性能诊断](https://www.electronjs.org/docs/latest/api/process)                 | app.getAppMetrics / process / performance            | 真实互动 | 采样进程资源、系统资源信息、打开性能工具                                                             |
| [内容追踪与网络诊断](https://www.electronjs.org/docs/latest/api/content-tracing)          | contentTracing / netLog                              | 真实互动 | 开始内容追踪、停止并保存追踪                                                                         |
| [本地日志与诊断导出](https://www.electronjs.org/docs/latest/api/app)                      | node:fs / app.getPath                                | 真实互动 | 写入教学日志、读取日志、导出日志、打开日志目录                                                       |
| [崩溃收集与窗口恢复](https://www.electronjs.org/docs/latest/api/crash-reporter)           | crashReporter / render-process-gone                  | 真实互动 | 崩溃收集状态、模拟 JS 错误、隔离窗口崩溃实验、恢复实验窗口；本应用默认只在本地收集，不自动向外上传。 |
| [CDP 调试协议与自动化](https://www.electronjs.org/docs/latest/api/debugger)               | webContents.debugger / Debugger                      | 扩展源码 | 源码与步骤练习；提供受控诊断源码；应用不暴露任意 CDP 或脚本执行接口。                                |

## 构建与发布

打包、签名、更新与持续交付。

| 课程                                                                                                   | 主要 API                                              | 覆盖方式 | 演示与外部条件                                                                                                                         |
| ------------------------------------------------------------------------------------------------------ | ----------------------------------------------------- | -------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| [检查更新与自动更新](https://www.electronjs.org/docs/latest/tutorial/updates)                          | autoUpdater / electron-updater                        | 条件互动 | 查看更新状态、真实检查更新、教学：有新版本、教学：网络失败、教学：已是最新；示例域名必须替换为你自己的可信更新服务；模拟不会触发安装。 |
| [跨平台打包与安装格式](https://www.electronjs.org/docs/latest/tutorial/application-distribution)       | electron-builder / app.isPackaged / ASAR              | 工程操作 | 查看打包运行信息                                                                                                                       |
| [代码签名、公证与权限声明](https://www.electronjs.org/docs/latest/tutorial/code-signing)               | code signing / notarization / entitlements            | 工程操作 | 源码与步骤练习；需要你自己的开发者身份与证书，本项目不提供或伪造签名。                                                                 |
| [CI、发布渠道与升级回归](https://www.electronjs.org/docs/latest/tutorial/tutorial-publishing-updating) | release channels / CI / update metadata               | 工程操作 | 源码与步骤练习                                                                                                                         |
| [Fuses、原生模块与 ASAR](https://www.electronjs.org/docs/latest/tutorial/fuses)                        | Electron fuses / native modules / asarUnpack          | 工程操作 | 源码与步骤练习                                                                                                                         |
| [测试、调试与错误回归](https://www.electronjs.org/docs/latest/tutorial/automated-testing)              | Playwright Electron / DevTools / source maps          | 工程操作 | 打开开发工具、读取应用信息                                                                                                             |
| [资源路径、环境与系统元数据](https://www.electronjs.org/docs/latest/api/app)                           | process.resourcesPath / app.commandLine / app.getPath | 工程操作 | 读取资源与数据路径                                                                                                                     |

## 安全与权限

沙箱、权限、CSP 与内容保护。

| 课程                                                                            | 主要 API                                                       | 覆盖方式 | 演示与外部条件                       |
| ------------------------------------------------------------------------------- | -------------------------------------------------------------- | -------- | ------------------------------------ |
| [会话权限白名单](https://www.electronjs.org/docs/latest/api/session)            | setPermissionRequestHandler / setPermissionCheckHandler        | 真实互动 | 拒绝教学通知、允许教学通知、查看会话 |
| [沙箱与安全基线](https://www.electronjs.org/docs/latest/tutorial/security)      | sandbox / contextIsolation / nodeIntegration                   | 真实互动 | 查看安全运行信息                     |
| [CSP、导航与链接安全](https://www.electronjs.org/docs/latest/tutorial/security) | Content-Security-Policy / setWindowOpenHandler / will-navigate | 真实互动 | 安全打开官方链接                     |
| [窗口内容保护](https://www.electronjs.org/docs/latest/api/browser-window)       | setContentProtection                                           | 条件互动 | 开启内容保护、关闭内容保护           |

## 高级集成

系统特性、商店服务与扩展实践。

| 课程                                                                                    | 主要 API                                                               | 覆盖方式 | 演示与外部条件                                                                                |
| --------------------------------------------------------------------------------------- | ---------------------------------------------------------------------- | -------- | --------------------------------------------------------------------------------------------- |
| [WebUSB 与 WebHID 设备](https://www.electronjs.org/docs/latest/tutorial/devices)        | select-usb-device / select-hid-device / setDevicePermissionHandler     | 扩展源码 | 源码与步骤练习；需要实际 USB/HID 设备；本应用提供源码与练习，不模拟硬件连接成功。             |
| [蓝牙与串口集成](https://www.electronjs.org/docs/latest/tutorial/devices)               | select-bluetooth-device / select-serial-port                           | 扩展源码 | 源码与步骤练习；需要真实硬件、驱动和蓝牙/串口授权，不默认索取。                               |
| [Service Worker 与离线缓存](https://www.electronjs.org/docs/latest/api/service-workers) | serviceWorkers / protocol / CacheStorage                               | 扩展源码 | 源码与步骤练习；默认应用未注册 Service Worker，避免教学缓存干扰发布更新。                     |
| [原生拖放与文件路径](https://www.electronjs.org/docs/latest/api/web-utils)              | webUtils / webContents.startDrag                                       | 条件互动 | 先导出笔记获取令牌；file.drag 需要上一步返回的 token 和原生拖动手势，课程按钮只完成准备步骤。 |
| [Touch Bar 与系统分享](https://www.electronjs.org/docs/latest/api/touch-bar)            | TouchBar / ShareMenu                                                   | 条件互动 | 系统分享菜单、配置 Touch Bar；macOS                                                           |
| [Mac App Store 内购](https://www.electronjs.org/docs/latest/api/in-app-purchase)        | inAppPurchase                                                          | 扩展源码 | 源码与步骤练习；需要开发者账号、商店商品和沙盒购买环境；本应用不发起收费交易。                |
| [远程 Push 与 APNs](https://www.electronjs.org/docs/latest/api/push-notifications)      | pushNotifications / APNs                                               | 扩展源码 | 源码与步骤练习；需要签名 entitlement、Apple Push 账号和服务端，本应用不模拟远程推送。         |
| [macOS 原生窗口标签](https://www.electronjs.org/docs/latest/api/browser-window)         | tabbingIdentifier / addTabbedWindow                                    | 条件互动 | 创建原生窗口标签；macOS                                                                       |
| [本地 AI 与 Prompt API](https://www.electronjs.org/docs/latest/api/local-ai-handler)    | LocalAIHandler / LanguageModelUtility / session.registerLocalAIHandler | 扩展源码 | 源码与步骤练习；Electron 45 实验性扩展，需要自己的模型与推理后端，默认应用未启用。            |
