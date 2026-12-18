# 免费签名与发行证明

核查日期：2026-12-17。本项目采用公开 GitHub 仓库与 GitHub Actions OIDC 生成免费的 Sigstore 构建证明；不需要新增签名服务账号、上传长期私钥或购买证书。macOS 默认使用 ad hoc 临时签名，Windows 默认发布未签名 NSIS，Linux 发布 AppImage / DEB。

**构建证明可以认证安装文件来自指定仓库和工作流，但不会让操作系统把发布者视为 Apple Developer ID 或 Windows Authenticode 可信发布者。** GitHub 下载、应用更新和操作系统放行是不同步骤，完整安装限制见 [SIGNING](SIGNING.md)。

## 当前版本与公开发行证据

[v1.1.0](https://github.com/morinyan/electron-lab/releases/tag/v1.1.0) 已于 2026-12-18 公开，继续使用相同的免费构建来源证明与默认平台安装方式。[正式发行工作流](https://github.com/morinyan/electron-lab/actions/runs/50230488777) 十个作业全部成功，[来源签名 83282817](https://github.com/morinyan/electron-lab/attestations/83282817) 覆盖 21 个资产，另附 bundle 共 22 个附件。

本机独立下载了该版校验清单、发行清单、说明、四份更新 YAML 和 provenance.sigstore.json，核对五目标与所有签名对象集合；SHA256SUMS.txt 和 release-manifest.json 均通过真实官方 gh attestation verify，固定 package.yml、refs/tags/v1.1.0、完整来源提交 26b14d99205a24212691efc149c37c9ab5296f68 及 GitHub Hosted Runner。查看 [最新稳定 Release](https://github.com/morinyan/electron-lab/releases/latest) 的安装文件；具体安装与升级范围见 [验证记录](VERIFICATION.md)。下列 v1.0.x 核查保留为历史记录，每个版本使用各自的文件和证明。

2026-12-17 核查时，[v1.0.0](https://github.com/morinyan/electron-lab/releases/tag/v1.0.0)、[v1.0.1](https://github.com/morinyan/electron-lab/releases/tag/v1.0.1) 与 [v1.0.2](https://github.com/morinyan/electron-lab/releases/tag/v1.0.2) 已公开发布，latest 为 v1.0.2，对应代码已合并到 main。三个版本的五目标安装包构建、sign 与 verify-signatures 均在 GitHub 实际成功，来源签名已经生成，不是教学模拟。

v1.0.2 的源码提交是 a0e4beb0fd314dbfef97290f70588dee7b77710a；[发行工作流 50032985222](https://github.com/morinyan/electron-lab/actions/runs/50032985222) 的十个作业全部成功，[main CI 50032922538](https://github.com/morinyan/electron-lab/actions/runs/50032922538) 的四个作业也全部成功。

[v1.0.0 的 GitHub attestation](https://github.com/morinyan/electron-lab/attestations/82754558)、[v1.0.1 的 GitHub attestation](https://github.com/morinyan/electron-lab/attestations/82756560) 与 [v1.0.2 的 GitHub attestation](https://github.com/morinyan/electron-lab/attestations/82789225) 可查看签名与工作流来源。各版本均发布 provenance.sigstore.json：它分别覆盖该版本的 21 个最终发行资产，包含安装包、blockmap、更新 YAML、清单与说明；另外提供 bundle 本身，共 22 个 Release 附件。实际运行与源码提交见 [GITHUB_RELEASES](GITHUB_RELEASES.md)。

v1.0.2 的公开小型附件（发行清单、校验清单与 bundle）已独立复核并使用 gh 完成密码学验签：发行清单包含五个目标，SHA256SUMS.txt 包含 20 项校验记录，证明包含 21 个签名对象。校验清单本身是独立签名对象，bundle 在签名后加入；这些验证与实际安装、运行和跨版本升级分别记录。

免费签名没有增加操作系统可信发行证书：当前 macOS 包仍使用 ad hoc，Windows NSIS 仍未做 Authenticode 签名。SignPath Foundation 尚未申请或获准，下面的申请材料保留为可审核的后续接入准备。

## 现在可用的免费方案

| 能力                               | 当前方案                                                  | 是否需要新增账号 / 外部审批                             | 安装与升级的作用                                                           |
| ---------------------------------- | --------------------------------------------------------- | ------------------------------------------------------- | -------------------------------------------------------------------------- |
| 构建产物的密码学签名与来源验证     | GitHub artifact attestations，Sigstore 临时密钥与短期证书 | 使用维护者现有 GitHub 账号和公开仓库权限                | 把实际文件的 SHA-256 与仓库、工作流及 CI 身份绑定                          |
| macOS 代码完整性                   | ad hoc 临时签名                                           | 无                                                      | 满足本地完整性要求；互联网下载仍受 Gatekeeper 检查，本项目使用手动替换更新 |
| Windows 安装与应用内更新           | 未签名、当前用户 NSIS                                     | 无                                                      | 支持下载、元数据校验和确认后安装；系统可能提示未知发布者或拒绝运行         |
| Linux 安装与应用内更新             | AppImage / DEB                                            | 无                                                      | 真实 AppImage 可在满足环境和写权限时更新；DEB 由包管理器手动安装           |
| Windows 可信代码签名的免费申请路线 | SignPath Foundation 开源项目支持                          | 需申请、项目审核、SignPath 账号与 MFA，以及逐次签名批准 | 获准并完成集成后可提供 Foundation 证书签名；尚未获准，不作为本项目当前能力 |
| macOS 正式发行签名与公证           | Developer ID 与 Apple 公证                                | 需 Apple 相应身份、证书和凭据                           | 可建立正式签名更新基线；免费 GitHub 构建证明不能替代它                     |

GitHub 官方说明：artifact attestations 对使用当前 GitHub 计划的**公开仓库**可用，包括 GitHub Free。私有 / 内部仓库需要 Enterprise Cloud；GitHub Enterprise Server 不支持该能力。公开 Release 安装文件可以通过浏览器下载，不要求下载者注册开发者账号。GitHub CLI 验证可能使用现有 GitHub 登录及网络服务。

## 工作流怎样签名

实现入口是 [.github/workflows/package.yml](../.github/workflows/package.yml)。五个目标的安装包先分别构建，再统一校验、合并更新元数据，最后由独立签名任务生成证明。PR 构建只使用读取权限；发行签名使用受控的稳定 tag 或主分支手动发行流程。

GitHub 新实现推荐使用 `actions/attest`。`actions/attest-build-provenance` 从 v4 起只是它的包装层。本项目固定使用核查时 v4 对应的完整提交，而不是可被移动的版本标签：

```yaml
permissions:
  contents: read
  id-token: write
  attestations: write

steps:
  # release-assets 已通过所有安装文件及更新元数据检查。
  - name: Sign release provenance
    id: provenance
    uses: actions/attest@1e69f48acb82d1966a394da916b4c1698aa569d6 # v4
    with:
      subject-path: release-assets/*
      create-storage-record: false
```

`id-token: write` 允许签名任务请求 GitHub OIDC 身份令牌；`attestations: write` 允许把证明写入仓库的 attestation API。文件签名不推送 OCI 镜像，也不创建容器存储记录，所以不需要 `artifact-metadata: write`。发布 Release 的 `contents: write` 权限留在单独发布任务。

Sigstore 使用临时密钥、短期证书和透明日志，本项目无需维护长期签名私钥。`subject-path` 中的每个实际文件都作为证明对象，包括安装包、blockmap、平台更新 YAML、发行清单、校验清单及说明。Action 的 `bundle-path` 输出保存为发行附件 `provenance.sigstore.json`，同时把证明上传到 GitHub；它包含签名、证书及验证所需的证明材料。

证明文件在签名完成后加入目录。它不把自己写入原有 `SHA256SUMS.txt`，也不尝试给自己签名；安装文件与清单保持签名前的字节内容。验证者使用 Sigstore 对证明本身验证，再检查具体安装文件的摘要。GitHub Release 页面正文可补充发布信息，已签名的 RELEASE_NOTES.md 附件保持原始字节内容。

这个来源声明证明某个 GitHub 工作流对具体文件作出了签名声明。它不证明软件没有漏洞，也不单独保证可复现构建。仓库写入权限、工作流审核和 tag 管理仍是信任的一部分。

## 下载后验证

在 [最新稳定 Release](https://github.com/morinyan/electron-lab/releases/latest) 下载当前平台安装文件、`SHA256SUMS.txt` 和 `provenance.sigstore.json`。下面使用 v1.1.0 的 macOS arm64 文件名；选择其他版本时应同时更换文件、bundle 和所验证的版本引用。

先检查下载内容与发行清单一致。下载全部清单中的文件时，在 Linux 使用 `sha256sum -c SHA256SUMS.txt`，在 macOS 使用 `shasum -a 256 -c SHA256SUMS.txt`；只下载单个平台时，检查对应行即可，其他未下载文件的缺失不等于本文件摘要不符。

使用支持 attestation 的 GitHub CLI 验证下载文件的签名来源：

```sh
gh attestation verify './Electron-Lab-1.1.0-mac-arm64.dmg' \
  --repo morinyan/electron-lab \
  --bundle ./provenance.sigstore.json \
  --signer-workflow morinyan/electron-lab/.github/workflows/package.yml \
  --source-ref refs/tags/v1.1.0 \
  --source-digest 26b14d99205a24212691efc149c37c9ab5296f68 \
  --deny-self-hosted-runners
```

示例使用随 Release 下载的本地 `provenance.sigstore.json` 查找证明；首次初始化 Sigstore 信任根或获取更新仍可能需要网络，不应把它称为无条件离线验证。

`--repo` 限制仓库；`--signer-workflow` 限制实际签名工作流；`--source-ref` 限制 OIDC 身份对应的 Git 引用；`--deny-self-hosted-runners` 要求 GitHub 托管 runner。默认 OIDC issuer 是 `https://token.actions.githubusercontent.com`，默认声明类型是 `https://slsa.dev/provenance/v1`。需要固定到具体源码版本时，可再提供可信来源的完整提交 SHA 作为 `--source-digest`。

**手动主分支发行与 tag 触发有不同的 OIDC 身份。** 如果工作流从 `main` 手动执行，再检出某个已存在的 tag，OIDC 的 `source-ref` 仍是 `refs/heads/main`，不能把示例中的 `refs/tags/v1.1.0` 直接用于该证明。此时固定主分支工作流的实际运行提交，并另外核对发行清单中的源码提交及 tag。检出另一个提交不会改变 GitHub 颁发的身份。历史公开版本和本次 v1.1.0 均由稳定 tag 推送触发，验签应固定各自的 tag 与完整来源提交。

不要只确认命令退出成功就忽略仓库、签名工作流和版本。验证失败时应重新核查来源、文件和所选发行流程；不要改成忽略身份或跳过摘要检查。应用内的默认更新校验由 `electron-updater` 完成，这份 CLI 证明属于独立发行验证，不能冒充已接入客户端的签名更新清单功能。

## SignPath Foundation：可审核的申请材料

维护者可从 [官方申请入口](https://signpath.org/apply.html) 申请免费开源服务。核查时该页使用 HubSpot 动态表单，因此正式字段以提交时页面为准。下面是已根据项目准备的材料，不表示申请已经提交或获准。

| 材料                            | 可填写内容 / 提交前状态                                                                                                                                                   |
| ------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Project name                    | Electron Lab                                                                                                                                                              |
| Source repository / home page   | https://github.com/morinyan/electron-lab                                                                                                                                  |
| Download / releases             | https://github.com/morinyan/electron-lab/releases/tag/v1.0.2；已公开，包含 Windows x64 NSIS 安装器                                                                        |
| License                         | MIT；提交前同时审核安装包中 Electron 和第三方组件的许可                                                                                                                   |
| Requested use                   | Free Windows Authenticode code signing for an open-source educational desktop application                                                                                 |
| Maintainer                      | GitHub `morinyan`；真实联系人姓名、可接收服务邮件的地址由维护者填写                                                                                                       |
| Authors / reviewers / approvers | 候选维护者为 `morinyan`；实际成员、权限及逐次签名审批职责由维护者确认                                                                                                     |
| CI evidence                     | `.github/workflows/package.yml`；[v1.0.2 成功发行运行](https://github.com/morinyan/electron-lab/actions/runs/50032985222)，含五目标构建、来源提交、校验清单与实际签名验证 |
| Security and privacy            | 设置、笔记、学习进度和崩溃报告保存在本地；自动检查更新默认关闭，主动检查 / 下载和网络实验会访问明确的服务                                                                 |
| Installation / uninstallation   | 默认 Windows 当前用户 NSIS，提供标准卸载；系统集成实验须说明变更、实际状态与恢复方式                                                                                      |
| MFA                             | GitHub 与 SignPath 均需启用；当前没有替维护者宣称已启用或取得 SignPath 账号                                                                                               |

可供维护者审核后使用的英文项目介绍：

> Electron Lab is an MIT-licensed, open-source desktop application for learning Electron through interactive native API demonstrations. It includes menus, multiple windows, dialogs, notifications, settings, keyboard shortcuts, protocol handling, local persistence, logging, isolated crash experiments, and release/update exercises. Source code and build scripts are public on GitHub. Windows installers are built on GitHub-hosted runners and distributed through GitHub Releases, with checksums and keyless Sigstore provenance. We request free Windows code signing for project-maintained binaries and installers. Upstream Electron components remain attributable to their original maintainers; we do not request signing them as our own software.

SignPath 的 [官方条件](https://signpath.org/terms.html) 包括：项目积极维护、已经发行、功能在下载页有说明、所有组件满足其开源许可要求；所有团队成员在 GitHub 和 SignPath 使用 MFA；确定作者、审核者及签名批准人；外部贡献经过审核；每次发行签名人工批准；二进制来源可验证；配置产品名称 / 版本限制；说明隐私、系统变更及卸载。Foundation 还会核查项目声誉和控制权，可以拒绝项目，不承诺审核时限。

免费 Foundation 证书的法定发布者是 **SignPath Foundation**。它不是签发给 `morinyan` 的个人证书，不能通过更改应用发布者文本把两者混同。项目刚公开和已有 GitHub 构建证明本身不等于已经满足其声誉条件。

维护者决定采用服务后，需要亲自确认申请内容与服务条款、完成账号 / MFA 和项目审批。获准后按 [SignPath 官方 GitHub 集成](https://about.signpath.io/documentation/trusted-build-systems/github) 建立组织、项目、artifact configuration、签名策略和审批流程；使用其正式 Action / API 及受控 CI 凭据，不把不存在的 token 填入当前工作流。

正式 Windows 签名应发生在最后的摘要、更新元数据和 Sigstore 证明生成之前。签名会改变 EXE 字节，旧的 blockmap、SHA-512 或 SHA-256 不能继续指向签名前文件。接入后需核查实际 Authenticode 证书、发布者名称、时间戳及旧版本到新版本的升级，保留 updater 的发布者验证。

只有服务真正获准并产出可验证签名包后，才在首页和下载页发布它要求的 `Code signing policy`、真实团队角色、准确隐私说明以及 “Free code signing provided by SignPath.io, certificate by SignPath Foundation” 声明。目前不展示已获支持的徽章，也不假定 SignPath 解决 macOS Developer ID 或 Apple 公证。

## 官方依据

- [actions/attest：固定版本 README](https://github.com/actions/attest/blob/1e69f48acb82d1966a394da916b4c1698aa569d6/README.md) 与 [Action 定义](https://github.com/actions/attest/blob/1e69f48acb82d1966a394da916b4c1698aa569d6/action.yml)。
- [GitHub：使用 artifact attestations](https://docs.github.com/en/actions/security-guides/using-artifact-attestations-to-establish-provenance-for-builds)。
- [GitHub CLI：gh attestation verify](https://cli.github.com/manual/gh_attestation_verify)。
- [Sigstore：Signing blobs](https://docs.sigstore.dev/cosign/signing/signing_with_blobs/)。
- [SignPath Foundation 条件](https://signpath.org/terms.html)、[申请入口](https://signpath.org/apply.html)、[官方 GitHub 示例](https://github.com/SignPath/demo-github-actions)。
- [Apple：安全打开 Mac 应用](https://support.apple.com/en-us/102445) 与 [Apple：公证前准备](https://developer.apple.com/documentation/security/notarizing-macos-software-before-distribution)。

维护者的实际发行与升级步骤见 [GITHUB_RELEASES](GITHUB_RELEASES.md)；各平台的证书边界、系统安装条件和更新差异见 [SIGNING](SIGNING.md)。
