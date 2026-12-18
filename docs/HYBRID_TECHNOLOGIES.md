# Electron 与其他技术：选择、接入与实验

Electron 提供桌面窗口、Chromium 界面、Node 主进程和操作系统集成。它可以把已有数据库、算法、媒体工具、系统 SDK 和服务接入同一个客户端。选择依据是功能、运行边界和分发成本；使用某种语言或 GPU 本身不是产品能力完成的证据。

从 v1.1.0 起包含 **15 条技术路线，7 组可运行或条件实验**。独立教学目录在 src/data/hybrid.ts，不改变原 70 课的课程 ID。bundled 表示固定实现/资源随项目构建分发；optional 表示需要用户已有的运行时或服务；guide 表示提供官方参考与接入步骤。具体本机执行、缺失条件与打包验证在实验结果和项目验证记录中报告，不能把参考路线当作已实现。

## 功能与技术选择表

| 功能 / 技术                 | 优先接入方式                     | 本项目范围                      | 适合的桌面功能                | 成本与条件                                      |
| --------------------------- | -------------------------------- | ------------------------------- | ----------------------------- | ----------------------------------------------- |
| SQLite / FTS5               | 固定 Utility 进程 + node:sqlite  | 随项目脚本，真实索引/查询实验   | 笔记、聊天、离线检索、缓存    | Electron Node/SQLite 能力、中文 tokenizer、迁移 |
| Python                      | 固定 spawn + 有边界 stdio JSON   | 可选已有 Python，词频分析实验   | 分析、OCR、科学计算、数据处理 | Python、wheels、依赖和运行时体积                |
| FFmpeg / ffprobe            | 固定可执行程序 + 参数数组        | 可选系统工具，WAV 生成/探测实验 | 转码、缩略图、波形、格式分析  | 平台 binary、编码器与实际许可                   |
| Ollama                      | 主进程固定 loopback HTTP         | 可选已有模型，检测和生成实验    | 本地摘要、写作、文本处理      | 本机服务、已安装模型、内存和延迟                |
| C++ Node-API                | 受控 .node + Utility 进程        | 真实 sum/mean，加载失败不伪回退 | 已有 C/C++ 算法、本机 SDK     | 工具链、架构、动态库、签名                      |
| WebAssembly                 | 固定 .wasm + 明确内存契约        | 真实 sum/mean 计算              | 解析、算法、跨浏览器复用      | 内存拷贝、同步成本、threads/SIMD 检测           |
| WebGL2 / WebGPU             | 隔离 renderer / worker           | 真 WebGL2 绘制，WebGPU 能力检测 | 图形、滤镜、3D、GPU 底层      | GPU/驱动与 Chromium 能力；不是模型推理          |
| Rust / napi-rs              | Node-API 或 stdio helper         | 参考路线                        | 解析、压缩、索引与 Rust 库    | Rust 工具链、crate FFI、分发                    |
| Go                          | 固定 stdio helper                | 参考路线                        | 扫描、协议、并发处理          | GOOS/GOARCH、CGO、签名                          |
| .NET / C#                   | 固定 helper / 受控命名管道       | 参考路线                        | Windows 企业/系统 SDK         | .NET 发布模式、RID、COM/STA                     |
| Swift / Objective-C         | C ABI + Node-API 或签名 helper   | 参考路线                        | macOS 特有 SDK、媒体和安全    | 平台 SDK、线程、entitlement、公证               |
| ONNX Runtime / TF.js        | Wasm / WebGPU / native backend   | 参考路线                        | OCR、图像、音频、embedding    | 真模型、算子、预处理与资源限制                  |
| WebRTC / Serial / USB / BLE | Chromium + 会话权限 + 服务/设备  | 参考路线；原课堂有媒体权限      | 通话、分享、仪器、传感器      | 信令/STUN/TURN、硬件、授权                      |
| OAuth PKCE / 同步           | 系统浏览器 + 主进程 + 自己的服务 | 参考路线                        | 登录、跨设备文档、离线同步    | public client、outbox、幂等与冲突               |
| 插件体系                    | 声明式能力或隔离受控进程         | 参考路线                        | 导出格式、工作流、企业扩展    | 来源、权限、完整性与卸载清理                    |

## 先决定边界，再决定语言

