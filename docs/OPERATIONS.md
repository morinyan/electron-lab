# 运行、打包与发布验证

本指南把“源码能运行”“目录包能启动”“签名安装可用”“真实更新成功”分成独立验证阶段。每阶段要保存实际结果，不能用模拟状态代替。

## 开发与日常运行

```sh
npm install
npm run electron:install
npm run dev
npm run check
npm run build
npm run preview
npm run test:ui
```

开发工作区位于 .runtime/；测试使用独立 ELECTRON_LAB_DATA_DIR。首次启动后验证笔记保存、子窗口关闭、通知返回结果、菜单快捷键和日志导出。渲染端热更新不会自动覆盖所有主进程状态，主进程更新需要重启。

## 本机目录包

```sh
npm run pack
```

生成 release/ 下的平台目录。macOS 可打开其中的 Electron Lab.app，Windows 在 unpacked 目录运行 exe，Linux 运行 unpacked 可执行文件。检查资源路径、preload、worker、图标与离线页面全部来自打包目录，不依赖项目 cwd。目录包用于本机测试，不等于签名安装和自动更新基线。

默认教学配置 mac.identity:null，不使用私人开发证书。Fuses 关闭 RunAsNode、NodeOptions、主进程 Inspector，启用 Cookie 加密、ASAR 完整性与 OnlyLoadAppFromAsar；resetAdHocDarwinSignature 只帮助修改二进制后的 macOS 教学包本机启动，不替代正式签名或公证。

```sh
npm run test:package
```

当前脚本验证 macOS arm64 目录包，从项目外 cwd 和独立临时 userData 启动；测试显式开启仅本机 Chromium CDP，核验 isPackaged、ASAR、安全 Fuses、Utility 进程和笔记重启持久化。日常运行不开放调试端口，Node Inspector fuse 仍关闭。

## 三平台安装包

| 平台    | 命令               | 主要产物           | 更新条件                                                               |
| ------- | ------------------ | ------------------ | ---------------------------------------------------------------------- |
| macOS   | npm run dist:mac   | 教学 DMG、ZIP      | 正式签名旧版和新版、稳定身份；release 配置生成 latest-mac.yml          |
| Windows | npm run dist:win   | 教学 NSIS EXE      | 已安装应用、稳定身份；release 配置生成 latest.yml 与更新文件           |
| Linux   | npm run dist:linux | 教学 AppImage、deb | release 配置生成 latest-linux.yml；AppImage 从实际包运行，deb 走包管理 |

优先在各自系统的 CI runner 构建。默认 dist 不配置发布 feed，正式更新元数据由 electron-builder.release.yml 生成。跨平台产物不代替真机验证；修改身份、签名和协议前确认旧版兼容性。

## 正式构建配置

electron-builder.release.yml 继承默认配置，显式指定 mac.identity:Developer ID Application，并从 ELECTRON_LAB_UPDATE_URL 读取 generic feed。配置自己的签名、公证身份后执行：

```sh
ELECTRON_LAB_UPDATE_URL=https://updates.your-domain.example/stable/ npm run dist:release
```

该命令生成本机安装文件及更新元数据，使用 --publish never，最终上传是独立操作。环境 URL 必须是你控制的可信服务地址。构建配置不是已经完成签名、公证或真实升级的证据。

## 签名与公证

macOS：配置 Developer ID 签名身份，启用 hardened runtime，使用 build/entitlements.mac.plist，并保留相机、麦克风用途说明。由受保护的 CI secret 提供证书、公证凭据；构建后 notarize/staple，使用 codesign 与 spctl 核验，再在普通用户环境首次启动。

Windows：使用组织的 Authenticode 身份签名，核验发布者、安装/卸载、开始菜单、协议链接、通知和更新身份。Linux：验证安装依赖、桌面文件、图标、沙箱与 AppImage 更新条件。应用内的“平台不支持”结果需要与目标平台复测，不能作为已完成验证。

证书、私钥和服务端秘密不存入源码。Fuses 必须在签名前修改；新增原生扩展后按 Electron ABI 和目标架构重编译，再验证 ASAR 与 asarUnpack。

## 本地更新服务器

```sh
npm run update:server
```

服务绑定 http://127.0.0.1:8848/，默认读取项目 release/。端口可用 ELECTRON_LAB_UPDATE_PORT 改变。只接受 GET/HEAD，只服务更新文件和安装文件，禁止目录下载、未知文件类型、目录越界和指向 release/ 外的符号链接。支持单段 bytes Range 和续传所需的 Content-Range。

`/health` 返回服务就绪文本；`/` 显示可服务的更新文件名。源代码、工作区、日志、私钥与 .env 不在服务范围。正式发布应使用 HTTPS、可靠对象存储/CDN、正确 Content-Type，并限制管理端写入权限。

## 从 1.0.0 到 1.0.1 的真实更新实验

1. 保持 appId、产品身份和签名身份稳定，构建并安装签名 1.0.0。记录笔记数据、平台和安装路径。
2. 在项目中把版本提升到 1.0.1，修改一项可观察行为，运行 check/build，再使用正式 release 配置与自己的签名身份构建。版本命令可用 `npm version 1.0.1 --no-git-tag-version`。
3. 把 1.0.1 的安装文件、blockmap 与对应 latest*.yml 放到 feed 目录。不要手写虚假 checksum；使用 builder 生成的元数据。先上传版本文件，后发布 feed。
4. 启动本地更新服务，在已安装的 1.0.0 设置里填写 http://127.0.0.1:8848/。正式环境换成你的 HTTPS 地址。
5. 点击“真实检查更新”，确认 mode:real、发现版本和日志。开发模式会明确返回 unsupported；simulation 不满足这一步。
6. 明确确认下载，观察真实字节进度与校验。下载完毕后单独确认安装，应用才退出和重启。
7. 重启后核验 app.getVersion() 为 1.0.1、笔记与设置保留、协议与登录项正常、旧版本回归通过。

macOS 未签名包不能作为该实验的成功证据；Linux 需要 AppImage 的实际运行条件。网络中断、无更新、HTTP 错误、校验失败、用户取消与磁盘不足都要保留当前可用版本和可理解反馈。

## 教学模拟

“有新版本”“网络失败”“已是最新”只运行状态机，所有状态标明 simulation，不访问服务器、不写安装文件、不重启。模拟用于学习事件顺序、进度 UI 和错误恢复。真实更新使用 electron-updater；Electron 原生 autoUpdater 的平台支持与 feed 格式不同，不应混用文档。

## 崩溃与诊断

JS 模拟记录一个可控异常；隔离窗口实验让单独渲染进程退出；crashReporter 收集原生 minidump。这三者不能互相替代。本应用默认不上传。正式崩溃平台还需要用户知情、符号文件、符号化服务、版本映射、保留期限和重试策略。

导出诊断前检查日志、截图和 trace 中是否包含用户内容。默认日志只保留必要信息并轮转；内容追踪需要主动停止，导出文件之后可以使用 Perfetto/Chrome trace 工具分析。

## 发布回归清单

- 首次启动与升级：新用户、旧用户、数据迁移、磁盘不足、退出时保存。
- 系统行为：菜单、快捷键、托盘/Dock、通知、权限拒绝、休眠恢复、多显示器。
- 窗口与资源：关闭、隐藏、模态、全屏、崩溃恢复、子进程与端口释放。
- 安装与身份：签名、公证、卸载、协议注册、登录项、资源路径与架构。
- 更新：无更新、有更新、用户取消、离线、下载中断、checksum/签名失败和版本核验。
- 安全：未知 IPC 动作/来源、越界路径、超大输入、恶意链接和权限默认拒绝。
