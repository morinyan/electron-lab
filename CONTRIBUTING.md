# 贡献指南

感谢你帮助 Electron Lab 成为更可靠的桌面开发学习项目。欢迎修复问题、改进课程、补充平台验证、完善无障碍体验，也欢迎贡献英文翻译。

## 开始之前

先阅读 [README](README.md)、[架构说明](docs/ARCHITECTURE.md) 和 [能力矩阵](docs/CAPABILITIES.md)。涉及较大结构调整或新增依赖时，先创建 Issue 描述问题、使用场景和准备验证的平台；小修复可以直接提交 PR。

安全问题请遵循 [安全政策](SECURITY.md)，不要在公开 Issue 中提交可利用细节、用户数据或密钥。

## 本地开发

需要 Node.js 24 LTS 和 npm。

```sh
git clone https://github.com/morinyan/electron-lab.git
cd electron-lab
npm ci
npm run electron:install
npm run hybrid:prepare
npm run dev
```

默认开发数据位于 .runtime/，不会进入版本控制。需要隔离实验数据时，用 ELECTRON_LAB_DATA_DIR 指定新的目录；不要用真实工作资料测试破坏性操作。

hybrid:prepare 编译 WebAssembly 和当前平台的 C++ Node-API 教学模块；需要对应系统的 C/C++ 工具链。Python、FFmpeg 和 Ollama 属于可选本机条件，贡献纯界面或文档改动时不要求安装这些运行时。工具链、架构及功能范围见 [技术融合指南](docs/HYBRID_TECHNOLOGIES.md)。

## 提交一个改动

1. 从最新 main 创建一个描述用途的分支。
2. 让改动围绕一个具体问题，保留已有用户数据和设置兼容性。
3. 运行下面的基础检查，并按照变更范围补充验证。
4. 更新受影响的课程、能力矩阵、README 或发布文档。
5. 创建 PR，说明问题、改动后的行为、验证结果与平台限制。

```sh
npm run format
npm run check
npm run build
npm run format:check
```

修改 IPC、窗口、文件、存储或更新流程时，运行 npm run test:e2e；修改打包配置时，运行 npm run pack 并在对应系统启动产物。真实媒体、设备、商店、签名和安装升级的测试需要对应环境，未验证的结果要写清楚。

渲染端功能应通过受控桥接调用主进程。新增动作需要更新 shared/contracts.ts，并验证调用来源、参数、平台与资源生命周期。不要开放任意文件路径、任意 shell、任意 CDP 命令或任意代码执行。

## 教学内容的标准

每项课程应包含适用场景、原理、步骤、核心代码、常见问题、练习与官方来源。声明可交互能力时，入口必须调用真实实现；模拟流程要明确标注；涉及硬件或外部服务时要注明条件。

代码示例要与项目使用的 Electron 版本一致，并注明代码运行于主进程、preload、渲染进程还是 Utility 进程。更新课程后，同时检查能力矩阵和相关文档。

新增业务场景或功能时，更新 shared/business-catalog.ts 和 [业务地图](docs/BUSINESS_SCENARIOS.md)，保持稳定 ID、关系、课程和源码引用一致。代表实验应提供可操作的业务流程、正常与失败分支、实现范围和资源清理。新增融合技术时同步 src/data/hybrid.ts 与相关教学文档，按实际运行时标明 bundled、optional 或 guide。

## 跨平台与发布

在 PR 中列出实际测试的平台与架构。macOS 通过并不意味着 Windows 和 Linux 也通过。路径处理使用 node:path，不写死 /tmp 或系统盘；系统专属 API 必须有平台判断。

GitHub Actions 的发布任务只在受信任代码上运行。PR 不应访问签名密钥或发布凭据；客户端也不应包含 GITHUB_TOKEN、GH_TOKEN 或个人访问令牌。安装包与更新元数据应由构建工具生成，不手写虚假校验值。

提交代码即表示你有权以项目的 [MIT 许可证](LICENSE) 贡献该内容。引入第三方资料、图片或代码时，保留适用的许可与署名，并说明来源。

## 社区沟通

遵守 [行为准则](CODE_OF_CONDUCT.md)。描述事实、给出复现步骤，对不同经验背景的学习者保持尊重。所有贡献都会经过维护者审查；不要在文档中承诺未完成的系统验证。