```mermaid
flowchart TD
  A[明确桌面功能] --> B{Electron / Web / Node 已满足?}
  B -->|是| C[直接使用现有 API 与安全 IPC]
  B -->|否| D{已有算法或工具?}
  D -->|C/C++ / Rust 高频调用| E[Node-API + 受控 Utility]
  D -->|Python / Go / .NET / 媒体 CLI| F[固定 Sidecar + JSON / 管线]
  D -->|浏览器与桌面共用算法| G[Wasm + worker / Utility]
  D -->|图形 / GPU / 模型| H[检测实际 backend + 模型验证]
  D -->|远程账号 / 协作| I[自己的服务端 + 鉴权 / 同步]
  E --> J[限输入、取消、错误和打包验证]
  F --> J
  G --> J
  H --> J
  I --> J
```

主进程应保持调度与系统集成职责，不承担大批量同步 SQL、模型推理或媒体解码。renderer 管理界面，preload 只暴露有限桥接。Utility 进程与 Sidecar 提供独立生命周期和故障边界；它们不是自动运行恶意代码的沙箱。

## 7 组实际实验

### 1. SQLite 笔记索引

实验调用 hybrid.sqlite.index，再 hybrid.sqlite.search。固定 resources/hybrid/sqlite.cjs 在 Utility 进程里操作 userData/hybrid/notes.sqlite；数据源是主进程当前已保存笔记。查看 indexed、sqliteVersion、fts5、摘要和分数；无 SQLite/FTS5 或脚本缺失时返回实际错误。

1. 从当前 Electron 的运行结果确认 node:sqlite/FTS5，系统 node --version 不能代替。
2. 保存至少两份包含可搜索文字的笔记。
3. 点击索引，把有限笔记快照发送到固定 Utility 脚本。
4. 事务建立 FTS5 数据与元数据，再参数化搜索。
5. 验证命中、排序和最多 20 条返回；空查询与 MATCH 语法错误分开处理。
6. 更新/删除笔记后重新索引，确认旧内容不再命中。
7. 打包版验证脚本路径、数据库持久化、迁移和进程退出。

当前 Node 文档的 DatabaseSync / Database 名称与稳定等级随版本变化，以 Electron 内置 Node 为准。本实现采用 FTS5 trigram，短于 3 字符的查询使用参数化 LIKE，并报告实际 engine；它不是中文语义分词。状态检测在 Utility 进程里执行真实内存数据库和中文探针。

### 2. Python 词频

hybrid.python.analyze 仅接收有限 text，固定 python_worker.py 使用 -I 运行。stdout 只写一条 JSON 结果，stderr 写诊断。字符、行数与 topWords 是脚本定义的统计，不是 AI 语义分析。

1. 检测可信 Python 路径，不在页面配置任意执行文件或脚本。
2. 主进程 spawn 固定参数数组，不使用 shell:true。
3. UTF-8 JSON 写 stdin 并关闭；脚本解析一次请求。
4. 脚本验证类型、上限并返回词频、版本信息。
5. 主进程限制 stdout/stderr、超时和退出码，解析有限结果。
6. 验证空文本、中文、英文、非法输入和取消；长任务也应结束。
7. 若分发 Python/wheels，逐平台准备资源和许可，不能依赖开发机虚拟环境。

### 3. FFmpeg + ffprobe

hybrid.media.generate 生成固定两秒音调 WAV，再用 ffprobe 读取 format/streams。默认使用用户系统中已有工具，项目不随包分发 FFmpeg。

1. 分别检查 ffmpeg 和 ffprobe，不缺一伪造结果。
2. 用固定 lavfi 输入、-nostdin、有限时长与受控文件路径。
3. 等待编码完成，检查非零退出和 stderr。
4. 用 ffprobe 的 JSON writer 查询实际文件。
5. 验证 WAV、时长、采样率和声道；真实路径和元数据一起展示。
6. 取消或失败时清理不完整输出；扩展转码再加 -progress。
7. 自带 FFmpeg 时按实际 binary 的全部构建选项和依赖许可证审查，系统已有工具与再分发是两种责任范围。

### 4. Ollama 条件生成

hybrid.status 不主动调用服务。用户点击 hybrid.ai.models 才请求 127.0.0.1:11434/api/tags；选择检测到的模型，再用 hybrid.ai.generate 的 model/prompt 请求 /api/generate，stream:false。本项目不下载模型，不推断用户已有账号额度。

