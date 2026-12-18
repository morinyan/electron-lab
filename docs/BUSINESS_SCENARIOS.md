# 桌面客户端业务场景与功能学习地图

本地图和十个代表实战从 v1.1.0 起纳入客户端发行。安装入口见 [项目首页](../README.md)，完整源码仍按下方稳定 ID 与课程、技术路线互相对照。

这份地图从“用户要完成什么任务”出发，把桌面产品归纳为 **42 个常见使用场景、130 项去重功能、466 条场景–功能关系**，并接入 **10 个可操作的代表实验**。它覆盖办公、通信、会议、编辑器、浏览器、图片、影音、Agent、日历、电脑维护、剪辑、绘图、笔记、游戏、终端等产品家族，并延伸到文件、归档、同步、数据库、设计、地图、财务与教学。

场景是产品目标，功能是可复用能力；一个产品通常组合多个场景。例如会议客户端同时需要日历、消息、屏幕共享、录制和文件；剪辑工具同时需要文件管理、媒体解码、时间线、画布、后台任务和导出。这份目录是可持续扩展的典型需求地图，长尾行业软件仍需要补充领域规则、数据格式和权限模型。

数据唯一来源是 [shared/business-catalog.ts](../shared/business-catalog.ts)。应用的“业务场景”页面可以查看、搜索和过滤三张表，进入功能详情，跳转现有 Electron 课程、技术融合路线和代表实验。本文提供当前完整快照、接入步骤和官方证据，便于离线阅读和开源评审。

## 如何使用这三张表

1. 从场景表选一个自己熟悉的产品，例如 `im`、`video-edit` 或 `terminal`，先阅读用户流程和边界。
2. 到对照表看 `core`，确定最小业务闭环；再用 `support` 检查桌面体验、数据、安全和稳定性。
3. 在功能表查规范 ID，查看源码对应范围、课程和技术路线。同一项 `fulltext-search` 可以用于笔记、邮件、消息和素材库，当前示例的数据源是已保存笔记。
4. 进入代表实验，先完成现有流程，再按本文的失败路径做验证；扩展到新场景时替换数据适配器和业务规则。
5. 以资源、身份、状态、动作、权限和验收条件建立领域模型，再选择渲染引擎、原生库或远程服务。

关系角色的含义：`core` 直接完成主要任务，`support` 保证日常使用可用，`advanced` 是较复杂的扩展方向。表中没有列出的关系不表示产品不需要该能力；真实产品应根据目标用户、平台和发布渠道补充共性需求。

| 接入状态               | 含义                                                 | 学习方式                                       |
| ---------------------- | ---------------------------------------------------- | ---------------------------------------------- |
| 现有能力 `existing`    | 项目已有 Electron 能力或工作区实现，描述明确当前范围 | 从动作、课程和实际源码观察 IPC 与系统行为      |
| 代表实验 `lab`         | 新增业务实验实际实现了描述中的有限流程               | 操作实验并对照领域模型、引擎与保存过程         |
| 条件接入 `conditional` | 依赖系统许可、硬件、外部工具或服务，部分基础已接入   | 检测运行条件后验证真实任务，缺少条件时显示原因 |
| 接入指南 `guide`       | 需求、架构、验收与接入方向，不提供假执行按钮         | 选库/SDK/后端，按有限范围逐步实现              |

接入状态反映源码范围。功能的验收条目是验证目标，运行时可用性和不同平台的测试结果应另外记录。菜单、通知、托盘、更新等基础能力可以复用；完整音视频会议、通用浏览器、专业剪辑器和企业协作还需要对应引擎或服务。

## 场景表

