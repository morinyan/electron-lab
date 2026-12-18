# 本地数据、Python 与媒体工作流

这三类能力都具有相同的完整链：用户提供有限输入 → 主进程校验与调度 → 固定任务执行 → 结果验证 → 本地保存与 UI → 取消、失败和重启恢复。不要把“能调用工具”当作整个工作流完成。

## SQLite 设计

本项目使用独立笔记搜索数据库，避免把全文索引和主要 workspace.json 混为同一个权威数据源。hybrid.sqlite.index 读取已保存笔记并写 FTS5，hybrid.sqlite.search 返回最多 20 条结构化命中。

正式应用可把数据本体和 outbox 放进 SQLite 同事务，也可保持外部数据本体、索引按版本重建。FTS5 外部内容表、触发器和增量索引要保证一致性；数据库 migration 带 schemaVersion 与恢复策略。

```sql
CREATE VIRTUAL TABLE IF NOT EXISTS notes_fts USING fts5(
  id UNINDEXED, title, body, tokenize='trigram'
);
BEGIN IMMEDIATE;
DELETE FROM notes_fts;
-- 通过 prepare/bind 插入已验证笔记，不拼接值
COMMIT;
SELECT id, title, snippet(notes_fts, 2, '', '', '…', 18), bm25(notes_fts)
FROM notes_fts WHERE notes_fts MATCH ? ORDER BY bm25(notes_fts) LIMIT 20;
```

这是 FTS5 核心摘录，实际表与 tokenization 以固定 sqlite.cjs 为准。当前实现使用 trigram，短于 3 字符的查询切到参数化 LIKE，并在响应中显示实际 engine；用户查询按实现转义，不开放任意 SQL。trigram 和 LIKE 仍不是语言分词，需要测试短词、中文召回和性能。

DatabaseSync/Database API 的同步执行放在 Utility 进程。进程生命周期、事务失败、数据库关闭、索引版本与读写权限都属于实现。升级 Electron 时以其内置 Node 的 sqlite API 为准。

## Python 分析设计

hybrid.python.analyze 的词频是有限文本演示。生产分析/OCR 通常需要更大依赖与模型，应在独立目录准备 Python、虚拟环境或自包含产物；不依赖开发机 PATH 和 site-packages。

协议只允许业务操作。单任务 stdin JSON + EOF 简单；常驻服务使用 requestId 和 NDJSON/长度帧。stdout 只协议、stderr 只诊断，两者各有限体积。主进程设置 timeout、abort、退出码、文件授权和结果验证；Python 完成后不遗留子进程。

统计算法要定义文本编码、词边界和语言。空文本的行数、标点、中文、Unicode 合并字符都能影响结果；不要把词频命名为“模型理解”。

## FFmpeg 工作流

本实验使用系统现有 FFmpeg/ffprobe，固定生成两秒 WAV。生成与探测分开：FFmpeg 退出成功后，ffprobe 对真实文件读取 JSON 元数据；浏览器能播放还要看输出格式与 Chromium 支持。

固定演示参数可以避免任意命令。正式转码只接受用户选择器签发的输入文件令牌，输出写临时目录，再原生保存。需要进度时使用 -progress pipe:1 的 key=value 协议；stderr 有诊断但不作为精确进度。用户取消要关闭进程，清理不完整文件并保留原文件。

不在 shell 中拼接文件名或选项。网络协议、filters 和输入解码本身可能访问资源；参数白名单与媒体安全更新同样必要。处理大文件用独立进程，限制并发、磁盘和输出量。

## 运行时和分发

默认项目不分发 Python 和 FFmpeg，也不自动安装运行时。缺失条件在 hybrid.status/动作结果中说明。若选择随包带运行时，要把平台架构、动态依赖、许可证、签名、公证、更新体积与首次运行验证一起考虑。

FFmpeg 的 LGPL/GPL 与组件许可取决于实际编译配置。使用系统已有工具与向用户分发你自己的 binary 是不同情境；自带时核查完整依赖和必要声明，不能只按项目名称判断。

官方：[node:sqlite](https://nodejs.org/api/sqlite.html)、[FTS5](https://www.sqlite.org/fts5.html)、[Python JSON](https://docs.python.org/3/library/json.html)、[FFmpeg](https://ffmpeg.org/ffmpeg.html)、[ffprobe](https://ffmpeg.org/ffprobe.html)、[许可](https://ffmpeg.org/legal.html)。
