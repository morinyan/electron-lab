# 交付验证记录

## v1.2.0 公开发行与来源验证

2026-12-18 15:30:26（Asia/Shanghai），[v1.2.0](https://github.com/morinyan/electron-lab/releases/tag/v1.2.0) 已公开并设为最新稳定版。GitHub releases/latest 实际返回 tag_name=v1.2.0、draft=false、prerelease=false 和 **22 个完整附件**。稳定标签指向 [66261fd5162eb5999e2bb27992008f8a1e1da0ac](https://github.com/morinyan/electron-lab/commit/66261fd5162eb5999e2bb27992008f8a1e1da0ac)，该来源已经进入 main。

- [发布前 CI 50246093225](https://github.com/morinyan/electron-lab/actions/runs/50246093225) 的四个作业全部成功：Windows、macOS、Linux 检查与目录包，以及 27 项真实 Electron 回归。
- [正式发行工作流 50246431031](https://github.com/morinyan/electron-lab/actions/runs/50246431031) 的十个作业全部成功：版本校验、五目标安装包、聚合、签名、逐资产验签和草稿上传。9 份安装文件涵盖 macOS arm64 / x64 DMG 与 ZIP、Windows x64 NSIS、Linux x64 / arm64 AppImage 与 DEB。
- [GitHub attestation 83322066](https://github.com/morinyan/electron-lab/attestations/83322066) 与 [Rekor 透明日志](https://search.sigstore.dev?logIndex=4460413646) 为 21 个最终资产提供来源签名，绑定本仓库、package.yml、refs/tags/v1.2.0、固定来源提交和 GitHub Hosted Runner。所有对象在云端分别通过真实 `gh attestation verify`。
- 本机独立下载 8 份小资产：SHA256SUMS.txt、release-manifest.json、RELEASE_NOTES.md、四份更新 YAML 和 provenance.sigstore.json。22 个 API 资产、五目标清单、21 项签名声明、20 条摘要记录一致；8 份实际文件大小与 SHA256 均与 GitHub 资产摘要一致，四份 YAML 的版本、架构、安装文件与 API 大小正确。
- SHA256SUMS.txt 与 release-manifest.json 还在本机通过真实 `gh attestation verify`，固定仓库、发行工作流、版本标签、完整来源与 Hosted Runner，均退出 0。仅解析 bundle 的元数据核对与这项密码学验证分别记录。

草稿在 API 中使用 GitHub 内部的 untagged URL，本机先严格核对同一仓库、统一内部 token、正式 tag_name 和签名标签，才执行公开发布；公开后再次核对正式 v1.2.0 Release 与全部下载 URL。结果在 .runtime/published/v1.2.0/draft-metadata-verification.json、public-metadata-verification.json 和 release.json。发行说明与摘要、签名、安装附件均保持原始已校验字节；main 后续验证文档不会改动稳定标签或公开资产。

公开 macOS arm64 ZIP 已完整下载，实际大小 **123,263,869 字节**，SHA256 为 `9c42041fd60b022af39305aabd0eb49a2156829f6f5744c306844b1d9a0f069b`，与已验签的 SHA256SUMS.txt 和 GitHub 资产摘要一致。其 SHA512 与文件大小也匹配 latest-mac.yml；ZIP 使用官方 `gh attestation verify` 完成仓库、工作流、标签和完整源码验签，`unzip -tq` 与解包应用的 `codesign --verify --deep --strict` 均退出 0。下载工具只接受正确的 HTTPS 来源与 GitHub CDN，严格检查 Range 206、Content-Range、总长度和摘要，完成后才生成最终 ZIP。

2026-12-18 15:33:36–15:33:50，公开 v1.2.0 的独立解包应用实际完成 `npm run test:package -- --app ... --output .runtime/published/v1.2.0/public-package-acceptance.json`，退出 0：真实版本为 1.2.0、app.isPackaged=true、代码加载自公开包内 ASAR。企业目录 **113 / 278 / 263 / 41**、随包完整文档、Slack 历史技术范围、产品比较和即时通信场景导航全部通过；业务目录 42 / 130 / 466 / 10、矩阵 5 / 8、报价与编辑历史、书签跨重启、诊断、一次审批执行、笔记、SQLite、C++ 独立 PID、主 / 渲染端 WASM、真实更新配置和 Fuses 也全部通过。自有应用退出并删除临时 profile，截图保存在 .runtime/published/v1.2.0/screenshots/。

2026-12-18 15:33:39–15:33:42，在 macOS arm64 使用两份已验签的公开应用完成 **1.1.0 → 1.2.0** 真实复测：`npm run test:upgrade` 退出 0，upgrade.json 的 ok=true。旧版真实 `update.check` 返回 available / github / stable / manual，目标为 1.2.0，Release 与 arm64 ZIP 地址正确；关闭旧版后用同一独立 userData 启动新版，版本、PID、ASAR 和架构核对一致，全部旧笔记、任务、设置、学习进度、收藏与深色主题保留。两个自有进程正常退出，临时 profile 删除成功，JSON、前后工作区和截图保存在 .runtime/published/upgrade-1.1.0-to-1.2.0/。

以上升级通过分别启动两份独立解包应用验证手动替换兼容性，没有修改日常安装、/Applications 或系统安全策略。它不单独证明浏览器 quarantine 下的 Gatekeeper 首次运行、macOS 自动安装、钥匙串 / Cookie 身份，也不能替代 Windows / Linux 设备上的实际首次安装与自动升级验证。

## 2026-12-18：v1.2.0 发行准备

v1.2.0 将中美企业桌面产品研究纳入安装包，包含 113 个企业分组、278 条产品、263 条来源，以及检索、比较、导出和业务场景导航。package.json、package-lock.json 顶层与根包版本均为 1.2.0，稳定 v1.2.0 标签参数校验通过；中英文 README、变更记录、发行与升级指南同步更新。

| 检查                   | 实际结果                                                                                                                                                                                                                         |
| ---------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 核心与构建             | `npm run check` 的 122 项 Node 测试全部通过，无跳过；`npm run build` 通过 main / preload / renderer 和引用资源校验                                                                                                               |
| 桌面回归               | `npm run test:e2e` 的 27 项全部通过，包含实际企业产品库筛选、比较、CSV / JSON 落盘与场景联动                                                                                                                                     |
| 发行脚本               | 17 项发行与资产检查测试通过，发行说明包含当前版本变更及版本化企业产品研究链接；格式与差异检查通过                                                                                                                                |
| macOS arm64 应用目录包 | 实际启动的版本为 1.2.0，app.isPackaged=true，加载 app.asar；企业目录 113 / 278 / 263 / 41、随包研究文档、Slack 历史技术范围、产品比较与即时通信场景导航均通过                                                                    |
| 原有包内功能           | 业务目录 42 / 130 / 466 / 10、矩阵 5 / 8 边界、报价与编辑历史、书签、诊断终端、审批后一次执行工作流，以及笔记、SQLite、C++ 独立进程、主 / 渲染端 WASM、更新配置和安全 Fuses 继续通过；workspace.json 和 business.json 跨重启保留 |

本机默认目录构建曾停在重复下载 Electron，取消该自有构建进程后，使用已安装并校验的 Electron 45.8.1 运行时执行 `npx electron-builder --dir --config.electronDist=node_modules/electron/dist` 成功；没有修改云端构建或系统安全策略。包验收通过 `npm run test:package -- --output .runtime/release-1.2.0/local-package-acceptance.json` 执行，自有应用退出、临时用户目录清理成功，截图保存在同目录 screenshots/。

以上为发行前源码与本机应用目录包验证。云端五目标安装包、来源签名、公开 Release 和 1.1.0 → 1.2.0 的实际升级结果在完成后另行记录；历史 v1.1.0 结果不代替本版验证。

## 2026-12-18：中美企业桌面产品研究

当前 main 源码新增企业产品库与完整研究表，包括 **113 个企业分组、278 条桌面产品记录、263 条来源**；中国 46 个分组 / 125 条产品，美国 67 个分组 / 153 条产品。产品记录分为 238 条独立桌面应用和 40 条套件组件。41 款产品有至少一项技术资料声明，237 款保留未确认；258 条来源已读取、4 条为检索线索、1 条待读取核实。研究日期、技术范围、来源读取与产品状态分别保留。

| 检查               | 实际结果                                                                                                                                                                       |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 类型与核心测试     | `npm run check` 通过，122 项 Node 测试全部通过，无跳过；新增 8 项研究数据测试，覆盖实体与场景关系、技术证据、完整静态表、关键词过滤、CSV 多语言和公式前缀、JSON 关联与来源主机 |
| 生产构建           | `npm run build` 通过，main、隔离 preload、renderer 和引用资源均通过构建校验                                                                                                    |
| 完整桌面回归       | `npm run test:e2e` 的 27 项全部通过，包含业务、窗口、文件、更新、安全与技术融合的既有回归，以及新增企业产品库的实际交互                                                        |
| 企业产品库操作     | 真实窗口完成美国 / Slack 筛选、Salesforce 主体归属、技术证据详情、产品比较、筛选 CSV 与完整 JSON 的原生保存和实际读取，以及企业表导航和产品到即时通信场景的过滤跳转            |
| 导出容量与来源范围 | 完整 JSON 为 527,428 UTF-8 字节，IPC 序列化为 582,936 字节，满足现有参数与文件导出限制；654 个企业、产品和资料 URL 全部通过现有 HTTPS 来源校验                                 |
| 界面问题回归       | 长产品详情改为弹窗内滚动，关闭按钮保持可见；技术关键词排除未确认声明的通用说明，微信不会因“不推断 Electron / Qt”而被错误检索为相关技术产品                                     |

企业产品库截图保存在 [docs/assets/desktop-products.png](assets/desktop-products.png)。完整企业表、两国产品表、来源索引与研究方法见 [DESKTOP_PRODUCTS](DESKTOP_PRODUCTS.md)；`npm run docs:products` 从同一研究数据重建文档快照。

浏览器预览使用本机已安装 Chrome 和独立临时 profile 验证通过：统计与桌面一致，Electron 关键词检索得到 17 条，微信、钉钉和 WPS 不会因未确认说明误匹配；Slack 详情保留 2016 / 2020 历史范围。产品官网与技术资料分别打开正确的新标签页，`window.opener` 为空且无 Referer；检查使用隔离的 HTTPS 响应，只验证导航，没有把响应计为研究资料读取。1440 × 1000 与 1100 × 740 窗口均无文档水平溢出，弹窗关闭按钮可见，详情在内部滚动；网页 CSV 导出明确显示需要运行 Electron。页面与 console 错误均为零，自有浏览器正常关闭；结果与截图保存在忽略目录 .runtime/product-preview-smoke/。

仓库格式检查与 `git diff --check` 通过；本轮更新文档中的 278 个本地链接全部有效。

这些结果属于企业产品库提交 7811cb5 的源码与研究资料集成验证。当时公开 v1.1.0 安装包未包含该功能，没有创建新标签或替换已签署发行资产；后续 v1.2.0 的发行结果另行记录。没有逐个下载安装所研究的 278 条产品，也没有把来源读取成功当作产品安装或完整技术栈确认。

## v1.1.0 公开发行与来源验证

2026-12-18，[v1.1.0](https://github.com/morinyan/electron-lab/releases/tag/v1.1.0) 已公开并设为最新稳定版。GitHub releases/latest 实际返回 tag_name=v1.1.0、draft=false、prerelease=false 与 22 个完整附件。来源提交为 [26b14d99205a24212691efc149c37c9ab5296f68](https://github.com/morinyan/electron-lab/commit/26b14d99205a24212691efc149c37c9ab5296f68)，稳定标签和 main 历史一致。

- [发布前 CI 50230053647](https://github.com/morinyan/electron-lab/actions/runs/50230053647) 四个作业全部成功：Windows、macOS、Linux 检查和目录包，以及 26 项真实 Electron 回归。
- [发行工作流 50230488777](https://github.com/morinyan/electron-lab/actions/runs/50230488777) 十个作业全部成功：macOS arm64 / x64、Windows x64、Linux x64 / arm64 安装包，聚合、来源签名、逐资产官方验签和草稿上传。
- [GitHub attestation 83282817](https://github.com/morinyan/electron-lab/attestations/83282817) 和 [Rekor 透明日志](https://search.sigstore.dev?logIndex=4458670499) 绑定 21 个最终资产及同一来源；bundle 加入后 Release 总计 22 个附件。
- 本机独立下载 SHA256SUMS.txt、release-manifest.json、RELEASE_NOTES.md、四份更新 YAML 与 provenance.sigstore.json。五个目标、20 条校验记录、21 个签名对象与公开资产集合一致；七个小文件的实际 SHA256 均与签名对象相同。
- SHA256SUMS.txt 和 release-manifest.json 通过真实 gh attestation verify，固定仓库、package.yml、refs/tags/v1.1.0、完整来源提交与 GitHub Hosted Runner。初次 sandbox 验签未能初始化 Sigstore 信任根，允许 CLI 正常初始化后两份文件都退出 0；没有跳过来源或摘要验证。

发行说明从当前 CHANGELOG 生成，包含本版技术、业务和文档变化、版本化源码与文档链接，以及九份安装文件的下载表。公开资产与稳定标签保持原样，main 的后续文档记录不会替换已签署附件。

2026-12-18 13:28（Asia/Shanghai），使用已验证的公开 v1.0.1 macOS arm64 应用在独立临时 profile 实际检查新版，脚本退出 0：currentVersion=1.0.1、version=1.1.0、mode=real、source=github、status=available、installMode=manual；Release 地址与 arm64 ZIP 正确，canDownload / canInstall=false，界面显示“发现新版本”和“到 Release 下载更新”。自有进程正常退出，临时 profile 已删除，证据在 .runtime/published/v1.0.1-found-v1.1.0.json / .png。这项检查没有修改用户日常安装，也不单独证明新版安装已完成。

公开 v1.1.0 macOS arm64 ZIP 已完整下载，大小为 122563680 字节，实际 SHA256 为 d16001b8a4f397ee30a12e498d771217cbd285de178870cc999ab933fc038001，与已验签的 SHA256SUMS.txt 和 GitHub 资产摘要一致。ZIP 通过真实 gh attestation verify 与 unzip -tq，独立解包的应用通过 codesign --verify --deep --strict。常规单文件下载曾超时，未完成文件已保留为 .incomplete-gh；分段下载严格验证 206 / Content-Range、总长和摘要，完整文件才用于验收。

2026-12-18 13:32，已验签的公开 v1.1.0 应用从项目外实际启动，完整公开包验收退出 0：版本、ASAR、42 / 130 / 466 / 10 目录统计、三表和矩阵 5 / 8 边界、报价重算与保存、编辑历史、书签、诊断终端和审批工作流全部通过；原有笔记、SQLite、C++ 独立 Utility 进程、主 / 渲染进程 WASM、安全 Fuses 和真实更新配置继续通过。business.json 和 workspace.json 跨重启保留，自有进程退出并删除临时 profile。结果在 .runtime/published/v1.1.0/public-package-verification.json，截图为 .runtime/screenshots/public-1.1.0-*.png。

2026-12-18 13:33:38–13:33:41，在 macOS arm64 完成两份已验签的公开应用 **1.0.1 → 1.1.0** 真实复测，npm run test:upgrade 退出 0、upgrade.json 的 ok=true：

- 实际运行版本依次为 1.0.1 和 1.1.0，自有 PID、ASAR 来源、架构和同一独立 userData 均核对一致。
- 旧版真实 GitHub 更新检查发现 1.1.0，报告 available / manual，匹配 Release 与 arm64 ZIP。
- 关闭旧版后启动新版，全部旧笔记、任务、设置、完成课程与收藏保留，深色主题实际恢复。
- 两个自有进程正常退出，临时 profile 已删除；JSON、前后工作区及截图保存在 .runtime/published/upgrade-1.0.1-to-1.1.0/。

本次默认的 1.0.2 → 1.1.0 复测曾两次在旧版 GitHub 请求中超时并报告 This operation was aborted，脚本返回失败，未进入新版启动阶段。首次和重试证据保留在 .runtime/published/upgrade-1.0.2-to-1.1.0/ 及对应 -retry/ 目录；不把网络失败计为升级通过，也不能据此判断本地数据不兼容。v1.0.1 的上述真实升级已通过。

跨版本脚本从两份独立解包应用目录启动，验证手动替换兼容性，没有修改用户日常安装或 /Applications，也没有验证浏览器 quarantine 下的 Gatekeeper 首次运行、macOS 自动安装、钥匙串 / Cookie 身份或 Windows / Linux 实际安装升级。源码、CI 构建、公开包运行与系统安装的结论分别保留。

## 2026-12-18：v1.1.0 文档与发行准备

本次版本把 70 项 Electron 课程、15 条技术融合路线、42 个业务场景和十个实战纳入同一发行。中英文 README 按安装、学习、开发、打包、更新与贡献重整；专题导航、桥接代码和升级示例同步更新。正式云端构建与公开资产的证据在完成后单独记录。

| 检查                  | 实际结果                                                                                                        |
| --------------------- | --------------------------------------------------------------------------------------------------------------- |
| 版本一致性            | package.json、package-lock.json 两个根版本均为 1.1.0；稳定 v1.1.0 标签校验通过，UI 和浏览器预览统一读取真实版本 |
| 原生与 WASM           | 从 WAT 编译 153 字节 WebAssembly，C++ Node-API 按 macOS arm64 和 Electron 45.8.1 官方头文件编译成功             |
| TypeScript 与核心测试 | npm run check 通过，114 项测试全部通过，无跳过；包含当前 CHANGELOG 发行说明与摘要覆盖                           |
| 生产构建              | npm run build 通过，main / sandboxed preload / renderer 及引用资源校验通过                                      |
| 真实 Electron         | npm run test:e2e 的 26 项全部通过，包含十个业务实验的代表 UI、持久化与既有桌面安全回归                          |
| 界面与截图            | npm run test:ui 通过，无页面错误和水平溢出；概览、课程、业务地图及报价截图更新为 v1.1.0 实际窗口                |

macOS arm64 目录包已从项目外实际启动，app.isPackaged=true、version=1.1.0，main / preload / renderer 从 ASAR 加载。test:package 验证三表、矩阵 5 / 8 场景边界、报价、编辑历史、书签、终端与审批工作流，business.json 跨重启保持；原有笔记、SQLite、C++ Utility、主进程与 Chromium WASM、GitHub 更新配置和安全 Fuses 均通过。

测试使用独立临时 profile，不修改用户已有安装或日常数据。升级脚本的默认示例为 1.0.2 → 1.1.0，需要实际公开安装包才可执行；不能将本机源码测试当作公开版本升级证据。

## 2026-12-18：业务场景地图与代表实战

当前源码增加 42 个场景、130 项去重功能、466 条关系、34 个官方资料来源和十个代表实验；公开 v1.0.2 的安装资产尚未包含这批源码。功能按 30 项已有能力、22 项代表实验、16 项条件接入和 62 项指南分别标明范围，主进程动作总数为 143，其中业务动作 19 个。

| 检查               | 实际结果                                                                                                                      |
| ------------------ | ----------------------------------------------------------------------------------------------------------------------------- |
| 类型与核心测试     | npm run check 通过，113 项 Node 测试全部通过，无跳过；覆盖目录完整性、引擎、真实磁盘持久化、ICS、消息回执、审批与既有系统功能 |
| 生产构建与格式     | npm run build、format:check 通过，校验 main / preload / renderer 及引用资源                                                   |
| Electron 回归      | 原有与新增后端 22 项通过，新增业务 UI 4 项通过，共 26 项；最终矩阵导出和技术详情跳转进一步复测通过                            |
| 业务地图           | 三表搜索、过滤、查看关系与并排矩阵；单独比较 IM 时只显示实际关联功能；矩阵 CSV 与完整 JSON 文件实际写入并核对                 |
| 报价与编辑器       | 通过 UI 修改 B2 / C2，D2 / F2 / F5 真实重算；保存报价、查找替换、撤销重做、版本恢复、关闭和重新启动后数据保持                 |
| 图片画板           | 实际 Pointer 绘制、撤销重做、取消与 PNG 导出；重新解码图像校验尺寸和非空白像素                                                |
| 影音与游戏         | 两秒 PCM WAV 实际解码、播放进度和暂停；通过可见卡片学习并完成六对配对，键盘操作和重开通过                                     |
| 本机通信           | Alice / Bob 实际界面加入、发送、送达和已读；后端验证离线重放、去重、接收者权限与未加入窗口不泄露正文                          |
| 日历与终端         | 真实 ICS 文件核对稳定 UID、UTC 时间、转义、CRLF 与 UTF-8 折行；受限诊断执行与任意命令拒绝通过                                 |
| 审批工作流         | 未批准时不新增笔记；明确批准后执行固定三步并创建真实笔记；拥有者、有效期、一次执行与取消分支通过                              |
| macOS arm64 目录包 | 包从项目外启动，加载真正 ASAR；三表、矩阵 5 / 8 场景边界、报价、编辑历史、书签、终端和审批执行通过，business.json 跨重启一致  |
| 既有功能           | 包内 Utility 进程、SQLite 搜索、C++ 与 WASM、原有笔记重启保留、安全 Fuses 和真实 GitHub 更新配置继续通过                      |

所有桌面测试使用独立临时 profile，结束后关闭自有进程并清理测试数据。自动化只替换系统对话框答案，实际 IPC、文件、窗口、图像与播放仍执行。包内验收使用启动参数临时开放本机 Chromium CDP；日常应用不默认开放调试端口。目录包复用同版本本机 Electron 发行目录，原生目标摘要验证和安全 Fuses 保持生效。

测试中发现并修复两个验收脚本的收尾/等待问题：关闭聊天窗口时不能期待已销毁 renderer 返回 IPC；异步保存须在 Node 侧等待真实响应，不能依靠把 Promise 当真值的同步浏览器谓词。没有降低业务修订、消息或磁盘断言。

这些结果覆盖 macOS arm64 的当前源码与目录包。系统通知展示、真正日历应用导入、远程网页在线加载和 Windows / Linux 本次改动的安装运行仍应分别验证。完整远程 IM / 会议、通用 PTY、专业剪辑、模型自主 Agent 等在目录中提供功能和接入流程，不被标记为已经完整实现。

复测：npm run check、npm run build、npm run test:e2e；macOS 打包后运行 npm run test:package。项目截图位于 [业务地图](assets/business-map.png) 和 [报价实验](assets/business-labs.png)，包内截图位于 .runtime/screenshots/packaged-business-map.png 和 packaged-business-sheet.png。教学与打包检查范围见 [业务场景指南](BUSINESS_SCENARIOS.md)、[业务后端教学](business/BACKEND_LABS.md) 和 [打包验收](business/PACKAGE_ACCEPTANCE.md)。

## 2026-12-18：技术融合教学

当前源码增加 15 条技术路线和 7 组实际或条件实验。公开 v1.0.2 是此前发行版，安装包尚未包含这批源码改动；不能将下列本机验证描述为已经发布新版。

| 检查                  | 实际结果                                                                                                                                 |
| --------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| TypeScript 与核心测试 | typecheck 通过；76 项 Node 测试通过，包含真正的 C++ 插件、WASM、SQLite / Python 脚本与原生打包目标校验                                   |
| Electron 桌面回归     | 18 项通过；新增 SQLite 索引重启保留、C++ 独立进程、Chromium WASM 及条件运行时测试                                                        |
| C++ 构建              | node-gyp 使用 Electron 45.8.1 官方头文件与校验信息，产出真实 macOS ARM64 Node-API 8 模块                                                 |
| SQLite                | 实际 Electron Utility 进程探测 FTS5 / 中文，索引笔记，英文全文检索和短中文 LIKE、字面查询、删除重建和重启保留均通过                      |
| C++                   | 产品 UI 调用真正 .node 模块，Utility PID 与主进程不同，sum=15 / mean=3 / variance=2 与 JS 基准一致                                       |
| WebAssembly           | 153 字节模块可从 WAT 重编译复现；主进程与 Chromium 渲染端均验证 sum / mean，10 万项线性内存增长通过                                      |
| GPU                   | 产品 UI 真正 WebGL2 shader 回读 [2,5,10,17]，与预期一致；本机 ANGLE Metal Apple M5，WebGPU requestAdapter 成功，不创建 device 或执行模型 |
| Python                | 本机 3.15.2，固定 -I / -S / UTF-8 JSON 输入输出；英文词频、中文单字、输入看似代码仍作为数据处理通过                                      |
| FFmpeg / ffprobe      | 本机 8.1.2，真实生成 2 秒 / 22050 Hz / 单声道 PCM WAV，ffprobe 核对与实际文件字节通过                                                    |
| Ollama                | API 集成已实现；本机未运行模型服务，明确反馈条件；没有下载模型或完成推理实测                                                             |
| macOS 目录包          | 真正 ASAR 包从项目外启动；resources/hybrid 中的插件、SQLite、WASM 能运行，Chromium WASM 和重启笔记保留通过                               |

本机目录包使用本机已安装的同版本 Electron 运行时构建；首次默认打包曾停在运行时网络连接，改用 electron-builder 的 electronDist 本地发行路径后完成。没有改变正式发布工作流或关闭摘要/签名验证。RunAsNode 与主进程 Inspector 继续关闭，OnlyLoadAppFromAsar 保持开启。

原生目标校验钩子已在本机目录包构建中实际执行，通过平台、架构、Electron 版本、源码和二进制 SHA256 检查；不同架构、跨系统、摘要变化、缺失文件与错误构建记录的 7 项测试通过。钩子拒绝把当前主机插件复制进不匹配的安装目标。

测试在独立临时 profile 中进行，不修改日常应用数据。GPU 计时包括提交或回读，不能据此宣称真实硬件纯执行性能，也不能宣称原生 / WASM 比 JavaScript 快。Windows / Linux 的新原生插件打包和系统运行尚未实测；CI 已配置每个目标先构建该平台插件。Rust、Go、.NET、Swift、ONNX、账号同步、设备通信与插件体系仅提供参考教学，没有声称完成实际接入。

复测：npm run hybrid:prepare、npm run check、npm run build、npm run test:e2e。macOS 可在目录包构建后运行 npm run test:package。产品 UI 和本机包截图保存在 .runtime/hybrid-compute-ui.png 与 .runtime/hybrid-packaged.png。教学步骤见 [HYBRID_TECHNOLOGIES](HYBRID_TECHNOLOGIES.md)。

验证日期：2026-12-17。实际运行平台：macOS arm64。Electron 45.8.1，Chromium 156.0.8078.157，Electron 内置 Node.js 24.24.0。

| 检查                  | 实际结果                                                                         |
| --------------------- | -------------------------------------------------------------------------------- |
| TypeScript 与源码格式 | npm run typecheck、format:check 通过                                             |
| 核心测试              | 56 项通过；覆盖安全、数据、Worker、更新策略、发布资产和来源验签权限              |
| Electron E2E          | 15 项通过；从 lab://app 加载真正的桌面应用                                       |
| 笔记多窗口            | 不同文档并发按 ID 合并；真实 650ms 自动保存；删除后的迟到更新拒绝                |
| 原生菜单              | 菜单新建唯一笔记，主窗选中新文档，独立笔记窗保留原文档                           |
| 真实崩溃恢复          | 专用窗口的 PID 与主窗不同；终止、收集、主窗继续响应与新 PID 恢复通过             |
| 界面工作台            | 搜索课程、源码视图、笔记预览、任务完成、命令搜索和更新模拟通过，无页面异常       |
| 开发模式              | npm run dev 实际页面渲染与 React refresh 初始化通过；生产 CSP 保持严格           |
| macOS 目录包          | 从项目目录外启动，isPackaged 为 true；ASAR、Utility 进程、重启后笔记通过         |
| 安全 Fuses            | RunAsNode / 主进程 Inspector 关闭，OnlyLoadAppFromAsar 开启；ad hoc 签名验证通过 |
| DMG / ZIP             | hdiutil verify 与 unzip -tq 通过；SHA256SUMS.txt 已生成                          |
| 本机更新服务          | GET / HEAD / Range / 路径越界 / 符号链接等 10 项 HTTP 检查通过                   |
| 教学内容              | 70 课，113 个允许动作；增加 GitHub Releases 入口与对应发布课程                   |

自动化测试会替换原生文件选择和确认对话框，实际文件操作、IPC、窗口、进程与崩溃仍然真实运行。剪贴板测试恢复原始内容。打包版测试仅通过启动参数临时开放本机 Chromium CDP；日常应用不默认开放调试端口。

这些结果验证了本机教学客户端，以及下文记录的公开发行包来源签名和 macOS 手动替换兼容性。Windows / Linux 的实际安装、自动升级、硬件访问、商店能力、Developer ID 签名和公证仍未在本机完成验证。对应入口、代码与实践条件见能力矩阵和发布指南。两个窗口同时编辑同一笔记仍采用最后提交覆盖；后端提供 expectedUpdatedAt 冲突检查，前端未实现实时协同编辑。

复测命令：

```sh
npm run check
npm run build
npm run test:e2e
npm run test:ui
npm run pack
npm run test:package
```

生成的教学应用位于 release/mac-arm64/Electron Lab.app。DMG、ZIP 和校验文件在 release/。教学包的 ad hoc 签名供本机启动使用，默认 GitHub 发行支持免发行证书包，仍可能显示系统安全提示；macOS 可信自动安装需要受支持的签名基线与公证。

## 公开发行与免费来源签名

[PR #1](https://github.com/morinyan/electron-lab/pull/1) 已合并到 main，v1.0.0 与 v1.0.1 均已公开。匿名请求 GitHub releases/latest 实际返回 v1.0.1、draft=false、prerelease=false 和 22 个完整附件。

| 版本                                                                   | 来源提交                                 | 完整发行工作流                                                                             | 签名证明                                                                   |
| ---------------------------------------------------------------------- | ---------------------------------------- | ------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------- |
| [v1.0.0](https://github.com/morinyan/electron-lab/releases/tag/v1.0.0) | bdba658ddced1ad7102e49069c34877adbcd0499 | [50019039633](https://github.com/morinyan/electron-lab/actions/runs/50019039633)，全部成功 | [82754558](https://github.com/morinyan/electron-lab/attestations/82754558) |
| [v1.0.1](https://github.com/morinyan/electron-lab/releases/tag/v1.0.1) | 25883c3ef58be082b57a3ec3bba0c994c9a7b35d | [50019823627](https://github.com/morinyan/electron-lab/actions/runs/50019823627)，全部成功 | [82756560](https://github.com/morinyan/electron-lab/attestations/82756560) |

两次工作流都完成 macOS arm64/x64、Windows x64、Linux x64/arm64 的真实安装包构建，重新验证 SHA256 与元数据 SHA512，并用 GitHub OIDC / Sigstore 为 21 个最终发行资产签名。逐资产官方验签通过后创建草稿，再公开发行；每个版本另附 provenance.sigstore.json，共 22 个附件。

本机独立下载两个版本的 SHA256SUMS.txt 和 release-manifest.json，分别通过官方 gh attestation verify。随后从公开 Release 下载两份 macOS arm64 ZIP，重新计算摘要并通过实际密码学验签，固定了 morinyan/electron-lab、package.yml、各自 refs/tags/vX.Y.Z、完整来源提交和 GitHub Hosted Runner。两份解包应用的 codesign --verify --deep --strict 也通过，签名类型为 ad hoc。

| macOS arm64 ZIP                  | 实际 SHA256                                                      |
| -------------------------------- | ---------------------------------------------------------------- |
| Electron-Lab-1.0.0-mac-arm64.zip | 82b2d3de4f0a3e3602e8d2ebc1f67e9be8061fdae2494b4211848fc43a3531a4 |
| Electron-Lab-1.0.1-mac-arm64.zip | 50f79407c5960a22c2603b9f29ec92ece33e98622b051e69a7baae25e6b4035d |

这是已执行的免费来源签名，不是 Apple Developer ID、公证或 Windows Authenticode。SignPath Foundation 尚未申请获准。完整验证命令见 [FREE_SIGNING](FREE_SIGNING.md)。

## 真实发行包的跨版本验证

2026-12-17 17:45–17:46（Asia/Shanghai），在 macOS arm64 执行 npm run test:upgrade，使用两份已验证的公开发行应用和同一独立临时 userData。脚本退出码为 0，upgrade.json 的 ok 为 true。

- 实际运行版本依次为 1.0.0 和 1.0.1；核对了自有进程 PID、isPackaged、ASAR 路径和隔离工作区。
- 1.0.0 的 update.check 实际报告 mode=real、source=github、status=available、version=1.0.1、installMode=manual，并返回正确公开 Release 地址和 arm64 ZIP；应用界面显示“发现新版本”。
- 关闭旧版后启动新版，所有旧有笔记、任务、设置、完成课程和收藏均保留；深色主题实际恢复。
- 两个自有应用进程正常退出，独立临时 profile 已清理；完整 JSON、前后工作区快照和两张截图保留在 .runtime/published/upgrade/。日常工作区和已有应用进程不参与验证。

这是两份真实发行应用使用相同工作区的手动替换兼容性测试。脚本从各自解包目录启动，没有把应用复制进 /Applications，没有执行 macOS 自动安装。CLI 下载也不证明浏览器 quarantine 下的 Gatekeeper 首次安装通过；safeStorage、钥匙串、Cookie 身份和 Windows / Linux 实际安装升级未包含在本次结果中。

复测步骤与各平台人工验收见 [安装与跨版本升级验证](UPGRADE_TEST.md)。已公开版本的标签与安装资产保持原样，后续复测脚本和文档改动进入 main；再次发布应采用更高版本。

## v1.0.2 发行验证

2026-12-17，[v1.0.2](https://github.com/morinyan/electron-lab/releases/tag/v1.0.2) 已公开并设为最新稳定版。来源提交 a0e4beb0fd314dbfef97290f70588dee7b77710a 已进入 main；匿名 GitHub releases/latest 实际返回 v1.0.2、draft=false、prerelease=false 和 22 个完整附件。

- [main CI 50032922538](https://github.com/morinyan/electron-lab/actions/runs/50032922538) 四个作业全部 success：Linux、Windows、macOS 的检查和目录包，以及 15 项真实 Electron E2E。
- [正式发行 50032985222](https://github.com/morinyan/electron-lab/actions/runs/50032985222) 全部 10 个作业 success：五目标安装包构建、资产聚合、来源签名、逐文件验证和 Release 草稿上传。随后完成公开发布。
- 本机 56 项测试、TypeScript、格式、生产构建和真实界面互动检查通过；新增更新流程卡分别说明真实手动更新、确认后安装及教学模拟。模拟截图明确显示“下载与校验完成”仍未安装。
- CI 新安装脚本在所有五目标实际成功；macOS ARM64 第 1 次尝试用 2.1 秒完成 Electron 45.8.1 版本和可执行文件验证。main CI 的 macOS check / desktop 安装分别首次成功用 2.4 / 2.6 秒，没有超时。
- [GitHub attestation 82789225](https://github.com/morinyan/electron-lab/attestations/82789225) 覆盖 21 个最终资产；[Rekor 透明记录](https://search.sigstore.dev?logIndex=4447869127) 绑定同一来源。
- 本机独立下载 SHA256SUMS.txt、release-manifest.json、provenance.sigstore.json，前两文件均通过实际官方 gh attestation verify，固定仓库、package.yml、refs/tags/v1.0.2、完整来源提交、GitHub OIDC issuer 和 Hosted Runner。21 个签名 subject、20 条校验记录、五目标 manifest 一致。

这些结果验证公开发行、下载来源和更新实现；macOS ad hoc、Windows 未做 Authenticode 的系统安装限制保持不变。复测脚本默认版本已改为 1.0.1 → 1.0.2，操作和验证范围见 [UPGRADE_TEST](UPGRADE_TEST.md)。

本机已使用验签通过的公开 v1.0.1 macOS ARM64 应用，在独立临时工作区执行真实 update.check：报告 currentVersion=1.0.1、version=1.0.2、mode=real、source=github、status=available、installMode=manual。Release 地址与匹配的 ARM64 ZIP 均正确，canDownload=false / canInstall=false，界面实际显示“发现新版本”和“到 Release 下载更新”。测试进程退出且临时 profile 已删除，截图与 JSON 留在 .runtime/published/v1.0.1-found-v1.0.2.*；未修改使用者日常安装或数据。

随后下载公开 v1.0.2 macOS ARM64 ZIP，实际 SHA256 为 0562f97613d5c6a9d7195d9912c9c51155881df4cad9f0599ac1eb48e5807a3b，与已签名校验清单相同；ZIP 本身通过官方 gh attestation verify，解包应用通过 codesign --verify --deep --strict。使用该应用和已验证的 v1.0.1 执行 npm run test:upgrade，退出码为 0，upgrade.json 的 ok=true：

- 真实应用版本依次为 1.0.1 和 1.0.2，PID、ASAR 来源和隔离 userData 均核对一致。
- 1.0.1 报告真实 GitHub 新版本 1.0.2 和 manual 更新方式。
- 1.0.2 读回所有旧笔记、任务、设置、完成课程和收藏，深色主题实际恢复。
- 两个自有进程已退出，临时 profile 已清理；JSON、前后工作区快照和截图保留在 .runtime/published/upgrade-1.0.1-to-1.0.2/。

该复测从两份解包应用的各自目录启动，验证手动替换的数据兼容性；没有修改用户的日常安装和工作区，也没有测试浏览器 quarantine 下的 Gatekeeper 首次安装、macOS 自动安装、钥匙串 / Cookie 身份或 Windows / Linux 的实际升级。
