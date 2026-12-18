# GitHub Releases 与云端安装包

本项目使用公开 GitHub Releases 作为默认更新源。仓库身份由 package.json 的 repository 字段派生，构建时写入 release-policy.json，发布配置和客户端读取同一份 owner/repo。默认身份是 morinyan/electron-lab。Fork 后先改 package.json 的 repository、homepage、bugs，再重新构建；不要把私有仓库访问令牌放进客户端。

## v1.2.0 功能发行

**[v1.2.0](https://github.com/morinyan/electron-lab/releases/tag/v1.2.0) 已于 2026-12-18 公开并设为最新稳定版**，将中美企业桌面产品研究纳入客户端：113 个企业分组、278 条产品记录、263 条来源，提供企业与产品表、检索、筛选、比较、原生 CSV / JSON 导出和业务场景跳转。

- 来源为 [66261fd](https://github.com/morinyan/electron-lab/commit/66261fd5162eb5999e2bb27992008f8a1e1da0ac)，稳定标签与 main 历史一致。
- [发布前 CI](https://github.com/morinyan/electron-lab/actions/runs/50246093225) 的四个作业与 [正式发行工作流](https://github.com/morinyan/electron-lab/actions/runs/50246431031) 的十个作业全部成功，五目标安装包、摘要、更新元数据和逐资产来源验签通过。
- [来源签名 83322066](https://github.com/morinyan/electron-lab/attestations/83322066) 覆盖 21 个最终资产；Release 共 22 个附件。本机另行核对完整元数据与八份小资产的实际摘要，摘要清单与发行清单通过官方 CLI 密码学验签。

下载使用 [最新稳定 Release](https://github.com/morinyan/electron-lab/releases/latest)，公开包运行、实际升级和平台范围见 [VERIFICATION](VERIFICATION.md)。后续验证文档不会移动已公开标签或替换已签署附件。

公开 v1.2.0 macOS arm64 ZIP 已独立完成 SHA256、更新元数据 SHA512、官方来源签名、压缩包与解包代码完整性检查；**1.1.0 → 1.2.0** 的真实更新发现和本地数据保留也已通过。测试使用独立工作区，不修改用户日常安装；系统首次运行及 Windows / Linux 实际自动安装仍按平台分别验收。

## v1.1.0 发行历史

[v1.1.0](https://github.com/morinyan/electron-lab/releases/tag/v1.1.0) 于 2026-12-18 公开，当时设为最新稳定版，将技术融合、业务场景地图、十个代表实战和新版中英文 README 纳入同一次功能发行。具体变更见 [CHANGELOG](../CHANGELOG.md)。下列 v1.1.0 与 v1.0.x 信息保留为有日期的历史证据。

- 来源提交：[26b14d9](https://github.com/morinyan/electron-lab/commit/26b14d99205a24212691efc149c37c9ab5296f68)，已进入 main。
- [发布前 CI 50230053647](https://github.com/morinyan/electron-lab/actions/runs/50230053647) 四个作业成功，包括 114 项核心测试与 26 项真实 Electron 回归。
- [正式发行 50230488777](https://github.com/morinyan/electron-lab/actions/runs/50230488777) 十个作业成功，覆盖五目标安装包、聚合、签名、逐资产验签和草稿上传。
- [来源签名 83282817](https://github.com/morinyan/electron-lab/attestations/83282817) 覆盖 21 个最终资产，Release 共 22 个附件。本机独立下载的校验清单、发行清单、说明与四份 YAML 与签名对象摘要一致，前两项使用官方 gh 完成密码学验签。

公开下载、系统首次安装和各平台升级的验证范围分别见 [VERIFICATION](VERIFICATION.md)。

本次公开 macOS arm64 ZIP 已独立摘要和来源验签，解包应用代码完整性与 ASAR 功能验收通过；1.0.1 → 1.1.0 真实更新检查和数据保留也通过。1.0.2 的两次网络请求超时保留为失败记录，Windows / Linux 的实际安装与自动更新仍需对应环境验证。

[PR #1](https://github.com/morinyan/electron-lab/pull/1) 已合并到 main。2026-12-17 核查时，[v1.0.0](https://github.com/morinyan/electron-lab/releases/tag/v1.0.0)、[v1.0.1](https://github.com/morinyan/electron-lab/releases/tag/v1.0.1) 与 [v1.0.2](https://github.com/morinyan/electron-lab/releases/tag/v1.0.2) 均为已公开的稳定 Release，GitHub latest 指向 v1.0.2。v1.0.2 的源码提交为 a0e4beb0fd314dbfef97290f70588dee7b77710a，该提交已进入 main 历史。

| 版本                                                                   | 源码提交                                                                                            | 完整云端构建                                                                               | 免费来源签名                                                                         |
| ---------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------ |
| [v1.0.0](https://github.com/morinyan/electron-lab/releases/tag/v1.0.0) | [bdba658](https://github.com/morinyan/electron-lab/commit/bdba658ddced1ad7102e49069c34877adbcd0499) | [50019039633](https://github.com/morinyan/electron-lab/actions/runs/50019039633)，全部成功 | [GitHub attestation](https://github.com/morinyan/electron-lab/attestations/82754558) |
| [v1.0.1](https://github.com/morinyan/electron-lab/releases/tag/v1.0.1) | [25883c3](https://github.com/morinyan/electron-lab/commit/25883c3ef58be082b57a3ec3bba0c994c9a7b35d) | [50019823627](https://github.com/morinyan/electron-lab/actions/runs/50019823627)，全部成功 | [GitHub attestation](https://github.com/morinyan/electron-lab/attestations/82756560) |
| [v1.0.2](https://github.com/morinyan/electron-lab/releases/tag/v1.0.2) | [a0e4beb](https://github.com/morinyan/electron-lab/commit/a0e4beb0fd314dbfef97290f70588dee7b77710a) | [50032985222](https://github.com/morinyan/electron-lab/actions/runs/50032985222)，全部成功 | [GitHub attestation](https://github.com/morinyan/electron-lab/attestations/82789225) |

三个版本均完成五目标安装包、聚合、sign、verify-signatures 和 draft 作业，随后公开发布。每个 Release 有 22 个附件：9 份安装文件、5 份 blockmap、4 份更新 YAML，以及发行清单、发行说明、SHA256SUMS.txt 和 provenance.sigstore.json。前 21 份资产均受真实 Sigstore 数字签名证明覆盖，bundle 在签名后加入。v1.0.2 对应的 [main CI](https://github.com/morinyan/electron-lab/actions/runs/50032922538) 四个作业全部成功，包含 15 项真实 Electron 端到端测试。

公开 Release 可以直接下载安装文件；草稿不会被默认客户端读取。已经安装 v1.0.1 的使用者可以检查并升级到 v1.0.2。云端构建和签名验证成功不等于已在所有平台完成首次安装或跨版本升级，系统签名边界见 [SIGNING](SIGNING.md)。

历史实测使用 v1.0.0 与 v1.0.1 的 macOS arm64 公开 ZIP：两份文件完成独立摘要与来源验签，并通过 1.0.0 → 1.0.1 真实更新检查和本地数据保留测试。复测方法见 [UPGRADE_TEST](UPGRADE_TEST.md)，实际结果和未验证的平台行为见 [VERIFICATION](VERIFICATION.md)。

v1.0.2 公开后，也已用已验签的 macOS arm64 发行包完成 1.0.1 → 1.0.2 复测：旧版实际发现真实 GitHub 新版，启动新版后笔记、任务、设置、进度、收藏与主题保留，脚本退出码为 0。测试使用独立工作区，验证手动替换兼容性，不代表 Gatekeeper 首次安装或各平台自动安装已经通过。

## 体验升级：1.1.0 → 1.2.0

已经安装 v1.1.0、v1.0.2 或 v1.0.1 的使用者可以从“发布与更新”检查已公开的 v1.2.0，核对目标版本、GitHub 来源与对应架构。下载以 [最新稳定 Release](https://github.com/morinyan/electron-lab/releases/latest) 为准。

- **macOS**：检查发现新版后点击“到 Release 下载更新”，下载并验证同架构 DMG / ZIP，完全退出应用，将新版 `.app` 替换到原来位置，再启动确认 1.2.0 和本地工作区。默认 ad hoc 包使用这个手动升级流程。
- **Windows NSIS**：确认下载，等待校验完成，再确认“安装并重启”；重启后从应用检查实际版本和已保存数据。
- **Linux AppImage**：从真实且可写的旧版 AppImage 启动，确认下载与校验，再确认安装；重启核对版本和数据。DEB 继续使用系统包管理器安装新版。

建议升级前导出工作区备份，并记录笔记、任务、进度、收藏和设置。v1.2.0 继续保留 workspace.json、business.json 与独立 hybrid 数据，企业产品研究资料随包只读加载。历史版本的数据兼容性测试不会自动成为本次升级结果；使用 [升级脚本](UPGRADE_TEST.md) 验证新旧公开应用并记录证据。

## 工作流

### CI

.github/workflows/ci.yml 在 main 提交、Pull Request 和手动操作时运行：

- macOS arm64、Windows x64、Linux x64 分别安装依赖，检查 TypeScript、单元测试、格式、构建和目录包。
- macOS 另运行真实 Electron 端到端测试。诊断文件只在失败时上传为短期 Actions artifact。
- 默认只有 contents:read，checkout 不保留凭据，不向 fork PR 提供发布 secrets；没有 pull_request_target、PR 代码写仓库或自动上传发行资产。

### 安装包与草稿

普通 PR 会从完整 head SHA 运行五目标安装包与只读聚合，上传 verified-release-assets 供下载检查。PR 不需要版本 tag，不读取签名 secrets，不拥有写权限，不创建或刷新 Release。该产物是源码预览，不能当成已公开的稳定发行版。

.github/workflows/package.yml 在 v* tag 推送时运行，也可从 main 的 Actions 页面手动选择一个已经存在、并入 main 的稳定 tag。版本必须完全符合 vX.Y.Z 并与 package.json 以及 package-lock.json 的两个根版本相同。当前仅支持 stable 版本，预发行渠道需要另行设计。

| 平台    | 架构  | GitHub Hosted Runner | 产物          |
| ------- | ----- | -------------------- | ------------- |
| macOS   | arm64 | macos-15             | DMG、ZIP      |
| macOS   | x64   | macos-15-intel       | DMG、ZIP      |
| Windows | x64   | windows-2025         | NSIS EXE      |
| Linux   | x64   | ubuntu-24.04         | AppImage、deb |
| Linux   | arm64 | ubuntu-24.04-arm     | AppImage、deb |

上述五个 runner 已用于 v1.0.0、v1.0.1 和 v1.0.2 的成功安装包构建，使用常规 runner，不要求 larger runner。云端打包不会代替用户设备上的安装与升级验证；runner 生命周期与免费额度仍以仓库当前计划为准。

每个构建作业使用 --publish never，只有五份构建全部成功后，只读聚合作业重新校验 staging SHA256、metadata 中的 SHA512、文件名和版本，生成 SHA256SUMS.txt 与 release-manifest.json，并上传 verified-release-assets。正式标签与从 main 发起的手动发行随后进入独立签名作业，完成 OIDC / Sigstore 来源签名，再由只读作业验证每个资产。只有依赖这些检查的独立草稿作业拥有 contents:write，使用 GitHub 自动提供的 github.token，不需要 PAT；PR 不执行签名和草稿作业。

自动工作流完成后停留在 draft 状态，由维护者检查并公开发布；v1.0.0、v1.0.1 与 v1.0.2 已完成公开步骤。刷新已公开版本会被拒绝，已发布资产不能由重跑流程悄悄替换。GitHub Release 页面正文可补充发布信息，已签名的 RELEASE_NOTES.md 附件保持其原始内容。

## 默认免费签名与验证

公开仓库默认使用 GitHub 官方 actions/attest v4，固定到完整 commit SHA。GitHub 使用工作流的 OIDC 临时身份向 Sigstore 申请短期签名证书，为全部安装包、blockmap、latest*.yml、release-manifest.json、RELEASE_NOTES.md 和 SHA256SUMS.txt 生成带数字签名的构建来源证明。无需新增第三方服务账号、长期私钥、PAT 或平台证书 secrets；GitHub Free 等当前计划的公开仓库支持此能力。

sign 作业只有 contents:read、id-token:write、attestations:write，不 checkout 项目、不安装依赖、不运行 tag 中的应用脚本。它通过 GitHub API 独立确认标签的完整 SHA 与构建源一致，并且该提交已在 main 历史中。普通 PR 只运行只读预览，不获得 OIDC 签名权限。verify-signatures 作业只有 contents:read，必须逐文件通过 gh attestation verify 的仓库、工作流、源 ref、源 SHA 和 GitHub Hosted Runner 条件；失败不会生成草稿 Release。

Release 附件 provenance.sigstore.json 是官方 action 输出的 JSON Sigstore bundle。它在最终资产生成并签署以后单独加入，不能把自己的 hash 写进之前签署的 SHA256SUMS.txt。bundle 本身通过签名验证；SHA256SUMS.txt 也作为独立签名 subject，能验证其覆盖的所有文件。与只核对下载页上的散列相比，这份证明还绑定了仓库和实际签名工作流身份。

下载 v1.2.0 的完整公开 Release 后，在项目目录验证所有资产：

```sh
gh release download v1.2.0 --repo morinyan/electron-lab --dir release-assets
node scripts/verify-release-assets.mjs --directory release-assets --repo morinyan/electron-lab --attestation
```

脚本要求五目标齐全，拒绝不明文件、目录和符号链接，重新计算所有 SHA256 和 metadata 的 SHA512，并对包括 SHA256SUMS.txt 在内的每个资产调用官方 gh 验证。默认采用 manifest 的版本标签和构建源 SHA。只检查一个下载文件也可以：

```sh
gh attestation verify Electron-Lab-1.2.0-win-x64.exe \
  --repo morinyan/electron-lab \
  --bundle provenance.sigstore.json \
  --signer-workflow morinyan/electron-lab/.github/workflows/package.yml \
  --source-ref refs/tags/v1.2.0 --deny-self-hosted-runners
```

由 tag 推送触发的证明绑定 refs/tags/vX.Y.Z 和标签提交，适合正式发布。手动工作流从 main 发起时，GitHub OIDC 身份绑定 refs/heads/main 与该次工作流的 main SHA，检出旧标签不会改变这个身份。验证此类重建时，显式传 --source-ref refs/heads/main --source-digest WORKFLOW_MAIN_SHA；release-manifest.json 的 sourceRef 仍记录实际构建的标签提交。正式发布优先使用标签触发，避免把两种 source 身份混淆。

这份免费签名证明产物来源和完整性。它不会赋予 Apple Developer ID、公证或 Windows Authenticode 身份，也不会消除 Gatekeeper、SmartScreen、组织策略或未签名 macOS 自动更新限制。平台安装条件和可申请的免费 Windows 签名服务见 [FREE_SIGNING.md](FREE_SIGNING.md) 与 [SIGNING.md](SIGNING.md)。

## 更新元数据不会互相覆盖

- Windows x64 使用 latest.yml，指向 NSIS EXE，electron-updater 保留 SHA512 和默认签名校验行为；无证书构建没有 publisherName，不冒充已验证的签名发布者。
- macOS 两份 latest-mac.yml 由聚合脚本合并成一份，包含两架构 ZIP/DMG，ZIP 排在前面。不会让后完成的 x64 或 arm64 构建覆盖另一架构。
- Linux x64 使用 latest-linux.yml，Linux arm64 使用 latest-linux-arm64.yml。各自只引用正确架构的 AppImage；deb 属于手动/包管理器更新。
- 普通下载文件名包含产品、版本、平台与架构，例如 Electron-Lab-1.0.0-mac-arm64.zip，避免 GitHub 空格规范化与跨平台重名。

客户端的更新方式见 docs/SIGNING.md。免证书默认模式下，Windows NSIS 与 Linux AppImage 在对应安装环境使用应用内更新；macOS 查询 GitHub 后打开对应 Release，采用手动替换。ad hoc 签名不是 Developer ID 签名或 Apple 公证，不能据此启用无提示自动安装。

## 维护者发布步骤

1. 修改代码并更新 CHANGELOG.md。
2. 使用 npm version X.Y.Z --no-git-tag-version 更新 package.json 和 lockfile，运行 npm run check、npm run build、npm run test:e2e。新增兼容功能使用 minor，修复使用 patch；不兼容改动需要单独评估 major 与迁移。以下以本次 v1.2.0 为示例；版本公开后不要重建该标签，后续发行改用更高版本。
3. 提交并 review 更改，确认 CI 通过。以下 tag 命令会实际触发云端构建，由维护者决定何时执行：

```sh
git tag -a v1.2.0 -m 'Electron Lab v1.2.0'
git push origin v1.2.0
```

4. 等待 Build release installers 的五份安装包、聚合、sign、verify-signatures 和 draft 作业全部通过。
5. 检查草稿中的平台资产、latest*.yml、release-manifest.json、SHA256SUMS.txt 和 provenance.sigstore.json。下载并验证数字签名、各平台首次安装和从旧版本升级。
6. 确认后公开 Release。客户端只选择公开稳定版本，不读取草稿，不自动降级。草稿检查通过后可使用 gh release edit v1.2.0 --repo morinyan/electron-lab --draft=false --latest。

不要手写虚假的校验值或只上传 latest.yml。先完整上传安装资产、blockmap 和校验信息，再公开版本；草稿流程可以避免用户读到不完整的更新。

## 本地构建与验证

```sh
npm ci
npm run electron:install
npm run hybrid:prepare
npm run check
npm run build
npm run icons
node scripts/release.mjs mac arm64
node scripts/verify-release.mjs --platform mac --arch arm64 --stage release-stage
```

release.mjs 使用 electron-builder 程序接口，发布目标仍然为 never。它从 package.repository 派生 GitHub 配置，并生成当前构建的 release-policy.json；不会创建 tag 或公开 Release。

release-stage 必须是新的空目录，里面只包含验证后的公开安装包、blockmap、metadata 和 staging manifest。打包输出目录可含源诊断信息，因此不直接把整个 release/ 上传给公众。云端合并逻辑可单独使用：

```sh
node scripts/release-collect.mjs --directory release-artifacts --output release-assets
```

该脚本要求五个平台架构齐全，且版本和 repository 与检出的项目一致。脚本测试使用临时目录的真实字节验证，覆盖散列篡改、错误版本、目录越界、Mac 双架构合并和 Linux arm64 metadata。

## 可选 Developer ID 模式

默认无需任何平台开发者证书。已经有 Developer ID 和公证身份的维护者，可以在手动工作流选择 mac-signed，并配置仓库 secrets：

| Secret                      | 用途                                                             |
| --------------------------- | ---------------------------------------------------------------- |
| MAC_CSC_LINK                | Developer ID Application 签名身份的 p12（Base64 或安全下载链接） |
| MAC_CSC_KEY_PASSWORD        | p12 密码                                                         |
| APPLE_ID                    | Apple 公证账号                                                   |
| APPLE_APP_SPECIFIC_PASSWORD | 专用密码                                                         |
| APPLE_TEAM_ID               | Developer Program Team ID                                        |

缺任何凭据会明确失败，不退回到未签名模式。mac-signed 仅表示本次 Mac 构建选择真实签名与公证；Windows/Linux 仍使用默认无证书发行。构建后会检查 codesign --verify --deep --strict、Developer ID Application Authority 和 stapler validate，检查通过后才进入 staging。这个分支未在本次任务中使用真实凭据执行。

签名身份必须长期稳定。已有免证书 macOS 安装应手动替换为签名版作为新的升级基线；不可承诺旧 ad hoc 版直接具备签名自动更新链。其他签名、公证与系统警告的要求见 docs/SIGNING.md。

## 官方依据

核查日期：2026-12-17。

- [GitHub Hosted Runner 镜像与标签](https://github.com/actions/runner-images#available-images)
- [GitHub Actions 的 GITHUB_TOKEN 权限](https://docs.github.com/en/actions/security-for-github-actions/security-guides/automatic-token-authentication)
- [GitHub artifact attestations 适用计划与验证](https://docs.github.com/en/actions/security-for-github-actions/using-artifact-attestations/using-artifact-attestations-to-establish-provenance-for-builds)
- [固定的官方 actions/attest v4 源码](https://github.com/actions/attest/tree/1e69f48acb82d1966a394da916b4c1698aa569d6)
- [GitHub CLI 签名证明验证参数](https://cli.github.com/manual/gh_attestation_verify)
- [GitHub CLI 创建 Release](https://cli.github.com/manual/gh_release_create)
- [GitHub Release 草稿与公开版本](https://docs.github.com/en/repositories/releasing-projects-on-github/managing-releases-in-a-repository)
- [electron-builder GitHub Publish 配置](https://www.electron.build/publish.html#githuboptions)
- [electron-updater 与多平台 metadata](https://www.electron.build/docs/features/auto-update/)
- [当前安装的 electron-builder 26.18.0 updateInfoBuilder 源码](https://github.com/electron-userland/electron-builder/blob/v26.18.0/packages/app-builder-lib/src/publish/updateInfoBuilder.ts)
