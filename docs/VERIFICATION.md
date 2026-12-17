# 交付验证记录

验证日期：2026-12-17。实际运行平台：macOS arm64。Electron 45.8.1，Chromium 156.0.8078.157，Electron 内置 Node.js 24.24.0。

| 检查                  | 实际结果                                                                             |
| --------------------- | ------------------------------------------------------------------------------------ |
| TypeScript 与源码格式 | npm run typecheck、format:check 通过                                                 |
| 核心测试              | 21 项通过；安全来源、数据验证、日志轮转、原子事务与真实 Worker                       |
| Electron E2E          | 15 项通过；从 lab://app 加载真正的桌面应用                                           |
| 笔记多窗口            | 不同文档并发按 ID 合并；真实 650ms 自动保存；删除后的迟到更新拒绝                    |
| 原生菜单              | 菜单新建唯一笔记，主窗选中新文档，独立笔记窗保留原文档                               |
| 真实崩溃恢复          | 专用窗口的 PID 与主窗不同；终止、收集、主窗继续响应与新 PID 恢复通过                 |
| 界面工作台            | 搜索课程、源码视图、笔记预览、任务完成、命令搜索和更新模拟通过，无页面异常           |
| 开发模式              | npm run dev 实际页面渲染与 React refresh 初始化通过；生产 CSP 保持严格               |
| macOS 目录包          | 从项目目录外启动，isPackaged 为 true；ASAR、Utility 进程、重启后笔记通过             |
| 安全 Fuses            | RunAsNode / 主进程 Inspector 关闭，OnlyLoadAppFromAsar 开启；ad hoc 签名验证通过     |
| DMG / ZIP             | hdiutil verify 与 unzip -tq 通过；SHA256SUMS.txt 已生成                              |
| 本机更新服务          | GET / HEAD / Range / 路径越界 / 符号链接等 10 项 HTTP 检查通过                       |
| 教学内容              | 70 课，112 个允许动作；69 份 TS/JS 核心示例通过当前 Electron 类型检查，另一份为 YAML |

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

生成的教学应用位于 release/mac-arm64/Electron Lab.app。DMG、ZIP 和校验文件在 release/。教学包的 ad hoc 签名供本机启动使用，正式分发需要自己的签名身份与公证。
