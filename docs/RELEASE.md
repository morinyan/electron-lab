# 发布与更新入口

面向维护者的完整 GitHub 云端流程见 [GITHUB_RELEASES](GITHUB_RELEASES.md)，系统签名与安装条件见 [SIGNING](SIGNING.md)。默认发行方案不需要新增 Apple / Microsoft 开发者账号或商业签名证书。

## 本地构建

```sh
npm ci
npm run electron:install
npm run hybrid:prepare
npm run check
npm run build
npm run icons
npm run pack
npm run dist:release -- mac arm64
```

build 生成默认的 unsigned release-policy.json，再编译 main、preload 和 renderer。dist:release 使用 package.repository 派生公开 GitHub provider，生成安装包、blockmap 和当前平台的 latest*.yml，始终 publish:never；不会创建 tag、上传附件或公开版本。

macOS 默认 ad hoc 包可以手动安装和替换；Windows NSIS 与真实 Linux AppImage 可以使用下载校验与确认安装链，DEB 使用系统包管理器更新。操作系统的安全提示、策略与权限仍然生效。

## GitHub 云端发行

1. 更新 CHANGELOG 和 package / lockfile 版本，运行基础与桌面检查。
2. review 并合并代码后，推送完全匹配的稳定 vX.Y.Z tag，或手动选择已有 tag 运行安装包工作流。
3. 等待 macOS arm64 / x64、Windows x64、Linux x64 / arm64 全部完成。
4. 检查 Release 草稿中的安装文件、更新元数据、release-manifest 和 SHA256SUMS。
5. 下载测试并验证来源签名后 Publish release；也可使用 gh release edit v1.2.0 --repo morinyan/electron-lab --draft=false --latest。客户端不会读取草稿或默认选择预发布版本。

本次功能版本为 v1.2.0，加入中美企业桌面产品库：113 个企业分组、278 条产品记录、263 条资料来源，支持检索、比较、导出和业务场景联动。原有技术融合、业务场景地图与十个实战继续提供。RELEASE_NOTES.md 从 CHANGELOG 的当前版本生成，连同安装器表、文档链接和来源提交纳入最终签名资产。后续发行使用更高版本，不移动已公开标签、不替换已发布附件。

当前应用的默认更新源是公开 GitHub Releases，不需要客户端 token。自定义 feed 是可选教学能力；清空设置中的地址即可恢复默认源。

## 正式签名模式

有 Developer ID 与 Apple 公证身份时，可以在工作流中显式选择 mac-signed，并在 secrets 中配置凭据。构建、实际签名和公证验证必须成功后才进入 staging；不会缺少凭据时静默退回 unsigned。Windows / Linux 仍是默认无发行证书构建。

签名策略声明不是证书证据。旧 ad hoc 应用应先手动替换成受支持的签名版，再以它作为 macOS 自动升级基线。签名密钥、公证凭据与 GitHub 发布 token 不进入源码或客户端。

教学 simulation 不请求、下载或安装真实版本，不能作为线上升级成功的证据。真正的升级回归还应覆盖离线、取消、校验失败、数据保留和平台安装条件。
