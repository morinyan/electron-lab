# 运行、构建与诊断

这里记录本地操作。GitHub 云端构建和 Release 草稿见 [GITHUB_RELEASES](GITHUB_RELEASES.md)；免证书安装与可选签名条件见 [SIGNING](SIGNING.md)。

## 开发环境

```sh
npm ci
npm run electron:install
npm run hybrid:prepare
npm run dev
```

推荐 Node.js 24 LTS；不要将系统 Node 环境和 Electron 内置的 Node.js 版本混淆。渲染端使用 Vite 热更新；主进程修改需要重启。dev:web 只提供浏览器学习预览，不能验证原生能力。

默认开发数据位于 .runtime/。使用 ELECTRON_LAB_DATA_DIR 可创建独立实验配置；打包版使用系统 userData。实际路径通过 app.info / app.paths 和设置里的数据目录查看。

## 基础检查与桌面测试

```sh
npm run check
npm run format:check
npm run build
npm run test:e2e
npm run test:ui
```

核心测试验证数据、安全和更新状态机；E2E 启动真实 Electron，测试文件和确认对话框使用替身，但 IPC、文件、窗口、后台进程与渲染崩溃真实运行。测试数据独立于日常笔记，结束时清理；剪贴板测试恢复原内容。

## 按业务目标学习与验证

从侧栏“业务场景地图”查看三表，选择场景后进入功能详情和“业务实战”。比较矩阵最多选择八个场景；“导出筛选表”保存当前筛选的全部结果，包含跨页数据，矩阵模式导出矩阵列；“全量 JSON”包含完整场景、功能、关系、分类、来源和实验。地图快照及十个实验的操作步骤见 [BUSINESS_SCENARIOS](BUSINESS_SCENARIOS.md)。

报价表、文本及历史、书签、日程和本机消息位于 userData/business.json；原来的笔记、任务和学习进度仍位于 workspace.json。UI 的保存结果以真实主进程响应为准，另一个窗口先保存会触发修订冲突，需要重新加载后再编辑。媒体和画板使用当前页面的内存状态，输出须主动导出。

可在生产构建后集中复测业务表、数据和交互：

```sh
npm run build
npm run test:e2e -- --grep business
```

业务 E2E 使用独立临时 profile，验证实际窗口消息、报价重算、编辑历史、ICS、PNG 像素输出、WAV 播放、翻牌游戏和审批工作流。系统保存选择器在自动化中替换回答，实际文件读写仍执行。完整终端、远程会议和模型自主规划属于后续接入目标；每项实验中都有范围说明。

## 企业产品研究与资料维护

从侧栏“企业产品库”查看中美企业与桌面产品，组合国家、企业、领域、平台、形态、状态和技术证据筛选，再打开产品详情核对资料范围。企业覆盖表用于查看一组产品，比较表最多选择四款产品；产品详情的场景入口会选中业务地图中的相应场景。完整静态表、字段与来源核查方法见 [DESKTOP_PRODUCTS](DESKTOP_PRODUCTS.md)。

研究数据位于 shared/desktop-products/，使用企业、产品、来源及场景稳定 ID 关联。补充来源时记录实际读取状态、支持字段和核查日期；技术声明注明平台、版本、组件或历史范围。缺少工程依据时保留未确认，不用跨平台表现推断实现框架。

```sh
npm run docs:products
npm run check
npm run build
npm run test:e2e -- --grep 'enterprise desktop products'
```

`docs:products` 只读取仓库中的研究数据，重建文档的统计、企业表、两国产品表和来源索引，并按项目规则格式化。核心测试验证实体关系、证据、静态表和 CSV / JSON；桌面测试实际验证筛选、比较、授权文件导出、企业导航与场景联动。在线资料的更新仍需维护者主动读取核实。

浏览器预览可以检索、比较和打开公开资料；CSV 与 JSON 文件导出使用 Electron 原生保存对话框。CSV 导出全部当前筛选结果，完整 JSON 导出全部企业、产品和来源。研究资料随构建只读加载，与 workspace.json 和 business.json 分开。当前企业产品库属于 main 后续新增内容，公开 v1.1.0 安装包尚未包含。

## 目录包与安装包

```sh
npm run pack
npm run dist:mac
npm run dist:win
npm run dist:linux
```

在对应操作系统构建；产物位于 release/。默认配置为 GitHub Releases 生成当前平台元数据，但 publish:never，不上传。目录包应从项目工作目录外启动，验证 ASAR、preload、Utility 进程、图标和数据保存。

macOS 为 ad hoc 教学包，不使用私人开发证书；Fuses 修改后重置本机临时签名。公开下载可能受 Gatekeeper 限制；codesign 本机验证不能替代互联网下载测试。Windows 使用当前用户 NSIS 安装器；Linux AppImage 和 DEB 的安装、权限与更新条件不同。

macOS 目录包可运行 npm run test:package 检查。脚本只在测试启动参数中临时开放本机 Chromium CDP；日常应用不默认开启调试端口，主进程 Node Inspector 的 fuse 保持关闭。

## 本机教学更新源

```sh
npm run update:server
```

服务监听 127.0.0.1:8848，只提供 release/ 的安装资产和更新元数据，支持 GET、HEAD 与单段 Range。禁止目录、源码、私有文件、路径越界和不合规符号链接。端口可用 ELECTRON_LAB_UPDATE_PORT 改变。

在设置里填写 http://127.0.0.1:8848/ 选择 generic feed；清空地址回到公开 GitHub Releases。开发模式不会假装安装更新；macOS ad hoc 包仍使用手动替换，真实 AppImage / NSIS 才使用适合的自动安装器。

## 崩溃、日志与追踪

JS 教学错误、专用渲染进程退出和 crashReporter minidump 是三种不同结果。本应用默认只在本地收集。专用崩溃窗使用独立 session / PID；测试先等待实际加载完成，再验证终止、记录、主窗仍响应与恢复。

日志为 JSONL，按大小轮转。诊断导出、截图和 contentTracing 可能包含用户信息，分享前检查。正式崩溃服务还需要符号文件、版本映射、保留策略和经用户授权的上传。

## 真实升级回归

以已安装旧版本为基线，发布包含全部安装资产、blockmap 和 latest*.yml 的稳定 Release。完成检查、确认下载、校验与确认安装后，重启核对版本和数据。不要把模拟、mock、目录包或仅能访问元数据当成真正升级成功。

macOS 自动安装需受支持的签名基线与新包；免证书版本手动替换应用并保留 userData。NSIS / AppImage 还要测试不可写目录、系统策略、取消、网络中断、校验失败和磁盘不足。DEB 由包管理器安装新版本。

## 可选签名与秘密

签名发行使用独立、明确的工作流选择。证书、私钥、签名密码、Apple 公证身份和 GitHub token 仅通过 CI secrets 提供，不进入 renderer、VITE_*、日志、源码或 Release 附件。缺少必要凭据时明确失败。

跨平台上线前应检查协议、登录项、通知、媒体权限、安装/卸载、文件关联、更新和数据迁移。云端构建成功不能证明所有终端环境可用；实际验证结果记录在 [VERIFICATION](VERIFICATION.md)。
