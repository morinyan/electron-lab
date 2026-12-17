# 交付验证记录

验证日期：2026-12-17。实际运行平台：macOS arm64。Electron 45.8.1，Chromium 156.0.8078.157，Electron 内置 Node.js 24.24.0。

| 检查                  | 实际结果                                                                         |
| --------------------- | -------------------------------------------------------------------------------- |
| TypeScript 与源码格式 | npm run typecheck、format:check 通过                                             |
| 核心测试              | 51 项通过；原有安全/数据/Worker、19 项更新策略与 11 项发布/权限测试              |
| Electron E2E          | 15 项通过；从 lab://app 加载真正的桌面应用                                       |
| 笔记多窗口            | 不同文档并发按 ID 合并；真实 650ms 自动保存；删除后的迟到更新拒绝                |
| 原生菜单              | 菜单新建唯一笔记，主窗选中新文档，独立笔记窗保留原文档                           |
| 真实崩溃恢复          | 专用窗口的 PID 与主窗不同；终止、收集、主窗继续响应与新 PID 恢复通过             |
| 界面工作台            | 搜索课程、源码视图、笔记预览、任务完成、命令搜索和更新模拟通过，无页面异常       |
| 开发模式              | npm run dev 实际页面渲染与 React refresh 初始化通过；生产 CSP 保持严格           |
| macOS 目录包          | 从项目目录外启动，isPackaged 为 true；ASAR、Utility 进程、重启后笔记通过         |
| 安全 Fuses            | RunAsNode / 主进程 Inspector 关闭，OnlyLoadAppFromAsar 开启；ad hoc 签名验证通过 |
| DMG / ZIP             | hdiutil verify 与 unzip -tq 通过；SHA256SUMS.txt 已生成                          |
| 本机更新服务          | GET / HEAD / Range / 路径越界 / 符号链接等 10 项 HTTP 检查通过                   |
| 教学内容              | 70 课，113 个允许动作；增加 GitHub Releases 入口与对应发布课程                   |

自动化测试会替换原生文件选择和确认对话框，实际文件操作、IPC、窗口、进程与崩溃仍然真实运行。剪贴板测试恢复原始内容。打包版测试仅通过启动参数临时开放本机 Chromium CDP；日常应用不默认开放调试端口。

这些结果验证了本机教学客户端。Windows / Linux 的实际系统行为、硬件访问、商店能力、Developer ID 签名、公证和签名安装包的真实更新尚未在本次任务中完成验证。对应的入口、代码与实践条件见能力矩阵和发布指南。两个窗口同时编辑同一笔记仍采用最后提交覆盖；后端提供 expectedUpdatedAt 冲突检查，前端未实现实时协同编辑。

复测命令：

```sh
npm run check
npm run build
npm run test:e2e
npm run test:ui
npm run pack
npm run test:package
```

生成的教学应用位于 release/mac-arm64/Electron Lab.app。DMG、ZIP 和校验文件在 release/。教学包的 ad hoc 签名供本机启动使用，默认 GitHub 发行支持免发行证书包，仍可能显示系统安全提示；macOS 可信自动安装需要受支持的签名基线与公证。

## GitHub Releases 改动的本次验证

- 公开仓库 morinyan/electron-lab 已存在，发布列表为空；公开的 releases/latest 返回无稳定版本，不声称已完成线上升级。
- 初始 GitHub CI 的 macOS 与 Linux 检查成功；Windows 失败由测试根目录 /tmp 未规范化造成，本次已改为系统临时目录与 path.resolve。
- 更新策略与发布聚合测试均通过，真实 Electron 的 15 项回归通过，界面与打包版启动、数据重启检查通过。
- 新的 macOS arm64 DMG / ZIP 已生成，latest-mac.yml 的每个安装文件 SHA512 与实际字节匹配，release-policy 的 macSigned 为 false。
- 五目标云端安装包工作流与草稿发布配置已完成；是否已在 GitHub 运行以对应 PR / Actions 的实时结果为准，配置存在不能代替运行通过。
- 可选 Developer ID 签名和 Apple 公证模式未使用真实凭据执行，Windows / Linux 的最终下载安装与各平台系统安全策略仍需对应终端验证。

GitHub 草稿 PR #1 的第二轮 CI（run 50010344854）已经全部通过：macOS arm64、Windows x64、Linux x64 的检查与目录包，以及 macOS 真实 Electron 的 15 项回归。新的 PR 五目标完整安装包构建结果以实时 Actions 为准。

完整云端安装包首轮已生成并校验 macOS arm64/x64，Linux 缺失 DEB maintainer 字段和架构文件名差异、Windows 重复资源复制已定位并修复。修复后的五目标结果以 PR 最新的 Build release installers 检查为准。

最终五目标云端安装包及汇总已全部通过：[Build release installers 50012541117](https://github.com/morinyan/electron-lab/actions/runs/50012541117)。Windows x64、Linux x64/arm64、macOS arm64/x64 的安装文件都已校验并上传，verified-release-assets 含完整安装包、更新元数据与 SHA256SUMS；PR 发布作业按设计跳过，未创建公开 Release。
