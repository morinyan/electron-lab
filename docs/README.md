# 文档导航

Electron Lab 的文档按学习、研究、实现和发行组织。项目首页提供安装、功能、学习顺序和开发命令；专题文档提供完整表格、实现流程及平台条件。应用中的课程、企业产品库、技术融合和业务实战可以与这些文件对照阅读。

## 先选择你的目标

| 目标               | 起点                                                  | 下一步                                                                    |
| ------------------ | ----------------------------------------------------- | ------------------------------------------------------------------------- |
| 安装并体验客户端   | [中文首页](../README.md) / [English](../README.en.md) | [安装与签名](SIGNING.md)、[升级验证](UPGRADE_TEST.md)                     |
| 系统学习 Electron  | [能力覆盖矩阵](CAPABILITIES.md)                       | 应用“能力实验室”的原理、代码、步骤和练习                                  |
| 按产品场景学习     | [业务场景与功能地图](BUSINESS_SCENARIOS.md)           | 应用“业务实战”、[后端调用教学](business/BACKEND_LABS.md)                  |
| 研究真实桌面产品   | [中美企业产品目录](DESKTOP_PRODUCTS.md)               | 应用“企业产品库”、[业务场景与功能地图](BUSINESS_SCENARIOS.md)             |
| 接入其他语言和引擎 | [技术融合指南](HYBRID_TECHNOLOGIES.md)                | 应用“技术融合”及下方专题                                                  |
| 理解并修改项目     | [架构](ARCHITECTURE.md)                               | [运行与诊断](OPERATIONS.md)、[贡献指南](../CONTRIBUTING.md)               |
| 打包、发布与更新   | [发布入口](RELEASE.md)                                | [GitHub Releases](GITHUB_RELEASES.md)、[免费来源签名](FREE_SIGNING.md)    |
| 核对验证证据       | [验证记录](VERIFICATION.md)                           | [目录包验收](business/PACKAGE_ACCEPTANCE.md)、[升级验证](UPGRADE_TEST.md) |

## 能力与实现

| 文档                            | 内容                                                                                     |
| ------------------------------- | ---------------------------------------------------------------------------------------- |
| [CAPABILITIES](CAPABILITIES.md) | 70 项课程、API 模块、实际入口及 interactive / conditional / engineering / extension 范围 |
| [ADVANCED](ADVANCED.md)         | 高级集成与需要硬件、商店或系统条件的实践                                                 |
| [ARCHITECTURE](ARCHITECTURE.md) | main / preload / renderer、受控 IPC、本地数据、多窗口、业务状态和资源生命周期            |
| [OPERATIONS](OPERATIONS.md)     | 开发、测试、隔离数据、打包、诊断、本机更新源与复测命令                                   |

## 业务场景学习

| 文档                                                 | 内容                                                                   |
| ---------------------------------------------------- | ---------------------------------------------------------------------- |
| [BUSINESS_SCENARIOS](BUSINESS_SCENARIOS.md)          | 42 个场景、130 项去重功能、466 条对照关系、34 个官方来源和十个实战流程 |
| [BACKEND_LABS](business/BACKEND_LABS.md)             | 19 个业务动作、business.json、修订、消息回执、ICS、诊断与审批工作流    |
| [PACKAGE_ACCEPTANCE](business/PACKAGE_ACCEPTANCE.md) | 真实 macOS arm64 ASAR 包的导航、业务操作和跨重启检查                   |

## 企业产品研究

| 文档                                    | 内容                                                                                                                                         |
| --------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| [DESKTOP_PRODUCTS](DESKTOP_PRODUCTS.md) | 113 个中美企业研究分组、278 条产品、263 条来源的完整企业表、产品表与来源索引；包含简介、领域、类型、平台、功能、技术证据、集团归属和核查范围 |

研究快照日期为 **2026-12-18**：中国 46 个企业分组 / 125 条产品，美国 67 个企业分组 / 153 条产品；41 款产品至少有一条技术资料声明。263 条来源中，258 条已读取、4 条是检索线索、1 条待核实。来源读取、技术证据、平台与产品状态分别记录，公开资料核查不等于已经下载安装。

