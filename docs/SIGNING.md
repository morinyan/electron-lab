# 安装、签名与免开发者账号发行

核查日期：2026-12-17。项目使用 Electron 45.8.1、electron-builder 26.18.0 与 electron-updater 6.8.11。以下结论来自 Apple、Microsoft、Electron、AppImage 和服务提供方的官方文档，并与本项目安装的 updater 源码交叉核查。

**可以在不注册 Apple / Microsoft 开发者账号、不购买发行证书的情况下构建三平台学习包并放到 GitHub Releases。不能保证所有用户都能无警告、无额外操作地安装，也不能用临时签名承诺 macOS 的可信自动安装。** 本项目默认采用免发行证书方案；签名、公证和自动升级支持按平台明确区分。

这里的“免账号”指免新增操作系统厂商或签名服务账号。维护者发布 GitHub Release 和运行 Actions 仍需现有 GitHub 仓库权限；公开 Release 的使用者可以直接下载，不需要申请开发者身份。

## 已公开的版本与实际签名

v1.1.0 已公开并沿用本页的默认安装与更新方式，下载入口为 [最新稳定 Release](https://github.com/morinyan/electron-lab/releases/latest)。本次五目标构建、来源签名与逐资产验签均通过，具体来源提交及验证范围见 [验证记录](VERIFICATION.md)。下列 v1.0.x 信息是有日期的历史证据；每个版本应验证自己的安装文件与 provenance bundle。

2026-12-17 已核查 [v1.0.0](https://github.com/morinyan/electron-lab/releases/tag/v1.0.0)、[v1.0.1](https://github.com/morinyan/electron-lab/releases/tag/v1.0.1) 与 [v1.0.2](https://github.com/morinyan/electron-lab/releases/tag/v1.0.2) 均为公开稳定版本，latest 指向 v1.0.2。对应源码已合并到 main，三个标签的五目标安装包构建、聚合及签名验证工作流均成功；完整运行链接见 [GITHUB_RELEASES](GITHUB_RELEASES.md)。

v1.0.2 的源码提交是 a0e4beb0fd314dbfef97290f70588dee7b77710a。[发行工作流 50032985222](https://github.com/morinyan/electron-lab/actions/runs/50032985222) 的十个作业及 [main CI 50032922538](https://github.com/morinyan/electron-lab/actions/runs/50032922538) 的四个作业均成功。

每个版本都有真实 GitHub OIDC / Sigstore 构建来源签名：[v1.0.0 证明](https://github.com/morinyan/electron-lab/attestations/82754558)、[v1.0.1 证明](https://github.com/morinyan/electron-lab/attestations/82756560)、[v1.0.2 证明](https://github.com/morinyan/electron-lab/attestations/82789225)，以及随各 Release 发布的 provenance.sigstore.json。每份证明覆盖 21 个最终资产，另附 bundle 本身，共 22 个附件。v1.0.2 的小型公开附件已独立复核并完成 GitHub CLI 密码学验签，包含五目标发行清单、20 项 SHA256SUMS.txt 校验记录和 21 个签名对象。验证具体下载文件的方法见 [FREE_SIGNING](FREE_SIGNING.md)。

这三个版本的操作系统签名状态仍是 macOS ad hoc、Windows 未签名 NSIS、Linux AppImage / DEB；来源签名没有改变 Gatekeeper、SmartScreen 或平台更新条件。mac-signed 分支未使用真实 Developer ID 凭据发行，SignPath Foundation 申请也尚未提交或获准。

## 选什么安装包

| 平台与产物                       | 免新增开发者账号构建                                | 直接下载后的安装 / 运行                                                                           | 本项目默认更新路径                                                     | 额外条件与限制                                                                                                                                   |
| -------------------------------- | --------------------------------------------------- | ------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| macOS DMG / ZIP，ad hoc 临时签名 | 可以；不使用 Developer ID 证书                      | 可复制应用到 Applications；互联网下载首次运行可能被 Gatekeeper 阻止，需要用户在系统允许时明确批准 | 读取 GitHub 最新发行版，打开对应 Release 页面，退出后手动替换应用      | 临时签名不证明发布者身份、不等于 Apple 公证；企业管理、恶意软件、损坏签名等拦截不能承诺人工放行                                                  |
| Windows NSIS EXE，未签名         | 可以；无需 Microsoft Store 账号或 Authenticode 证书 | 一般个人 PC 可运行安装器；可能显示未知发布者、SmartScreen 警告，受策略控制的设备可能禁止运行      | 已安装 NSIS 应用可使用 electron-updater 下载、校验并经确认安装         | 用户范围安装通常无需管理员权限；全机器安装与系统目录操作需要提权；Smart App Control / App Control for Business 的策略不同于普通 SmartScreen 警告 |
| Linux AppImage                   | 可以；无需发行厂商账号或代码签名证书                | 下载后赋予可执行权限并运行，无需传统安装                                                          | 从实际 AppImage 启动时，可使用 electron-updater 下载、校验、经确认替换 | 需要对应架构、可用运行库 / FUSE 与文件写权限；解压出的目录运行不等于 AppImage 更新环境                                                           |
| Linux DEB                        | 可以；无需商业发行证书                              | 由系统包安装器安装本地 DEB，通常需要管理员权限                                                    | 本项目使用 GitHub Release 下载新版并交给包管理器手动安装               | 若未来建立 APT 仓库，应另配置仓库签名与维护流程；直接 DEB 安装与签名 APT 仓库是不同能力                                                          |

Windows NSIS 和 Linux AppImage 的“可自动更新”指应用中的版本检查、实际下载与确认后的安装链，不表示绕过系统策略或未经确认后台替换。新版本仍需要有效的安装文件、平台元数据、完整校验值与稳定的应用身份。

## macOS：本地可运行不等于公开可信发行

### 默认学习包

macOS 的 ad hoc 签名由本地 codesign 工具生成，不使用个人证书、私钥或 Developer ID。它用于满足本机代码完整性要求，尤其是 Apple Silicon；它没有可验证的发布者身份。

本项目启用安全 Fuses。对 Apple Silicon 修改二进制 Fuses 后，如果没有立即使用正式证书重签，必须重置 ad hoc 签名，否则应用可能因签名校验失败直接退出。这里的 resetAdHocDarwinSignature 只解决该本地完整性问题。[Electron Fuses 的 Apple Silicon 说明](https://github.com/electron/fuses#apple-silicon)

从 GitHub 下载与本机自行构建的应用有不同的系统环境：浏览器下载可能附带隔离标记，Gatekeeper 会检查发布者与公证。不能因为本机目录包通过 codesign --verify、能双击运行，就宣称所有互联网下载用户都能正常启动。[Apple 的安全打开应用说明](https://support.apple.com/en-us/102445)

可信用户可按照 Apple 官方流程操作：先尝试打开应用，然后到“系统设置 → 隐私与安全性”检查是否提供“仍要打开 / Open Anyway”，再确认打开。该入口可能被企业管理策略限制；“检测到恶意软件”“应用已损坏”“授权已撤销”等提示应停止运行并核查下载与签名，而不是照搬解除限制的命令。

项目不要求用户关闭 Gatekeeper，不提供全局降低安全设置或批量清除隔离标记的脚本。发布者应提供明确的 Release 来源、版本、校验文件与发行说明，让用户作出自己的安装选择。

### 为什么默认使用手动更新

Electron 官方明确说明：macOS autoUpdater 使用 Squirrel.Mac，应用必须签名才能自动更新。electron-updater 的 macOS 分支仍会把已下载 ZIP 交给 Electron 原生 updater；更换元数据托管位置不能取消签名要求。[Electron autoUpdater](https://www.electronjs.org/docs/latest/api/auto-updater) · [electron-builder Auto Update](https://www.electron.build/docs/features/auto-update/)

ad hoc 或自签名证书不是本项目承诺“可信、稳定、跨版本自动安装”的基线。默认 macOS 包会真实检查 GitHub 发行版，并引导到官方 Release 页面手动下载；不会在未满足正式签名条件时伪造“已安装”状态。以后接入 Developer ID 签名发布时，旧包、新包与更新 ZIP 必须使用稳定且受支持的签名身份，并完成真实升级测试。

手动替换时先退出应用，把新版 .app 复制到相同位置。笔记、设置与学习进度位于 userData，不在 .app 内；保持应用名称和数据路径稳定，正常替换应用应保留数据。删除数据目录、修改产品身份或降级到不兼容版本仍可能影响数据，应先导出备份。

### 什么时候需要 Apple 开发者身份

Apple 公证要求使用 Developer ID 签名，并明确不接受 ad hoc、Apple Developer 或本地开发证书作为新软件的正常公证准备方案。个人免费 Apple Account / Xcode Personal Team 不是 Developer ID 公开发行的替代品。[Apple 公证准备要求](https://developer.apple.com/documentation/security/notarizing-macos-software-before-distribution) · [Developer account overview](https://developer.apple.com/help/account/basics/about-your-developer-account/)

面向广泛用户、希望减少首次运行阻碍时，建议使用 Developer ID Application、hardened runtime、公证与 staple，并在普通用户、从互联网下载的环境中检查 Gatekeeper 行为。签名与公证也不保证永远没有系统确认提示或任何安全软件的拦截。

其他 macOS 实验也可能受到签名身份影响：safeStorage / Cookie 加密涉及钥匙串，两个临时签名版本可能不被系统视为同一应用；开机登录项也可能表现不同。应用中的“已调用”不能替代系统读回和重启验证。[Electron：依赖签名的 macOS APIs](https://www.electronjs.org/docs/latest/tutorial/code-signing#macos-apis-that-require-code-signing)

## Windows：可以发未签名 EXE，但信誉与策略仍然存在

NSIS 是本项目的直接分发格式，不需要 Microsoft Store 上架账号。选择当前用户安装及用户可写目录可以减少提权需求；选择全机器安装、Program Files 或修改受保护位置时仍可能需要 UAC。[NSIS 安装范围配置](https://www.electron.build/docs/nsis/#permachine)

必须区分三个机制：

- **SmartScreen** 根据文件、网站、下载量和数字签名的信誉作出判断。新的开源安装器即使没有恶意内容也可能出现警告；证书不是“任何环境永无警告”的保证。[Microsoft Defender SmartScreen](https://learn.microsoft.com/en-us/windows/security/operating-system-security/virus-and-threat-protection/microsoft-defender-smartscreen/)
- **Smart App Control** 在无法明确判断程序安全时检查可信签名；未签名或无效签名可能直接被禁止。Microsoft 文档说明目前没有针对单个应用的放行方式。因此不能把“更多信息 → 仍要运行”当成所有 Windows 11 设备的通用方案。[Smart App Control FAQ](https://support.microsoft.com/en-us/windows/what-is-smart-app-control-285ea03d-fa88-4d56-882e-6698afdb7003)
- **App Control for Business / AppLocker / 企业策略** 可以只允许规定的发布者、哈希或受管理安装器。项目不能越过这些策略；应由设备管理员决定是否允许。[Application Control for Windows](https://learn.microsoft.com/en-us/windows/security/application-security/application-control/app-control-for-business/)

在本项目锁定的 electron-updater 6.8.11 中，NsisUpdater.verifySignature 从 app-update.yml 读取 publisherName；未配置该字段时返回 null。有可信签名发布者配置时会运行内置 Authenticode 校验。免证书包因此可以使用 NSIS 更新链，**无需把 verifyUpdateCodeSignature 改成总是成功，也无需删除未来的发布者验证**。该行为已核查项目安装的 node_modules/electron-updater/out/NsisUpdater.js。

未签名包依赖可信 GitHub 仓库、HTTPS 元数据和 SHA-512 内容校验，缺少独立的操作系统发布者认证。哈希能验证“文件与这份元数据一致”，不能单独证明“这个文件出自可信维护者”；如果发行权限或元数据被篡改，来自同一来源的哈希不能提供独立信任。

正式 Windows 签名可以使用可信 CA 证书或 Microsoft Artifact Signing，均有身份、账号、服务和地区条件。自签名证书需要用户或企业建立信任，不是免账号、面向公众无警告安装的方案。[Smart App Control 的签名要求](https://learn.microsoft.com/en-us/windows/apps/develop/smart-app-control/code-signing-for-smart-app-control)

## Linux：免发行证书，仍需正确运行环境

AppImage 官方流程是“下载、设为可执行、运行”，不要求应用商店账号。它是独立应用文件，桌面集成与系统包安装是可选步骤。[Running AppImages](https://docs.appimage.org/user-guide/run-appimages.html)

例如，对已核查来源的文件使用 chmod +x 后运行。具体文件名和架构应从对应 Release 选择。AppImage 可能依赖 FUSE；Ubuntu 24.04 的相关包名为 libfuse2t64，其他系统要按发行版文档确认。官方提供提取运行的排障方式，但提取后的运行方式不能据此宣称 AppImage 自动更新已经验证。[AppImage FUSE 排障](https://docs.appimage.org/user-guide/troubleshooting/fuse.html)

electron-updater 的 AppImageUpdater.isUpdaterActive 要求实际 APPIMAGE 环境，下载后会设置可执行权限；安装时还需要对现有 AppImage 所在位置有写入权限。不得为了测试把开发目录伪装成 APPIMAGE，也不默认关闭 Chromium 沙箱。DEB 的安装和升级按发行版包管理流程处理，管理员权限与开发者账号是两回事。

## 免费签名、构建证明与“免账号”的区别

| 方案                                 | 能解决什么                                                 | 不能解决什么 / 需要什么                                                                                |
| ------------------------------------ | ---------------------------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| ad hoc / 本地自签名                  | 本机代码完整性，或受控组织内的信任实验                     | 不是 Apple Developer ID，不是公证，不自动成为 Windows 可信发布者                                       |
| SHA256SUMS.txt / updater SHA-512     | 下载内容与发布元数据的一致性                               | 如果清单与文件来自同一被攻破的来源，不能独立认证维护者                                                 |
| GitHub 构建证明 / Sigstore keyless   | 把构建产物与仓库、工作流或 OIDC 身份关联，减少分发链不透明 | 不替代 Gatekeeper、公证或 Authenticode；OIDC 身份 / 工作流权限仍然存在                                 |
| SignPath Foundation 开源项目支持     | 符合条件时为开源项目提供免费的签名服务                     | 要申请并通过项目审核、使用账号与 MFA、设置团队角色与签名策略，每次发行需批准；不是人人可用的免注册证书 |
| Developer ID / 可信 Windows 签名服务 | 操作系统发布者身份与相应的发行能力                         | 需账号、身份验证与有效证书 / 服务；可能有费用、地域和组织条件                                          |

SignPath 的官方条件要求项目已发行、积极维护、使用合格开源许可证，维护者启用 MFA，明确审核与签名批准角色；服务可以拒绝项目。刚开源不能宣称已获服务支持，也不应在 README 放“由 SignPath 免费签名”徽章直到实际获准。[SignPath Foundation 条件](https://signpath.org/terms.html) · [申请页](https://signpath.org/apply.html)

Sigstore 的 keyless 签名使用 OIDC 身份与临时密钥，并保存签名、证书和透明日志证明。这适合证明 CI 产物来源，但本身不会让 Gatekeeper 或 SmartScreen 将应用视为有操作系统发行证书。[Sigstore Signing Blobs](https://docs.sigstore.dev/cosign/signing/signing_with_blobs/)

## 本项目的发行策略与签名接入

默认无需新增发行证书或签名服务账号：

1. 在各自系统的 GitHub Actions runner 生成 macOS、Windows、Linux 对应架构的产物。
2. 统一校验并为最终安装文件、平台更新元数据、校验清单与源码说明生成真实 OIDC / Sigstore 来源签名，逐文件验证通过后发布公开 GitHub Release。
3. macOS ad hoc 包检查版本并提供手动下载；Windows NSIS 和实际 Linux AppImage 支持下载、验证与确认后安装；DEB 使用手动包管理升级。
4. 保留正常的系统安全与 updater 校验，不把企业策略阻止伪装成安装成功。

如果维护者以后获得正式签名身份，接入独立的可信签名发行流程：

- macOS 使用 Developer ID Application。将证书及密码仅放入 CI secrets，配置 hardened runtime 和必要 entitlements；提交公证并 staple，再检查 codesign 与 spctl。证书、私钥与公证凭据不进入源码或 Release 附件。
- Windows 配置实际受信任的签名身份及 publisherName，使用硬件 / 云签名服务的适配流程。不能只修改显示名称来冒充签名认证，也不能在升级时跳过已有发布者检查。
- Linux 若维护 APT / RPM 仓库，独立管理仓库签名密钥与元数据；不把整个系统包管理签名策略混入 AppImage 更新。
- 签名密钥或发布者轮换需要兼容旧版本的过渡策略与真实升级回归，不能直接重命名身份后宣称老用户自动更新仍然可信。

完整发布步骤见 [发布指南](RELEASE.md)。当前免费来源签名复用现有 GitHub 仓库与工作流身份，证明已保存到 GitHub 并随公开版本发布；没有申请操作系统发行证书、创建 SignPath 账号、购买服务或修改用户的系统安全设置。

## 验证范围与版本提醒

目前已证实本地学习包生成、ASAR 资源加载、临时签名完整性及应用运行，并完成三个公开版本的五目标云端安装包构建和真实来源签名验证。公开下载后的 Gatekeeper 行为、Windows SmartScreen / Smart App Control、所有 Linux 发行版运行，以及正式签名安装包的跨版本自动安装，仍需对应设备和真实发行版本验证。云端签名成功不会单独证明升级已经执行。

electron-builder 官网当前内容已经包含 v27 / electron-updater 7 的新特性，例如签名更新清单与新的更新钩子。本项目锁定 26.18.0 / 6.8.11，不能把最新文档所有选项直接复制进配置。本页的 NSIS 和 AppImage 更新行为同时以项目锁定版本的安装源码为依据；升级依赖后应重新核查。

官方依据主要来自上文链接。旧的 electron.build/auto-update.html 地址在本次核查时为 404，当前文档入口为 docs/features/auto-update/。平台策略可能更新，后续发行应重新查验官方文档。
