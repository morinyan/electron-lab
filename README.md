<div align="center">
  <img src="public/logo.svg" width="80" alt="Electron Lab logo" />
  <h1>Electron Lab</h1>
  <p>从 Electron 能力、融合技术、产品业务和企业产品研究，学习开发、维护与发布桌面客户端。</p>
  <p>
    <a href="https://github.com/morinyan/electron-lab/actions/workflows/ci.yml"><img alt="CI" src="https://github.com/morinyan/electron-lab/actions/workflows/ci.yml/badge.svg" /></a>
    <a href="https://github.com/morinyan/electron-lab/releases"><img alt="GitHub Release" src="https://img.shields.io/github/v/release/morinyan/electron-lab" /></a>
    <a href="LICENSE"><img alt="MIT License" src="https://img.shields.io/badge/license-MIT-green.svg" /></a>
    <img alt="Electron 45" src="https://img.shields.io/badge/Electron-45-47848f.svg" />
    <img alt="React and TypeScript" src="https://img.shields.io/badge/React%20%2B%20TypeScript-3178c6.svg" />
  </p>
  <p>简体中文 · <a href="README.en.md">English</a></p>
  <p><a href="https://github.com/morinyan/electron-lab/releases/latest">下载安装包</a> · <a href="#从源码运行">从源码运行</a> · <a href="docs/README.md">文档导航</a> · <a href="docs/BUSINESS_SCENARIOS.md">业务场景与功能</a> · <a href="docs/HYBRID_TECHNOLOGIES.md">技术融合指南</a> · <a href="docs/DESKTOP_PRODUCTS.md">企业产品研究</a> · <a href="CONTRIBUTING.md">参与贡献</a></p>
</div>

![Electron Lab 学习工作台](docs/assets/overview.png)

## 项目介绍

Electron Lab 是一个可操作、可读源码、可构建安装包的开源 Electron 教学客户端。你可以直接体验菜单、多窗口、通知、托盘、快捷键、本地数据、文件、媒体、日志、崩溃恢复和更新，再把这些能力放进报价表、即时消息、编辑器、播放器等具体业务中理解。

项目使用 **Electron 45.8.1、React 19、TypeScript、Vite / electron-vite、electron-builder 和 electron-updater**。桌面能力由主进程管理，React 通过隔离 preload 调用明确的能力契约；应用本身就是完整的工程示例。

