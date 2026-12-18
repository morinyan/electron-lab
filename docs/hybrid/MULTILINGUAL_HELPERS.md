# 多语言 Helper 与原生扩展

把其他语言接入 Electron 时，先区分同进程函数、独立进程协议与系统服务。Node-API addon 适合高频调用和已验证 native 库；固定 Sidecar 适合已有 CLI、Python/.NET/Go 生态和更明确的退出边界。两者都需要有限参数、资源限制和目标平台打包。

## 三种桥接方式

| 方式                    | 数据传输                      | 适合                           | 主要限制                             |
| ----------------------- | ----------------------------- | ------------------------------ | ------------------------------------ |
| Node-API addon          | Node 对象、TypedArray、Buffer | C/C++/Rust 库与高频计算        | native 依赖、架构、加载和崩溃        |
| stdio Sidecar           | 单条 JSON、NDJSON、长度帧     | Python、Go、.NET、独立媒体工具 | 进程启动、序列化、取消和分发         |
| 受控本机服务 / 系统 IPC | loopback HTTP、命名管道、XPC  | 常驻模型、企业或系统服务       | 客户端鉴权、来源、权限、服务生命周期 |

不向页面开放 require(path)、spawn(command)、任意脚本、任意 selector 或任意 endpoint。utilityProcess 和 worker_threads 有不同隔离程度，都不是恶意代码沙箱。

## 本项目 C++ Node-API 实验

固定 native/compute/compute.cc 编译成 compute.node，resources/hybrid/native-worker.cjs 在 Utility 进程加载。hybrid.native.status 只检查文件与构建信息；hybrid.native.run 接收有限 values 并真实加载模块、执行统计。期望 [1,2,3,4] 的 sum 为 10，mean 为 2.5。加载失败明确错误，不用 JS fallback 冒充原生结果。

1. 读取 napi 参数、数组长度、finite number 与返回对象的验证。
2. 在本机 C++ 工具链运行 scripts/build-native.mjs。
3. 在 Electron 里检测模块是否可加载，避免仅用系统 Node 测试。
4. 固定 Utility 脚本加载匹配架构的模块；不要在主进程直接加载未知 native 库。
5. 验证正确结果、空/超大/非法输入、任务超时和进程退出。
6. 打包后检查真实资源、架构、动态库、签名和子进程退出。

Node-API 的 ABI 稳定性只覆盖其契约；C++ 标准库、系统 SDK、CPU 指令和第三方动态库仍需逐平台检查。直接使用 V8/Node internals 的 addon 则按 Electron ABI 重编译。

## Python 单请求协议

本项目固定 Python 脚本采用单进程单请求：stdin 读取 JSON，EOF 表示输入结束，stdout 返回一条 JSON，stderr 写诊断。-I 降低用户 site、PYTHONPATH 与工作目录污染；它不提供完整权限沙箱。

```python
import json
import sys
from collections import Counter

request = json.load(sys.stdin)
text = request.get('text', '')
if not isinstance(text, str) or len(text) > 100_000:
    raise ValueError('text must be bounded')
words = text.lower().split()
result = {'wordCount': len(words), 'topWords': Counter(words).most_common(10)}
json.dump(result, sys.stdout, ensure_ascii=False)
sys.stdout.flush()
```

这是说明协议的摘录，实际词频算法以 resources/hybrid/python_worker.py 为准。若复用长驻 Python 进程，使用 NDJSON 或长度前缀，加协议版本、请求 ID、取消消息、结果上限与任务隔离；JSON 本身不提供帧。

## Rust 路线

napi-rs 可以把 Rust 函数导出为 Node-API addon，用 AsyncTask/Promise 处理长任务。Rust helper 则采用与 Python 相同的固定协议，适合任务独立或调用外部库。两者都要固定工具链/MSRV、crate 版本、目标架构与 native 依赖。

1. 测量调用频率和数据量，选择 addon 或 Sidecar。
2. 定义有限输入/输出类型，避免任意文件或命令。
3. addon 明确错误/Result/panic 边界，Sidecar 明确 framing 和退出。
4. 异步任务传递取消，限制内存和线程。
5. 构建每个平台产物和 FFI 依赖。
6. 验证真实 Electron 加载与打包签名，Rust 内存安全不代替权限设计。

官方：[napi-rs](https://napi.rs/docs/introduction/getting-started)、[AsyncTask](https://napi.rs/docs/concepts/async-task)、[Rust FFI](https://doc.rust-lang.org/nomicon/ffi.html)。

## Go 路线

Go helper 用 encoding/json 接收固定操作，context 传递超时/取消。GOOS/GOARCH 方便构建，但 CGO 和系统依赖要分别解决。进程外的标准输出不要混入 logger 信息。

协议应包含 version、requestId、operation 和 payload。应用启动时可检测 helper 版本；单次任务 spawn/退出简单，长驻服务需处理队列、进程失效和重试。HTTP helper 只绑定 loopback，使用应用会话令牌与来源限制。

官方：[Go JSON](https://pkg.go.dev/encoding/json)、[context](https://pkg.go.dev/context)、[os/exec](https://pkg.go.dev/os/exec)。

## .NET / C# 路线

固定 .NET helper 可以复用企业库与 Windows SDK。framework-dependent 要求用户安装对应运行时；self-contained 包含运行时但体积更大；Native AOT 要检查 trim、反射和动态代码兼容性。Windows COM/Office 还需验证 STA、用户账户与产品支持环境。

1. 用 System.Text.Json 定义协议。
2. 用 CancellationToken 把主进程取消传到业务任务。
3. 按 RID 发布并检查目标系统库。
4. 不接受任意 assembly、PowerShell、系统命令或类名。
5. 命名管道限制 ACL，本机 HTTP 限制鉴权。
6. 在没有开发 SDK 的普通用户机器验证安装、运行和退出。

官方：[部署](https://learn.microsoft.com/en-us/dotnet/core/deploying/)、[Native AOT](https://learn.microsoft.com/en-us/dotnet/core/deploying/native-aot/)、[System.Text.Json](https://learn.microsoft.com/en-us/dotnet/standard/serialization/system-text-json/overview)。

## Swift / Objective-C 系统桥

先检查 Electron 是否已经提供需要的功能。如果必须接系统 SDK，可用 C ABI + Node-API 或独立签名 helper。UI API 在正确主线程调用，Objective-C 管理 autorelease/ownership，Swift/C++ 互操作仍需清楚类型和生命周期。

功能明确用途说明、entitlements、系统授权与用户撤销。XPC 需要验证客户端与权限；helper、framework 与动态库一起分发和签名。没有权限或非支持系统时返回条件，不冒充跨平台能力。

官方：[Swift/C++](https://www.swift.org/documentation/cxx-interop/)、[Apple XPC](https://developer.apple.com/documentation/xpc)、[代码签名](https://developer.apple.com/documentation/security/code-signing-services)。
