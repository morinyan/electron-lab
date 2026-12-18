# 变更记录

本文件记录对使用者与贡献者有意义的变化。发布采用语义化版本；GitHub Release 是安装包和发行说明的入口。

## Unreleased

后续改动将在下一次发行前整理到版本记录中。

### 技术融合教学

- 新增“技术融合”页面、15 条技术路线和 7 组真实或条件实验，每条包含用途、调用链、接入步骤、源码、边界与练习。
- 接入 SQLite / FTS5 笔记索引与检索、C++ Node-API 独立进程统计、主进程与 Chromium WebAssembly、WebGL2 像素计算及 WebGPU adapter 检测。
- 接入固定 Python JSON Sidecar、FFmpeg 音频生成与 ffprobe 验证，以及固定本机 Ollama 模型检测和生成；缺失运行时明确反馈。
- 增加 C++ / WAT 源码、编译脚本、平台打包资源与 CI 构建步骤，生产 CSP 只增加 WebAssembly 编译权限。
- Rust、Go、.NET、Swift、ONNX / TensorFlow.js、设备通信、OAuth 同步与插件体系提供接入参考；参考路线保持与已实现实验区分。

## 1.0.2 — 更新流程体验

- 新增“本机更新流程”卡，并排展示当前安装版本与检查发现的版本，按实际安装能力显示后续步骤。
- macOS 说明从 Release 下载、退出并替换应用；Windows NSIS 与 Linux AppImage 明确区分确认下载、校验和确认安装。
- 修正“下载与校验完成”时安装步骤也被标亮的显示，教学模拟继续单独标注且不安装软件。
- 提供从已安装 v1.0.1 检查新版的体验路径；免费来源签名、安装身份和本地工作区格式保持一致。
- 增加真实发行应用的跨版本复测脚本，以及公开签名、下载和数据保留验证文档。
- CI 使用官方 Electron 安装器进行有上限的重试，保留原始校验与下载诊断，避免运行时安装长期阻塞。

## 1.0.1 — 升级验证版本

- 保持相同 appId、数据目录和工作区格式，供 v1.0.0 用户验证 GitHub 新版本检测与数据保留。
- 应用标题栏、关于页面和更新页均显示 package.json 中的真实版本。
- 安装包继续使用免费 GitHub OIDC / Sigstore 构建签名，平台安装条件保持不变。

## 1.0.0 — 首个可安装发行版

### 新增

- MIT 许可证、贡献指南、安全政策、行为准则、Issue 和 PR 模板。
- 默认从公开 GitHub Releases 检查稳定更新，自定义 feed 保留为教学选项。
- GitHub Actions 多平台构建、校验汇总与 Release 草稿流程。
- 免证书安装、系统安全提示与各平台更新条件的官方资料说明。
- GitHub OIDC / Sigstore 免费发行签名、逐资产验签和公开 provenance bundle。

### 修复

- Windows CI 中硬编码 /tmp 导致的文件路径断言失败。
- 界面版本统一读取 package.json，确保跨版本升级后的显示与安装包一致。

初始源码包含 70 项课程、10 类能力、4 条学习路线，以及笔记、任务、文件、窗口、原生能力、日志和更新实验。

初始版本已在 macOS arm64 验证，安装包与数字签名由正式标签构建；可下载版本以 [Releases](https://github.com/morinyan/electron-lab/releases) 为准。