1. 用户先准备本机服务和模型。
2. 点击模型检测，查看服务不可达、没有模型或实际列表。
3. 从当前检测列表选择模型，拒绝未知模型和任意 endpoint。
4. 输入有限 prompt，发出有超时的生成请求。
5. 检查实际模型、done、文本与 durationMs。
6. 服务退出、取消与错误保留原文和反馈。
7. 若扩展 NDJSON 流式 UI，逐行解析并限制缓冲；RAG 要另外实现检索和引用。

### 5. C++ Node-API

hybrid.native.status 检查文件与构建信息，不实际加载模块；hybrid.native.run 提交有限 values 并在固定 native-worker 中真实加载 C++ 模块。资源 compute.node 必须与当前平台架构匹配。

1. 阅读 binding.gyp 和 compute.cc 的参数与类型转换。
2. 用 scripts/build-native.mjs 构建真实 .node。
3. 查看 status 文件与构建信息，不把存在当运行成功。
4. 运行 [1,2,3,4]，真实加载模块并核验 sum=10、mean=2.5。
5. 给非法值、空数组与超大数组定义行为。
6. 模块加载失败、崩溃和超时明确报错，不能退回 JS 伪称原生。
7. 在打包版核验架构、ASAR 外资源、系统动态库和签名。

Node-API 是特定 ABI 契约，仍需检查平台、系统库和 Electron 兼容性；普通 V8/Node addon 通常需要按 Electron ABI 重编译。

### 6. Wasm 数值计算

hybrid.wasm.run 加载固定 compute.wasm，线性内存传入同样 values。与 C++ 使用相同期望，不能用 JS fallback 代替真实 Wasm。

1. 阅读 compute.wat 的导出与内存布局。
2. 用 scripts/build-wasm.mjs 编译固定二进制。
3. 在可信资源路径读取/实例化，imports 最小化。
4. 把有限数组写入明确偏移与类型。
5. 运行导出函数，核验 sum/mean 与边界。
6. 数据拷贝与计算时间分别测量，不预设一定更快。
7. 打包验证资源完整性、内存上限和 trap 错误处理。

### 7. GPU 演示

hybrid.gpu.run 是 UI 截获的渲染端动作，不开放主进程 IPC。src/hybrid/compute.ts 创建真实 WebGL2 画面，并检测 WebGPU adapter。

1. 在 renderer 创建 canvas 和真实 context。
2. 编译 vertex/fragment shader，显示失败日志。
3. 创建 buffer/program 并绘制，验证可见输出。
4. 分别报告 WebGL2 和 WebGPU adapter 状态。
5. 检查 context lost、尺寸变化与设备差异。
6. 暂停渲染并删除所有 GPU 对象。
7. 若做 ONNX/TF.js，再验证模型、算子、tensor 和输出；本演示不是推理完成的证据。

## 专题指南

- [多语言 Helper、Node-API 与系统桥](hybrid/MULTILINGUAL_HELPERS.md)
- [SQLite、Python 与媒体工作流](hybrid/DATA_AND_MEDIA.md)
- [本地 AI、Wasm 与 GPU 选择](hybrid/AI_AND_GPU.md)
- [设备、OAuth 同步与插件](hybrid/DEVICES_SYNC_PLUGINS.md)

## 验证与发布

对每组实验记录：资源/运行时检测、真实执行返回、结果与文件验证、取消/失败、退出清理和打包结果。服务在线、文件存在、HTTP 200、shader 成功或加载模块成功都不能替代整个功能验证。

可选运行时默认不随包分发。打包需明确 resources/hybrid 与 native 资源路径；自带运行时、模型和媒体 binary 会改变体积、许可、签名、公证与更新流程。应用更新不能偷偷替用户下载大型模型或改变系统工具。

本项目的 beforePack 钩子会验证原生构建记录的平台、架构、Electron 版本，以及 compute.node 与当前 C++ 源码的 SHA256。默认打包命令只构建当前主机目标；跨系统打包明确拒绝，同系统跨架构必须先构建匹配插件再指定 builder 架构。CI 使用匹配目标的平台 runner，在打包前执行 hybrid:prepare。源码、二进制或构建记录不符时停止打包，不能把宿主插件悄悄复制进另一平台安装器。

本项目禁止页面指定任意可执行文件、脚本、addon、Wasm、HTTP endpoint 和参数命令；真实输入范围与输出上限在主进程固定。源码与 catalog 解释完整调用链，未接入的 Rust/Go/.NET/系统 SDK/ONNX/同步/插件路线仍需自己的实现和验证。
