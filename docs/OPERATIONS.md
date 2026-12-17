# 运行、构建与诊断

这里记录本地操作。GitHub 云端构建和 Release 草稿见 [GITHUB_RELEASES](GITHUB_RELEASES.md)；免证书安装与可选签名条件见 [SIGNING](SIGNING.md)。

## 开发环境

```sh
npm ci
npm run electron:install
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
