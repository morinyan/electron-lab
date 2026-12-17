# 进一步扩展的桌面能力

下面是主课堂之外的集成练习。它们使用真实 Electron API，但默认客户端未全部启用；尤其扩展、代理、商店与模型服务需要独立环境和明确的信任边界。

## Chrome 扩展与拼写检查

Electron 支持部分 Chrome extension API，不等于完整 Chrome 浏览器。只加载受控分发的扩展，并使用持久会话；新 API 在 session.extensions 上，旧 session.loadExtension 已废弃。

```ts
import { app, session } from 'electron';
import path from 'node:path';
await app.whenReady();
const ses = session.fromPartition('persist:trusted-extension-lab');
const extensionRoot = path.join(process.resourcesPath, 'extensions', 'trusted');
const extension = await ses.extensions.loadExtension(extensionRoot, {
  allowFileAccess: false,
});
console.log(extension.id, extension.name);
// 对应窗口必须使用相同 ses
// 扩展目录应分发在 ASAR 外，不允许页面指定任意目录
// 卸载：ses.extensions.removeExtension(extension.id)
```

拼写检查可使用 session 的语言与词典 API，并根据 context-menu 的 misspelledWord、dictionarySuggestions 建立原生建议菜单。macOS 使用系统拼写服务；用户词典属于会话数据，清理与隐私策略要明确。

官方来源：[Session](https://www.electronjs.org/docs/latest/api/session)、[Extensions](https://www.electronjs.org/docs/latest/api/extensions)、[拼写检查](https://www.electronjs.org/docs/latest/tutorial/spellchecker)。

## 代理、证书与网络诊断

会话级代理适用于公司网络和受控测试。调整代理后可关闭旧连接，所有错误仍保留证书验证。不要为了连接成功而默认接受任意 certificate-error。

```ts
import { session } from 'electron';
const ses = session.fromPartition('persist:proxy-lab');
await ses.setProxy({
  mode: 'fixed_servers',
  proxyRules: 'http=127.0.0.1:8080;https=127.0.0.1:8080',
  proxyBypassRules: '<local>',
});
await ses.closeAllConnections();
console.log(await ses.resolveProxy('https://www.electronjs.org'));
// 只有用户提供或组织配置的代理才可启用
// 代理认证通过 login 事件处理，不把密码写入日志
// 企业证书由受控系统信任链管理，不能关闭 TLS 校验
```

官方来源：[Session](https://www.electronjs.org/docs/latest/api/session)、[WebRequest](https://www.electronjs.org/docs/latest/api/web-request)、[NetLog](https://www.electronjs.org/docs/latest/api/net-log)。

## OAuth、协议回调与账号恢复

本项目工作区是本地教学数据，没有连接真实账号服务。扩展登录时，优先使用系统浏览器、OAuth PKCE 和一次性 state。回调通过已注册协议进入主进程；主进程验证协议、host、路径、state 和 code 长度，再交给自己的服务端或可信 HTTPS token endpoint 交换。

Refresh token 仅在 safeStorage 安全后端可用时保存；access token 保持短期。注销要清理对应会话、撤销服务器令牌、解绑 Push token，并关闭该账号的媒体或后台任务。恢复登录不能只以本地 token 存在作为成功依据。

官方来源：[Deep Links](https://www.electronjs.org/docs/latest/tutorial/launch-app-from-url-in-another-app)、[SafeStorage](https://www.electronjs.org/docs/latest/api/safe-storage)、[安全建议](https://www.electronjs.org/docs/latest/tutorial/security)。

## 文件关联与最近文档

安装包可声明 fileAssociations，例如自己的 .elab 工作区文件。Windows/Linux 在启动参数接收路径，macOS 在 open-file 事件接收；首实例负责验证文件大小、内容 schema 与来源，再打开文档。路径不是 shell 命令，也不是长期授权。

app.addRecentDocument 和原生菜单 recentDocuments role 可提供系统最近文档入口。应用内的最近文档列表需要处理文件被移动、授权过期和隐私清理。开发环境修改安装关联不代表正式安装有效。

官方来源：[App](https://www.electronjs.org/docs/latest/api/app)、[Menu](https://www.electronjs.org/docs/latest/api/menu)。

## 本地模型与远程 AI 服务

Electron 45 的 LocalAIHandler/LanguageModelUtility 是实验性本地 Prompt API 桥接。你需要实现自己的模型类、加载引擎与生命周期，再把受控 Utility 进程注册到会话；API 不提供免费模型或账号额度。模型应限定来源、token、时间与内存，并支持取消、进程退出和模型卸载。

远程模型属于另一条链：可信服务端保管供应商密钥，客户端使用业务鉴权与流式协议。渲染端不能持有长期供应商私钥。文档和工具调用来自不可信内容，不能直接转成任意文件、命令或系统能力。

官方来源：[LocalAIHandler](https://www.electronjs.org/docs/latest/api/local-ai-handler)、[LanguageModelUtility](https://www.electronjs.org/docs/latest/api/language-model-utility)、[UtilityProcess](https://www.electronjs.org/docs/latest/api/utility-process)。

## 卡死检测与受控 CDP

BrowserWindow 的 unresponsive/responsive 可以提示渲染卡死；先保存已知状态并给用户恢复选项，不能连续无限重启。contentTracing 和 webContents.debugger 提供诊断能力。Debugger 的 CDP 命令只在受控主进程诊断工具里使用，避免暴露 Runtime.evaluate 或任意 sendCommand 的 IPC。

官方来源：[BrowserWindow](https://www.electronjs.org/docs/latest/api/browser-window)、[Debugger](https://www.electronjs.org/docs/latest/api/debugger)、[ContentTracing](https://www.electronjs.org/docs/latest/api/content-tracing)。
