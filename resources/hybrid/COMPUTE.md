# C++、WebAssembly 与 GPU 计算实验

这三个实验执行真实的语言/运行时工作，JavaScript 仅作为输入校验和正确性基准，不作为缺失原生功能的替代。

| 实验         | 代码与产物                                            | 实际运行方式                                                                        |
| ------------ | ----------------------------------------------------- | ----------------------------------------------------------------------------------- |
| C++ Node-API | native/compute/compute.cc、binding.gyp → compute.node | 固定 native-worker.cjs 在 Electron UtilityProcess 加载插件；主进程通过 IPC 收集结果 |
| WebAssembly  | compute.wat → compute.wasm                            | Chromium 渲染进程或主进程实例化真实 WASM，写入 Float64 线性内存，再调用 sum / mean  |
| GPU / WebGL2 | src/hybrid/compute.ts 的 GLSL                         | 片元着色器计算 f(x)=x*x+1，readPixels 回读红色通道，与预期值逐项核对                |

## 构建

分别运行 npm run build:wasm 和 npm run build:native。

WASM 使用 WABT 编译 WAT，产物跨平台相同，无需 C/C++ 工具链。重新构建时会输出 SHA256；测试会核对产物和源码一致。

C++ 插件使用稳定的 C Node-API 8，不直接包含 V8 类型，仍需为每个操作系统与架构编译。默认 node-gyp 从 Electron 官方头文件源下载与项目版本一致的头文件，并将缓存写到 .cache/node-gyp。macOS 需要 Xcode Command Line Tools，Windows 需要 Visual Studio C++ Build Tools，Linux 需要 C++ 编译器、make 和 Python。构建结果写到 compute.node；compute-build.json 记录架构、平台、源码与二进制 SHA256。

若本机已经有可信的 Node 官方头文件，可用构建专用环境变量 ELECTRON_LAB_NODE_HEADERS 指向包含 include/node/node_api.h 的目录。稳定 Node-API 不依赖 Node/Electron 的 V8 ABI；该选项不修改运行时、不打开 nodeIntegration，也不跨平台复制二进制。

## 输入与 IPC

主进程 hybrid.native.status 返回真实文件可用性。hybrid.native.run 与 hybrid.wasm.run 接受一个 values 数组，例如 [1,2,3,4,5]，默认相同输入。限制为 1～100000 个有限数字，绝对值最多 1e9，空位、NaN、Infinity 和字符串会拒绝。

C++ 返回 count、sum、mean、min、max、population variance 与 Node-API 版本。插件加载和计算在专用 Utility 进程中进行，返回独立 PID。主窗口关闭、进程超时或应用退出会终止计算，不允许渲染端选择库路径、源码或命令。缺少插件时明确显示未构建。

WASM 导出 memory、sum(pointer,count) 与 mean(pointer,count)。包装器检查模块、导出和输入大小，增长内存后写入 Float64Array；内存原始 API 不适合直接交给不可信输入。GPU 示例只接受 1～64 个 0～15 的整数，保证结果可编码到 8 位红色通道。

## 如何看结果

verified 表示结果与 JavaScript 基准一致，不能推出速度一定更快。Native roundTrip 包括创建进程与消息传递；WASM 编译、内存复制与函数计时是不同阶段；WebGL submit/readback 不是 GPU 时间戳。Chromium 可能使用 SwiftShader 或其他软件图形后端，WebGL2 可用不代表硬件 GPU 加速，WebGPU 检测会在用户点击后调用 requestAdapter，设置 3 秒等待上限并报告适配器与有限 features；不创建 GPUDevice 或执行推理。

GPU 函数会删除 shader/program/vertex-array 并释放上下文；WASM 实例局部持有内存；原生计算进程退出后释放插件。生产 CSP 仅增加 wasm-unsafe-eval，仍不允许 JavaScript eval。

## 官方参考

- [Node-API 稳定 ABI](https://nodejs.org/api/n-api.html)
- [Electron 原生模块](https://www.electronjs.org/docs/latest/tutorial/using-native-node-modules)
- [Electron UtilityProcess](https://www.electronjs.org/docs/latest/api/utility-process)
- [WebAssembly JS API](https://developer.mozilla.org/en-US/docs/WebAssembly/Reference/JavaScript_interface)
- [WABT](https://github.com/WebAssembly/wabt)
- [WebGL2](https://developer.mozilla.org/en-US/docs/Web/API/WebGL2RenderingContext)
