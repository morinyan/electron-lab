# 本地 AI、Wasm 与 GPU

模型服务、Wasm 计算、WebGL 绘制和 WebGPU 推理是不同层次。选择时先定义任务与输入输出，再验证真实后端和模型；“GPU 可用”不能作为推理功能完成的证据。

## 本项目的三个层次

| 层次         | 实验                              | 实际证明                         | 仍需另外实现                      |
| ------------ | --------------------------------- | -------------------------------- | --------------------------------- |
| 计算模块     | C++ Node-API / 固定 Wasm sum/mean | 真实模块加载、内存传入与函数结果 | 生产算法、完整性能测试            |
| 图形底层     | WebGL2 绘制 / WebGPU adapter 检测 | 真实画面与设备能力状态           | WebGPU compute、模型与算子        |
| 本地模型服务 | 用户已有 Ollama                   | 检测已安装模型与真实生成响应     | 模型下载管理、RAG、引用与质量评估 |

默认应用不下载大型模型，不把运行时检测冒充任务执行。Ollama 仅接受固定 127.0.0.1:11434 的模型列表与生成请求；模型由用户从实际检测列表选择。

## Ollama 接入链

hybrid.ai.models 调用 /api/tags。hybrid.ai.generate 接收有限 model/prompt，model 必须来自本次已检测列表。返回 text、done 和耗时，服务不可达、模型缺失、生成超时和取消都要显示实际结果。

当前实验 stream:false，适合说明完整 JSON 请求/响应。改为流式时，Ollama 常返回 NDJSON；逐行处理、限制缓冲，保留未完整行，按 done 和错误收尾。前端取消要传给主进程 AbortController，不能只隐藏动画。

文本是模型输入和输出，不是可执行系统命令。若生成摘要，用户先选中或授权笔记；RAG 再增加文档切块、embedding、检索、引用与删除同步。普通 prompt 生成不等于知识库搜索。

## ONNX Runtime / TensorFlow.js 选择

ONNX Runtime Web 可在 Web/Wasm/WebGPU 等后端运行；Node 包使用 native 依赖。TensorFlow.js 的模型格式和后端不同。两者都要核查具体模型支持、量化、输入 shape、算子覆盖、模型外部文件与许可证。

1. 选定小型、合法分发的模型与已知测试输入。
2. 明确预处理：缩放、颜色顺序、归一化、tokenization、采样率。
3. 选择后端与资源路径，固定模型/wasm 文件，不隐式拉取任意网络资源。
4. 检测 backend 并创建 session/tensor，验证实际模型加载。
5. 使用已知样本检查输出，记录延迟、峰值内存与精度。
6. CPU fallback 明确标示，不能显示 GPU 运行成功。
7. session/tensor/worker 结束后释放；重启和长时间运行需回归。

本项目没有集成 ONNX/TF.js 模型，因此这是参考路线。实际 GPU demo 不代表这些框架或模型已执行。

## Wasm 内存与计算

固定 compute.wat 编译为 compute.wasm，用有限数值数组执行 sum/mean。数据按明确 offset、length 和类型复制到线性内存，再调用导出函数。输入 [1,2,3,4] 的期望是 sum=10、mean=2.5；实例化失败或 trap 不伪回退。

Wasm 并不自动更快。测量初始化、拷贝、跨边界调用与算法分别耗时；大任务仍应放 worker/Utility。线程、SIMD、内存增长和共享内存支持按环境检测。编译的 native 库需要考虑文件访问与 imports：Wasm 默认没有系统能力，但宿主 imports 可以重新赋权。

## WebGL2 / WebGPU 生命周期

hybrid.gpu.run 是 renderer 本地动作，src/hybrid/compute.ts 创建 canvas、shader、buffer 和绘制结果。它没有主进程 IPC 能力。WebGPU 单独检测 navigator.gpu/requestAdapter；空 adapter、不支持或驱动限制是正常分支。

限制循环帧率与场景尺寸，隐藏页面降低开销。删除 program、buffer、texture、renderbuffer，处理 contextlost。正式 WebGPU compute 还要创建 device、pipeline、buffers、dispatch 与 readback，再验证结果。不要为了能跑默认启用不需要的实验性 Chromium 开关。

## 官方来源

- [Ollama API](https://docs.ollama.com/api/introduction)
- [模型列表](https://docs.ollama.com/api/tags)
- [生成](https://docs.ollama.com/api/generate)
- [ONNX Runtime Web](https://onnxruntime.ai/docs/get-started/with-javascript/web.html)
- [ONNX Runtime Node](https://onnxruntime.ai/docs/get-started/with-javascript/node.html)
- [TensorFlow.js API](https://js.tensorflow.org/api/latest/)
- [WebAssembly](https://developer.mozilla.org/en-US/docs/WebAssembly/JavaScript_interface)
- [WebGL2](https://developer.mozilla.org/en-US/docs/Web/API/WebGL2RenderingContext)
- [WebGPU](https://developer.mozilla.org/en-US/docs/Web/API/WebGPU_API)
