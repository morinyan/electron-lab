# 变更记录

本文件记录对使用者与贡献者有意义的变化。发布采用语义化版本；GitHub Release 是安装包和发行说明的入口。

## Unreleased

后续改动将在下一次发行前整理到版本记录中。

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