**[v1.2.0](https://github.com/morinyan/electron-lab/releases/tag/v1.2.0) 已公开发布并设为最新稳定版，在技术融合与业务实战基础上加入中美企业桌面产品库。** 安装包从 [GitHub 最新稳定 Release](https://github.com/morinyan/electron-lab/releases/latest) 下载；`main` 可能包含尚未发行的后续改动。版本变化见 [CHANGELOG](CHANGELOG.md)，实际验证和平台范围见 [VERIFICATION](docs/VERIFICATION.md)。

| 学习入口            | 当前内容                                             | 你能学到什么                                                     |
| ------------------- | ---------------------------------------------------- | ---------------------------------------------------------------- |
| Electron 能力实验室 | **70 项课程、10 类能力、4 条学习路线**               | API 用途、进程边界、原理、操作、核心代码、错误与练习             |
| 技术融合            | **15 条技术路线、7 组实际或条件实验**                | 如何把数据库、原生扩展、WASM、GPU、多语言和本地模型接入 Electron |
| 业务场景地图与实战  | **42 个场景、130 项功能、466 条关系、10 个代表实验** | 从用户任务到功能、领域状态、技术选择与实现流程                   |
| 中美企业桌面产品库  | **113 个企业分组、278 条产品记录、263 条资料来源**   | 比较真实产品的业务功能、平台、技术证据与本项目场景               |
| 完整客户端工程      | **143 个开放主进程动作，其中业务动作 19 个**         | 安全 IPC、资源生命周期、本地持久化、测试、打包、发行与升级       |

v1.2.0 包含企业产品库，可在侧栏查阅、筛选、比较和导出资料，也可以直接阅读仓库中的 [完整企业与产品数据表](docs/DESKTOP_PRODUCTS.md)。

本版源码通过 **122 项 Node 测试和 27 项真实 Electron 测试**，GitHub 的三平台 CI 与五目标安装包构建全部成功。公开发行包含 22 个附件，21 个签名对象和 20 条摘要记录已核对，校验清单与发行清单通过官方 `gh attestation verify`；详细证据见 [验证记录](docs/VERIFICATION.md)。

适合已经掌握 JavaScript / TypeScript 和基础前端开发，希望系统学习 Electron 的开发者；也适合有桌面项目经验、想对照补齐系统能力或不同业务实现方式的人。阅读 UI 源码需要基本 React 知识，原生扩展和多语言路线可按兴趣逐步学习。

覆盖范围以课程、功能和实验的状态为准：主要现代 Electron API 模块和常见客户端工程链已经组织成学习地图，完整硬件接入、专业剪辑、互联网 IM、通用终端或模型自主 Agent 仍需要自己的引擎、服务与领域规则。

## 目录

- [快速开始](#快速开始)
- [应用页面与常用操作](#应用页面与常用操作)
- [Electron 能力与学习路线](#electron-能力与学习路线)
- [业务场景地图与十个实战](#业务场景地图与十个实战)
- [Electron 与其他技术融合](#electron-与其他技术融合)
- [中美企业桌面产品研究](#中美企业桌面产品研究)
- [架构与源码阅读](#架构与源码阅读)
- [开发命令与验证](#开发命令与验证)
- [构建安装包与 GitHub 发行](#构建安装包与-github-发行)
- [真实更新与跨版本升级](#真实更新与跨版本升级)
- [配置、本地数据与隐私](#配置本地数据与隐私)
- [文档索引](#文档索引)
- [常见问题与故障排查](#常见问题与故障排查)
- [贡献、支持与许可](#贡献支持与许可)

## 快速开始

### 下载安装包

打开 [Releases](https://github.com/morinyan/electron-lab/releases/latest)，从 **Assets** 选择与系统、处理器架构匹配的文件。使用公开安装包无需 Node.js、npm 或 GitHub 登录；`Source code.zip / tar.gz` 是源码归档。

| 系统 / 架构                 | 产物      | 安装方式                                          | 默认更新方式                                    |
| --------------------------- | --------- | ------------------------------------------------- | ----------------------------------------------- |
| macOS Apple Silicon `arm64` | DMG / ZIP | 打开 DMG 或解压 ZIP，把 `.app` 复制到应用程序目录 | 检查新版，打开 Release 下载，完全退出后替换应用 |
| macOS Intel `x64`           | DMG / ZIP | 选择 Intel 版本安装                               | 同上                                            |
| Windows `x64`               | NSIS EXE  | 运行安装器，选择当前用户可写目录                  | 确认下载，等待校验，再确认安装与重启            |
| Linux `x64` / `arm64`       | AppImage  | 赋予可执行权限后运行                              | 从真实 AppImage 启动，确认下载、校验与安装      |
| Linux `x64` / `arm64`       | DEB       | 由系统软件安装器或包管理器安装                    | 下载新版 DEB，再由包管理器安装                  |

默认发行方式无需新增 Apple / Microsoft 开发者账号或商业证书：macOS 使用 **ad hoc 临时签名**，Windows 为 **未签名 NSIS**，Linux 无发行证书。Release 另提供 **GitHub OIDC / Sigstore 构建来源证明**和摘要清单。

Linux AppImage 还需要匹配架构、可用运行库 / FUSE 和文件写权限；DEB 安装可能需要管理员权限。系统安全提示与组织策略仍生效。macOS 可能需要按 Apple 官方“隐私与安全性 → 仍要打开”流程明确批准；Windows 可能显示未知发布者或被设备策略拦截。下载前后先核对仓库、版本、架构和签名证明；应用损坏或恶意软件提示应先排查来源与完整性。具体步骤和平台限制见 [安装与签名说明](docs/SIGNING.md)。

### 从源码运行

推荐 **Node.js 24 LTS** 与 npm，最低 Node.js 版本为 **22.12.0**；仓库 [.nvmrc](.nvmrc) 固定推荐主版本。先准备下表中的 C++ 编译工具，以运行完整技术融合实验。

```sh
git clone https://github.com/morinyan/electron-lab.git
cd electron-lab
npm ci
npm run electron:install
npm run hybrid:prepare
npm run dev
```

| 环境           | 完整源码开发 / 打包的工具链                                                      |
| -------------- | -------------------------------------------------------------------------------- |
| macOS          | Xcode Command Line Tools，提供 C/C++ 编译工具；Python、Node.js、npm              |
| Windows        | Python、Visual Studio C++ 构建工具与 Windows SDK，供 node-gyp 使用；Node.js、npm |
| Linux          | Python、C/C++ 编译器、make，以及 Electron 所需系统运行库；Node.js、npm           |
| 可选业务运行时 | Python、FFmpeg / ffprobe、Ollama 和用户已有本机模型，按实验需求准备              |

`electron:install` 下载并校验 Electron 桌面运行时。首次下载也可能由开发启动触发；提前安装便于确认网络和版本。`hybrid:prepare` 从 WAT 编译真实 WebAssembly，并按当前平台 / 架构编译 C++ Node-API 模块。所有依赖版本以 [package-lock.json](package-lock.json) 为准。

`npm run dev` 启动真实桌面窗口，渲染端支持热更新；主进程行为改变后需要重新启动。应用的“系统与桌面”或 `app.info` 能显示实际 Electron、Chromium、Node.js 与数据路径。

### 浏览器预览

```sh
npm run dev:web
```

浏览器预览适合阅读课程、三张业务表与企业产品库，检索和比较产品、打开公开来源，体验表格计算、文本编辑、画板、媒体和游戏。原生文件授权、资料文件导出、主进程业务保存、窗口通信、系统菜单、通知、日历导出和安装更新需要 Electron；页面会明确返回运行条件。

### 第一次体验建议

1. 在“学习概览”选择“从网页走进桌面”，完成生命周期、IPC、窗口、菜单和对话框课程。
2. 在“学习笔记”写下一段内容，观察自动保存，再打开独立笔记窗口。
3. 进入“业务场景地图”，选择即时通信，查看消息、队列和回执对应的功能与源码。
4. 到“业务实战”打开 Alice / Bob 双窗口，发送、送达并标记已读。
5. 到“技术融合”索引笔记，用同一组数字对照 C++ / WASM，再按本机条件尝试其他后端。
6. 到“企业产品库”查找熟悉的产品，对比功能与技术证据，再跳转到对应业务场景。

## 应用页面与常用操作

| 页面         | 主要功能                                                                   |
| ------------ | -------------------------------------------------------------------------- |
| 学习概览     | 学习进度、推荐路线、近期课程与快捷入口                                     |
| 能力实验室   | 70 项课程的搜索、分类、收藏、原理、源码、实践动作与学习笔记                |
| 技术融合     | 15 条路线、运行条件检测、计算 / 搜索 / 媒体 / 模型实验、接入流程与错误反馈 |
| 业务场景地图 | 三张表、详情、组合筛选、并排矩阵、CSV / JSON 导出、课程和源码跳转          |
| 业务实战     | 十个代表场景的可操作样例、实际产出、五步教学和实现范围                     |
| 企业产品库   | 中美企业与产品表、组合筛选、证据详情、四款比较、CSV / JSON 导出与场景联动  |
| 学习笔记     | 创建、编辑、预览、分类、搜索、导入导出与独立窗口；本机自动保存             |
| 任务清单     | 创建任务、完成状态与进度，保存到本机工作区                                 |
| 文件工作台   | 原生打开 / 保存、文件授权、读取写入、文件监听、导入导出与路径反馈          |
| 窗口管理     | 多种窗口、窗口列表、焦点与尺寸、跨窗口事件、关闭与资源清理                 |
| 系统与桌面   | 通知、托盘、Dock / 任务栏、快捷键、主题、显示器、系统权限与电源能力        |
| 事件监视器   | 实时观察有时间戳的 IPC 和实验事件，帮助理解请求、响应及异步状态            |
| 发布与更新   | 当前版本、真实 GitHub 更新、安装条件、下载进度、确认安装与模拟状态机       |
| 诊断与日志   | 本地日志、诊断导出、进程指标、后台任务、独立崩溃实验与恢复                 |
| 偏好设置     | 系统 / 明暗主题、字号、通知、托盘行为、快捷键、更新与登录启动偏好          |

常用快捷键采用 macOS 的 `Cmd` 或 Windows / Linux 的 `Ctrl`：

| 快捷键                                 | 用途                                                       |
| -------------------------------------- | ---------------------------------------------------------- |
| `Cmd/Ctrl + K`                         | 打开命令搜索与工作区导航                                   |
| `Cmd/Ctrl + N`                         | 原生菜单新建学习笔记                                       |
| `Cmd/Ctrl + Shift + N`                 | 打开独立笔记窗口                                           |
| `Cmd/Ctrl + 1 / 2 / 3 / 4`             | 学习概览 / 能力实验室 / 学习笔记 / 任务清单                |
| `Cmd/Ctrl + ,`                         | 打开偏好设置                                               |
| `Escape`                               | 关闭命令搜索或弹层；原生网页视图也提供关闭行为             |
| `Cmd/Ctrl + Z`、`Shift + Cmd/Ctrl + Z` | 文本业务实验的撤销 / 重做                                  |
| `Cmd/Ctrl + Shift + L`                 | 全局学习快捷键的默认示例，需在对应实验注册并检查是否被占用 |

菜单快捷键、输入框快捷键和 `globalShortcut` 作用域不同。完整行为以当前平台、焦点和实验的实际结果为准。

## Electron 能力与学习路线

### 十类能力

| 能力类别     | 课程与实际实践                                                                               |
| ------------ | -------------------------------------------------------------------------------------------- |
| 基础与进程   | 生命周期、主进程 / preload / 渲染进程、contextBridge、IPC、单实例、应用信息                  |
| 窗口与界面   | BrowserWindow、原生菜单、上下文菜单、对话框、多窗口、无边框 / 模态 / 透明窗、WebContentsView |
| 系统与桌面   | 通知、系统托盘、macOS 菜单栏、Dock / 任务栏、快捷键、主题、多屏、深链接与开机启动            |
| 文件与数据   | 本地笔记与任务、原子保存、授权文件、拖放、监听、备份、剪贴板与 safeStorage                   |
| 网络与浏览器 | Session、Cookie、请求、下载、权限、协议、页面查找 / 缩放、打印、PDF、网页保存                |
| 媒体与设备   | 页面截图、摄像头预览、屏幕录制，以及 USB / HID / 蓝牙 / 串口的条件与扩展路线                 |
| 性能与诊断   | Worker、Utility 进程、MessagePort、取消、进程指标、内容追踪、日志、真实崩溃与恢复            |
| 构建与发布   | ASAR、Fuses、平台安装器、GitHub Actions、GitHub Releases、签名与更新                         |
| 安全与权限   | sandbox、contextIsolation、IPC 来源和参数校验、CSP、导航边界、设备授权、内容保护             |
| 高级集成     | Touch Bar、系统分享、原生标签、扩展、Service Worker、Push、商店内购与本地 AI 条件接入        |

每项课程包含适用场景、API、工作原理、操作步骤、核心代码、常见问题、练习与官方参考。教学摘录说明关键调用，完整安全实现以 `electron/`、`shared/` 和 UI 源码为准。

| 课程覆盖方式           | 数量 | 含义                                                  |
| ---------------------- | ---- | ----------------------------------------------------- |
| 真实互动 `interactive` | 41   | 应用内有实际服务入口，仍应观察用户能看到的真实行为    |
| 条件互动 `conditional` | 16   | 需要平台、权限、运行时或安装环境，或展示能力的一部分  |
| 工程操作 `engineering` | 6    | 从仓库、构建工具或 CI 执行，包含打包、签名与发布      |
| 扩展源码 `extension`   | 7    | 提供 API 源码和练习，需要设备、商店、服务端或额外引擎 |

完整课程状态和 API 对照见 [Electron 能力矩阵](docs/CAPABILITIES.md)。

### 四条推荐路线

1. **从网页走进桌面**：生命周期 → 进程与 IPC → 窗口 → 菜单 / 对话框 → 本地笔记。
2. **常用桌面能力**：多窗口 → 通知 → 托盘 → Dock / 任务栏 → 快捷键 → 主题 → 深链接。
3. **走向正式发布**：安全与权限 → 日志 / 崩溃 → 后台任务 → 打包 / 签名 → 真实更新 → CI。
4. **进阶实验路线**：隔离网页 → Session → 媒体 → 设备 → 追踪 → 平台专属与商店能力。

每次实验建议记录：输入是什么、跨过哪个进程边界、实际输出是什么、失败与重启如何处理、退出时释放了哪些资源。可以把解释、操作结果和后续练习保存到“学习笔记”和“任务清单”。

## 业务场景地图与十个实战

### 三张表

![业务场景地图与三表入口](docs/assets/business-map.png)

业务地图从“用户要完成什么事情”出发，汇总 **42 个场景、130 项去重功能、466 条场景与功能关系**，附有 **34 个官方资料来源**。同一功能可以用于多个场景，例如全文搜索可以用于笔记、邮件、消息与素材库；当前已实现的搜索样例以已保存笔记为数据源。

| 表格             | 内容与用途                                                            |
| ---------------- | --------------------------------------------------------------------- |
| 场景表           | 使用目的、用户、典型路径、约束、功能数量、参考产品与代表实验          |
| 功能表           | 规范功能 ID、业务说明、实现流程、验收条件、实现范围、课程、技术和源码 |
| 场景与功能对照表 | 核心 / 支撑 / 进阶关系、用途说明；可查看关系明细或并排矩阵            |

三表共用 [business-catalog.ts](shared/business-catalog.ts)，支持关键词、类别、场景、功能、实现范围和关系筛选。矩阵可选择最多 **8 个场景**，点击单元格进入功能详情；详情可以直达对应技术路线、Electron 课程、代表实战与 GitHub 源码。

“导出筛选表”经原生保存对话框导出 **当前筛选的全部结果**，包含跨页数据；矩阵模式导出当前比较的列与功能。“全量 JSON”包含场景、功能、关系、实验、分类和来源，便于二次整理或外部分析。

| 场景组     | 收录的产品家族                                                                         |
| ---------- | -------------------------------------------------------------------------------------- |
| 办公与知识 | 办公套件、电子表格、邮件、日历、待办 / 项目管理、笔记、PDF、教学 / 复习、记账 / 财务   |
| 通信与协作 | 即时通信、远程会议、远程桌面 / 协助、直播 / 录屏                                       |
| 设计与创作 | 图片编辑、数字绘画、矢量设计、流程图 / 思维导图 / 白板、视频剪辑、CAD / 三维、游戏制作 |
| 内容消费   | 视频播放、音乐 / 声音工具、个人媒体库、游戏、电子书                                    |
| 开发与数据 | 代码 / 文本编辑器、终端、浏览器、数据库客户端、开发调试 / API 工具                     |
| 智能与语言 | Agent、OCR / 文档数字化、翻译 / 语言学习                                               |
| 文件与传输 | 文件管理、压缩归档、下载传输、文件同步 / 备份                                          |
| 系统与安全 | 电脑维护、安全扫描、密码管理、启动器、GIS / 地图                                       |

功能另外按桌面交互、数据可靠性、办公知识、实时协作、图形创作、媒体、开发工具、智能工作流、系统任务和产品工程去重。关系角色描述“该功能在这个场景中有什么作用”，实现状态描述“本项目实际做到什么范围”，两者可以独立查看。

| 功能实现状态           | 数量 | 学习方式                                      |
| ---------------------- | ---- | --------------------------------------------- |
| 已有能力 `existing`    | 30   | 从已有应用、Electron 动作、课程和源码观察实现 |
| 代表实战 `lab`         | 22   | 在十个业务实验中操作已经实现的有限流程        |
| 条件接入 `conditional` | 16   | 准备系统权限、硬件、工具或服务，验证真实结果  |
| 接入指南 `guide`       | 62   | 阅读需求、架构与验收目标，再接入对应库或服务  |

完整三表、逐场景关系、来源证据和实验步骤见 [业务场景与功能学习地图](docs/BUSINESS_SCENARIOS.md)。未列出的长尾行业需求可继续补充；这份地图是可扩展的学习目录。

### 十个可操作实验

![报价表业务实验](docs/assets/business-labs.png)

| 实战 / ID                | 实际功能与产出                                                                                                             | 重点学习                                           |
| ------------------------ | -------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------- |
| 办公报价表 `spreadsheet` | 5 × 6 网格、文本与数值、`+ - * /`、括号、单元格引用、`SUM / AVG`、依赖重算、循环 / 越界 / 除零错误、版本保存、计算结果 CSV | 安全公式解析、依赖、输入与显示、业务版本冲突       |
| 双窗口即时消息 `chat`    | Alice / Bob 窗口、身份绑定、先保存再投递、离线重放、客户端 ID 去重、送达与已读回执                                         | 定向 IPC、消息状态、重试与窗口生命周期             |
| 日历与日程 `calendar`    | 新建 / 编辑 / 删除、时间与修订校验、稳定 UID、UTC ICS 导出、主动开启的运行期间提醒                                         | 日期时间、交换标准、资源回收与平台通知条件         |
| 文本编辑器 `editor`      | 标题与正文、字面查找 / 替换、撤销 / 重做、统计、安全原文预览、保存、最近 20 个版本与恢复                                   | 草稿、保存事务、历史与并发修改                     |
| 文档浏览器 `browser`     | 允许的 HTTPS 文档、独立沙箱网页视图、书签保存 / 删除、返回客户端                                                           | WebContentsView、可信应用与远程网页边界            |
| 图片与画板 `canvas`      | 画笔、颜色 / 线宽、最多 20 个快照、≤ 5 MB PNG / JPEG 导入、尺寸调整、中心裁剪、旋转、灰度、真实 PNG 导出                   | Canvas2D、像素操作、Pointer Events、文件与图像编码 |
| 音视频播放器 `media`     | 本地列表、最多 20 项且单文件 ≤ 200 MB、播放 / 暂停、定位、速度、音量、单项循环、纯 JS 生成两秒 PCM WAV                     | HTMLMediaElement、Blob URL、解码与释放             |
| 翻牌游戏 `game`          | 12 张卡片 / 六对配对、固定规则洗牌、步数、锁定、完成反馈、键盘与重开                                                       | 有限游戏状态、输入、规则与计时器                   |
| 诊断终端 `terminal`      | `help / version / date / list-workspace` 四个只读命令，真实输出、退出码、时长与取消                                        | 固定子进程参数、有界输出、拥有者与取消             |
| 受控 Agent `agent`       | 从本地笔记 / 任务生成固定计划、审阅拟写入内容、明确批准、执行三步、创建真实笔记、一次执行与取消                            | 工具审批、计划有效期、拥有者和结果验证             |

每个页面都有五步接入教学，可按下面的业务路径对照操作：

| 实验     | 五步业务路径                                                                      |
| -------- | --------------------------------------------------------------------------------- |
| 报价表   | 编辑单价 / 数量 → 解析公式 → 追踪依赖并重算 → 保存修订 → 导出与核对               |
| 即时消息 | 加入角色 → 打开 Bob 窗口 → 发送并保存 → 接收 / 送达 / 已读 → 关闭重开验证离线队列 |
| 日历     | 输入标题与起止时间 → 校验 / 保存 → 编辑或删除 → 主动开启提醒 → 导出 ICS           |
| 编辑器   | 修改草稿 → 查找匹配 → 替换与撤销重做 → 保存版本 → 恢复历史为草稿并再次保存        |
| 浏览器   | 选择教学站点 → 校验 URL → 打开隔离视图 → 保存书签 → 关闭返回                      |
| 画板     | 绘制 → 导入图片 → 裁剪 / 旋转 / 灰度 → 撤销重做 → 导出 PNG                        |
| 播放器   | 选择文件 / 生成 WAV → 创建媒体 URL → 读取元数据 → 控制播放 → 切换与释放           |
| 游戏     | 创建牌组 → 翻第一张 → 翻第二张判定 → 累计步数 / 进度 → 完成或重新开始             |
| 终端     | 选择允许命令 → 主进程校验 → 固定参数执行 → 收集输出 / 退出码 → 完成或取消并清理   |
| Agent    | 读取本地事实 → 生成有限计划 → 审阅并批准 → 执行固定步骤 → 核对新笔记与一次执行    |

实现边界在页面中说明：聊天发生在本机应用窗口之间，未接入互联网消息服务器；日历提醒只在主动开启后的本次运行和窗口存活期间生效；终端未开放任意 shell / PTY；Agent 未调用 LLM 或 MCP；图片没有完整图层引擎，播放器没有实现剪辑器。可用这些已有闭环继续接入专业引擎或服务。

报价、编辑器、书签、日历和本机消息由主进程持久化；画板、媒体列表和游戏保留在当前页面，所需图像须主动导出。后端接入和失败路径见 [业务后端教学](docs/business/BACKEND_LABS.md)，打包检查见 [业务包验收](docs/business/PACKAGE_ACCEPTANCE.md)。

## Electron 与其他技术融合

“技术融合”按常用客户端功能介绍 **15 条接入路线**，包含调用链、接入步骤、核心代码、源码入口、条件检测、失败处理和练习。四条提供随应用构建的模块或脚本，三条依赖可选本机运行时，其余八条为接入参考。

| 技术 / ID                           | 当前范围                            | 常用功能与接入方式                                                                      |
| ----------------------------------- | ----------------------------------- | --------------------------------------------------------------------------------------- |
| SQLite / FTS5 `sqlite`              | 实际实验，随包脚本                  | Utility 进程索引已保存笔记；英文全文搜索和短中文 / 字面检索，适合离线资料库、缓存与历史 |
| C++ / Node-API `node-api`           | 实际实验，当前目标模块              | 固定 Utility 进程加载真实 `.node`，计算并校验统计；适合已有 SDK、算法、硬件与媒体库     |
| WebAssembly `wasm`                  | 实际实验，随包模块                  | 主进程与 Chromium 渲染端传入线性内存并计算；适合可移植算法、解析和图像处理              |
| WebGL2 / WebGPU `gpu`               | 实际 WebGL2 计算；WebGPU 适配器检测 | 着色器运行与像素回读、真实设备能力；适合绘图 / 滤镜 / 3D，模型推理需另外实现            |
| Python `python`                     | 条件实验                            | 固定脚本通过 UTF-8 JSON stdin / stdout 分析文本；适合数据、OCR 与文档工具复用           |
| FFmpeg / ffprobe `ffmpeg`           | 条件实验                            | 固定参数生成音频并用 ffprobe 核对真实文件；适合转码、剪辑、波形与缩略图的后续接入       |
| Ollama `ollama`                     | 条件实验                            | 检测用户已有本机模型，再通过固定本机 API 生成文本；适合摘要、写作与智能工作流           |
| Rust `rust`                         | 接入参考                            | napi-rs 原生模块或独立 JSON Sidecar；解析、安全算法和系统服务                           |
| Go `go`                             | 接入参考                            | 固定 Helper 与 JSON / 进程通信；网络、文件、同步和常驻服务                              |
| .NET / C# `dotnet`                  | 接入参考                            | 独立 Helper 协议；Windows SDK、企业组件和已有 .NET 业务逻辑                             |
| Swift / Objective-C `os-bridge`     | 接入参考                            | 平台桥接或 Helper；macOS 系统 SDK、媒体、权限与平台专属功能                             |
| ONNX Runtime / TensorFlow.js `onnx` | 接入参考                            | 明确模型、预处理、后端、资源与 Tensor 生命周期；本地推理、OCR 和分类                    |
| WebRTC 与设备 `webrtc-devices`      | 接入参考，相关原生课另有基础        | 媒体设备 / 信令 / 网络连接，USB / HID / BLE / Serial；会议与硬件客户端                  |
| OAuth PKCE / 离线同步 `oauth-sync`  | 接入参考                            | 外部认证、深链回调、凭据存储、队列与冲突模型；账号和同步产品                            |
| 插件体系 `plugins`                  | 接入参考                            | 清单、能力授权、隔离进程、资源预算、版本和卸载；编辑器与可扩展工作台                    |

本机缺少 Python、FFmpeg 或 Ollama 时，实验返回缺失条件，仍可学习对应步骤。项目不会自动安装这些工具、下载模型或调用收费 API；普通安装包无需使用者准备完整开发工具链。Ollama 只访问 `127.0.0.1:11434` 的固定接口，模型来自本次检测列表。

推荐顺序：保存一份笔记 → SQLite 索引 / 搜索 → 同一组数字比较 C++ / WASM → WebGL2 → 按条件尝试 Python / FFmpeg → 最后检测本机模型。观察真实结果与错误，同时核对 Utility PID、资源路径、取消和清理。

完整选型比较与七组教学见 [技术融合指南](docs/HYBRID_TECHNOLOGIES.md)，进一步阅读 [多语言 Helper](docs/hybrid/MULTILINGUAL_HELPERS.md)、[数据与媒体](docs/hybrid/DATA_AND_MEDIA.md)、[AI / WASM / GPU](docs/hybrid/AI_AND_GPU.md) 和 [设备 / 同步 / 插件](docs/hybrid/DEVICES_SYNC_PLUGINS.md)。

## 中美企业桌面产品研究

应用侧栏的“企业产品库”将真实企业产品与本项目的业务场景、功能和实现教学连接起来。资料核查日期为 **2026-12-18**，优先研究中美知名互联网企业，并补充软件、硬件、工业、金融和媒体企业。

| 研究分组 | 企业分组 | 产品记录 | 资料来源 |
| -------- | -------- | -------- | -------- |
| 中国     | 46       | 125      | 126      |
| 美国     | 67       | 153      | 137      |
| 合计     | **113**  | **278**  | **263**  |

中国覆盖腾讯、字节跳动、阿里巴巴、蚂蚁、百度、网易、360、京东、拼多多、快手、哔哩哔哩，以及金山办公、华为、联想、统信 / 深度、东方财富、中望和福昕等企业。美国覆盖 Microsoft / GitHub、Google、Apple、Amazon、Meta、Adobe、Salesforce、OpenAI、Anthropic，以及游戏、工业设计、安全和金融产品企业。完整企业名单与产品明细见 [DESKTOP_PRODUCTS](docs/DESKTOP_PRODUCTS.md)。

每款产品记录包含 **名称与别名、企业与主体关系、简介、领域、产品类型、主要功能、桌面平台、交付形式、产品状态、技术声明、来源、核查日期和关联业务场景**。技术声明进一步区分外壳、语言、界面、引擎与服务，并保留平台、版本和历史范围。

当前包含 **238 条独立桌面应用记录、40 条套件组件记录**；同一产品的系统版本合为一条，集团内品牌和收购关系写入主体说明。状态分别为 244 条官网提供、23 条条件提供、1 条已停止服务、10 条需进一步核实。资料来源中 258 条已读取、4 条为检索线索、1 条待读取核实；这些数量描述公开资料核查，没有代表实际安装验证。

**41 款产品具有至少一项可引用的技术资料，237 款保留“未确认”。** 例如新版 Windows Teams 的 WebView2 / React、历史 Slack 的 Electron、Chrome 的 Chromium / Blink，以及 Deepin 工具的 C++ / Qt / DTK 都有明确的证据范围。产品跨平台、外观相似或存在公开 SDK，不能单独用于确定整个客户端的技术栈。

![企业桌面产品库：企业、产品与证据](docs/assets/desktop-products.png)

推荐按下面的顺序使用：

1. 搜索公司、产品、别名或功能，通过国家、企业类型、领域、平台、形态和状态组合筛选。
2. 用技术名称、技术证据类别和资料读取级别缩小范围，打开产品详情核对技术的实际适用范围。
3. 选择最多四款产品并列比较，或切换“企业覆盖表”查看一个企业的完整产品组。
4. 从产品详情跳转到关联业务场景，继续查看场景功能表、课程与代表实验。
5. 在桌面客户端导出全部当前筛选结果的 CSV，或导出企业、产品、来源组成的完整 JSON，供离线研究。网页预览支持查阅和打开来源，文件导出使用原生保存对话框。

数据与界面共享 [schema.ts](shared/desktop-products/schema.ts)、[中国资料](shared/desktop-products/china.ts)、[美国资料](shared/desktop-products/us.ts) 和 [查询 / 导出入口](shared/desktop-products/index.ts)。补充产品时，先添加来源与核查范围，再关联企业、产品和业务场景；修改后执行 `npm run docs:products` 重建完整静态表，再执行 `npm run check`，验证实体关系、证据和导出内容。生成脚本只整理本地数据，在线资料需要维护者另行核查。

当前目录覆盖多类企业和产品家族，后续可以继续补充长尾产品与新的技术证据；完整收录规则、字段说明、三张静态表和资料索引都保存在 [研究文档](docs/DESKTOP_PRODUCTS.md)。

## 架构与源码阅读

```mermaid
flowchart LR
  UI[React 课程 / 表格 / 业务界面] -->|有限动作与参数| P[隔离 preload / contextBridge]
  P --> IPC[来源 / 窗口 / 参数校验]
  IPC --> M[Electron 主进程服务]
  M --> OS[菜单 / 窗口 / 通知 / 授权文件]
  M --> S[workspace.json / business.json / 日志]
  M --> W[Worker / Utility / 固定 Sidecar]
  W --> H[SQLite / C++ / WASM / Python / FFmpeg]
  M --> U[GitHub Releases 更新状态机]
  M -->|结构化响应与事件| P
  P --> UI
  R[远程 WebContentsView] --> I[独立 Session / 无应用 preload]
```

一次“保存报价表”的完整链路：UI 维护字符串与公式草稿 → `window.electronLab.invoke` → preload 转发 → 主进程验证来源、参数和修订号 → 在最新状态上串行写入临时文件 → 原子替换 `business.json` → 返回新版本 → UI 显示真实结果。取消、冲突、文件损坏和 IO 失败都需要保留可解释的反馈。

| 目录 / 入口                                                                                                | 职责与阅读重点                                                |
| ---------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------- |
| [src/App.tsx](src/App.tsx)                                                                                 | 应用框架、15 个页面入口、导航、命令搜索与独立窗口             |
| [src/data/curriculum.ts](src/data/curriculum.ts)                                                           | 70 项课程、覆盖状态与四条路线                                 |
| [src/pages](src/pages)                                                                                     | 学习、工作区、原生、工程与业务页面                            |
| [src/business](src/business)                                                                               | 公式 / WAV / 游戏规则引擎，Canvas、媒体、编辑器和连接实验     |
| [src/hybrid](src/hybrid)                                                                                   | Chromium WASM、WebGL2 / WebGPU 计算样例                       |
| [shared/contracts.ts](shared/contracts.ts)                                                                 | 开放动作、Bridge、Result / Event 与工作区类型                 |
| [shared/business-catalog.ts](shared/business-catalog.ts)                                                   | 场景、规范功能、关系和官方来源的唯一数据源                    |
| [shared/desktop-products](shared/desktop-products) / [Products.tsx](src/pages/Products.tsx)                | 企业与产品资料、技术证据、检索、比较、导出与场景导航          |
| [shared/business-contracts.ts](shared/business-contracts.ts)                                               | 19 个业务动作与持久化 / 渲染视图 DTO                          |
| [electron/main.ts](electron/main.ts) / [preload.ts](electron/preload.ts)                                   | 生命周期、窗口、安全协议、IPC 调度与隔离桥接                  |
| [electron/core.ts](electron/core.ts) / [native.ts](electron/native.ts)                                     | 菜单、文件、笔记、系统、网页、媒体与原生实验                  |
| [electron/store.ts](electron/store.ts) / [business-store.ts](electron/business-store.ts)                   | 主进程事务、按 ID 保存、修订、原子写入与损坏恢复              |
| [electron/business.ts](electron/business.ts) / [business-policy.ts](electron/business-policy.ts)           | 窗口聊天、ICS、提醒、诊断、审批工作流与边界                   |
| [electron/hybrid-runtime.ts](electron/hybrid-runtime.ts) / [hybrid-compute.ts](electron/hybrid-compute.ts) | 固定运行时、Utility 任务、原生与 WASM 模块                    |
| [electron/security.ts](electron/security.ts) / [native-policy.ts](electron/native-policy.ts)               | 来源、路径、HTTPS 主机、深链接和安全参数                      |
| [electron/updater.ts](electron/updater.ts) / [update-policy.ts](electron/update-policy.ts)                 | GitHub / 自定义源、真实 / 模拟、下载与安装状态机              |
| [native/compute](native/compute) / [resources/hybrid](resources/hybrid)                                    | C++ / WAT 源码、固定 SQLite / Python / Utility 脚本与编译产物 |
| [scripts](scripts)                                                                                         | 编译、产物 / 目标校验、目录包、发行和跨版本验证               |
| [tests](tests)                                                                                             | 纯策略、真实文件 / 子进程、Electron 后端与 UI 回归            |
| [.github/workflows](.github/workflows)                                                                     | CI、五目标构建、来源签名、逐资产验签与草稿                    |
| [docs](docs)                                                                                               | 课程能力、业务 / 技术、架构、运行、签名、发行与实际验证       |

建议从一项业务目标进入 UI，再沿 DTO → 主进程服务 → 策略 / 存储 → 测试阅读。源码摘录可能横跨 main、preload、renderer，不能把三个进程的片段直接粘到一个文件。完整架构与信任边界见 [ARCHITECTURE](docs/ARCHITECTURE.md)。

## 开发命令与验证

### 常用命令全集

在项目根目录执行；命令定义见 [package.json](package.json)。

| 命令                                                                               | 用途 / 前提                                                |
| ---------------------------------------------------------------------------------- | ---------------------------------------------------------- |
| `npm run dev`                                                                      | Electron 开发窗口与渲染热更新                              |
| `npm run dev:web`                                                                  | 本机浏览器教学预览                                         |
| `npm run electron:install`                                                         | 下载并校验 Electron 运行时                                 |
| `npm run typecheck`                                                                | 严格 TypeScript 检查                                       |
| `npm test`                                                                         | Node 核心测试：策略、存储、引擎、子进程、更新、发行        |
| `npm run check`                                                                    | 类型检查与全部 Node 测试                                   |
| `npm run docs:products`                                                            | 根据本地研究数据重建完整企业、产品和资料静态表             |
| `npm run build:wasm`                                                               | 从固定 WAT 编译 WASM                                       |
| `npm run build:native`                                                             | 为当前平台 / 架构编译 C++ 模块                             |
| `npm run hybrid:prepare`                                                           | 依次准备 WASM 与 C++；需要编译工具                         |
| `npm run build`                                                                    | 构建 main / preload / renderer、准备发行策略并校验引用资源 |
| `npm run preview` / `npm start`                                                    | 启动已构建的 Electron 应用，先执行 `build`                 |
| `npm run format` / `npm run format:check`                                          | 格式化仓库 / 检查源码和文档格式                            |
| `npm run test:e2e`                                                                 | 真实 Electron 的完整后端与业务 UI 回归，先构建             |
| `npm run test:hybrid`                                                              | 技术融合相关 Electron 回归，先构建与准备模块               |
| `npm run test:ui`                                                                  | 工作台、笔记、任务、搜索、命令入口和模拟更新验收           |
| `npm run icons`                                                                    | 生成平台图标与托盘图标                                     |
| `npm run pack`                                                                     | 当前平台目录包，自动准备模块、构建与图标                   |
| `npm run dist`                                                                     | 当前平台安装包，不上传                                     |
| `npm run dist:mac / dist:win / dist:linux`                                         | 对应系统安装包，应在匹配操作系统执行                       |
| `npm run dist:release`                                                             | 本机发行资产与更新元数据，不创建标签或公开 Release         |
| `npm run test:package`                                                             | macOS arm64 真实目录包、Fuses、ASAR、业务和跨重启检查      |
| `npm run test:upgrade -- --help`                                                   | macOS 两份已验签公开应用的跨版本检查参数                   |
| `npm run update:server`                                                            | `127.0.0.1:8848` 教学更新服务                              |
| `npm run release:prepare`                                                          | 派生仓库身份与当前发行策略；额外参数见发布指南             |
| `npm run release:verify -- --platform mac --arch arm64 --stage release-stage`      | 校验指定目标的实际产物并生成新的 staging 目录              |
| `npm run release:collect -- --directory release-artifacts --output release-assets` | 聚合五个目标、重新校验并合并更新元数据                     |

### 修改后的检查顺序

```sh
npm run hybrid:prepare
npm run check
npm run format:check
npm run build
npm run test:e2e
```

修改业务 UI 可在构建后运行 `npm run test:e2e -- --grep business`；修改原生服务、IPC、窗口、文件或更新流程应运行相应 Electron 回归。打包或资源路径变更还应在匹配系统构建并启动应用包。

验证分为核心测试、真实 Electron、应用目录包和公开安装器四层。当前企业产品库源码已通过 **122 项 Node 测试、27 项真实 Electron 测试**，包含资料关系、证据范围、检索、比较、原生导出和业务场景联动。v1.1.0 的历史本机检查通过 114 项 Node 测试、26 项真实 Electron 测试，工作台 UI 无页面异常，macOS arm64 ASAR 包的业务与跨重启保存通过。测试覆盖纯策略、真实磁盘与子进程、双窗口、图像 / 媒体、资源路径和业务状态；GitHub CI 分别检查 Windows、macOS、Linux，并运行独立桌面测试作业。各次 CI、公开安装器与升级的实际结果统一记录在 [VERIFICATION](docs/VERIFICATION.md)。

自动化测试使用独立临时 profile，只替换系统对话框回答；真实文件、IPC、窗口、图像与媒体播放仍执行。媒体权限、真实设备、通知显示、互联网下载后的系统信任以及安装升级，需要在目标环境另外验证。

## 构建安装包与 GitHub 发行

### 本机打包

```sh
npm run pack
npm run dist
```

目录包与安装包位于忽略版本控制的 `release/`。macOS 目录包通常为 `release/mac-arm64/Electron Lab.app`；正式文件名包含产品、版本、平台和架构。`pack` 自动准备模块、构建并生成图标；`dist` 生成安装包但始终不上传。

原生模块必须匹配目标系统与架构。`beforePack` 会检查平台、架构、Electron 版本、源码与二进制 SHA256；不同目标或陈旧模块会停止打包。默认命令构建当前主机目标，跨系统应使用对应 CI runner。相同系统需要另一架构时，先运行 `node scripts/build-native.mjs x64` 或 `arm64`，再显式指定 electron-builder 架构；不能混用 `.node`。

本机已经安装相同 Electron 版本而网络下载受限时，可在完成 `hybrid:prepare`、`build` 和 `icons` 后使用 builder 的本地发行目录：

```sh
npx electron-builder --dir --config.electronDist=node_modules/electron/dist
```

这个命令复用已经校验的本机运行时，保留目标检查与 Fuses，不替代多平台发行。

### 云端发行链

[CI](.github/workflows/ci.yml) 在 `main`、PR 和手动运行时检查源码、格式、测试与目录包。[安装包工作流](.github/workflows/package.yml) 为以下五个目标生成安装文件、blockmap 和平台更新元数据：

| 目标        | GitHub runner      | 安装文件      |
| ----------- | ------------------ | ------------- |
| macOS arm64 | `macos-15`         | DMG、ZIP      |
| macOS x64   | `macos-15-intel`   | DMG、ZIP      |
| Windows x64 | `windows-2025`     | NSIS EXE      |
| Linux x64   | `ubuntu-24.04`     | AppImage、DEB |
| Linux arm64 | `ubuntu-24.04-arm` | AppImage、DEB |

发行步骤是：更新版本与 CHANGELOG → review 并进入 main → 通过检查 → 推送完全匹配的稳定 `vX.Y.Z` 标签 → 五目标构建 → 聚合并复核所有摘要 → GitHub OIDC / Sigstore 来源签名 → 逐资产验签 → 创建 **Release 草稿** → 检查后公开。

普通 PR 可生成只读的安装包预览附件，不读取签名 secrets，不获得发行写权限，不创建 Release。正式标签和从 main 发起的手动发行才执行独立签名与草稿作业；公开资产不能被重跑流程悄悄覆盖。完整命令、资产清单、失败恢复和 Fork 设置见 [GITHUB_RELEASES](docs/GITHUB_RELEASES.md)。

### 签名与完整性

| 机制                                             | 作用                                             |
| ------------------------------------------------ | ------------------------------------------------ |
| SHA256 清单 / updater SHA512                     | 核对文件与元数据是否一致                         |
| GitHub OIDC / Sigstore                           | 核对仓库、工作流、标签、源码提交和构建来源       |
| macOS ad hoc                                     | 本机代码完整性，没有 Developer ID 公开发布者身份 |
| Developer ID / Apple 公证 / Windows Authenticode | 操作系统发行身份；需要相应凭据与平台条件         |

默认来源证明无需新增签名服务账号、长期私钥或 PAT。它不会自动消除 Gatekeeper / SmartScreen，也不把 macOS ad hoc 变成可信自动安装基线。SignPath Foundation 等免费服务有申请和审核条件，项目没有把未获准服务写成已完成签名。

Release 的 `provenance.sigstore.json` 绑定已签署资产；校验方法与平台签名研究见 [FREE_SIGNING](docs/FREE_SIGNING.md) 和 [SIGNING](docs/SIGNING.md)。

Fork 发布时，需要修改 `package.json` 的 `repository / homepage / bugs`、相关仓库链接和发布配置，再重新构建。发行策略和更新 provider 应查询自己的仓库；签名凭据或原项目的发布权限不能复制到客户端。

## 真实更新与跨版本升级

默认更新源为公开 `morinyan/electron-lab` GitHub Releases，使用者无需登录或填写地址，客户端不携带 GitHub token。只选择公开的稳定版本；草稿、预发布、缺少安装文件或元数据会明确反馈。

真实更新流程：**检查版本 → 判断平台安装能力 → 确认下载 → 校验文件 → 单独确认安装 → 重启核对版本和数据**。macOS 默认 ad hoc 包在平台能力判断后进入 Release 手动下载 / 替换路径；Windows NSIS 和真实 Linux AppImage 使用适配的安装链；DEB 由系统包管理器安装。

从 v1.1.0 或更早版本升级到 **v1.2.0** 时，在“发布与更新”核对目标版本、GitHub 来源和架构。升级前导出工作区备份，升级后确认笔记、任务、课程进度、收藏、主题与设置，并打开“企业产品库”查看新增页面。研究资料随应用加载，原有业务数据继续保存在独立文件中。

macOS 手动更新时先完全退出应用，将新版 `.app` 替换到原来位置，再启动核对。保留应用身份与 `userData` 路径是数据兼容的关键；正常替换应用不会把保存数据放进安装目录。使用正式 Developer ID 签名版自动更新需要受支持、稳定的旧版 / 新版签名基线与实际升级验证。

“模拟更新”始终标注 `simulation`，只用于观察状态机，不能安装或替换软件。启动自动检查是可选设置，默认关闭；下载和安装有各自确认。

需要学习自定义 feed 时运行 `npm run update:server`，在设置中填写 `http://127.0.0.1:8848/`；服务只提供受控发行资产，支持 GET / HEAD / Range。清空自定义地址恢复默认 GitHub 源。协议、路径、取消、摘要失败和网络中断均有验证分支。

跨版本实测方式、数据核对与平台人工验收见 [UPGRADE_TEST](docs/UPGRADE_TEST.md)，源码中的更新策略见 [update-policy.ts](electron/update-policy.ts)。

本次在 macOS arm64 使用两份已验签的公开应用完成 **v1.1.0 → v1.2.0**：旧版实际发现 GitHub 新版，启动新版后笔记、任务、设置、进度、收藏和深色主题全部保留。公开 v1.2.0 的 ASAR 企业产品库、业务与技术实验、数据跨重启检查也通过。历史的 v1.0.1 → v1.1.0 通过与 v1.0.2 请求超时记录继续保留；详细证据和各平台实际安装范围见 [验证记录](docs/VERIFICATION.md)。

## 配置、本地数据与隐私

### 配置入口

常用偏好通过应用“偏好设置”修改，由主进程校验并保存；无需在 renderer 中放置凭据。

| 配置         | 默认 / 作用                                              |
| ------------ | -------------------------------------------------------- |
| 主题         | `system`，可切换明 / 暗                                  |
| 编辑字号     | `15`，影响笔记编辑体验                                   |
| 通知         | 开启；实际展示依系统许可与勿扰状态                       |
| 关闭到托盘   | 关闭；开启后体验驻留和托盘入口                           |
| 启动检查更新 | 关闭，用户启用后访问更新源                               |
| 登录启动     | 关闭，系统修改需要适用的打包环境与确认                   |
| 全局快捷键   | `CommandOrControl+Shift+L` 示例，实验注册时检查冲突      |
| 更新地址     | 空值使用项目 GitHub Release；非空使用受校验 generic feed |

| 环境 / 构建变量                                          | 用途与范围                                                                                         |
| -------------------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| `ELECTRON_LAB_DATA_DIR`                                  | **开发模式**的独立数据目录；打包版使用系统 `userData`                                              |
| `ELECTRON_LAB_UPDATE_PORT`                               | 教学更新服务端口，默认 `8848`                                                                      |
| `ELECTRON_MIRROR`                                        | 可选可信 Electron 下载镜像，下载校验保持开启                                                       |
| `ELECTRON_LAB_NODE_HEADERS`                              | 本地 Node-API 编译的已安装头文件路径，仅供明确了解 ABI 的构建场景；CI 默认使用 Electron 官方头文件 |
| `ELECTRON_LAB_SIGNING_MODE` / `ELECTRON_LAB_RELEASE_TAG` | 发行脚本的签名模式与匹配标签；公开工作流中按受信任步骤传入                                         |

`ELECTRON_RENDERER_URL` 由开发工具管理，打包版不会信任任意网络地址。证书、Apple 公证身份和签名密码只能通过可信 CI secrets 提供，不能放进 `VITE_*`、前端、日志或发行附件。

### 数据位置与保存机制

开发默认数据在 `.runtime/`；打包版由 Electron 使用系统 `app.getPath('userData')`。通过“偏好设置 / 文件工作台”或 `app.info / app.paths` 查看实际目录，路径不应依赖应用安装位置。

| 文件 / 目录      | 保存的内容                                                         |
| ---------------- | ------------------------------------------------------------------ |
| `workspace.json` | 学习笔记、任务、课程完成、课程收藏和设置                           |
| `business.json`  | 报价表、文本与最多 20 个版本、书签、日程、本机消息与序号；schema 1 |
| `hybrid/`        | SQLite 索引、生成媒体与固定后端的工作文件                          |
| `logs/`          | 本地 JSONL 日志与轮转文件                                          |
| `crashes/`       | 本地崩溃记录与 crashReporter 数据                                  |

笔记通过主进程事务按 ID 合并，不同文档的多窗口修改可以保留；同一文档的同时编辑仍需冲突处理，不提供实时协同编辑。业务报价与编辑器使用修订号检查迟到保存，原子写入成功后才提交状态；损坏的 JSON 先保留原件再恢复，不静默覆盖原文件。现有 `workspace.json` 与新增 `business.json` 分开管理。

### 网络、文件与权限

- 笔记、任务、图片、媒体和本机聊天默认保存在本机，日志与崩溃默认不上传；远程崩溃收集需要额外接入与用户决定。
- 文件由用户选择或主动导出，授权令牌绑定窗口、模式与期限；页面不能直接提交任意系统路径。
- 真实更新、官方网页、教学网络实验会访问对应服务；Ollama 只访问固定本机地址，缺少模型时不自动下载。
- 摄像头、麦克风、录屏与设备实验需要主动操作和平台许可；媒体内容不上传。
- 应用页面启用隔离、沙箱、CSP 和受控 IPC；远程网页没有应用 preload，不能调用本机业务能力。
- 分享日志、截图、追踪或诊断包前检查其中的用户内容；删除应用数据或修改产品身份前先备份。

安全报告与维护规则见 [SECURITY](SECURITY.md)。

## 文档索引

完整分组与阅读顺序见 [docs/README.md](docs/README.md)。

| 文档                                                             | 内容                                                    |
| ---------------------------------------------------------------- | ------------------------------------------------------- |
| [CHANGELOG](CHANGELOG.md)                                        | 各版本行为与功能变化                                    |
| [CAPABILITIES](docs/CAPABILITIES.md)                             | 70 项 Electron 课程、API 与覆盖状态                     |
| [BUSINESS_SCENARIOS](docs/BUSINESS_SCENARIOS.md)                 | 完整场景表、功能表、对照表、34 个官方来源与十个教学流程 |
| [DESKTOP_PRODUCTS](docs/DESKTOP_PRODUCTS.md)                     | 中美企业表、278 条产品明细、技术证据与263条来源索引     |
| [业务后端教学](docs/business/BACKEND_LABS.md)                    | DTO、保存、ICS、聊天、终端与审批实现                    |
| [业务包验收](docs/business/PACKAGE_ACCEPTANCE.md)                | 包内三表、业务、审批和跨重启检查                        |
| [HYBRID_TECHNOLOGIES](docs/HYBRID_TECHNOLOGIES.md)               | 15 条接入路线的选择、实现、步骤、边界与七组实验         |
| [多语言 Helper](docs/hybrid/MULTILINGUAL_HELPERS.md)             | Node-API、Rust、Go、.NET 与平台桥                       |
| [数据与媒体](docs/hybrid/DATA_AND_MEDIA.md)                      | SQLite、Python、FFmpeg、资源与协议                      |
| [AI / WASM / GPU](docs/hybrid/AI_AND_GPU.md)                     | 模型与后端选择、线性内存、GPU 生命周期                  |
| [设备 / 同步 / 插件](docs/hybrid/DEVICES_SYNC_PLUGINS.md)        | WebRTC、硬件、OAuth、离线同步与扩展治理                 |
| [ARCHITECTURE](docs/ARCHITECTURE.md)                             | 调用链、数据、窗口、进程和信任边界                      |
| [OPERATIONS](docs/OPERATIONS.md)                                 | 开发、测试、打包、诊断与本机更新服务                    |
| [GITHUB_RELEASES](docs/GITHUB_RELEASES.md)                       | 云端五目标构建、资产、签名、草稿与维护者发布            |
| [RELEASE](docs/RELEASE.md)                                       | 发布与更新操作入口                                      |
| [SIGNING](docs/SIGNING.md)                                       | 免开发者账号发行、平台安装与证书限制                    |
| [FREE_SIGNING](docs/FREE_SIGNING.md)                             | GitHub OIDC / Sigstore、逐资产验证及免费服务研究        |
| [UPGRADE_TEST](docs/UPGRADE_TEST.md)                             | 公开发行应用的真实版本检查与数据保留复测                |
| [VERIFICATION](docs/VERIFICATION.md)                             | 已执行的结果、源码 / 发布状态和平台范围                 |
| [ADVANCED](docs/ADVANCED.md)                                     | 高级能力与进一步实现方向                                |
| [CONTRIBUTING](CONTRIBUTING.md) / [行为准则](CODE_OF_CONDUCT.md) | 开发、PR、教学标准与社区沟通                            |
| [SECURITY](SECURITY.md) / [LICENSE](LICENSE)                     | 安全报告、维护范围与 MIT 许可                           |

## 常见问题与故障排查

| 问题                                     | 建议检查                                                                                                                                                                        |
| ---------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 已安装旧版，看不到技术融合或业务场景     | 核对应用实际版本；v1.1.0 起包含这批功能，v1.2.0 继续提供。源码 `main` 与旧安装包可能不同                                                                                        |
| 已安装旧版，没有“企业产品库”             | 升级到 v1.2.0 后从侧栏进入；也可先查阅 [完整静态表](docs/DESKTOP_PRODUCTS.md)                                                                                                   |
| `npm ci` 后 Electron 启动等待下载        | 运行 `npm run electron:install`，检查网络、运行时版本和可信镜像；保持下载校验                                                                                                   |
| C++ 模块缺失、编译失败或打包目标不符     | 检查 Python / C++ 工具链，执行 `hybrid:prepare`；核对主机和目标架构，重新编译陈旧模块                                                                                           |
| SQLite 检测和系统 `node` 结果不同        | 实验在 Electron 的 Node / Utility 进程运行，以应用内实际检测为准                                                                                                                |
| Python / FFmpeg / Ollama 不可用          | 准备对应本机运行时；FFmpeg 与 ffprobe 都要存在，Ollama 要有运行中的本机服务和已安装模型                                                                                         |
| GPU 不支持或 WebGPU 没有适配器           | 查看真实能力和驱动状态；WebGL2 与 WebGPU 分开判断，不把检测成功当成模型推理                                                                                                     |
| 通知没有出现，录屏或设备不能用           | 检查系统授权、勿扰模式、安装身份、硬件和驱动；调度成功不表示系统已展示                                                                                                          |
| 网站或书签地址被拒绝                     | 原生视图采用明确的 HTTPS 教学主机白名单；通用浏览器导航需另行设计                                                                                                               |
| 保存提示另一个窗口已修改                 | 保留草稿，重新读取权威版本再合并；修订检查用于防止覆盖                                                                                                                          |
| 重开页面后画板、播放列表或游戏重置       | 当前是页面内存样例；图像要主动导出，持久化媒体目录或游戏存档可作为扩展                                                                                                          |
| macOS / Windows 提示未知发布者或拒绝运行 | 核对来源、完整性和当前设备策略，按 [SIGNING](docs/SIGNING.md) 的平台流程处理                                                                                                    |
| 更新只提供手动下载，或检查不到新版       | 核对真实安装类型、架构、公开稳定 Release 和元数据；macOS ad hoc 与 DEB 使用手动路径                                                                                             |
| 想确认升级是否成功                       | 重启核对实际版本与数据；模拟、下载完成或 CI 通过都不代表安装已完成                                                                                                              |
| HTTPS Git 传输受网络限制                 | 按网络环境排查；有现成 SSH 身份时可参考 [GitHub 官方 SSH over HTTPS](https://docs.github.com/en/authentication/troubleshooting-ssh/using-ssh-over-the-https-port)，保持主机验证 |

遇到可复现问题，请附应用版本、系统 / 架构、触发步骤、预期与实际行为、必要的脱敏日志，并说明来自源码、目录包还是公开安装器。使用 [Bug 模板](https://github.com/morinyan/electron-lab/issues/new?template=bug.yml) 或 [功能建议模板](https://github.com/morinyan/electron-lab/issues/new?template=feature.yml) 提交。

## 贡献、支持与许可

欢迎贡献修复、课程与业务实验、真实平台验证、文档、无障碍改进和翻译。开始前阅读 [CONTRIBUTING](CONTRIBUTING.md) 和 [CODE_OF_CONDUCT](CODE_OF_CONDUCT.md)；较大调整先用 Issue 说明业务目的、实现范围与验证方法。

贡献应围绕可评审的问题：提供真实入口、明确条件与失败路径，更新受影响的目录 / 课程 / 文档，运行适当检查，并记录实际平台。新增技术、图像、模型或工具时，说明来源、分发方式和许可证。安全问题按 [SECURITY](SECURITY.md) 私下报告，避免在公开 Issue 中暴露利用步骤或用户数据。

维护者以 `main` 和最新稳定版本为主要维护范围，尚未承诺固定支持期限或服务 SLA。项目采用 [MIT License](LICENSE)；Electron、React、运行时、外部资料和媒体遵循各自许可，引用时保留许可与署名。`package.json` 的 `private: true` 防止误发布到 npm，不影响 GitHub 开源与安装包发行。

项目的课程和业务研究参考 Electron、Node.js、SQLite、Web 标准以及各开源产品的官方资料。感谢这些项目提供文档、API 与可学习的实现；各课程、技术与场景详情保留对应来源，方便进一步核查。