| 场景 ID          | 产品使用场景             | 类别       | 典型流程                                                      | 代表实验                       | 官方参考                                                                                                                                                                      |
| ---------------- | ------------------------ | ---------- | ------------------------------------------------------------- | ------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `office`         | 办公套件与文档协作       | 办公与知识 | 选择模板 → 编辑文档 → 插入数据与图片 → 审阅 → 导出或打印      | `editor`、`spreadsheet`        | [LibreOffice：One suite, six tools](https://www.libreoffice.org/discover/libreoffice/)                                                                                        |
| `spreadsheet`    | 电子表格与数据分析       | 办公与知识 | 导入 CSV → 编辑单元格 → 输入公式 → 校验错误 → 汇总与导出      | `spreadsheet`                  | [LibreOffice：One suite, six tools](https://www.libreoffice.org/discover/libreoffice/)；[DBeaver Documentation](https://dbeaver.com/docs/dbeaver/)                            |
| `im`             | 即时通信与团队聊天       | 通信与协作 | 进入会话 → 编辑消息 → 入发送队列 → 接收端确认 → 搜索历史      | `chat`                         | [Matrix Client-Server API](https://spec.matrix.org/latest/client-server-api/)                                                                                                 |
| `meeting`        | 远程会议与协作           | 通信与协作 | 接受邀请 → 选择设备 → 加入会议 → 分享屏幕 → 录制/结束         | 按功能选择课程                 | [Jitsi Handbook](https://jitsi.github.io/handbook/docs/intro/)；[OBS Studio：Quick Start Guide](https://obsproject.com/kb/quick-start-guide)                                  |
| `email`          | 邮件与统一收件箱         | 办公与知识 | 配置账户 → 同步邮箱 → 阅读线程 → 写邮件 → 投递与归档          | 按功能选择课程                 | [Thunderbird Support](https://support.mozilla.org/en-US/products/thunderbird)                                                                                                 |
| `calendar`       | 日历与日程管理           | 办公与知识 | 选择日期 → 新建事件 → 设置时间 → 查看日程 → 导出 ICS          | `calendar`                     | [Thunderbird：Create new calendars](https://support.mozilla.org/en-US/kb/creating-new-calendars)；[RFC 5545：iCalendar](https://www.rfc-editor.org/rfc/rfc5545)               |
| `tasks`          | 待办与项目管理           | 办公与知识 | 创建任务 → 分类 → 更新状态 → 查看进度 → 归档                  | `calendar`                     | [Joplin Help](https://joplinapp.org/help/)                                                                                                                                    |
| `notes`          | 笔记与知识管理           | 办公与知识 | 创建笔记 → 编辑并自动保存 → 添加分类 → 搜索 → 导出            | `editor`、`agent`              | [Joplin Help](https://joplinapp.org/help/)                                                                                                                                    |
| `pdf`            | PDF 阅读、标注与文档工具 | 办公与知识 | 打开 PDF → 跳页/搜索 → 标注 → 整理页面 → 保存/打印            | 按功能选择课程                 | [PDF.js](https://mozilla.github.io/pdf.js/)；[LibreOffice：One suite, six tools](https://www.libreoffice.org/discover/libreoffice/)                                           |
| `editor`         | 代码与文本编辑器         | 开发与数据 | 打开文本 → 编辑 → 查找替换 → 保存 → 查看差异                  | `editor`、`terminal`           | [VS Code：Basic editing](https://code.visualstudio.com/docs/editing/codebasics)                                                                                               |
| `terminal`       | 终端与命令工具           | 开发与数据 | 选择诊断命令 → 执行 → 阅读输出与退出码 → 取消或重试           | `terminal`                     | [Windows Terminal](https://learn.microsoft.com/en-us/windows/terminal/)                                                                                                       |
| `browser`        | 浏览器与网页工作台       | 开发与数据 | 选允许网页 → 打开隔离视图 → 查看网页 → 切换/关闭 → 返回工作台 | `browser`                      | [Firefox：Tab groups](https://support.mozilla.org/en-US/kb/tab-groups)                                                                                                        |
| `database`       | 数据库客户端与数据管理   | 开发与数据 | 配置连接 → 查询 → 分页查看 → 编辑/比较 → 导出                 | `spreadsheet`                  | [DBeaver Documentation](https://dbeaver.com/docs/dbeaver/)                                                                                                                    |
| `devtools`       | 开发调试与 API 工具      | 开发与数据 | 选择环境 → 构建请求 → 运行 → 查看响应/诊断 → 保存集合         | `terminal`、`browser`          | [VS Code：Basic editing](https://code.visualstudio.com/docs/editing/codebasics)；[DBeaver Documentation](https://dbeaver.com/docs/dbeaver/)                                   |
| `image`          | 图片查看与编辑           | 设计与创作 | 打开图片 → 查看与缩放 → 调整 → 比较原图 → 导出                | `canvas`                       | [GIMP 3.0 User Manual](https://docs.gimp.org/3.0/en/)                                                                                                                         |
| `painting`       | 画板、绘图与数字绘画     | 设计与创作 | 选笔刷 → 画笔迹 → 修改颜色 → 撤销/重做 → 导出图片             | `canvas`                       | [Krita User Manual](https://docs.krita.org/en/user_manual.html)                                                                                                               |
| `design`         | 矢量设计与 UI 素材       | 设计与创作 | 建立画布 → 创建路径/对象 → 对齐排版 → 调整样式 → 导出         | `canvas`                       | [Inkscape Features](https://inkscape.org/about/features/)                                                                                                                     |
| `diagram`        | 流程图、思维导图与白板   | 设计与创作 | 建节点 → 连接 → 调整布局 → 添加说明 → 导出/演示               | `canvas`                       | [Inkscape Features](https://inkscape.org/about/features/)；[LibreOffice：One suite, six tools](https://www.libreoffice.org/discover/libreoffice/)                             |
| `video`          | 视频播放器               | 内容消费   | 选媒体 → 播放 → 定位/调速 → 选择字幕 → 结束/恢复              | `media`                        | [VLC Desktop Documentation](https://docs.videolan.me/vlc-user/desktop/3.0/en/index.html)                                                                                      |
| `music`          | 音乐播放器与声音工具     | 内容消费   | 导入音频 → 建队列 → 播放 → 调整声音 → 管理收藏                | `media`                        | [VLC Desktop Documentation](https://docs.videolan.me/vlc-user/desktop/3.0/en/index.html)；[Shotcut Features](https://www.shotcut.org/features/)                               |
| `video-edit`     | 视频剪辑与后期制作       | 设计与创作 | 导入素材 → 排时间线 → 裁剪与加效果 → 预览 → 编码导出          | `media`                        | [Shotcut Features](https://www.shotcut.org/features/)；[Blender Reference Manual](https://docs.blender.org/manual/en/latest/)                                                 |
| `media-library`  | 素材与个人媒体库         | 内容消费   | 添加目录 → 扫描元数据 → 分类去重 → 查找预览 → 定位原文件      | `media`                        | [calibre User Manual](https://manual.calibre-ebook.com/)；[Blender Reference Manual](https://docs.blender.org/manual/en/latest/)                                              |
| `cad3d`          | CAD、三维与工程设计      | 设计与创作 | 设坐标和单位 → 建模 → 约束/材质 → 预览 → 导出                 | 按功能选择课程                 | [Blender Reference Manual](https://docs.blender.org/manual/en/latest/)                                                                                                        |
| `game`           | 游戏与互动体验           | 内容消费   | 开始游戏 → 翻开卡牌 → 配对与计分 → 完成 → 重开                | `game`                         | [Godot：Step by step](https://docs.godotengine.org/en/stable/getting_started/step_by_step/index.html)                                                                         |
| `game-dev`       | 游戏制作与关卡编辑       | 设计与创作 | 建场景 → 导入资产 → 脚本/动画 → 运行调试 → 导出游戏           | `game`、`editor`               | [Godot：Step by step](https://docs.godotengine.org/en/stable/getting_started/step_by_step/index.html)；[Blender Reference Manual](https://docs.blender.org/manual/en/latest/) |
| `agent`          | Agent 与智能工作台       | 智能与语言 | 选择任务 → 查看固定计划 → 确认执行 → 逐步观察 → 复核结果      | `agent`                        | [Ollama API Introduction](https://docs.ollama.com/api)；[Joplin Help](https://joplinapp.org/help/)                                                                            |
| `file-manager`   | 文件管理与桌面资源       | 文件与传输 | 授权目录 → 浏览与预览 → 筛选 → 批量操作 → 复核结果            | 按功能选择课程                 | [7-Zip](https://www.7-zip.org/)；[Microsoft PowerToys](https://learn.microsoft.com/en-us/windows/powertoys/)                                                                  |
| `archive`        | 压缩与归档工具           | 文件与传输 | 打开归档 → 查看条目 → 选输出目录 → 解压/压缩 → 验证           | 按功能选择课程                 | [7-Zip](https://www.7-zip.org/)                                                                                                                                               |
| `download`       | 下载与传输管理           | 文件与传输 | 添加地址 → 选目标 → 排队下载 → 观察进度 → 校验并定位          | 按功能选择课程                 | [aria2](https://aria2.github.io/)                                                                                                                                             |
| `sync`           | 文件同步与备份客户端     | 文件与传输 | 选择目录 → 配对设备/服务 → 扫描 → 同步 → 处理冲突             | 按功能选择课程                 | [Syncthing Getting Started](https://docs.syncthing.net/intro/getting-started.html)；[Joplin Help](https://joplinapp.org/help/)                                                |
| `remote-desktop` | 远程桌面与电脑协助       | 通信与协作 | 发起连接 → 被控端授权 → 看屏幕/输入 → 传文件 → 断开           | 按功能选择课程                 | [RustDesk Documentation](https://rustdesk.com/docs/en/)                                                                                                                       |
| `maintenance`    | 电脑管家与系统维护       | 系统与安全 | 查看状态 → 授权分析范围 → 预览问题 → 选择修复 → 验证          | `terminal`                     | [Microsoft PowerToys](https://learn.microsoft.com/en-us/windows/powertoys/)；[Windows Terminal](https://learn.microsoft.com/en-us/windows/terminal/)                          |
| `security`       | 安全扫描与隐私工具       | 系统与安全 | 选择文件 → 检测扫描器 → 扫描 → 查看证据 → 用户处置            | 按功能选择课程                 | [ClamAV Documentation](https://docs.clamav.net/)；[KeePassXC User Guide](https://keepassxc.org/docs/KeePassXC_UserGuide)                                                      |
| `passwords`      | 密码管理与凭据工具       | 系统与安全 | 解锁库 → 搜索条目 → 复制/填充 → 修改 → 自动锁定               | 按功能选择课程                 | [KeePassXC User Guide](https://keepassxc.org/docs/KeePassXC_UserGuide)                                                                                                        |
| `ocr`            | 截图识字与文档数字化     | 智能与语言 | 选择图像 → 预处理 → 识别 → 校对 → 导出文字/结构               | `canvas`                       | [Tesseract User Manual](https://tesseract-ocr.github.io/tessdoc/)；[PDF.js](https://mozilla.github.io/pdf.js/)                                                                |
| `translation`    | 翻译与语言学习工具       | 智能与语言 | 选择文本 → 选语言方向 → 检查模型 → 翻译 → 对照校对            | 按功能选择课程                 | [Argos Translate Documentation](https://argos-translate.readthedocs.io/en/latest/)                                                                                            |
| `launcher`       | 启动器与快捷操作         | 系统与安全 | 快捷键唤起 → 搜索 → 执行动作 → 聚焦目标 → 返回                | `terminal`                     | [Microsoft PowerToys](https://learn.microsoft.com/en-us/windows/powertoys/)                                                                                                   |
| `maps`           | 地图、GIS 与空间工具     | 系统与安全 | 打开工程 → 加图层 → 选坐标系 → 查询/测量 → 导出地图           | 按功能选择课程                 | [QGIS User Guide](https://docs.qgis.org/latest/en/docs/user_manual/)                                                                                                          |
| `education`      | 教学、复习与培训客户端   | 办公与知识 | 选择目标 → 阅读材料 → 做实验 → 记录结果 → 安排复习            | `spreadsheet`、`game`、`agent` | [Anki](https://apps.ankiweb.net/)；[Joplin Help](https://joplinapp.org/help/)                                                                                                 |
| `finance`        | 记账、预算与财务客户端   | 办公与知识 | 建立账户 → 记录交易 → 对账 → 看报表 → 备份                    | `spreadsheet`、`calendar`      | [GnuCash Features](https://www.gnucash.org/features.phtml)                                                                                                                    |
| `ebook`          | 电子书与阅读器           | 内容消费   | 导入书籍 → 分类 → 阅读 → 书签/进度 → 同步设备                 | 按功能选择课程                 | [calibre User Manual](https://manual.calibre-ebook.com/)                                                                                                                      |
| `live`           | 直播、录屏与内容制作     | 通信与协作 | 配置场景和源 → 检查音频 → 试录 → 录制/直播 → 停止并验证       | `media`                        | [OBS Studio：Quick Start Guide](https://obsproject.com/kb/quick-start-guide)；[Shotcut Features](https://www.shotcut.org/features/)                                           |

## 功能表

以下功能按业务语义去重。课程 ID 对应 [curriculum.ts](../src/data/curriculum.ts)，技术 ID 对应 [hybrid.ts](../src/data/hybrid.ts)，实验 ID 对应 [business-labs.ts](../shared/business-labs.ts)。每项功能的详情还有实现流、验收条件和源码入口。

| 功能 ID               | 规范功能                 | 功能组       | 接入状态 | 源码对应范围                                                                                     | 课程 / 技术 / 实验                                                                             |
| --------------------- | ------------------------ | ------------ | -------- | ------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------- |
| `menus`               | 应用菜单                 | 桌面交互     | 现有能力 | 现有文件/编辑/学习/视图菜单展示桌面命令；产品应按当前文档启用动作。                              | `browser-window`、`native-menus`、`shortcuts`                                                  |
| `context-menu`        | 上下文菜单               | 桌面交互     | 现有能力 | 按选中文字、文件或对象展示动作；现有实验提供受控原生右键菜单。                                   | `browser-window`、`native-menus`、`shortcuts`                                                  |
| `multi-window`        | 多窗口与协作             | 桌面交互     | 现有能力 | 独立笔记窗口和业务实验窗口可观察同步；需要区分窗口身份和文档身份。                               | `browser-window`、`native-menus`、`shortcuts`                                                  |
| `window-layout`       | 布局与多屏恢复           | 桌面交互     | 现有能力 | 现有窗口状态实验展示位置/尺寸；产品需处理移除显示器后的窗口可见性。                              | `browser-window`、`native-menus`、`shortcuts`                                                  |
| `shortcuts`           | 快捷键与冲突检测         | 桌面交互     | 现有能力 | 现有全局/窗口快捷键展示注册和失败反馈；业务命令还需处理输入法与编辑焦点。                        | `browser-window`、`native-menus`、`shortcuts`                                                  |
| `command-palette`     | 命令面板与快速导航       | 桌面交互     | 现有能力 | 现有命令面板聚合页面和课程动作；可扩展为文件、符号、应用的统一入口。                             | `browser-window`、`native-menus`、`shortcuts`                                                  |
| `notifications`       | 通知与提醒               | 桌面交互     | 现有能力 | 现有系统通知和运行期间的定时提醒可体验；应用退出后的持久提醒需另接系统调度。                     | `browser-window`、`native-menus`、`shortcuts`                                                  |
| `tray`                | 系统托盘与状态栏         | 桌面交互     | 条件接入 | 现有托盘展示驻留和快捷入口；macOS 使用菜单栏图标，其他平台依系统托盘支持。                       | `browser-window`、`native-menus`、`shortcuts`                                                  |
| `badges`              | 未读与任务进度徽标       | 桌面交互     | 条件接入 | Dock、任务栏进度/覆盖图标和应用徽标是同一业务状态的不同系统表现。                                | `browser-window`、`native-menus`、`shortcuts`                                                  |
| `deep-links`          | 深链接与外部唤起         | 桌面交互     | 现有能力 | 现有自定义协议实验展示第二次启动路由；正式产品需校验文档/房间/授权回调参数。                     | `browser-window`、`native-menus`、`shortcuts`                                                  |
| `settings`            | 偏好设置                 | 桌面交互     | 现有能力 | 现有主题、字号、通知、托盘、快捷键和更新设置采用主进程校验与本地保存。                           | `browser-window`、`native-menus`、`shortcuts`                                                  |
| `theme`               | 主题与系统外观           | 桌面交互     | 现有能力 | 现有 system/light/dark 设置跟随 nativeTheme；产品还要覆盖高对比度和色彩状态。                    | `browser-window`、`native-menus`、`shortcuts`                                                  |
| `accessibility`       | 键盘与辅助功能           | 桌面交互     | 条件接入 | 现有课程提供系统辅助功能检测；完整无障碍需要语义控件、读屏、焦点和缩放验证。                     | `browser-window`、`native-menus`、`shortcuts`                                                  |
| `dialogs`             | 原生打开/保存与确认      | 桌面交互     | 现有能力 | 现有系统对话框产生当前窗口的文件授权令牌；取消操作是正常结果。                                   | `browser-window`、`native-menus`、`shortcuts`                                                  |
| `clipboard`           | 剪贴板交换               | 桌面交互     | 现有能力 | 现有文本/图像剪贴板实验展示系统数据交换；敏感字段应按需复制和及时清除。                          | `browser-window`、`native-menus`、`shortcuts`                                                  |
| `drag-drop`           | 文件与对象拖放           | 桌面交互     | 条件接入 | 现有原生文件拖出实验展示跨应用交互；导入仍需文件授权与大小检查。                                 | `browser-window`、`native-menus`、`shortcuts`                                                  |
| `find-zoom`           | 页面查找与缩放           | 桌面交互     | 现有能力 | 现有 webContents 查找/缩放实验；编辑器内文本搜索使用独立文档模型。                               | `browser-window`、`native-menus`、`shortcuts`                                                  |
| `fullscreen`          | 全屏与专注模式           | 桌面交互     | 现有能力 | 现有窗口动作提供全屏、置顶等控制；媒体和游戏应保留退出全屏的键盘路径。                           | `browser-window`、`native-menus`、`shortcuts`                                                  |
| `power`               | 休眠与任务生命周期       | 桌面交互     | 条件接入 | 现有电源状态和防休眠实验；播放/导出/传输结束时必须释放阻止器。                                   | `browser-window`、`native-menus`、`shortcuts`                                                  |
| `login`               | 开机启动                 | 桌面交互     | 条件接入 | 现有登录项实验需安装版和平台支持；驻留服务必须由用户主动启用。                                   | `browser-window`、`native-menus`、`shortcuts`                                                  |
| `local-storage`       | 离线本地数据             | 数据与可靠性 | 现有能力 | 现有笔记/任务和业务实验状态写入 userData；数据模型与界面状态分离。                               | `notes-storage`、`files`、`safe-storage`；技术：`sqlite`、`oauth-sync`                         |
| `autosave`            | 自动保存与脏状态         | 数据与可靠性 | 现有能力 | 现有笔记使用防抖保存和版本检查；输入、保存中、成功、冲突必须区别显示。                           | `notes-storage`、`files`、`safe-storage`；技术：`sqlite`、`oauth-sync`                         |
| `history`             | 版本历史与恢复           | 数据与可靠性 | 代表实验 | 文本编辑实验保存有限修订历史并可恢复；企业版本库、作者追踪和大文件增量历史需进一步接入。         | `notes-storage`、`files`、`safe-storage`；技术：`sqlite`、`oauth-sync`；实验：`editor`         |
| `import-export`       | 数据导入导出             | 数据与可靠性 | 现有能力 | 现有 JSON/文本和业务 CSV 等文件导入导出展示数据可携带性；格式需要校验。                          | `notes-storage`、`files`、`safe-storage`；技术：`sqlite`、`oauth-sync`                         |
| `file-watch`          | 外部修改与文件监听       | 数据与可靠性 | 现有能力 | 现有授权文件监听展示编辑器和文件工具如何感知外部修改；冲突不能静默覆盖。                         | `notes-storage`、`files`、`safe-storage`；技术：`sqlite`、`oauth-sync`                         |
| `attachments`         | 附件与资源授权           | 数据与可靠性 | 条件接入 | 现有媒体授权/撤销和二进制导出提供附件处理基础；完整附件目录、引用和清理需实现。                  | `notes-storage`、`files`、`safe-storage`；技术：`sqlite`、`oauth-sync`                         |
| `fulltext-search`     | 全文索引与检索           | 数据与可靠性 | 现有能力 | 现有 SQLite/FTS5 笔记索引展示可重建搜索库；短词使用 LIKE，非中文语义分词。                       | `notes-storage`、`files`、`safe-storage`；技术：`sqlite`、`oauth-sync`                         |
| `tags`                | 标签与分类               | 数据与可靠性 | 接入指南 | 笔记模型保留标签；产品可扩展笔记本、文件夹、智能分类与共享标签。                                 | `notes-storage`、`files`、`safe-storage`；技术：`sqlite`、`oauth-sync`                         |
| `filter-sort`         | 筛选、排序与表格视图     | 数据与可靠性 | 接入指南 | 对多字段记录采用稳定排序和组合过滤；表格实验可从小数据集扩展此能力。                             | `notes-storage`、`files`、`safe-storage`；技术：`sqlite`、`oauth-sync`                         |
| `large-list`          | 大列表与分页             | 数据与可靠性 | 接入指南 | 聊天历史、目录和数据库结果需要虚拟化、分页或增量读取；当前小样例不宣称大数据性能。               | `notes-storage`、`files`、`safe-storage`；技术：`sqlite`、`oauth-sync`                         |
| `migrations`          | 数据迁移与兼容           | 数据与可靠性 | 接入指南 | 升级必须为配置/数据库定义版本、事务和回退路径；应用二进制升级不自动解决数据兼容。                | `notes-storage`、`files`、`safe-storage`；技术：`sqlite`、`oauth-sync`                         |
| `backup`              | 备份与恢复               | 数据与可靠性 | 接入指南 | 可从现有工作区导出建立用户备份；定期备份、校验、恢复预览和保留策略仍需接入。                     | `notes-storage`、`files`、`safe-storage`；技术：`sqlite`、`oauth-sync`                         |
| `sync`                | 离线同步与重连           | 数据与可靠性 | 接入指南 | 本地数据、远端确认和同步游标要分离；参考 Syncthing/Joplin，当前业务实验不连接远端。              | `notes-storage`、`files`、`safe-storage`；技术：`sqlite`、`oauth-sync`                         |
| `conflicts`           | 并发修改与冲突检测       | 数据与可靠性 | 现有能力 | 现有笔记 expectedUpdatedAt 检查能拒绝旧快照；自动合并/CRDT 属于进一步接入。                      | `notes-storage`、`files`、`safe-storage`；技术：`sqlite`、`oauth-sync`                         |
| `encryption`          | 系统密钥与敏感数据       | 数据与可靠性 | 条件接入 | 现有 safeStorage 实验检测平台密钥后端；不能把任意 Linux 后端都当作安全硬件存储。                 | `notes-storage`、`files`、`safe-storage`；技术：`sqlite`、`oauth-sync`                         |
| `vault`               | 密码库锁定与自动填充     | 数据与可靠性 | 接入指南 | 安全密码产品需要主密码/KDF、密钥生命周期、自动锁定和受控自动输入；safeStorage 只是一个基础能力。 | `notes-storage`、`files`、`safe-storage`；技术：`sqlite`、`oauth-sync`                         |
| `rich-text`           | 结构化文档编辑           | 办公与知识   | 接入指南 | 办公文档需要段落、列表、表格、图片和标记模型；当前笔记文本编辑不等于完整富文本引擎。             | `notes-storage`、`native-dialogs`、`print-pdf`；技术：`sqlite`、`python`                       |
| `templates`           | 模板与文档向导           | 办公与知识   | 接入指南 | 以合同、简历、报告、课件等模板初始化文档，保留模板版本和用户编辑内容。                           | `notes-storage`、`native-dialogs`、`print-pdf`；技术：`sqlite`、`python`                       |
| `spellcheck`          | 拼写与语言检查           | 办公与知识   | 接入指南 | Electron/Chromium 可提供拼写基础；语法、术语和本地语言包需要独立策略。                           | `notes-storage`、`native-dialogs`、`print-pdf`；技术：`sqlite`、`python`                       |
| `track-changes`       | 修订、评论与审阅         | 办公与知识   | 接入指南 | 协作办公需要稳定范围锚点、作者、审阅状态和合并规则；当前教学只提供设计流程。                     | `notes-storage`、`native-dialogs`、`print-pdf`；技术：`sqlite`、`python`                       |
| `sheet-formulas`      | 单元格公式与依赖         | 办公与知识   | 代表实验 | 表格实验展示受限公式、引用、依赖及错误；公式解析不执行 JavaScript。                              | `notes-storage`、`native-dialogs`、`print-pdf`；技术：`sqlite`、`python`；实验：`spreadsheet`  |
| `sheet-grid`          | 电子表格网格             | 办公与知识   | 代表实验 | 表格实验展示 5 行 6 列、公式联动、版本保存和 CSV 导出；导入、大型表格和多表操作需扩展。          | `notes-storage`、`native-dialogs`、`print-pdf`；技术：`sqlite`、`python`；实验：`spreadsheet`  |
| `reports`             | 图表、分析与业务报表     | 办公与知识   | 接入指南 | 把领域数据聚合为图表、透视或报表；现有 Python 词频/表格总计是分析基础，非完整 BI。               | `notes-storage`、`native-dialogs`、`print-pdf`；技术：`sqlite`、`python`                       |
| `pdf-view`            | PDF 阅读与分页           | 办公与知识   | 接入指南 | 使用 PDF.js 或受控原生查看器解析、渲染、查找和缩略图；Electron printToPDF 是生成环节。           | `notes-storage`、`native-dialogs`、`print-pdf`；技术：`sqlite`、`python`                       |
| `pdf-annotations`     | PDF 标注与页面操作       | 办公与知识   | 接入指南 | PDF 工具的高亮、批注、签章、合并/拆分需要支持格式写入的库；普通截图不保留文档语义。              | `notes-storage`、`native-dialogs`、`print-pdf`；技术：`sqlite`、`python`                       |
| `print-pdf`           | 打印与 PDF 导出          | 办公与知识   | 现有能力 | 现有打印和 PDF 导出调用 webContents；正式文档要校验分页、字体和纸张设置。                        | `notes-storage`、`native-dialogs`、`print-pdf`；技术：`sqlite`、`python`                       |
| `calendar`            | 事件、日期和时间区       | 办公与知识   | 代表实验 | 日历实验展示本地事件和时间处理；远端 CalDAV、会议室排程需额外服务。                              | `notes-storage`、`native-dialogs`、`print-pdf`；技术：`sqlite`、`python`；实验：`calendar`     |
| `recurrence`          | 重复规则与持久提醒       | 办公与知识   | 接入指南 | 日历/财务/学习排程需要 RRULE、例外、时区和遗漏补偿；运行中的定时器不等于持久调度。               | `notes-storage`、`native-dialogs`、`print-pdf`；技术：`sqlite`、`python`                       |
| `tasks`               | 待办、看板与进度         | 办公与知识   | 现有能力 | 现有任务清单支持创建、完成和删除；看板、负责人、依赖与截止日期是进一步业务模型。                 | `notes-storage`、`native-dialogs`、`print-pdf`；技术：`sqlite`、`python`                       |
| `ledger`              | 账户与复式交易           | 办公与知识   | 接入指南 | 财务客户端需要账户树、交易分录、精确金额和对账状态；电子表格计算不能替代账本约束。               | `notes-storage`、`native-dialogs`、`print-pdf`；技术：`sqlite`、`python`                       |
| `conversations`       | 会话与历史上下文         | 实时协作     | 代表实验 | 聊天实验使用本地房间与双窗口状态；远端联系人/群组同步需消息服务。                                | `ipc`、`notifications`、`network`；技术：`webrtc-devices`、`oauth-sync`；实验：`chat`          |
| `messages`            | 消息编辑与投递           | 实时协作     | 代表实验 | 聊天实验展示真实本地消息状态和窗口投递；对远程产品需增加服务端持久确认。                         | `ipc`、`notifications`、`network`；技术：`webrtc-devices`、`oauth-sync`；实验：`chat`          |
| `send-queue`          | 离线发送队列与重试       | 实时协作     | 代表实验 | 聊天实验演示 queued/delivered/read、接收窗口离线排队和同 clientId 重发去重；远程重连需服务端。   | `ipc`、`notifications`、`network`；技术：`webrtc-devices`、`oauth-sync`；实验：`chat`          |
| `receipts`            | 送达与已读回执           | 实时协作     | 代表实验 | 聊天实验的 ACK 表示另一个本地窗口接收；远端送达、读到和推送通知必须分别建模。                    | `ipc`、`notifications`、`network`；技术：`webrtc-devices`、`oauth-sync`；实验：`chat`          |
| `presence`            | 在线状态与输入提示       | 实时协作     | 代表实验 | 聊天实验显示已绑定 Alice/Bob 本地窗口状态；远程在线/输入提示还需心跳与过期规则。                 | `ipc`、`notifications`、`network`；技术：`webrtc-devices`、`oauth-sync`；实验：`chat`          |
| `groups`              | 群组、角色与成员权限     | 实时协作     | 接入指南 | 群组产品需要邀请、成员状态、管理员角色和服务端权限；聊天样例房间不实现此治理。                   | `ipc`、`notifications`、`network`；技术：`webrtc-devices`、`oauth-sync`                        |
| `calls`               | 音视频通话               | 实时协作     | 条件接入 | WebRTC/Jitsi 等可接会议；现有媒体权限实验只验证设备授权，未运行远程会议服务。                    | `ipc`、`notifications`、`network`；技术：`webrtc-devices`、`oauth-sync`                        |
| `screen-share`        | 屏幕共享                 | 实时协作     | 条件接入 | 现有桌面源/截图实验是屏幕共享基础；传给远程端需 WebRTC 和权限流程。                              | `ipc`、`notifications`、`network`；技术：`webrtc-devices`、`oauth-sync`                        |
| `device-select`       | 麦克风、摄像头与设备选择 | 实时协作     | 条件接入 | 现有系统媒体权限课程展示拒绝/授权路径；产品要处理拔出设备与默认设备变化。                        | `ipc`、`notifications`、`network`；技术：`webrtc-devices`、`oauth-sync`                        |
| `recording`           | 会议/直播录制            | 实时协作     | 接入指南 | 使用 MediaRecorder 或原生媒体管线，明确录制范围、同意、暂停与落盘完整性。                        | `ipc`、`notifications`、`network`；技术：`webrtc-devices`、`oauth-sync`                        |
| `mail-rules`          | 邮件账户、线程与规则     | 实时协作     | 接入指南 | 邮件产品需要 IMAP/SMTP/OAuth、线程、草稿和垃圾邮件规则；Electron 不自带邮件协议服务。            | `ipc`、`notifications`、`network`；技术：`webrtc-devices`、`oauth-sync`                        |
| `invitations`         | 邀请、共享与会前协作     | 实时协作     | 接入指南 | 会议、办公和日历共享包含资源权限、过期链接和参与状态，需后端验证。                               | `ipc`、`notifications`、`network`；技术：`webrtc-devices`、`oauth-sync`                        |
| `raster-transform`    | 图片裁剪、缩放与旋转     | 图形与创作   | 代表实验 | 图片实验使用用户选择的图像，在 Canvas 执行裁剪、旋转和灰度，并导出真实 PNG。                     | `image-processing`、`drag-drop`、`utility-process`；技术：`gpu`、`wasm`；实验：`canvas`        |
| `image-filters`       | 滤镜与非破坏处理         | 图形与创作   | 接入指南 | 把滤镜参数作为可回放的编辑记录，可用 Canvas/Wasm/GPU/原生图像库执行。                            | `image-processing`、`drag-drop`、`utility-process`；技术：`gpu`、`wasm`                        |
| `layers`              | 图层、蒙版与混合         | 图形与创作   | 接入指南 | 画图、设计和合成使用有序图层、透明度、蒙版和锁定；简单画布实验不冒充图层引擎。                   | `image-processing`、`drag-drop`、`utility-process`；技术：`gpu`、`wasm`                        |
| `brushes`             | 笔刷与笔迹输入           | 图形与创作   | 代表实验 | 画布实验展示指针笔迹、颜色和粗细；压感/倾角依设备事件和绘图引擎。                                | `image-processing`、`drag-drop`、`utility-process`；技术：`gpu`、`wasm`；实验：`canvas`        |
| `vector-paths`        | 矢量路径与节点编辑       | 图形与创作   | 接入指南 | SVG/路径引擎适合图标和插画；贝塞尔节点、布尔运算和路径文字需专门几何实现。                       | `image-processing`、`drag-drop`、`utility-process`；技术：`gpu`、`wasm`                        |
| `shapes`              | 图形对象与选择           | 图形与创作   | 接入指南 | 画布类产品以对象 ID、变换和命中测试支持图形选择、移动和尺寸调整。                                | `image-processing`、`drag-drop`、`utility-process`；技术：`gpu`、`wasm`                        |
| `snapping`            | 对齐、网格与吸附         | 图形与创作   | 接入指南 | 流程图、设计、CAD 通过空间索引和阈值吸附支持精确定位。                                           | `image-processing`、`drag-drop`、`utility-process`；技术：`gpu`、`wasm`                        |
| `color-management`    | 颜色、取色与色彩管理     | 图形与创作   | 接入指南 | 颜色工具需区分屏幕 RGB、文档色彩空间和打印色彩；GPU 显示不保证印刷一致。                         | `image-processing`、`drag-drop`、`utility-process`；技术：`gpu`、`wasm`                        |
| `canvas-history`      | 画布撤销与重做           | 图形与创作   | 代表实验 | 画布实验记录有限笔画历史；跨重启版本和协作冲突需另建持久操作模型。                               | `image-processing`、`drag-drop`、`utility-process`；技术：`gpu`、`wasm`；实验：`canvas`        |
| `diagrams`            | 流程图与节点连线         | 图形与创作   | 接入指南 | 用图模型保存节点、端口和边，支持连接校验、布局、导航和 SVG 导出。                                | `image-processing`、`drag-drop`、`utility-process`；技术：`gpu`、`wasm`                        |
| `model-3d`            | 三维场景、材质与渲染     | 图形与创作   | 接入指南 | WebGL/Three.js、原生 CAD 内核或外部渲染器可与 Electron 融合；现有 GPU 实验只是绘制基础。         | `image-processing`、`drag-drop`、`utility-process`；技术：`gpu`、`wasm`                        |
| `mesh-constraints`    | 几何约束与工程单位       | 图形与创作   | 接入指南 | CAD/三维编辑需要约束求解、拓扑、坐标和单位系统；界面控件不能替代几何内核。                       | `image-processing`、`drag-drop`、`utility-process`；技术：`gpu`、`wasm`                        |
| `keyframes`           | 关键帧、动画与插值       | 图形与创作   | 接入指南 | 动画、视频、游戏制作通过时间轴关键帧与可选插值控制对象属性。                                     | `image-processing`、`drag-drop`、`utility-process`；技术：`gpu`、`wasm`                        |
| `timeline`            | 多轨时间线与剪辑         | 图形与创作   | 接入指南 | 剪辑产品需要工程模型、轨道、片段、裁剪、代理素材和撤销；现有 FFmpeg WAV 实验不提供剪辑器。       | `image-processing`、`drag-drop`、`utility-process`；技术：`gpu`、`wasm`                        |
| `transitions`         | 转场、合成与效果         | 图形与创作   | 接入指南 | 视频编辑把转场、效果图和音视频混合作为可重算的管线节点。                                         | `image-processing`、`drag-drop`、`utility-process`；技术：`gpu`、`wasm`                        |
| `game-loop`           | 游戏状态、规则与计分     | 图形与创作   | 代表实验 | 翻牌游戏实验展示选择、配对判定、计分、锁定和重开；实时循环、碰撞与物理需额外引擎。               | `image-processing`、`drag-drop`、`utility-process`；技术：`gpu`、`wasm`；实验：`game`          |
| `geospatial`          | 地理图层、坐标与空间查询 | 图形与创作   | 接入指南 | 地图/GIS 使用矢量/栅格图层、坐标参考系、空间索引和测量；普通画布坐标不等于地理坐标。             | `image-processing`、`drag-drop`、`utility-process`；技术：`gpu`、`wasm`                        |
| `playback`            | 音视频播放与进度         | 媒体处理     | 代表实验 | 媒体实验播放用户选择的本地音视频与教学 WAV；视频编码兼容性依 Chromium 和实际文件。               | `screen-media`、`webcam`、`power`；技术：`ffmpeg`；实验：`media`                               |
| `playlist`            | 播放队列与循环           | 媒体处理     | 代表实验 | 媒体实验提供本地播放列表、项目切换与单项循环；随机播放和远程音乐库需进一步实现。                 | `screen-media`、`webcam`、`power`；技术：`ffmpeg`；实验：`media`                               |
| `subtitles`           | 字幕、歌词与时间同步     | 媒体处理     | 接入指南 | 读取 VTT/SRT/歌词时间戳并随播放定位；格式转换和内嵌轨道需要解析库。                              | `screen-media`、`webcam`、`power`；技术：`ffmpeg`                                              |
| `audio-tracks`        | 音轨、音量与均衡         | 媒体处理     | 接入指南 | 音轨选择、静音、增益和均衡可用 Web Audio 或原生媒体管线。                                        | `screen-media`、`webcam`、`power`；技术：`ffmpeg`                                              |
| `speed`               | 速度与时间控制           | 媒体处理     | 代表实验 | 媒体实验通过 HTMLMediaElement 调整播放速率；逐帧、音高补偿和时间重映射依媒体引擎。               | `screen-media`、`webcam`、`power`；技术：`ffmpeg`；实验：`media`                               |
| `resume-playback`     | 播放位置与阅读进度       | 媒体处理     | 接入指南 | 按资源稳定 ID 保存播放/阅读位置，处理文件移动、片尾和章节更新。                                  | `screen-media`、`webcam`、`power`；技术：`ffmpeg`                                              |
| `thumbnails`          | 缩略图与预览缓存         | 媒体处理     | 接入指南 | 媒体库、文件管理和视频时间线可异步生成缩略图，并采用缓存版本与内存预算。                         | `screen-media`、`webcam`、`power`；技术：`ffmpeg`                                              |
| `waveforms`           | 波形、频谱与电平         | 媒体处理     | 接入指南 | Web Audio/FFmpeg 可分析采样形成波形或频谱；要区分实时可视化与离线包络缓存。                      | `screen-media`、`webcam`、`power`；技术：`ffmpeg`                                              |
| `transcoding`         | 转码、探测与格式兼容     | 媒体处理     | 条件接入 | 现有可选 FFmpeg/ffprobe 实验生成并探测 WAV；通用转码需固定参数模板、进度和取消。                 | `screen-media`、`webcam`、`power`；技术：`ffmpeg`                                              |
| `capture`             | 摄像头、音频与屏幕捕获   | 媒体处理     | 条件接入 | 现有截图/源列表/权限实验提供捕获基础；录制还需实际媒体轨道和输出策略。                           | `screen-media`、`webcam`、`power`；技术：`ffmpeg`                                              |
| `encode-export`       | 渲染、编码与导出任务     | 媒体处理     | 接入指南 | 视频/动画导出是可取消后台任务，需要固定编码模板、许可检查、临时文件和结果校验。                  | `screen-media`、`webcam`、`power`；技术：`ffmpeg`                                              |
| `media-catalog`       | 媒体库、元数据与资源组织 | 媒体处理     | 接入指南 | 媒体、电子书和素材库管理元数据、去重、标签、封面和来源，区别目录与实际文件。                     | `screen-media`、`webcam`、`power`；技术：`ffmpeg`                                              |
| `syntax`              | 文本、语法与编辑状态     | 开发工具     | 代表实验 | 编辑器实验展示文本操作与查找替换基础；完整语法高亮、语法树和多光标可接 Monaco/CodeMirror。       | `webcontents-tools`、`utility-process`、`debugger-protocol`；技术：`plugins`；实验：`editor`   |
| `formatting`          | 格式化与代码规范         | 开发工具     | 接入指南 | 格式化器以文件类型和明确配置执行，修改作为一个可撤销事务。                                       | `webcontents-tools`、`utility-process`、`debugger-protocol`；技术：`plugins`                   |
| `completion`          | 补全、跳转与语言服务     | 开发工具     | 接入指南 | LSP/Monaco Worker 可提供补全、定义和重命名；每次结果与文档版本关联。                             | `webcontents-tools`、`utility-process`、`debugger-protocol`；技术：`plugins`                   |
| `diagnostics`         | 错误诊断与调试           | 开发工具     | 接入指南 | 可通过 LSP、DAP、CDP 或固定诊断子进程接入错误列表、断点和调试控制。                              | `webcontents-tools`、`utility-process`、`debugger-protocol`；技术：`plugins`                   |
| `diff`                | 文本差异与合并           | 开发工具     | 接入指南 | 按行/字符计算差异，提供三方合并和冲突块；当前笔记冲突检测不自动合并内容。                        | `webcontents-tools`、`utility-process`、`debugger-protocol`；技术：`plugins`                   |
| `git`                 | 版本控制与变更提交       | 开发工具     | 接入指南 | 可用受控 Git 子进程/libgit2 集成状态、差异、暂存、提交和同步，凭据交给安全后端。                 | `webcontents-tools`、`utility-process`、`debugger-protocol`；技术：`plugins`                   |
| `sql-editor`          | SQL 查询与结果表         | 开发工具     | 接入指南 | SQLite/数据库驱动可连接查询引擎；任意 SQL 执行需要只读模式、参数和资源限制。                     | `webcontents-tools`、`utility-process`、`debugger-protocol`；技术：`plugins`                   |
| `db-connections`      | 数据库连接与凭据         | 开发工具     | 接入指南 | 数据库客户端需要驱动生命周期、TLS、SSH/代理、连接池和安全凭据管理。                              | `webcontents-tools`、`utility-process`、`debugger-protocol`；技术：`plugins`                   |
| `request-runner`      | HTTP/API 调试与集合      | 开发工具     | 接入指南 | 现有 HTTPS 请求实验展示网络调用基础；API 集合、环境、断言、证书和代理需独立模型。                | `webcontents-tools`、`utility-process`、`debugger-protocol`；技术：`plugins`                   |
| `terminal`            | 受控终端与命令诊断       | 开发工具     | 代表实验 | 终端实验执行固定诊断命令并展示输出；它不提供任意 Shell、PTY、SSH 或完整 ANSI 终端。              | `webcontents-tools`、`utility-process`、`debugger-protocol`；技术：`plugins`；实验：`terminal` |
| `browser-navigation`  | 浏览器导航与受控页面     | 开发工具     | 代表实验 | 浏览器实验以受控 WebContentsView 打开允许页面；页面无应用 Node/IPC 权限。                        | `webcontents-tools`、`utility-process`、`debugger-protocol`；技术：`plugins`；实验：`browser`  |
| `bookmarks`           | 书签、标签页与会话恢复   | 开发工具     | 代表实验 | 浏览器实验保存/删除本地允许地址书签；真实多标签、分组、隐私与会话恢复需扩展。                    | `webcontents-tools`、`utility-process`、`debugger-protocol`；技术：`plugins`；实验：`browser`  |
| `model-management`    | 模型与运行时检测         | 智能工作流   | 条件接入 | 现有 Ollama 模型检测把服务可达、模型存在和实际生成分开；下载/分发模型需另管许可与磁盘。          | `local-ai`、`utility-process`、`context-bridge`；技术：`ollama`、`onnx`                        |
| `ai-chat`             | 模型对话与流式输出       | 智能工作流   | 条件接入 | 现有可选 Ollama 生成调用本机已安装模型；聊天上下文、流式协议和恢复需受限状态机。                 | `local-ai`、`utility-process`、`context-bridge`；技术：`ollama`、`onnx`                        |
| `retrieval`           | 知识检索与来源引用       | 智能工作流   | 接入指南 | 可组合现有 SQLite 搜索和模型，用检索片段回答；向量嵌入、排序与引用验证需进一步接入。             | `local-ai`、`utility-process`、`context-bridge`；技术：`ollama`、`onnx`                        |
| `agent-plan`          | Agent 计划与执行记录     | 智能工作流   | 代表实验 | Agent 实验由固定受控计划执行学习任务；计划来自确定规则，未接 LLM 自动规划。                      | `local-ai`、`utility-process`、`context-bridge`；技术：`ollama`、`onnx`；实验：`agent`         |
| `tool-approval`       | 工具权限与执行确认       | 智能工作流   | 代表实验 | Agent 的读写/外部动作要校验工具名、参数、目标范围和用户意图；执行和生成文本分离。                | `local-ai`、`utility-process`、`context-bridge`；技术：`ollama`、`onnx`；实验：`agent`         |
| `structured-output`   | 结构化输出与工作流       | 智能工作流   | 接入指南 | 用 JSON Schema 和领域校验承接模型/外部工具结果；有效 JSON 不保证业务语义正确。                   | `local-ai`、`utility-process`、`context-bridge`；技术：`ollama`、`onnx`                        |
| `ocr`                 | OCR 与文字定位           | 智能工作流   | 接入指南 | Tesseract、ONNX 或云 OCR 可融入截图/PDF 工作流；现有截图不等于文字识别。                         | `local-ai`、`utility-process`、`context-bridge`；技术：`ollama`、`onnx`                        |
| `translation`         | 翻译与术语表             | 智能工作流   | 接入指南 | Argos 等本地翻译可接 Python Sidecar；语言包首次下载、双向模型和离线依赖需明确。                  | `local-ai`、`utility-process`、`context-bridge`；技术：`ollama`、`onnx`                        |
| `downloads`           | 下载与进度               | 系统与任务   | 接入指南 | 现有 HTTPS 下载实验展示进度和取消；断点续传、多源与种子可接 aria2 受限 RPC。                     | `files`、`download`、`performance`；技术：`os-bridge`、`go`                                    |
| `transfer-queue`      | 传输队列与并发           | 系统与任务   | 接入指南 | 下载/同步/导出共享排队、暂停、重试、带宽和并发模型，任务 ID 与 UI 生命周期分离。                 | `files`、`download`、`performance`；技术：`os-bridge`、`go`                                    |
| `integrity`           | 哈希、去重与完整性       | 系统与任务   | 接入指南 | 对文件或数据分块计算摘要，处理去重、下载校验、同步和备份验证。                                   | `files`、`download`、`performance`；技术：`os-bridge`、`go`                                    |
| `archives`            | 压缩、解压与归档         | 系统与任务   | 接入指南 | 可接 7-Zip/libarchive；限制路径穿越、解压膨胀、密码及可读/可写格式。                             | `files`、`download`、`performance`；技术：`os-bridge`、`go`                                    |
| `remote-control`      | 远程桌面与输入转发       | 系统与任务   | 接入指南 | 远程协助需要捕获、编码、网络、输入注入和授权；Electron 屏幕源 API 不自动提供系统输入注入。       | `files`、`download`、`performance`；技术：`os-bridge`、`go`                                    |
| `system-health`       | 系统诊断与资源监控       | 系统与任务   | 现有能力 | 现有系统信息、应用指标和追踪实验可以观察本应用；全系统硬件/磁盘监控需平台 SDK。                  | `files`、`download`、`performance`；技术：`os-bridge`、`go`                                    |
| `cleanup`             | 磁盘分析与安全清理       | 系统与任务   | 接入指南 | 电脑管家/文件工具先分析用户授权目录，再预览清理范围并支持撤回；不提供一键猜测删除。              | `files`、`download`、`performance`；技术：`os-bridge`、`go`                                    |
| `malware`             | 文件安全扫描             | 系统与任务   | 接入指南 | 可接 ClamAV 固定扫描器与签名库；扫描样例不能宣称实时防护或零误报。                               | `files`、`download`、`performance`；技术：`os-bridge`、`go`                                    |
| `signature-updates`   | 规则库与模型包更新       | 系统与任务   | 接入指南 | 防病毒、OCR、翻译、词典和模型都需要独立版本、完整性/签名验证与回退。                             | `files`、`download`、`performance`；技术：`os-bridge`、`go`                                    |
| `permissions`         | 能力检测与权限管理       | 系统与任务   | 现有能力 | 现有系统/会话媒体权限检测展示支持、不支持和拒绝；每个业务动作按最小权限申请。                    | `files`、`download`、`performance`；技术：`os-bridge`、`go`                                    |
| `proxy`               | 网络、代理与证书         | 系统与任务   | 接入指南 | 网络客户端需要代理来源、TLS、企业证书、超时和离线反馈；不默认关闭证书校验。                      | `files`、`download`、`performance`；技术：`os-bridge`、`go`                                    |
| `devices`             | USB、HID、串口与蓝牙     | 系统与任务   | 条件接入 | 现有课程说明 Chromium/平台设备权限；协议解析、驱动、拔插和生产设备测试要分别完成。               | `files`、`download`、`performance`；技术：`os-bridge`、`go`                                    |
| `updates`             | 应用更新与发布渠道       | 产品工程     | 现有能力 | 现有 GitHub Releases 更新链路区分检查、下载和安装；业务数据兼容和平台签名仍需回归。              | `security`、`logs`、`updates`、`release-ci`；技术：`plugins`、`node-api`                       |
| `packaging`           | 安装、签名与 CI 发布     | 产品工程     | 现有能力 | 现有多平台构建配置提供安装包；无账号签名的信任限制、证书、公证和资源许可见发布文档。             | `security`、`logs`、`updates`、`release-ci`；技术：`plugins`、`node-api`                       |
| `logs`                | 日志、诊断包与隐私       | 产品工程     | 现有能力 | 现有本地结构化日志/导出可定位问题；记录 action、任务 ID 和错误码，避免秘密与个人内容。           | `security`、`logs`、`updates`、`release-ci`；技术：`plugins`、`node-api`                       |
| `crash-recovery`      | 崩溃收集与恢复           | 产品工程     | 现有能力 | 现有 crashReporter、错误记录与渲染窗口恢复实验；远程崩溃收集需用户同意和接收服务。               | `security`、`logs`、`updates`、`release-ci`；技术：`plugins`、`node-api`                       |
| `sandbox`             | 进程隔离与受控 IPC       | 产品工程     | 现有能力 | 现有 contextIsolation、sandbox、动作白名单和参数校验限定页面能调用的系统能力。                   | `security`、`logs`、`updates`、`release-ci`；技术：`plugins`、`node-api`                       |
| `navigation-security` | 链接、导航与会话安全     | 产品工程     | 现有能力 | 现有 URL/导航策略、CSP 和会话权限限制外部页面；浏览器、邮件、Agent 输出都按不可信输入处理。      | `security`、`logs`、`updates`、`release-ci`；技术：`plugins`、`node-api`                       |
| `plugins`             | 插件与扩展治理           | 产品工程     | 接入指南 | 受控插件需要清单、版本、能力授权、隔离进程和资源预算；Electron 不自带安全插件市场。              | `security`、`logs`、`updates`、`release-ci`；技术：`plugins`、`node-api`                       |

## 场景和功能对照表

这一宽表压缩展示全部 466 条多对多关系，每个场景都有至少 10 项核心/支撑功能。应用内可以按场景、功能和角色筛选逐条关系，也可以导出数据继续分析。

| 场景                                | 核心功能 core                                                                                            | 支撑功能 support                                                 | 扩展功能 advanced             |
| ----------------------------------- | -------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------- | ----------------------------- |
| 办公套件与文档协作 `office`         | `rich-text`、`templates`、`spellcheck`、`track-changes`、`print-pdf`、`sheet-grid`                       | `menus`、`shortcuts`、`autosave`、`import-export`                | `history`、`plugins`          |
| 电子表格与数据分析 `spreadsheet`    | `sheet-grid`、`sheet-formulas`、`filter-sort`、`reports`、`import-export`、`history`                     | `menus`、`local-storage`、`clipboard`、`dialogs`                 | `large-list`                  |
| 即时通信与团队聊天 `im`             | `conversations`、`messages`、`send-queue`、`receipts`、`attachments`、`fulltext-search`                  | `notifications`、`badges`、`local-storage`、`sandbox`            | `groups`、`presence`          |
| 远程会议与协作 `meeting`            | `calls`、`screen-share`、`device-select`、`recording`、`invitations`、`calendar`                         | `notifications`、`permissions`、`power`、`logs`                  | `groups`                      |
| 邮件与统一收件箱 `email`            | `mail-rules`、`conversations`、`attachments`、`fulltext-search`、`tags`、`sync`                          | `notifications`、`encryption`、`navigation-security`、`settings` | `malware`、`proxy`            |
| 日历与日程管理 `calendar`           | `calendar`、`recurrence`、`tasks`、`invitations`、`import-export`、`sync`                                | `notifications`、`local-storage`、`power`、`deep-links`          | `backup`                      |
| 待办与项目管理 `tasks`              | `tasks`、`tags`、`filter-sort`、`calendar`、`notifications`、`reports`                                   | `local-storage`、`autosave`、`deep-links`、`command-palette`     | `sync`                        |
| 笔记与知识管理 `notes`              | `rich-text`、`autosave`、`fulltext-search`、`tags`、`attachments`、`history`                             | `local-storage`、`import-export`、`menus`、`shortcuts`           | `conflicts`                   |
| PDF 阅读、标注与文档工具 `pdf`      | `pdf-view`、`pdf-annotations`、`print-pdf`、`fulltext-search`、`ocr`、`attachments`                      | `dialogs`、`find-zoom`、`bookmarks`、`local-storage`             | `encryption`                  |
| 代码与文本编辑器 `editor`           | `syntax`、`formatting`、`completion`、`diagnostics`、`diff`、`git`                                       | `local-storage`、`file-watch`、`shortcuts`、`sandbox`            | `plugins`                     |
| 终端与命令工具 `terminal`           | `terminal`、`request-runner`、`diagnostics`、`db-connections`、`logs`、`proxy`                           | `shortcuts`、`clipboard`、`theme`、`multi-window`                | `encryption`                  |
| 浏览器与网页工作台 `browser`        | `browser-navigation`、`bookmarks`、`downloads`、`navigation-security`、`proxy`、`sandbox`                | `find-zoom`、`shortcuts`、`theme`、`multi-window`                | `plugins`                     |
| 数据库客户端与数据管理 `database`   | `db-connections`、`sql-editor`、`reports`、`import-export`、`migrations`、`diff`                         | `encryption`、`large-list`、`local-storage`、`logs`              | `backup`                      |
| 开发调试与 API 工具 `devtools`      | `request-runner`、`diagnostics`、`terminal`、`system-health`、`logs`、`plugins`                          | `sandbox`、`menus`、`shortcuts`、`proxy`                         | `crash-recovery`、`packaging` |
| 图片查看与编辑 `image`              | `raster-transform`、`image-filters`、`thumbnails`、`color-management`、`import-export`、`canvas-history` | `dialogs`、`drag-drop`、`find-zoom`、`clipboard`                 | `layers`                      |
| 画板、绘图与数字绘画 `painting`     | `brushes`、`layers`、`canvas-history`、`color-management`、`vector-paths`、`shapes`                      | `shortcuts`、`local-storage`、`autosave`、`import-export`        | `devices`                     |
| 矢量设计与 UI 素材 `design`         | `vector-paths`、`shapes`、`layers`、`snapping`、`templates`、`color-management`                          | `clipboard`、`drag-drop`、`history`、`import-export`             | `track-changes`               |
| 流程图、思维导图与白板 `diagram`    | `diagrams`、`shapes`、`snapping`、`vector-paths`、`templates`、`rich-text`                               | `local-storage`、`autosave`、`shortcuts`、`print-pdf`            | `structured-output`           |
| 视频播放器 `video`                  | `playback`、`playlist`、`subtitles`、`audio-tracks`、`speed`、`resume-playback`                          | `fullscreen`、`power`、`drag-drop`、`permissions`                | `transcoding`                 |
| 音乐播放器与声音工具 `music`        | `playback`、`playlist`、`audio-tracks`、`waveforms`、`media-catalog`、`resume-playback`                  | `notifications`、`tray`、`badges`、`shortcuts`                   | `transcoding`                 |
| 视频剪辑与后期制作 `video-edit`     | `timeline`、`transitions`、`keyframes`、`waveforms`、`encode-export`、`transcoding`                      | `autosave`、`history`、`local-storage`、`power`                  | `model-3d`                    |
| 素材与个人媒体库 `media-library`    | `media-catalog`、`tags`、`fulltext-search`、`thumbnails`、`integrity`、`file-watch`                      | `local-storage`、`filter-sort`、`import-export`、`large-list`    | `sync`                        |
| CAD、三维与工程设计 `cad3d`         | `model-3d`、`mesh-constraints`、`shapes`、`layers`、`keyframes`、`encode-export`                         | `devices`、`window-layout`、`history`、`import-export`           | `plugins`                     |
| 游戏与互动体验 `game`               | `game-loop`、`shapes`、`audio-tracks`、`keyframes`、`fullscreen`、`local-storage`                        | `shortcuts`、`power`、`settings`、`theme`                        | `plugins`                     |
| 游戏制作与关卡编辑 `game-dev`       | `game-loop`、`model-3d`、`keyframes`、`diagrams`、`diagnostics`、`encode-export`                         | `attachments`、`migrations`、`sandbox`、`plugins`                | `git`                         |
| Agent 与智能工作台 `agent`          | `agent-plan`、`tool-approval`、`retrieval`、`model-management`、`ai-chat`、`structured-output`           | `logs`、`sandbox`、`encryption`、`local-storage`                 | `plugins`                     |
| 文件管理与桌面资源 `file-manager`   | `attachments`、`import-export`、`file-watch`、`integrity`、`cleanup`、`thumbnails`                       | `dialogs`、`drag-drop`、`context-menu`、`menus`                  | `archives`                    |
| 压缩与归档工具 `archive`            | `archives`、`encryption`、`integrity`、`transfer-queue`、`import-export`、`attachments`                  | `dialogs`、`drag-drop`、`logs`、`permissions`                    | `malware`                     |
| 下载与传输管理 `download`           | `downloads`、`transfer-queue`、`integrity`、`proxy`、`archives`、`navigation-security`                   | `notifications`、`badges`、`power`、`local-storage`              | `malware`                     |
| 文件同步与备份客户端 `sync`         | `sync`、`conflicts`、`integrity`、`transfer-queue`、`backup`、`encryption`                               | `file-watch`、`logs`、`tray`、`login`                            | `migrations`                  |
| 远程桌面与电脑协助 `remote-desktop` | `remote-control`、`screen-share`、`device-select`、`calls`、`attachments`、`proxy`                       | `permissions`、`encryption`、`power`、`window-layout`            | `logs`                        |
| 电脑管家与系统维护 `maintenance`    | `system-health`、`cleanup`、`devices`、`logs`、`login`、`backup`                                         | `permissions`、`tray`、`notifications`、`settings`               | `crash-recovery`              |
| 安全扫描与隐私工具 `security`       | `malware`、`signature-updates`、`integrity`、`encryption`、`navigation-security`、`sandbox`              | `permissions`、`logs`、`notifications`、`updates`                | `backup`                      |
| 密码管理与凭据工具 `passwords`      | `vault`、`encryption`、`integrity`、`clipboard`、`backup`、`sync`                                        | `login`、`power`、`accessibility`、`settings`                    | `sandbox`                     |
| 截图识字与文档数字化 `ocr`          | `ocr`、`raster-transform`、`pdf-view`、`structured-output`、`translation`、`import-export`               | `dialogs`、`clipboard`、`encryption`、`local-storage`            | `signature-updates`           |
| 翻译与语言学习工具 `translation`    | `translation`、`model-management`、`signature-updates`、`rich-text`、`structured-output`、`history`      | `clipboard`、`shortcuts`、`local-storage`、`settings`            | `ocr`                         |
| 启动器与快捷操作 `launcher`         | `command-palette`、`shortcuts`、`deep-links`、`context-menu`、`window-layout`、`login`                   | `tray`、`theme`、`accessibility`、`settings`                     | `plugins`                     |
| 地图、GIS 与空间工具 `maps`         | `geospatial`、`layers`、`shapes`、`media-catalog`、`fulltext-search`、`reports`                          | `local-storage`、`import-export`、`window-layout`、`large-list`  | `model-3d`                    |
| 教学、复习与培训客户端 `education`  | `tasks`、`recurrence`、`rich-text`、`media-catalog`、`playback`、`reports`                               | `local-storage`、`notifications`、`shortcuts`、`accessibility`   | `ai-chat`                     |
| 记账、预算与财务客户端 `finance`    | `ledger`、`reports`、`sheet-formulas`、`filter-sort`、`recurrence`、`history`                            | `encryption`、`backup`、`print-pdf`、`local-storage`             | `migrations`                  |
| 电子书与阅读器 `ebook`              | `media-catalog`、`bookmarks`、`resume-playback`、`pdf-view`、`fulltext-search`、`thumbnails`             | `find-zoom`、`theme`、`local-storage`、`devices`                 | `translation`                 |
| 直播、录屏与内容制作 `live`         | `capture`、`recording`、`screen-share`、`audio-tracks`、`encode-export`、`transitions`                   | `proxy`、`power`、`shortcuts`、`badges`                          | `layers`                      |

## 代表实验的选择与进程分工

这 10 个实验分别突出文档模型、异步投递、时间与交换格式、修订、远程页面隔离、像素与历史、媒体生命周期、游戏状态、进程执行和工具确认。选择它们是为了让学习者比较不同业务闭环的实现方式。

| 实验 ID       | 业务闭环                     | 渲染进程                         | 主进程                                   | 引擎或协议                        | 外部服务与扩展                                 |
| ------------- | ---------------------------- | -------------------------------- | ---------------------------------------- | --------------------------------- | ---------------------------------------------- |
| `spreadsheet` | 报价表编辑、公式、保存与 CSV | 网格输入、依赖重算、草稿状态     | 字段/版本校验、串行原子保存              | 有限公式解析器、CSV 转义          | 无业务后端；大型表格可接专门表格引擎           |
| `chat`        | 本地 Alice/Bob 双窗口消息    | 订阅、显示、送达和已读确认       | 窗口身份、持久队列、幂等与定向投递       | IPC 事件、clientId、单调状态      | 远程 IM 需账户、消息存储、WebSocket/同步与推送 |
| `calendar`    | 日程保存、运行提醒、ICS 导出 | 时间输入、日程列表、提醒开关     | UTC 校验、保存、运行期定时、导出         | RFC 5545 序列化                   | CalDAV、重复日历和系统永久提醒另接             |
| `editor`      | 文本查找替换、草稿和修订     | 文本模型、选区、撤销/重做        | 乐观版本检查、有限历史                   | 字面查找与安全文本呈现            | LSP/DAP、协同和项目索引另接                    |
| `browser`     | 允许页面与本地书签           | 地址选择、书签、工作区导航       | URL 校验、隔离 WebContentsView           | Chromium 页面/会话                | 需要网页网络；通用标签和历史模型另接           |
| `canvas`      | 指针绘图、图像处理、PNG      | Canvas、笔迹、图像操作与快照     | 保存导出文件的权限边界                   | Canvas 2D、像素灰度算法           | 无业务后端；矢量、图层和压感引擎另接           |
| `media`       | 本地音视频列表与 WAV         | 文件选择、播放、进度、速率、音量 | 需要时受控导出文件                       | HTMLMediaElement、PCM16 RIFF/WAVE | 无业务后端；FFmpeg 是独立可选实验              |
| `game`        | 翻牌配对、计步与重开         | 卡牌 UI、锁定状态、有限定时器    | 本例不需要系统执行                       | 纯状态转换与规则                  | 无业务后端；实时物理/联机需引擎与服务          |
| `terminal`    | 四个只读诊断命令             | 命令选择、结果与取消             | 白名单、固定参数、输出/时间预算          | 固定子进程/诊断逻辑               | 无任意 Shell、PTY、SSH；接入它们需独立权限设计 |
| `agent`       | 审查固定计划后创建学习摘要   | 计划预览、确认、步骤与结果       | 窗口所属计划、有效期、单次执行、笔记事务 | 确定模板与工具状态机              | 不调用 LLM；可选模型需另接策略与真实模型       |

业务状态保存在独立的 `business.json`，原有笔记和任务继续使用 `workspace.json`。两者由主进程管理；页面不会获得任意文件路径或运行任意工具的权限。浏览器页面、媒体文件、模型输出和导入内容始终经过对应边界的校验。

### 1. 办公报价表：输入、计算、版本和交换

源码：[SpreadsheetEditor.tsx](../src/business/SpreadsheetEditor.tsx)、[engines.ts](../src/business/engines.ts)、[business-store.ts](../electron/business-store.ts)。

1. 打开 `spreadsheet`，观察 5 行 6 列报价表、输入与结果分离、版本和未保存状态。
2. 阅读 `recalculateSheet`：先分词，再按运算优先级解析，单元格引用通过递归与缓存重算。支持有限四则运算、括号、单元格以及 `SUM` / `AVG` 范围；不会执行 JavaScript。
3. 修改 B2 或 C2，观察 D2、F2 和汇总联动。原始例中 B2=49、C2=2、D2=98、F2=88；把 B2 改为 50 后 D2=100、F2=90。
4. 分别输入 `=F9`、`=B2/0`、自引用，观察 `#REF!`、`#DIV/0!`、`#CYCLE!`，其他不依赖的单元格继续计算。
5. 保存时传 `expectedRevision`，主进程从最新状态检查版本并原子保存。在两个窗口制造旧版本提交，确认显示冲突且保留草稿。
6. 导出 CSV，核对输出为计算结果，逗号、引号和换行正确转义，危险文本以防公式注入方式处理。导出文件不保留公式依赖模型。
7. 重启后核对已保存表格。扩展 Excel 兼容、多工作表、虚拟化和图表时，保留解析、模型、渲染、交换格式的独立边界。

失败路径与验证：非法公式应成为单元格错误；旧版本不能覆盖新版本；取消保存不显示已保存；导出后用普通文本工具核对真实字节。

### 2. 即时通信：本地身份、队列、回执与去重

源码：[ConnectedLabs.tsx](../src/business/ConnectedLabs.tsx)、[business.ts](../electron/business.ts)、[business-policy.ts](../electron/business-policy.ts)、[business-store.ts](../electron/business-store.ts)。

1. 主窗口进入 `chat`，点击加入 Alice。主进程把身份绑定到调用窗口，消息载荷不能随意宣称发送者。
2. 先不打开 Bob，发送一条消息，观察 `queued`；记录已经写入本地持久队列。
3. 点击“打开 Bob 会话窗口”，在新窗口加入 Bob，观察在线角色和历史消息重放。
4. Bob 接收消息后自动发送 `delivered` ACK，Alice 状态更新。这个 ACK 表示本地接收窗口已经接收消息。
5. 在 Bob 手动确认已读，观察 `read`。送达、已读和系统通知是三个不同事件，状态不会从已读退回排队。
6. 对照 `clientId` 去重逻辑，用同一请求 ID 重发应该返回同一条消息；以相同 ID 改写正文应被拒绝。不能靠新 ID 达到重试去重。
7. 关闭 Bob 再发送、重开再加入；确认消息不丢失、旧订阅被释放、其他未加入窗口不会获得聊天正文。

失败路径与验证：未加入角色拒绝发送；一个角色只能被一个活跃窗口占用；发送者不能给自己的消息伪造接收回执。接远程 IM 时，将本地投递适配器替换为消息服务，补充账户、服务端持久确认、游标、分页、推送和加密。

### 3. 日历：时间范围、运行提醒和 RFC 5545

源码：[ConnectedLabs.tsx](../src/business/ConnectedLabs.tsx)、[business-policy.ts](../electron/business-policy.ts)、[business.ts](../electron/business.ts)。

1. 打开 `calendar`，输入标题和起止时间，观察界面本地时间与传输 ISO 时间的关系。
2. 主进程验证时间与范围，规范化为 UTC，为事件保存独立 ID、UID、修订和更新时间。
3. 保存事件后查看列表，再用旧修订修改同一事件，观察冲突反馈；删除事件不应被旧草稿复活。
4. 明确开启“本次运行提醒”，为即将开始的事件观察通知和运行状态。关闭应用后没有永久系统计划任务，重开需重新启用。
5. 导出 ICS，核对 `BEGIN:VCALENDAR`、`VERSION:2.0`、`PRODID` 和 `VEVENT` 中的 `UID`、`DTSTAMP`、`DTSTART`、`DTEND`；日期时间以 UTC `Z` 形式写出。
6. 使用含中文、逗号、分号、反斜杠与换行的标题/说明，核对 TEXT 转义、CRLF 和 UTF-8 字符边界。RFC 5545 建议内容行不超过 75 octets，不是 75 个字符；折行以 CRLF 后空格延续。
7. 用支持 iCalendar 的日历软件导入文件，核对时间、标题和说明；重复规则、时区组件、邀请/会议室和 CalDAV 同步继续按独立规则接入。

标准：[内容行与折行 §3.1](https://www.rfc-editor.org/rfc/rfc5545#section-3.1)、[TEXT §3.3.11](https://www.rfc-editor.org/rfc/rfc5545#section-3.3.11)、[VEVENT §3.6.1](https://www.rfc-editor.org/rfc/rfc5545#section-3.6.1)。TEXT 中反斜杠、逗号、分号和换行需要转义；冒号不使用反斜杠转义。

失败路径与验证：拒绝非法或倒置范围；取消导出不报完成；长中文行不破坏 UTF-8；事件变更、结束应用和窗口销毁时清理提醒。

### 4. 文本编辑器：草稿、查找与保存历史

源码：[SpreadsheetEditor.tsx](../src/business/SpreadsheetEditor.tsx)、[engines.ts](../src/business/engines.ts)、[business-store.ts](../electron/business-store.ts)。

1. 打开 `editor`，修改文本与标题，观察当前草稿和已保存修订的不同状态。
2. 运行字面查找，观察选区和循环查找；输入特殊符号不会自动变成正则表达式。
3. 替换文本后撤销/重做，检查一次编辑的状态转换；新的编辑应清理旧重做分支。
4. 保存当前修订，主进程验证 `expectedRevision`，写入独立编辑器记录和有限历史。
5. 查看历史版本，把历史内容恢复到当前草稿，再明确保存新修订；历史记录不因为“恢复”被静默删除。
6. 在两个窗口同时修改，验证旧版本提交被拒绝，用户可以保留草稿并读取最新状态。
7. 放入 `<script>` 或 HTML 内容，观察它始终作为文本显示。接 Monaco/CodeMirror、LSP/DAP、工程目录和 Git 时保持文本模型与权限分离。

失败路径与验证：空查询、超长内容和版本冲突有明确处理；页面重载后恢复的是已保存内容；撤销历史和持久修订是两种不同机制。

### 5. 浏览器：可信工作区与远程页面的隔离

源码：[ConnectedLabs.tsx](../src/business/ConnectedLabs.tsx)、[native.ts](../electron/native.ts)、[native-policy.ts](../electron/native-policy.ts)。

1. 打开 `browser`，从界面提供的允许 HTTPS 地址中选择文档页。
2. 阅读主进程 URL 校验，检查协议、主机与导航范围；不能把任意字符串传给 `shell` 或网页视图。
3. 打开独立 `WebContentsView`，观察 Chromium 网页与 React 工作区的不同生命周期。
4. 保存/删除本地书签，重启后核对；书签重新打开也经过相同 URL 校验。
5. 尝试非法协议、非允许主机和跳转，确认远程网页不能调用应用 `preload` 桥接或任意本地文件能力。
6. 关闭网页视图，确认视图、相关资源和事件被释放，回到工作区。扩展标签页、分组、历史与隐私会话时，为每个视图维护独立身份。

失败路径与验证：加载失败给出真实状态；旧视图关闭后不继续覆盖新视图；网页按钮不能绕过主进程策略。

### 6. 图片与画板：像素、笔迹、快照与真实 PNG

源码：[CanvasMedia.tsx](../src/business/CanvasMedia.tsx)、[engines.ts](../src/business/engines.ts)、[labs.ts](../src/business/labs.ts)。

1. 进入 `canvas`，用鼠标/指针绘制笔迹，调整颜色和粗细，观察 CSS 显示尺寸与画布像素坐标的换算。
2. 阅读 `setPointerCapture` 和 pointer ID 管理，验证移出画布、松开、取消事件不会留下“持续绘制”状态。
3. 选择不超过 5 MB 的 PNG/JPEG；解码与尺寸校验后进入画布，文件由用户提供。
4. 执行中心 70% 裁剪、90° 旋转适配、缩放和灰度，比较像素处理与单纯 CSS 变换的区别。
5. 撤销/重做图像操作或笔画，观察最多 20 份快照；新编辑清除重做分支。
6. 导出真实 PNG，用图片工具重新打开，核对内容和尺寸；桌面导出经过受控文件接口。
7. 切换实验/关闭窗口，清理图像、临时 URL、指针状态和历史。接图层、矢量、压感、GPU 或原生图像库时，重新定义操作模型。

失败路径与验证：文件类型/体积/像素预算不合法时保持可恢复界面；取消选择不改变图像；导出失败不显示完成。快照历史是本次实验内的有限撤销，不是持久版本库。

### 7. 媒体播放：格式、列表与资源生命周期

源码：[CanvasMedia.tsx](../src/business/CanvasMedia.tsx)、[engines.ts](../src/business/engines.ts)、[Hybrid.tsx](../src/pages/Hybrid.tsx)。

1. 打开 `media`，生成教学 WAV，或由用户选择有限大小的本地音视频文件加入列表。
2. 阅读 `createToneWav`：写 RIFF/WAVE 头、PCM16 单声道采样与短淡入淡出。这条路径不要求安装 FFmpeg。
3. 创建受控 Blob URL，等待媒体元数据后显示真实时长；没有元数据时不能显示虚假进度。
4. 播放、暂停、定位，调节音量与播放速率，核对时间来自媒体时钟。
5. 切换列表项，停止旧媒体并释放 URL；离开实验不继续播放。
6. 选择不受 Chromium 支持的格式，观察真实错误。对照“技术融合”的 FFmpeg/ffprobe 检测、生成与探测，把播放和转码分开验证。
7. 扩展字幕、音轨、波形、媒体库或剪辑时，分别接解析、解码、分析和编码管线，并增加取消、磁盘容量及格式许可检查。

失败路径与验证：自动播放限制、解码失败和文件拒绝都是可显示状态；切换不会同时播放多个资源；文件输出成功后再报告导出完成。

### 8. 游戏：纯规则、状态锁定与定时器

源码：[GameLab.tsx](../src/business/GameLab.tsx)、[engines.ts](../src/business/engines.ts)。

1. 进入 `game`，观察成对卡牌、当前翻开卡、已配对集合和步数。
2. 翻第一张，再翻第二张，纯函数根据状态判断是否允许操作和是否匹配。
3. 配对成功后锁定卡牌；失败时短暂显示后盖回。等待期间连续点击不能翻开第三张。
4. 检查步数和完成状态，避免把 React 渲染次数当成玩家操作次数。
5. 在错配等待中重开，确认旧定时器不会修改新牌组；离开页面也要释放定时器。
6. 用固定随机种子/可重复牌组验证状态转换，再扩展动画、音效、存档或联机。实时游戏循环和物理引擎属于独立接入。

失败路径与验证：重复点击已配对或已翻卡不增加状态；重开清空旧选择；游戏规则不依赖全局可变 UI 状态。

### 9. 受限诊断终端：输入不是 Shell 代码

源码：[ConnectedLabs.tsx](../src/business/ConnectedLabs.tsx)、[business.ts](../electron/business.ts)、[business-policy.ts](../electron/business-policy.ts)。

1. 进入 `terminal`，查看四个允许命令：`help`、`version`、`date`、`list-workspace`。
2. 选择命令并执行，渲染端传命令 ID，主进程检查名称、窗口所属任务和并发限制。
3. 主进程使用固定执行路径与参数或内置诊断逻辑；目录列表范围为应用数据目录，输入不会拼进 Shell 字符串。
4. 阅读输出、耗时和结果，检查 UTF-8、退出状态、输出预算、超时与取消路径。
5. 尝试未知命令、额外路径和任意命令串，确认在执行前拒绝；关闭窗口时停止所属任务。
6. 接 xterm.js + node-pty、SSH 或远程终端前，重新设计会话、PTY 尺寸、ANSI、进程组取消、凭据和用户授权，不把本例改为任意字符串执行。

失败路径与验证：缺少系统命令时明确返回不可用；取消不报成功；输出不无限增长；目录列表不会越出应用管理目录。

### 10. 受控本地工作流：计划、确认与提交点

源码：[ConnectedLabs.tsx](../src/business/ConnectedLabs.tsx)、[business-policy.ts](../electron/business-policy.ts)、[business.ts](../electron/business.ts)、[store.ts](../electron/store.ts)。

1. 进入 `agent`，读取笔记与任务摘要，生成固定的三步学习工作流计划。
2. 阅读计划内容和拟创建笔记；计划是确定模板，不是模型生成的工具请求。
3. 检查计划绑定当前窗口、独立 plan ID、有效期和状态。其他窗口不能复用该计划。
4. 用户明确批准后执行，主进程验证允许动作并进入 `running`，通过已有笔记事务创建学习摘要。
5. 观察真实步骤和完成结果，进入原有笔记工作区核对新笔记。正文来自工作区快照与固定格式，不伪造模型推理。
6. 在提交点前取消/关闭窗口，确认未写入；事务进入提交后不能声称已经撤回。重复运行完成计划不能重复创建笔记。
7. 继续接 Ollama、MCP 或远程工具时，增加 schema、目标范围、来源、敏感动作确认、执行审计和模型失败处理，保持“计划内容”和“真实执行”两种证据。

失败路径与验证：未批准、过期、跨窗口和重复执行被拒绝；失败不报完成；取消状态与实际是否已提交一致。

## 从实验扩展到产品的接入顺序

| 层级     | 需要新增的内容                                  | 可以复用的项目能力                               | 验证重点                           |
| -------- | ----------------------------------------------- | ------------------------------------------------ | ---------------------------------- |
| 领域模型 | 文档/消息/事件/素材/任务的 ID、版本、关系和状态 | TypeScript DTO、工作区与 business store          | 不把页面状态当持久业务事实         |
| 交互层   | 场景页面、选择、撤销、列表与焦点                | React、现有 UI、菜单与快捷键                     | 脏状态、错误恢复、键盘与读屏       |
| 引擎层   | 编辑器、绘图、媒体、数据库、OCR/模型或游戏引擎  | Wasm、GPU、SQLite、Node-API、Python、FFmpeg 路线 | 输入限制、取消、资源释放、真实结果 |
| 系统层   | 文件、窗口、托盘、通知、权限与设备              | contextBridge、IPC 白名单、原生能力课程          | 来源/窗口身份、最小权限和平台差异  |
| 服务层   | 账户、消息、会议、同步、邀请和推送              | 现有网络/安全/协议能力                           | 断网、重试幂等、服务端权限与一致性 |
| 产品工程 | 安装、签名、资源、更新、迁移、日志和恢复        | GitHub Releases、构建流程、更新和诊断            | 打包后路径、旧版本升级、隐私与回退 |

为远程会议接 WebRTC/Jitsi 时，渲染端管理媒体轨道，主进程负责系统捕获/许可，信令与 TURN/SFU 是服务端层。为图片/剪辑接原生库或 FFmpeg 时，渲染端维护编辑模型，受控后台进程负责重计算和编码。为编辑器接 LSP/DAP 时，语言/调试服务独立运行；为 Agent 接模型时，模型提出的内容不直接等于已授权工具执行。

业务研究和技术研究相互连接：技术路线详见 [HYBRID_TECHNOLOGIES.md](HYBRID_TECHNOLOGIES.md)，系统 API 详见 [CAPABILITIES.md](CAPABILITIES.md)，发布与签名详见 [GITHUB_RELEASES.md](GITHUB_RELEASES.md)、[FREE_SIGNING.md](FREE_SIGNING.md)。

## 研究来源与可追溯边界

本次于 **2026-12-18** 读取了下列 **34 个官方产品文档/标准来源**，提取产品目标与公开功能证据。来源是需求参考；某个产品提供某能力，不意味着 Electron 自动提供同等业务实现。商业产品版本、平台和许可证差异需要在实际接入时再核查。

失效的旧 ClamAV introduction 路径和 Thunderbird event/task 路径已换为有效官方页面；Anki 使用可读取的官方产品页。目录采用读取到的内容，不根据错误页补造特性。RFC、Matrix 和引擎文档属于标准/技术资料，与产品帮助文档一起支持业务架构分析。

| 来源          | 官方文档与产品                                                                                        | 本次读取到的证据                                                                 | 核查日期   |
| ------------- | ----------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------- | ---------- |
| `libreoffice` | [LibreOffice：One suite, six tools](https://www.libreoffice.org/discover/libreoffice/)                | Writer、Calc、Impress、Draw、Base、Math 的用途；办公套件并非一种单一编辑器。     | 2026-12-18 |
| `vscode`      | [VS Code：Basic editing](https://code.visualstudio.com/docs/editing/codebasics)                       | 快捷键、多光标、自动保存、Hot Exit、查找替换。                                   | 2026-12-18 |
| `matrix`      | [Matrix Client-Server API](https://spec.matrix.org/latest/client-server-api/)                         | 房间、消息事件、同步历史、事务 ID、回执；提供远程消息系统的标准参考。            | 2026-12-18 |
| `jitsi`       | [Jitsi Handbook](https://jitsi.github.io/handbook/docs/intro/)                                        | 会议平台、用户/开发/自托管指南；远程会议需要独立的信令和媒体服务。               | 2026-12-18 |
| `thunderbird` | [Thunderbird Support](https://support.mozilla.org/en-US/products/thunderbird)                         | 邮件账户、搜索、隐私、配置迁移、更新与辅助功能分类。                             | 2026-12-18 |
| `calendar`    | [Thunderbird：Create new calendars](https://support.mozilla.org/en-US/kb/creating-new-calendars)      | 本地 SQLite 日历、网络 CalDAV/WebDAV、离线支持、ICS 订阅与只读差异。             | 2026-12-18 |
| `icalendar`   | [RFC 5545：iCalendar](https://www.rfc-editor.org/rfc/rfc5545)                                         | 3.1 内容行与 75 octet 折行；3.3.11 TEXT 转义；3.6.1 VEVENT 的结构与字段。        | 2026-12-18 |
| `obs`         | [OBS Studio：Quick Start Guide](https://obsproject.com/kb/quick-start-guide)                          | 场景/源、屏幕与摄像头捕获、音频混合、录制/直播及试录流程。                       | 2026-12-18 |
| `joplin`      | [Joplin Help](https://joplinapp.org/help/)                                                            | 笔记、待办、Markdown、标签、全文搜索、离线优先、同步和端到端加密。               | 2026-12-18 |
| `gimp`        | [GIMP 3.0 User Manual](https://docs.gimp.org/3.0/en/)                                                 | 缩放、裁剪、旋转、图层、撤销、导出与色彩管理的手册目录。                         | 2026-12-18 |
| `krita`       | [Krita User Manual](https://docs.krita.org/en/user_manual.html)                                       | 笔刷、数位板压感、画布、图层、自动保存、动画与绘画辅助。                         | 2026-12-18 |
| `vlc`         | [VLC Desktop Documentation](https://docs.videolan.me/vlc-user/desktop/3.0/en/index.html)              | 桌面播放器的基本/高级使用、参考模块、插件与常见问题入口。                        | 2026-12-18 |
| `shotcut`     | [Shotcut Features](https://www.shotcut.org/features/)                                                 | 多轨时间线、裁剪、波形、转场、字幕、色彩、音频滤镜和导出。                       | 2026-12-18 |
| `inkscape`    | [Inkscape Features](https://inkscape.org/about/features/)                                             | 路径、形状、文本、图层、对齐、吸附、颜色、SVG 与其他格式导出。                   | 2026-12-18 |
| `blender`     | [Blender Reference Manual](https://docs.blender.org/manual/en/latest/)                                | 场景与对象、建模、动画、物理、渲染、视频编辑、资产与插件。                       | 2026-12-18 |
| `godot`       | [Godot：Step by step](https://docs.godotengine.org/en/stable/getting_started/step_by_step/index.html) | 节点与场景、实例、脚本、玩家输入、信号与首个 2D 游戏的学习路线。                 | 2026-12-18 |
| `calibre`     | [calibre User Manual](https://manual.calibre-ebook.com/)                                              | 电子书管理、阅读、转换、元数据、全文搜索、设备传输与深链接。                     | 2026-12-18 |
| `7zip`        | [7-Zip](https://www.7-zip.org/)                                                                       | 压缩/解压格式、加密、文件管理器、命令行与 Shell 集成；并非所有格式都支持写入。   | 2026-12-18 |
| `syncthing`   | [Syncthing Getting Started](https://docs.syncthing.net/intro/getting-started.html)                    | 设备 ID、共享目录、配对、本地配置与日志、发现及中继。                            | 2026-12-18 |
| `rustdesk`    | [RustDesk Documentation](https://rustdesk.com/docs/en/)                                               | 远程控制、P2P、编解码、自托管服务以及免费/专业服务器的区别。                     | 2026-12-18 |
| `keepassxc`   | [KeePassXC User Guide](https://keepassxc.org/docs/KeePassXC_UserGuide)                                | 数据库解锁/锁定、密码条目、搜索、自动输入、密码生成、截图保护与主题。            | 2026-12-18 |
| `terminal`    | [Windows Terminal](https://learn.microsoft.com/en-us/windows/terminal/)                               | Shell 宿主、多标签与分屏、配置档、Unicode、自定义动作和快捷键。                  | 2026-12-18 |
| `dbeaver`     | [DBeaver Documentation](https://dbeaver.com/docs/dbeaver/)                                            | SQL 编辑器、连接、数据表、报告、传输、迁移和不同版本的能力边界。                 | 2026-12-18 |
| `gnucash`     | [GnuCash Features](https://www.gnucash.org/features.phtml)                                            | 复式记账、账户、交易、拆分交易、对账及报表。                                     | 2026-12-18 |
| `qgis`        | [QGIS User Guide](https://docs.qgis.org/latest/en/docs/user_manual/)                                  | 工程、栅格/矢量图层、坐标参考系统、地图、属性与空间处理。                        | 2026-12-18 |
| `tesseract`   | [Tesseract User Manual](https://tesseract-ocr.github.io/tessdoc/)                                     | OCR 引擎、命令行/API、语言训练数据；本身不附带 GUI。                             | 2026-12-18 |
| `anki`        | [Anki](https://apps.ankiweb.net/)                                                                     | 卡片与牌组、复习评分和排程、多媒体、同步与插件。                                 | 2026-12-18 |
| `powertoys`   | [Microsoft PowerToys](https://learn.microsoft.com/en-us/windows/powertoys/)                           | 窗口布局、键位映射、命令面板、取色、保持唤醒和文件预览等系统工具。               | 2026-12-18 |
| `aria2`       | [aria2](https://aria2.github.io/)                                                                     | 多协议、多源下载、BitTorrent、Metalink、校验及 JSON/XML RPC。                    | 2026-12-18 |
| `argos`       | [Argos Translate Documentation](https://argos-translate.readthedocs.io/en/latest/)                    | Python/CLI/GUI 翻译、语言模型包、离线运行与中间语言转换的质量限制。              | 2026-12-18 |
| `pdfjs`       | [PDF.js](https://mozilla.github.io/pdf.js/)                                                           | 基于 Web 标准的 PDF 解析与渲染；与 Electron 的打印/PDF 导出是不同环节。          | 2026-12-18 |
| `clamav`      | [ClamAV Documentation](https://docs.clamav.net/)                                                      | 文件扫描、签名库更新、压缩包分析；实时防护限定 Linux，不等同于完整终端安全套件。 | 2026-12-18 |
| `firefox`     | [Firefox：Tab groups](https://support.mozilla.org/en-US/kb/tab-groups)                                | 标签分组、收起、窗口移动、保存/重开；文档明确分组本地保存，不跨设备同步。        | 2026-12-18 |
| `ollama`      | [Ollama API Introduction](https://docs.ollama.com/api)                                                | 本机与云端 API、模型和认证区别；本项目只把已安装本机模型作为可选执行后端。       | 2026-12-18 |

## 如何验证与维护这份目录

目录测试检查 ID 唯一性、角色、关系完整性、每个场景的最低覆盖、全部功能的关联、课程/技术/源码引用、真实 IPC 动作以及 10 个实验的可达性。它不把静态目录断言当作平台运行验证。

```bash
npx tsx --test tests/business-catalog.test.ts
npm run typecheck
npm test
```

界面与 Electron 运行验证应覆盖三表搜索/筛选/详情跳转，实验的正常和失败流程，重启保存、窗口关闭清理和打包后的资源路径。新增功能时先更新目录数据和实现范围，再同步本文表格；给 `guide` 或依赖未满足的 `conditional` 功能添加按钮前，先落地真实实现与检测。
