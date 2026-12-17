# 变更记录

本文件记录对使用者与贡献者有意义的变化。发布采用语义化版本；GitHub Release 是安装包和发行说明的入口。

## Unreleased

### 新增

- MIT 许可证、贡献指南、安全政策、行为准则、Issue 和 PR 模板。
- 默认从公开 GitHub Releases 检查稳定更新，自定义 feed 保留为教学选项。
- GitHub Actions 多平台构建、校验汇总与 Release 草稿流程。
- 免证书安装、系统安全提示与各平台更新条件的官方资料说明。
- GitHub OIDC / Sigstore 免费发行签名、逐资产验签和公开 provenance bundle。

### 修复

- Windows CI 中硬编码 /tmp 导致的文件路径断言失败。
- 界面版本统一读取 package.json，确保跨版本升级后的显示与安装包一致。

## 1.0.0 — 初始源码版本

初始源码包含 70 项课程、10 类能力、4 条学习路线，以及笔记、任务、文件、窗口、原生能力、日志和更新实验。

初始版本已在 macOS arm64 验证。该条目描述源码历史，不代表 GitHub 已有公开安装包；可下载版本以 [Releases](https://github.com/morinyan/electron-lab/releases) 为准。
