export type HybridImplementation = 'bundled' | 'optional' | 'guide';
export interface HybridReference {
  label: string;
  url: string;
}
export interface HybridAction {
  label: string;
  action: string;
  payload?: Record<string, unknown>;
}
export interface HybridTechnology {
  id: string;
  title: string;
  category: string;
  implementation: HybridImplementation;
  summary: string;
  useCases: string[];
  flow: string[];
  steps: string[];
  pitfalls: string[];
  exercise: string;
  sourceFiles: string[];
  references: HybridReference[];
  actions?: HybridAction[];
  runtime?: string;
}
export const hybridCategories = [
  { id: 'native', title: '原生与多语言', description: '语言边界、操作系统 SDK 与进程隔离' },
  { id: 'data', title: '本地数据', description: '持久化、全文搜索与索引事务' },
  { id: 'compute', title: '媒体与计算', description: 'CPU、Wasm、GPU 与媒体管线' },
  { id: 'ai', title: '本地智能', description: '模型、推理后端与可用性检测' },
  { id: 'integration', title: '设备与服务', description: '实时通信、同步和插件扩展' },
] as const;
const reference = (label: string, url: string): HybridReference => ({ label, url });
export const hybridTechnologies: HybridTechnology[] = [
  {
    id: 'sqlite',
    title: 'SQLite 与 FTS5 全文搜索',
    category: 'data',
    implementation: 'bundled',
    summary:
      '把笔记的标题和正文索引到本地 SQLite，在 Utility 进程里执行事务与全文检索，保留渲染界面的响应。',
    useCases: ['笔记与资料库', '离线搜索', '聊天记录与任务索引', '本地缓存和数据迁移'],
    flow: [
      '页面请求索引或搜索',
      '主进程读取可信笔记与验证查询',
      '固定 Utility 脚本使用 node:sqlite',
      '独立数据库与 FTS5 事务',
      '结构化结果回到页面',
    ],
    steps: [
      '在运行中的 Electron 内检测 node:sqlite 和 FTS5，不能用系统 Node 版本代替应用运行时。',
      '定位 resources/hybrid/sqlite.cjs，并在 userData/hybrid 下创建独立数据库。',
      '点击索引，把主进程当前已保存的笔记传给固定 Utility 进程。',
      '在事务中重建或增量更新 FTS5 表，参数化绑定标题与正文。',
      '输入查询调用 sqlite.search，观察标题、摘要、排序与最多 20 条结果。',
      '当前实现采用 trigram，短于 3 字符使用参数化 LIKE，并在结果中显示实际 engine。',
      '结束时关闭数据库和进程，在打包版验证资源路径、迁移与索引恢复。',
    ],
    pitfalls: [
      'DatabaseSync/Database API 在对应 Node 版本执行同步 SQL，不能直接放在页面或主线程做重索引。',
      '当前 trigram 与短词 LIKE 不是中文语义分词；结果显示实际引擎，性能和召回需按数据验证。',
      '数据源与搜索索引需有事务或版本策略，搜索摘要只是数据，不能直接作为 HTML 注入。',
    ],
    exercise: '添加笔记修改后的增量索引和删除清理，验证两窗口更新、索引中断以及重启后的结果一致。',
    sourceFiles: [
      'electron/hybrid-runtime.ts',
      'electron/hybrid-policy.ts',
      'resources/hybrid/sqlite.cjs',
      'electron/store.ts',
    ],
    references: [
      reference('Node SQLite', 'https://nodejs.org/api/sqlite.html'),
      reference('SQLite FTS5', 'https://www.sqlite.org/fts5.html'),
      reference(
        'Electron UtilityProcess',
        'https://www.electronjs.org/docs/latest/api/utility-process',
      ),
    ],
    actions: [
      { label: '索引当前笔记', action: 'hybrid.sqlite.index' },
      { label: '搜索 Electron', action: 'hybrid.sqlite.search', payload: { query: 'Electron' } },
    ],
    runtime:
      '脚本随应用分发；数据库在独立数据目录。需实际 Electron 的 node:sqlite / FTS5 支持，检测失败会明确返回。',
  },
  {
    id: 'python',
    title: 'Python JSON Sidecar',
    category: 'native',
    implementation: 'optional',
    summary:
      '用固定 Python 脚本分析文本，通过标准输入输出交换一条有边界的 JSON 请求，观察进程启动、输出和取消。',
    useCases: ['数据清洗', '科学计算和分析', 'OCR 与文档处理', '已有 Python 工具复用'],
    flow: [
      '页面提交有限文本',
      '主进程解析可信 Python 路径',
      'spawn 固定脚本与 -I 隔离参数',
      'stdin JSON → stdout JSON',
      '校验结果、退出码和超时',
    ],
    steps: [
      '查看 hybrid.status 的 Python 检测，不把命令存在当作整个任务已经成功。',
      '运行固定 python_worker.py，使用 -I 减少用户 site 与环境注入，且不启用 shell。',
      '把有限长度文本序列化为 UTF-8 JSON，关闭 stdin，脚本只读取这一条请求。',
      'Python 返回 characters、lines、wordCount 与 topWords；stdout 只写协议，诊断写 stderr。',
      '校验输出体积和 JSON 字段，捕获非零退出、编码错误、超时与取消。',
      '打包时在资源目录定位脚本；若要分发 Python 运行时，按平台架构打包并审查依赖许可。',
      '验证 Unicode 词组与单个 CJK 字符的固定 tokenizer，结果是脚本词频，不是语义分词或模型理解。',
    ],
    pitfalls: [
      'JSON 自身不是消息帧协议；多次请求需 NDJSON 或长度前缀，不能连续 dump 后一次 loads。',
      'PATH、虚拟环境和 native wheels 会因系统、架构与用户配置变化；可执行文件与脚本不能由页面随意指定。',
      'Python 子进程不等于沙箱，不允许固定协议变成任意 Python 代码执行。',
    ],
    exercise: '为固定脚本加入批次 ID、有限结果和取消，扩展 CSV 统计但只处理主进程授权的文件。',
    sourceFiles: [
      'electron/hybrid-runtime.ts',
      'electron/hybrid-policy.ts',
      'electron/hybrid-process.ts',
      'resources/hybrid/python_worker.py',
    ],
    references: [
      reference('Python JSON', 'https://docs.python.org/3/library/json.html'),
      reference('Python 隔离模式', 'https://docs.python.org/3/using/cmdline.html#cmdoption-I'),
      reference('Node child_process', 'https://nodejs.org/api/child_process.html'),
    ],
    actions: [
      {
        label: '运行 Python 词频分析',
        action: 'hybrid.python.analyze',
        payload: {
          text: 'Electron connects Python with a safe JSON protocol. Electron keeps the interface responsive.',
        },
      },
    ],
    runtime: '需要受信任 Python 运行时；应用不自动下载安装。本机检测和执行结果在实验面板显示。',
  },
  {
    id: 'ffmpeg',
    title: 'FFmpeg 与 ffprobe 媒体管线',
    category: 'compute',
    implementation: 'optional',
    summary:
      '主进程调用固定 FFmpeg 参数生成两秒 WAV，再由 ffprobe 输出媒体元数据，理解处理、探测与播放器的分工。',
    useCases: ['转码与压缩', '音视频剪辑', '缩略图与波形', '格式探测和离线媒体导出'],
    flow: [
      '页面请求固定媒体实验',
      '主进程验证 FFmpeg 与 ffprobe',
      '生成固定音调到数据目录',
      'ffprobe 输出 JSON 元数据',
      '页面显示或播放生成 WAV',
    ],
    steps: [
      '检查 FFmpeg 与 ffprobe 各自的路径和可用性；两者缺一时说明条件。',
      '使用 spawn 参数数组运行固定 lavfi 音调，设置 -nostdin 和有限持续时间。',
      '输出到 userData/hybrid 的受控 WAV 路径，不接受页面拼接命令或网络输入。',
      '等待编码退出后用 ffprobe -show_format -show_streams -of json 探测文件。',
      '检查音频编码、采样率、声道、时长与生成文件是否真实存在。',
      '为正式转码加入 -progress 管线、超时、取消与失败时临时文件清理。',
      '分发时为目标平台准备可执行文件和依赖，核查实际 FFmpeg 编译选项、LGPL/GPL 与专利条件。',
    ],
    pitfalls: [
      'FFmpeg、浏览器解码和 MediaRecorder 能力不同，能转码不代表 Chromium 能播放所有输出。',
      '不要把用户输入的任意字符串当 FFmpeg 选项或 shell 命令；媒体解码本身也需要更新与隔离。',
      '只要编译启用 GPL 组件，分发责任就可能与最小 LGPL 构建不同，按你实际构建确认。',
    ],
    exercise: '扩展为用户授权的小文件转码，提供真实字节/时长进度、取消、输出验证和原生保存。',
    sourceFiles: [
      'electron/hybrid-runtime.ts',
      'electron/hybrid-policy.ts',
      'electron/hybrid-process.ts',
    ],
    references: [
      reference('FFmpeg 命令行', 'https://ffmpeg.org/ffmpeg.html'),
      reference('ffprobe', 'https://ffmpeg.org/ffprobe.html'),
      reference('FFmpeg 法律与许可', 'https://ffmpeg.org/legal.html'),
    ],
    actions: [{ label: '生成并分析 2 秒 WAV', action: 'hybrid.media.generate' }],
    runtime: '需要 FFmpeg 与 ffprobe；当前实验不下载运行时，不处理任意外部媒体或 URL。',
  },
  {
    id: 'ollama',
    title: 'Ollama 本地模型服务',
    category: 'ai',
    implementation: 'optional',
    summary:
      '检测本机 Ollama 已安装的模型，由用户选择后请求生成，区分服务、模型、推理成功与 UI 展示。',
    useCases: ['离线写作助手', '笔记摘要', '本地隐私文本处理', '已有本机模型复用'],
    flow: [
      '明确点击检测',
      '主进程 GET 127.0.0.1:11434/api/tags',
      '用户选择检测到的模型',
      '有限 POST /api/generate',
      '校验响应、超时与取消',
    ],
    steps: [
      '确认本机 Ollama 服务与所需模型已由用户准备；本项目不自动下载大模型。',
      '点击检测已安装模型，只有本机固定 endpoint，hybrid.status 本身不发网络请求。',
      '从返回的模型名中选择模型，不接受页面提供任意服务 URL 或未知模型。',
      '输入有限 prompt，调用 /api/generate 并设置 stream:false，等待真实响应。',
      '显示模型名、输出、完成状态与耗时；服务关闭或没有模型时说明条件。',
      '长任务提供取消和超时；正式流式 UI 另解析 NDJSON，不把 chunk 当完整 JSON。',
      '若做 RAG，再增加文档授权、切块、embedding 与检索，不把普通生成宣称为知识库。',
    ],
    pitfalls: [
      'HTTP 服务在线不代表模型已准备，更不代表本次推理成功。',
      'localhost 不是秘密授权机制；限制地址、请求规模和来源，避免任意网页访问本机能力。',
      '模型输出按不可信文本处理，不直接转成文件、命令或 Electron 系统动作。',
    ],
    exercise: '只对当前选中笔记生成摘要，明确用户授权；添加流式 NDJSON、取消与每次请求记录。',
    sourceFiles: ['electron/hybrid-runtime.ts', 'electron/hybrid-policy.ts'],
    references: [
      reference('Ollama API', 'https://docs.ollama.com/api/introduction'),
      reference('生成响应', 'https://docs.ollama.com/api/generate'),
      reference('模型列表', 'https://docs.ollama.com/api/tags'),
    ],
    actions: [{ label: '检测本机已安装模型', action: 'hybrid.ai.models' }],
    runtime:
      '需要用户已运行的 Ollama 与模型；固定 127.0.0.1:11434，不下载模型、不调用云端付费服务。',
  },
  {
    id: 'node-api',
    title: 'C++ Node-API 原生扩展',
    category: 'native',
    implementation: 'bundled',
    summary:
      '把数值统计交给真正的 C++ .node 模块，在固定 Utility 进程里调用，并与 TypeScript 和 Wasm 结果对照。状态只检测文件，运行才证明加载。',
    useCases: ['复用 C/C++ 算法', '本机 SDK 和硬件库', '大数组统计', '图像、压缩与音频处理'],
    flow: [
      '页面提交有限数值',
      '主进程验证并启动固定 Utility 进程',
      'native-worker 加载受控 compute.node',
      'Node-API 调用 C++ 统计',
      '结构化 sum/mean 回到页面',
    ],
    steps: [
      '读取 native/compute/compute.cc，找到 napi 值转换、参数检查与结果创建。',
      '使用 build-native 脚本构建当前平台架构的 addon，确认真实 .node 输出。',
      '点击原生状态检测确认文件构建信息；它不加载模块，不能作为加载成功证据。',
      '提交 [1,2,3,4]，在 Utility 进程里调用 C++，验证 sum=10 和 mean=2.5。',
      '对比 Wasm 的相同输入，记录调用开销与数值语义。',
      '处理加载失败、架构/依赖不匹配、非有限数字、超时和进程异常；不静默回退为 JS 假装原生成功。',
      '打包时分发匹配目标架构的 addon 与依赖，放到可真实加载的资源位置并验证签名。',
    ],
    pitfalls: [
      'Node-API 提供特定 ABI 稳定性，不保证系统动态库、CPU 架构与 Electron 发布包自动兼容。',
      'C++ 代码错误可以导致进程崩溃；Utility 隔离比在主进程直接加载更适合有风险计算。',
      '页面不能传任意 .node 路径或函数名，native 模块也需要输入大小与整数溢出检查。',
    ],
    exercise: '为 addon 增加 min/max 和有限值验证，在三平台 CI 构建并用真实打包版执行。',
    sourceFiles: [
      'electron/hybrid-compute.ts',
      'native/compute/binding.gyp',
      'native/compute/compute.cc',
      'resources/hybrid/native-worker.cjs',
      'scripts/build-native.mjs',
    ],
    references: [
      reference('Node-API', 'https://nodejs.org/api/n-api.html'),
      reference(
        'Electron 原生模块',
        'https://www.electronjs.org/docs/latest/tutorial/using-native-node-modules',
      ),
      reference('UtilityProcess', 'https://www.electronjs.org/docs/latest/api/utility-process'),
    ],
    actions: [
      { label: '检测原生模块', action: 'hybrid.native.status' },
      {
        label: '运行真实 C++ 统计',
        action: 'hybrid.native.run',
        payload: { values: [1, 2, 3, 4] },
      },
    ],
    runtime:
      '编译脚本需要本机 C++ 工具链；status 只报告构建文件，run 在 Utility 进程真实加载并验证，对应平台/架构缺失明确报错。',
  },
  {
    id: 'wasm',
    title: 'WebAssembly 可移植计算',
    category: 'compute',
    implementation: 'bundled',
    summary:
      '编译并加载固定 .wasm 模块，通过线性内存传入数值，运行真实 sum/mean，理解边界和可移植性。',
    useCases: ['跨平台算法', '编解码与解析', '复用 Rust/C++ 核心', '浏览器与桌面共用计算模块'],
    flow: [
      '有限数值输入',
      '固定 compute.wasm 资源',
      '实例化与线性内存拷贝',
      '导出函数执行',
      '校验结果与释放临时数据',
    ],
    steps: [
      '阅读 compute.wat 的内存与导出函数，不把 Wasm 当作普通 JS 文件。',
      '运行 build-wasm 脚本生成受控 compute.wasm，核查实际产物。',
      '从应用固定资源读取二进制并实例化，限制可用 imports。',
      '按约定的类型、偏移和长度复制 [1,2,3,4] 到线性内存。',
      '调用真实导出函数，验证 sum=10、mean=2.5；与 C++ 结果对照。',
      '明确数值范围、内存上限和同步执行成本，大任务放在 worker/Utility。',
      '验证打包资源和浏览器来源/CSP；线程、SIMD 等能力单独检测。',
    ],
    pitfalls: [
      'Wasm 不自动比 JS 快，数据拷贝和频繁跨边界调用可能主导耗时。',
      'Wasm 内存不是 Node 对象，offset、长度和类型不匹配会造成错误结果或 trap。',
      '沙箱内 Wasm 仍能消耗 CPU/内存，不能接受任意用户二进制作为可信算法。',
    ],
    exercise: '让 C++、Wasm、TypeScript 在同样输入上统计均值，分别测量传输与计算耗时。',
    sourceFiles: [
      'electron/hybrid-compute.ts',
      'resources/hybrid/compute.wat',
      'resources/hybrid/compute.wasm',
      'scripts/build-wasm.mjs',
    ],
    references: [
      reference(
        'WebAssembly JavaScript API',
        'https://developer.mozilla.org/en-US/docs/WebAssembly/JavaScript_interface',
      ),
      reference('WebAssembly 官方', 'https://webassembly.org/'),
      reference('Emscripten', 'https://emscripten.org/docs/getting_started/index.html'),
    ],
    actions: [
      { label: '运行真实 Wasm 统计', action: 'hybrid.wasm.run', payload: { values: [1, 2, 3, 4] } },
    ],
    runtime: '固定 Wasm 模块随应用分发；不是加载任意源码或 JS 回退。',
  },
  {
    id: 'gpu',
    title: 'WebGL2 绘制与 WebGPU 检测',
    category: 'compute',
    implementation: 'bundled',
    summary:
      '在隔离渲染进程绘制真实 GPU 图形，检测 WebGPU adapter，区分图形可用性、计算和模型推理。',
    useCases: ['3D 可视化', '图片滤镜和编辑', '科学图形', 'GPU 计算与本地推理的底层能力'],
    flow: [
      '页面明确运行 GPU 演示',
      'canvas 获取 WebGL2 context',
      '编译 shader 并绘制',
      '可选 requestAdapter 检测 WebGPU',
      '显示实际支持与清理结果',
    ],
    steps: [
      '在 Electron 渲染端创建 canvas，不把 WebGL/WebGPU 当作主进程 API。',
      '运行本地 GPU 演示，获取真实 WebGL2 context 并检查 shader 编译日志。',
      '创建 buffer/program，提交绘制并查看画面与上下文信息。',
      '检测 navigator.gpu 和 requestAdapter，显示不支持、空 adapter 或真实能力。',
      '区分 WebGL 绘制、WebGPU compute pipeline 和 ONNX 模型运行；本演示不宣称已经推理。',
      '结束后删除 GPU 对象，处理 contextlost、隐藏页面与尺寸变化。',
      '在目标设备、驱动、远程桌面和节能模式里验证，不为了成功默认开启实验性全局开关。',
    ],
    pitfalls: [
      'Chromium 版本、GPU 驱动与平台策略共同决定能力，navigator.gpu 存在不保证有可用 adapter。',
      'WebGL2 成功不等于 WebGPU 或模型所有算子可用。',
      '无限 requestAnimationFrame 与未释放纹理会造成能耗和显存问题。',
    ],
    exercise: '增加可暂停动画和像素滤镜，用 Performance 测量主线程与 GPU 时间。',
    sourceFiles: ['src/hybrid/compute.ts'],
    references: [
      reference(
        'WebGL2',
        'https://developer.mozilla.org/en-US/docs/Web/API/WebGL2RenderingContext',
      ),
      reference('WebGPU', 'https://developer.mozilla.org/en-US/docs/Web/API/WebGPU_API'),
      reference(
        'Chromium GPU',
        'https://www.chromium.org/developers/design-documents/gpu-accelerated-compositing-in-chrome/',
      ),
    ],
    actions: [{ label: '渲染端 GPU 演示（本地）', action: 'hybrid.gpu.run' }],
    runtime: '此动作由渲染端截获，不开放主进程 IPC；WebGPU 能力按实际设备检测。',
  },
  {
    id: 'rust',
    title: 'Rust：napi-rs 或 Sidecar',
    category: 'native',
    implementation: 'guide',
    summary:
      '选择 Node-API addon 或独立 Rust 可执行程序，复用 Rust 计算与本机库，并明确崩溃、构建和数据边界。',
    useCases: ['高性能解析与索引', '加密和压缩', 'Rust 核心库复用', '本机文件服务与协议工具'],
    flow: [
      '有限业务输入',
      'napi-rs addon 或固定 Rust sidecar',
      'Rust 校验和计算',
      'Promise 或 JSON 返回',
      '错误映射与资源回收',
    ],
    steps: [
      '先判断需要高频内存调用还是独立进程隔离，再选择 napi-rs 或 stdio sidecar。',
      '用官方模板创建 crate，固定 Rust/MSRV、Node-API 等级与目标架构。',
      'addon 暴露有限类型与函数，长任务用 AsyncTask/线程；sidecar 使用带帧 JSON。',
      '把 panic、Result 错误与进程退出映射为可观测错误，不跨 FFI 无保护展开。',
      '限制输入、内存、时间和并发，取消后结束 native 任务或 sidecar。',
      '在每个平台构建产物和系统动态库，分发到可加载资源位置。',
      '签名、公证、ABI/架构和实际打包运行独立验证；本项目 C++ 示例可作 Node-API 链路参照。',
    ],
    pitfalls: [
      'Node-API 稳定不等于所有 Rust crate 都跨平台无依赖。',
      'Rust 内存安全不能保证第三方 C FFI 或业务权限安全。',
      '不要为所有简单功能增加 native 构建成本，先测量瓶颈。',
    ],
    exercise: '用 napi-rs 实现同一数值统计接口，与 C++/Wasm 比较发布大小和调用成本。',
    sourceFiles: ['docs/hybrid/MULTILINGUAL_HELPERS.md'],
    references: [
      reference('napi-rs 入门', 'https://napi.rs/docs/introduction/getting-started'),
      reference('napi-rs AsyncTask', 'https://napi.rs/docs/concepts/async-task'),
      reference('Rust FFI', 'https://doc.rust-lang.org/nomicon/ffi.html'),
    ],
    runtime: '参考路线；需要 Rust 工具链与对应 crate/native 依赖，默认应用未集成 Rust 模块。',
  },
  {
    id: 'go',
    title: 'Go 固定 JSON Helper',
    category: 'native',
    implementation: 'guide',
    summary:
      '把已有 Go 工具作为独立 helper，通过 stdio 或受控本机传输复用，不把命令执行权限交给网页。',
    useCases: ['并发文件扫描', '协议与网络工具', '压缩打包', '已有 Go 服务复用'],
    flow: [
      '主进程固定 helper 路径',
      'spawn Go 可执行程序',
      '带帧 JSON 请求',
      'context 取消和受限并发',
      '结果校验与退出',
    ],
    steps: [
      '创建固定业务协议：版本、请求 ID、动作、数据与结果，不接受任意命令。',
      'Go 使用 encoding/json Decoder/Encoder 或 NDJSON，stdout 不混入诊断。',
      '用 context.WithTimeout/Cancel 管理任务，限制 goroutine、缓冲与文件访问。',
      '主进程 spawn 固定可执行路径，验证架构与退出码，设置输出上限。',
      '用 GOOS/GOARCH 构建目标产物，检查 CGO 和外部动态库影响。',
      '打包放在 ASAR 外资源路径，按平台签名并验证子进程退出。',
      '若使用本机 HTTP，随机端口和会话令牌配合来源限制，不能暴露无鉴权管理接口。',
    ],
    pitfalls: [
      '交叉编译不保证 CGO 依赖可用或系统权限正确。',
      '本机端口可被其他应用访问，需要鉴权与绑定 loopback。',
      'goroutine 不会因前端取消自动结束，任务必须传递 context。',
    ],
    exercise: '实现固定目录的有限文件统计 helper，支持取消和多请求 ID。',
    sourceFiles: ['docs/hybrid/MULTILINGUAL_HELPERS.md'],
    references: [
      reference('Go JSON', 'https://pkg.go.dev/encoding/json'),
      reference('Go context', 'https://pkg.go.dev/context'),
      reference('Go exec', 'https://pkg.go.dev/os/exec'),
    ],
    runtime: '参考路线；需要自有 Go helper 构建产物，默认应用未分发。',
  },
  {
    id: 'dotnet',
    title: '.NET / C# Helper',
    category: 'native',
    implementation: 'guide',
    summary:
      '复用 C# 业务或 Windows SDK，通过固定 stdio JSON、命名管道或本机协议把能力接入 Electron。',
    useCases: ['Windows 企业系统', 'Office 与 COM 工具', '已有 .NET 业务库', '系统设备和证书集成'],
    flow: [
      '主进程有限请求',
      '固定 .NET helper',
      'System.Text.Json 协议',
      '受控 SDK 调用与取消',
      '结果校验',
    ],
    steps: [
      '选择 framework-dependent、self-contained 或 Native AOT，比较体积、目标平台和兼容性。',
      '实现版本化 JSON 请求，业务日志写 stderr，不混入标准输出。',
      '用 CancellationToken 传递超时与取消，限制并发和结果大小。',
      'Windows 特有 SDK/COM 只在 Windows helper 中调用，必要时处理 STA 线程与权限。',
      'Electron 使用固定路径 spawn，不接收任意 assembly、PowerShell 或系统命令。',
      '按 RID 发布、检查动态依赖和 Native AOT 的反射/trim 限制。',
      '安装与签名后验证目标普通用户环境；命名管道需 ACL，HTTP 需鉴权。',
    ],
    pitfalls: [
      'self-contained 可以包含运行时，但不消除平台 SDK 和系统依赖。',
      'Native AOT 不适合未经分析的反射、动态插件和所有库。',
      'Office/COM 自动化的支持与账户环境需按实际产品验证。',
    ],
    exercise: '制作一个只读系统信息 helper，并在没有开发机 SDK 的 Windows 环境运行。',
    sourceFiles: ['docs/hybrid/MULTILINGUAL_HELPERS.md'],
    references: [
      reference('.NET 部署', 'https://learn.microsoft.com/en-us/dotnet/core/deploying/'),
      reference(
        'Native AOT',
        'https://learn.microsoft.com/en-us/dotnet/core/deploying/native-aot/',
      ),
      reference(
        'System.Text.Json',
        'https://learn.microsoft.com/en-us/dotnet/standard/serialization/system-text-json/overview',
      ),
    ],
    runtime: '参考路线；需要自己的 .NET helper 和发布方式，默认应用未集成。',
  },
  {
    id: 'os-bridge',
    title: 'Swift / Objective-C 与系统 SDK',
    category: 'native',
    implementation: 'guide',
    summary:
      '当 Electron 没有合适接口时，用有限 native addon 或签名 helper 接入 macOS / Windows 系统 SDK。',
    useCases: [
      '系统分享与文件选择扩展',
      '平台专属媒体和安全 API',
      '硬件 SDK',
      '企业认证与系统集成',
    ],
    flow: [
      '先检查 Electron 已有能力',
      '有限 Node-API 或 helper 桥接',
      '平台 SDK 与授权',
      '原生线程/内存管理',
      '结果返回 UI',
    ],
    steps: [
      '先确认 Menu、ShareMenu、systemPreferences、desktopCapturer 等 Electron API 是否已经满足功能。',
      'macOS Swift/Objective-C 可通过 C ABI + Node-API 或独立签名 helper 集成；Windows 对照 C#/.NET。',
      '把平台数据转换为结构化对象，不向网页暴露任意 selector、类名或动态调用。',
      '在正确线程调用 UI/COM API，处理 autorelease、ownership 与异步回调生命周期。',
      '配置用途说明、entitlement、系统权限和用户可见的撤销入口。',
      '分发辅助程序和动态库时保持架构与签名一致，验证 hardened runtime 与公证。',
      '为不支持平台提供有限可理解的能力状态，而不是伪造通用成功。',
    ],
    pitfalls: [
      'XPC 或 helper 的授权边界不是自动的，必须验证客户端、权限和输入。',
      'Swift ABI 或 Objective-C 可调用性不能代替 Node-API 和内存管理设计。',
      '部分系统 API 需要用户授权或商店限制，编译成功不代表正式可用。',
    ],
    exercise: '只读调用一个 Electron 尚未覆盖的系统 API，明确平台、权限与返回结构。',
    sourceFiles: ['docs/hybrid/MULTILINGUAL_HELPERS.md'],
    references: [
      reference('Swift 与 C++ 互操作', 'https://www.swift.org/documentation/cxx-interop/'),
      reference('Apple XPC', 'https://developer.apple.com/documentation/xpc'),
      reference(
        'Apple 代码签名',
        'https://developer.apple.com/documentation/security/code-signing-services',
      ),
    ],
    runtime: '参考路线；平台 SDK、签名和系统权限按目标功能准备，默认应用未加载任意系统桥。',
  },
  {
    id: 'onnx',
    title: 'ONNX Runtime / TensorFlow.js',
    category: 'ai',
    implementation: 'guide',
    summary:
      '选择 Wasm、WebGPU 或 Node 原生推理后端，在真正模型和输入上验证算子、内存、速度与结果。',
    useCases: ['图片分类和分割', '本地 OCR', '音频识别', 'embedding 与检索'],
    flow: [
      '用户授权输入',
      '模型与预处理',
      'Wasm / WebGPU / 原生后端',
      '推理与后处理',
      '验证结果和资源清理',
    ],
    steps: [
      '确定模型、任务、输入输出、许可和精度目标，不先按“GPU”关键词选后端。',
      'ONNX Runtime Web 在渲染端/worker 运行 Wasm/WebGPU，Node 后端使用 native 模块；TF.js 按模型格式选择。',
      '固定分发模型与对应 Wasm 文件，核查算子覆盖、量化和外部数据文件。',
      '实现图像/音频/文本预处理，并用已知样本确认实际输出。',
      '检测后端能力与失败，CPU fallback 需要明确显示，不能把 GPU 检测成功当模型已执行。',
      '限制 tensor 大小、并发和超时，释放 session/tensor，检测长时间运行内存。',
      '在目标设备和打包环境比较初始化时间、峰值内存、延迟和结果一致性。',
    ],
    pitfalls: [
      'WebGPU 后端不是所有 ONNX 算子的通用实现，模型支持需实测。',
      '浏览器 GPU demo 和 Ollama 服务都不等于已经集成 ONNX。',
      '模型下载体积、许可证与用户输入隐私属于产品链路，不能隐式下载大模型。',
    ],
    exercise: '为小型公开模型实现一次可重复推理，记录输入、预处理、后端、输出和资源释放。',
    sourceFiles: ['docs/hybrid/AI_AND_GPU.md'],
    references: [
      reference(
        'ONNX Runtime Web',
        'https://onnxruntime.ai/docs/get-started/with-javascript/web.html',
      ),
      reference(
        'ONNX Runtime Node',
        'https://onnxruntime.ai/docs/get-started/with-javascript/node.html',
      ),
      reference('TensorFlow.js API', 'https://js.tensorflow.org/api/latest/'),
    ],
    runtime: '参考路线；本项目提供 GPU 检测和 Ollama 条件实验，未附带 ONNX/TF.js 模型。',
  },
  {
    id: 'webrtc-devices',
    title: 'WebRTC 与设备通信',
    category: 'integration',
    implementation: 'guide',
    summary: '把实时音视频、串口、USB/HID 和 BLE 接入客户端，同时处理信令、权限和设备生命周期。',
    useCases: ['会议与远程协作', '屏幕分享', '开发板和仪器', '蓝牙传感器与外设'],
    flow: [
      '用户手势与来源验证',
      '系统/会话/设备授权',
      '媒体流或设备连接',
      '信令与数据收发',
      '断线、取消和资源释放',
    ],
    steps: [
      'WebRTC 明确信令服务、身份、STUN/TURN 与传输路径，Electron 不附带完整会议服务。',
      '媒体采集由用户授权触发，处理相机/麦克风/屏幕的系统与会话权限。',
      'USB/HID/BLE/Serial 使用 Electron 选择事件与权限 handler，展示设备供用户选择。',
      '限制允许来源、设备 vendor/service UUID 和消息协议，不自动选择第一台设备。',
      '实现有限缓冲、超时、断连重连和背压，数据包不直接变成系统命令。',
      '结束时关闭 peer connection、tracks、串口 reader/writer 与设备连接。',
      '用实际硬件、网络 NAT 和目标操作系统测试，提供没有设备或授权拒绝的反馈。',
    ],
    pitfalls: [
      'WebRTC 直连需要信令，复杂网络通常需要 TURN；仅创建 PeerConnection 不代表可通话。',
      '系统授权与网页权限是两层，不能默认允许远程内容。',
      '桌面常驻不保证后台流永远可用，休眠、拔出和网络切换都需恢复。',
    ],
    exercise: '做一个固定测试设备的只读终端，或使用自己的信令服务完成一对一媒体通话。',
    sourceFiles: ['docs/hybrid/DEVICES_SYNC_PLUGINS.md', 'electron/native.ts'],
    references: [
      reference('Electron 设备访问', 'https://www.electronjs.org/docs/latest/tutorial/devices'),
      reference('WebRTC 指南', 'https://developer.mozilla.org/en-US/docs/Web/API/WebRTC_API'),
      reference('Web Serial', 'https://developer.mozilla.org/en-US/docs/Web/API/Web_Serial_API'),
    ],
    runtime: '参考路线；媒体权限和桌面源已有课堂实验，硬件和实时服务需实际准备。',
  },
  {
    id: 'oauth-sync',
    title: 'OAuth PKCE 与离线同步',
    category: 'integration',
    implementation: 'guide',
    summary: '用系统浏览器登录、协议回调和服务器鉴权，把本地文档扩展成可靠同步客户端。',
    useCases: ['企业账号登录', '跨设备笔记与任务', '云端文件协作', '离线数据恢复'],
    flow: [
      '系统浏览器 + PKCE/state',
      '已注册协议或合规 loopback 回调',
      '可信 token endpoint 交换',
      '本地 outbox 与服务器版本',
      '幂等同步和冲突解决',
    ],
    steps: [
      '桌面应用按 public client 设计，不把长期 client secret 编译到客户端。',
      '生成 PKCE verifier/challenge 和一次性 state，在系统浏览器打开可信授权 URL。',
      '校验注册协议或受控 loopback 回调的 host/path/state，拒绝重放与超长 code。',
      '可信 endpoint 交换 token，短期 access token 与安全后端中的 refresh token 分开管理。',
      '本地写入与 outbox 同事务；服务器使用 request ID、版本/cursor 和幂等处理。',
      '区分网络重试、服务器冲突、删除 tombstone 和用户注销；恢复不会复活已删记录。',
      '提供同步状态、失败重试、冲突界面与退出清理，并测试离线双端编辑。',
    ],
    pitfalls: [
      '本地 token 存在不代表登录仍有效，服务端负责最终鉴权。',
      '只把整个 notes 数组覆盖服务器会重现多窗口丢更新问题。',
      '系统协议回调不能执行任意 URL、脚本或命令，state 必须一次性验证。',
    ],
    exercise: '实现单用户、单文档类型的 outbox/cursor 同步，测试幂等重试和删除同步。',
    sourceFiles: [
      'docs/hybrid/DEVICES_SYNC_PLUGINS.md',
      'electron/store.ts',
      'electron/security.ts',
    ],
    references: [
      reference('RFC 8252 原生应用 OAuth', 'https://www.rfc-editor.org/rfc/rfc8252'),
      reference('RFC 7636 PKCE', 'https://www.rfc-editor.org/rfc/rfc7636'),
      reference('Electron SafeStorage', 'https://www.electronjs.org/docs/latest/api/safe-storage'),
    ],
    runtime: '参考路线；本项目为本地工作区，真实账号与同步服务需要自己的后端。',
  },
  {
    id: 'plugins',
    title: '受控插件与扩展体系',
    category: 'integration',
    implementation: 'guide',
    summary: '把应用扩展设计成显式能力协议，区分受信任内置插件、隔离页面和可执行 native 插件。',
    useCases: ['编辑器扩展', '可配置数据处理', '企业工具集成', '自定义工作流与格式支持'],
    flow: [
      'manifest 与版本/能力声明',
      '安装来源和完整性校验',
      '独立进程或无特权页面',
      '有限 capability IPC',
      '卸载、撤销和升级',
    ],
    steps: [
      '先设计插件业务能力，优先配置/声明式扩展，不把 eval 或 require 任意代码作为快捷方案。',
      'manifest 声明版本、入口、平台、权限和兼容范围，安装验证来源与完整性。',
      '可信内置模块、无特权远程视图、Node/native 插件分层；utilityProcess 不是恶意代码沙箱。',
      '按插件 ID/来源签发有限能力，文件访问限定授权范围，网络限定 host。',
      '长任务限制时间、输出和并发，插件错误不会拖垮主进程。',
      '卸载撤销所有订阅、定时器、子进程、窗口与令牌，升级有 schema 兼容策略。',
      'Chrome extension 只支持部分 API，与应用业务插件不同，按 Electron 支持范围验证。',
    ],
    pitfalls: [
      'Node vm、worker_threads 与 Utility 进程不能自动安全运行恶意代码。',
      '签名只说明来源和完整性，不代表插件行为可信。',
      '任意目录加载扩展会扩大本地执行面，默认不向页面开放。',
    ],
    exercise: '实现只接受 JSON 模板的声明式笔记导出插件，再设计权限可撤销的版本协议。',
    sourceFiles: ['docs/hybrid/DEVICES_SYNC_PLUGINS.md', 'docs/ADVANCED.md'],
    references: [
      reference('Electron Extensions API', 'https://www.electronjs.org/docs/latest/api/extensions'),
      reference('Electron 安全建议', 'https://www.electronjs.org/docs/latest/tutorial/security'),
      reference('Session API', 'https://www.electronjs.org/docs/latest/api/session'),
    ],
    runtime: '参考路线；默认应用没有开放任意脚本、native 模块或第三方插件安装。',
  },
];