应用侧栏“企业产品库”提供检索、组合筛选、企业与产品详情、最多四款产品比较、筛选 CSV 和完整 JSON 导出；产品详情可通过场景 ID 跳转到业务地图，再对照课程、技术路线与代表实验。目录是随包的只读研究资料，与用户工作区及业务实验数据独立。

企业产品库属于当前 **main 源码新增内容，尚未发布；v1.1.0 安装包未包含该功能**。可从源码运行体验。修改 [研究数据](../shared/desktop-products/) 后，运行 `npm run docs:products` 重建完整静态表与统计；生成脚本使用项目格式配置，便于开源审阅和离线查阅。

## 技术融合学习

| 文档                                                   | 内容                                                                  |
| ------------------------------------------------------ | --------------------------------------------------------------------- |
| [HYBRID_TECHNOLOGIES](HYBRID_TECHNOLOGIES.md)          | 15 条路线、七组实际或条件实验、选型、进程边界、接入与打包             |
| [DATA_AND_MEDIA](hybrid/DATA_AND_MEDIA.md)             | SQLite / FTS5、本地数据、FFmpeg / ffprobe 媒体管线                    |
| [MULTILINGUAL_HELPERS](hybrid/MULTILINGUAL_HELPERS.md) | C++、Rust、Python、Go、.NET、Swift 与受控 Sidecar / FFI               |
| [AI_AND_GPU](hybrid/AI_AND_GPU.md)                     | Ollama、ONNX / TensorFlow.js、WebAssembly、WebGL2 / WebGPU 与运行条件 |
| [DEVICES_SYNC_PLUGINS](hybrid/DEVICES_SYNC_PLUGINS.md) | WebRTC、设备、OAuth PKCE、同步与插件体系                              |

## 发布、安装与项目治理

| 文档                                     | 内容                                                         |
| ---------------------------------------- | ------------------------------------------------------------ |
| [RELEASE](RELEASE.md)                    | 本地打包和正式发行入口                                       |
| [GITHUB_RELEASES](GITHUB_RELEASES.md)    | 五目标 CI、完整资产、来源证明、草稿检查与公开发布            |
| [SIGNING](SIGNING.md)                    | macOS / Windows / Linux 的安装、系统信任与更新方式           |
| [FREE_SIGNING](FREE_SIGNING.md)          | GitHub OIDC / Sigstore 验证、免费方案及 SignPath 申请边界    |
| [UPGRADE_TEST](UPGRADE_TEST.md)          | 从旧版到新版的检查、替换、数据保留与各平台人工验收           |
| [VERIFICATION](VERIFICATION.md)          | 本机、CI、公开发行与升级的实际结果，包含明确日期和未验证范围 |
| [CHANGELOG](../CHANGELOG.md)             | 每个版本对用户和贡献者有意义的变化                           |
| [CONTRIBUTING](../CONTRIBUTING.md)       | 开发环境、教学标准、检查与 Pull Request 要求                 |
| [SECURITY](../SECURITY.md)               | 安全问题报告、维护范围和信任边界                             |
| [CODE_OF_CONDUCT](../CODE_OF_CONDUCT.md) | 社区沟通规范                                                 |
| [LICENSE](../LICENSE)                    | MIT 许可证                                                   |

## 阅读约定

课程、场景、功能、技术路线、企业、产品和来源使用稳定 ID 互相关联。实际项目源码以 electron/、shared/ 和 src/ 为准，教学摘录需要放在标明的进程中使用。表中的验收条件是验证目标，具体运行结果以实验返回和有日期的验证记录为准。

新版本的安装资产从 [GitHub Releases](https://github.com/morinyan/electron-lab/releases/latest) 获取；main 可能包含后续源码改动。引用旧版本的摘要、签名或升级测试属于历史证据，不能拿来验证其他版本的安装文件。
