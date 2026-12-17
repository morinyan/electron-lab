# GitHub Releases 与云端安装包

本项目使用公开 GitHub Releases 作为默认更新源。仓库身份由 package.json 的 repository 字段派生，构建时写入 release-policy.json，发布配置和客户端读取同一份 owner/repo。默认身份是 morinyan/electron-lab。Fork 后先改 package.json 的 repository、homepage、bugs，再重新构建；不要把私有仓库访问令牌放进客户端。

## 当前交付范围

已实现离线构建检查、安装包散列校验、跨架构 metadata 合并和工作流配置。本次没有推送 tag、执行写入 Release 的发布作业或创建公开版本。改动通过草稿 PR 运行真实 CI，三平台基础检查与目录包、macOS 桌面回归均已通过。五目标完整安装包与聚合作业也已在 GitHub 实际通过，见下方运行记录。接入时仓库还没有已发布 Release；初始 main CI 的 Windows 路径断言问题已修复。

已验证的安装包运行：[50012541117](https://github.com/morinyan/electron-lab/actions/runs/50012541117)。五个平台/架构全部成功，verified-release-assets 已上传；PR 中 draft 作业按设计跳过。

Draft Release 不对公开客户端可见。首个版本公开前，客户端提示暂无公开版本或未满足条件是正常结果。

## 工作流

### CI

.github/workflows/ci.yml 在 main 提交、Pull Request 和手动操作时运行：

- macOS arm64、Windows x64、Linux x64 分别安装依赖，检查 TypeScript、单元测试、格式、构建和目录包。
- macOS 另运行真实 Electron 端到端测试。诊断文件只在失败时上传为短期 Actions artifact。
- 默认只有 contents:read，checkout 不保留凭据，不向 fork PR 提供发布 secrets；没有 pull_request_target、PR 代码写仓库或自动上传发行资产。

### 安装包与草稿

普通 PR 会从完整 head SHA 运行五目标安装包与只读聚合，上传 verified-release-assets 供下载检查。PR 不需要版本 tag，不读取签名 secrets，不拥有写权限，不创建或刷新 Release。该产物是源码预览，不能当成已公开的稳定发行版。

.github/workflows/package.yml 在 v* tag 推送时运行，也可在 Actions 中手动选择一个已经存在的稳定 tag。版本必须完全符合 vX.Y.Z 并与 package.json 以及 package-lock.json 的两个根版本相同。当前仅支持 stable 版本，预发行渠道需要另行设计。

| 平台    | 架构  | GitHub Hosted Runner | 产物          |
| ------- | ----- | -------------------- | ------------- |
| macOS   | arm64 | macos-15             | DMG、ZIP      |
| macOS   | x64   | macos-15-intel       | DMG、ZIP      |
| Windows | x64   | windows-2025         | NSIS EXE      |
| Linux   | x64   | ubuntu-24.04         | AppImage、deb |
| Linux   | arm64 | ubuntu-24.04-arm     | AppImage、deb |

这些 label 已在 GitHub 官方 runner-images 文档核查，使用常规 runner，不要求 larger runner。平台支持范围不等于本次已在这些云机器实测；runner 生命周期与免费额度仍以仓库当前计划为准。

每个构建作业使用 --publish never，只有五份构建全部成功后，只读聚合作业重新校验 staging SHA256、metadata 中的 SHA512、文件名和版本，生成 SHA256SUMS.txt 与 release-manifest.json，并上传 verified-release-assets。只有标签/手动发行的独立草稿作业拥有 contents:write，使用 GitHub 自动提供的 github.token，不需要 PAT；PR 明确跳过该作业。

工作流始终保留 draft 状态。维护者检查下载、系统启动、发布说明和平台行为后，在 GitHub Release 页面点击 Publish release。刷新已公开版本会被拒绝；已发布资产不能由重跑流程悄悄替换。

## 更新元数据不会互相覆盖

- Windows x64 使用 latest.yml，指向 NSIS EXE，electron-updater 保留 SHA512 和默认签名校验行为；无证书构建没有 publisherName，不冒充已验证的签名发布者。
- macOS 两份 latest-mac.yml 由聚合脚本合并成一份，包含两架构 ZIP/DMG，ZIP 排在前面。不会让后完成的 x64 或 arm64 构建覆盖另一架构。
- Linux x64 使用 latest-linux.yml，Linux arm64 使用 latest-linux-arm64.yml。各自只引用正确架构的 AppImage；deb 属于手动/包管理器更新。
- 普通下载文件名包含产品、版本、平台与架构，例如 Electron-Lab-1.0.0-mac-arm64.zip，避免 GitHub 空格规范化与跨平台重名。

客户端的更新方式见 docs/SIGNING.md。免证书默认模式下，Windows NSIS 与 Linux AppImage 在对应安装环境使用应用内更新；macOS 查询 GitHub 后打开对应 Release，采用手动替换。ad hoc 签名不是 Developer ID 签名或 Apple 公证，不能据此启用无提示自动安装。

## 维护者发布步骤

1. 修改代码并更新 CHANGELOG.md。
2. 使用 npm version 1.0.1 --no-git-tag-version 更新 package.json 和 lockfile，运行 npm run check、npm run build、npm run test:e2e。
3. 提交并 review 更改，确认 CI 通过。以下 tag 命令会实际触发云端构建，由维护者决定何时执行：

```sh
git tag v1.0.1
git push origin v1.0.1
```

4. 等待 Build release installers 的五份安装包和 draft 作业全部通过。
5. 检查草稿中的平台资产、latest*.yml、release-manifest.json 和 SHA256SUMS.txt。下载并验证各平台首次安装和从旧版本升级。
6. 确认后公开 Release。客户端只选择公开稳定版本，不读取草稿，不自动降级。

不要手写虚假的校验值或只上传 latest.yml。先完整上传安装资产、blockmap 和校验信息，再公开版本；草稿流程可以避免用户读到不完整的更新。

## 本地构建与验证

```sh
npm ci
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
- [GitHub CLI 创建 Release](https://cli.github.com/manual/gh_release_create)
- [GitHub Release 草稿与公开版本](https://docs.github.com/en/repositories/releasing-projects-on-github/managing-releases-in-a-repository)
- [electron-builder GitHub Publish 配置](https://www.electron.build/publish.html#githuboptions)
- [electron-updater 与多平台 metadata](https://www.electron.build/docs/features/auto-update/)
- [当前安装的 electron-builder 26.18.0 updateInfoBuilder 源码](https://github.com/electron-userland/electron-builder/blob/v26.18.0/packages/app-builder-lib/src/publish/updateInfoBuilder.ts)

最终五目标云端安装包及汇总已全部通过：[Build release installers 50012541117](https://github.com/morinyan/electron-lab/actions/runs/50012541117)。Windows x64、Linux x64/arm64、macOS arm64/x64 的安装文件都已校验并上传，verified-release-assets 含完整安装包、更新元数据与 SHA256SUMS；PR 发布作业按设计跳过，未创建公开 Release。
