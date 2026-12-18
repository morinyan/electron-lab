import { app, utilityProcess } from 'electron';
import type { ChildProcess } from 'node:child_process';
import { constants, promises as fs } from 'node:fs';
import { randomUUID } from 'node:crypto';
import http from 'node:http';
import path from 'node:path';
import type { ServiceContext } from '../shared/contracts';
import {
  assertHybridPayload,
  boundedText,
  checkedLocalModels,
  discoverExecutable,
  HybridError,
  HYBRID_LIMITS,
  ownedJobIds,
  parseBoundedJSON,
  requireCheckedModel,
  resolveHybridResourceRoot,
  resolveHybridScript,
  type ExecutableKind,
} from './hybrid-policy';
import { runBoundedProcess } from './hybrid-process';

const OLLAMA_ENDPOINT = 'http://127.0.0.1:11434';
type RuntimeState = {
  state: 'available' | 'unavailable';
  path?: string;
  version?: string;
  reason?: string;
  engine?: string;
};
type LocalModelState = {
  state: 'not-checked' | 'available' | 'unavailable';
  endpoint: string;
  checkedAt?: string;
  reason?: string;
  models?: Array<{ name: string; size: number }>;
};
interface Job {
  id: string;
  ownerId: number;
  kind: string;
  controller: AbortController;
}

/** Register bounded, fixed-purpose backends. No renderer-selected executable, file path or endpoint is accepted. */
export function registerHybridLabs(ctx: ServiceContext): void {
  const resourceRoot = resolveHybridResourceRoot({
    packaged: app.isPackaged,
    appPath: app.getAppPath(),
    resourcesPath: process.resourcesPath,
  });
  const dataDirectory = path.join(ctx.dataDir, 'hybrid');
  const jobs = new Map<string, Job>();
  const processes = new Set<ChildProcess>();
  const utilities = new Set<Electron.UtilityProcess>();
  const requests = new Set<http.ClientRequest>();
  let sqliteTail: Promise<unknown> = Promise.resolve();
  let modelState: LocalModelState = {
    state: 'not-checked',
    endpoint: OLLAMA_ENDPOINT,
    reason: '尚未请求本机模型服务；点击“检测模型”才会访问固定本机接口。',
  };
  let checkedModels = new Set<string>();
  let modelsCheckedAt = 0;
  let modelsGeneration = 0;

  const progress = (job: Job, state: string, message: string) =>
    ctx.emit('hybrid:progress', {
      jobId: job.id,
      ownerId: job.ownerId,
      kind: job.kind,
      state,
      message,
    });
  const aborted = (signal: AbortSignal) => {
    if (signal.aborted) throw new HybridError('CANCELLED', '任务已取消。');
  };
  const processHooks = {
    started: (child: ChildProcess) => processes.add(child),
    closed: (child: ChildProcess) => processes.delete(child),
  };

  async function withJob(
    kind: string,
    event: Electron.IpcMainInvokeEvent,
    work: (job: Job) => Promise<Record<string, unknown>>,
  ): Promise<Record<string, unknown>> {
    if (event.sender.isDestroyed()) throw new HybridError('CANCELLED', '调用窗口已关闭。');
    if (
      jobs.size >= 8 ||
      [...jobs.values()].filter((job) => job.ownerId === event.sender.id).length >= 3
    )
      throw new HybridError('BUSY', '已有任务正在运行，请等待或取消当前窗口的任务。');
    const job: Job = {
      id: randomUUID(),
      ownerId: event.sender.id,
      kind,
      controller: new AbortController(),
    };
    const onClosed = () => job.controller.abort();
    event.sender.once('destroyed', onClosed);
    jobs.set(job.id, job);
    progress(job, 'running', '开始固定后端任务。');
    ctx.log('info', 'Hybrid job started', { jobId: job.id, kind });
    try {
      const data = await work(job);
      aborted(job.controller.signal);
      progress(job, 'completed', '固定后端任务完成。');
      ctx.log('info', 'Hybrid job completed', { jobId: job.id, kind });
      return { jobId: job.id, ...data };
    } catch (error) {
      const cancelled =
        job.controller.signal.aborted ||
        (error instanceof HybridError && error.code === 'CANCELLED');
      progress(
        job,
        cancelled ? 'cancelled' : 'error',
        cancelled ? '任务已取消。' : error instanceof Error ? error.message : '后端任务未完成。',
      );
      ctx.log('warn', 'Hybrid job ended', {
        jobId: job.id,
        kind,
        code: error instanceof HybridError ? error.code : 'BACKEND_FAILED',
        cancelled,
      });
      throw error;
    } finally {
      jobs.delete(job.id);
      event.sender.removeListener('destroyed', onClosed);
    }
  }

  async function script(kind: 'sqlite' | 'python'): Promise<string> {
    const filename = resolveHybridScript(resourceRoot, kind);
    try {
      await fs.access(filename, constants.R_OK);
      if (!(await fs.stat(filename)).isFile()) throw new Error();
    } catch {
      throw new HybridError(
        'RESOURCE_MISSING',
        '固定 ' + kind + ' 运行脚本缺失，请检查开发资源或打包配置。',
      );
    }
    return filename;
  }

  async function probeExecutable(kind: ExecutableKind, job: Job): Promise<RuntimeState> {
    const executable = await discoverExecutable(kind);
    aborted(job.controller.signal);
    if (!executable)
      return {
        state: 'unavailable',
        reason: '未找到独立安装的 ' + kind + ' 可执行程序；应用不会自动下载。',
      };
    try {
      const result = await runBoundedProcess({
        executable,
        args: kind === 'python' ? ['-I', '--version'] : ['-version'],
        signal: job.controller.signal,
        timeoutMs: 3000,
        maximumOutputBytes: 32 * 1024,
        hooks: processHooks,
      });
      const lines = (result.stdout + '\n' + result.stderr).split(/\r?\n/);
      const line = lines.find((line) =>
        kind === 'python' ? /^Python 3\./.test(line) : line.startsWith(kind + ' version '),
      );
      if (!line)
        return {
          state: 'unavailable',
          path: executable,
          reason: '检测到的程序没有返回有效 ' + kind + ' 版本。',
        };
      return { state: 'available', path: executable, version: line.slice(0, 180) };
    } catch (error) {
      aborted(job.controller.signal);
      return {
        state: 'unavailable',
        path: executable,
        reason: error instanceof Error ? error.message : '运行程序检测失败。',
      };
    }
  }

  async function requiredExecutable(kind: ExecutableKind, job: Job): Promise<string> {
    const runtime = await probeExecutable(kind, job);
    if (runtime.state !== 'available' || !runtime.path)
      throw new HybridError('RUNTIME_UNAVAILABLE', runtime.reason ?? kind + ' 不可用。');
    return runtime.path;
  }

  async function sqliteWorker(
    input: Record<string, unknown>,
    job: Job,
    timeoutMs: number,
  ): Promise<Record<string, unknown>> {
    const modulePath = await script('sqlite');
    aborted(job.controller.signal);
    return new Promise((resolve, reject) => {
      const task = utilityProcess.fork(modulePath, [], {
        serviceName: 'Electron Lab SQLite FTS5',
        stdio: 'pipe',
      });
      utilities.add(task);
      let settled = false;
      let received: Record<string, unknown> | undefined;
      let failure: Error | undefined;
      let workerPid: number | undefined;
      let diagnosticBytes = 0;
      const onAbort = () => {
        failure ??= new HybridError('CANCELLED', 'SQLite 任务已取消。');
        task.kill();
      };
      const timer = setTimeout(() => {
        failure ??= new HybridError('TIMEOUT', 'SQLite 任务超过时间限制，已终止。');
        task.kill();
      }, timeoutMs);
      job.controller.signal.addEventListener('abort', onAbort, { once: true });
      task.once('spawn', () => {
        workerPid = task.pid;
        if (job.controller.signal.aborted) onAbort();
        else {
          task.postMessage(input);
          progress(job, 'running', 'SQLite 固定工作进程已启动。');
        }
      });
      task.on('message', (message) => {
        if (!message || typeof message !== 'object' || Array.isArray(message)) {
          failure ??= new HybridError('INVALID_OUTPUT', 'SQLite 工作进程输出格式无效。');
          task.kill();
          return;
        }
        if (message.type === 'error') {
          failure ??= new HybridError(
            typeof message.code === 'string' ? message.code : 'SQLITE_FAILED',
            typeof message.message === 'string'
              ? message.message.slice(0, 300)
              : 'SQLite 工作进程未完成。',
          );
          task.kill();
          return;
        }
        if (
          message.type !== 'result' ||
          !message.data ||
          typeof message.data !== 'object' ||
          Array.isArray(message.data) ||
          Buffer.byteLength(JSON.stringify(message.data), 'utf8') > HYBRID_LIMITS.outputBytes
        ) {
          failure ??= new HybridError('INVALID_OUTPUT', 'SQLite 工作进程输出超过限制或格式无效。');
          task.kill();
          return;
        }
        received = message.data;
      });
      const diagnostics = (chunk: Buffer) => {
        diagnosticBytes += chunk.length;
        if (diagnosticBytes > 32 * 1024) {
          failure ??= new HybridError('OUTPUT_LIMIT', 'SQLite 工作进程诊断超过限制。');
          task.kill();
        }
      };
      task.stdout?.on('data', diagnostics);
      task.stderr?.on('data', diagnostics);
      task.once('error', () => {
        failure ??= new HybridError('SQLITE_FAILED', 'SQLite 工作进程发生运行错误。');
        task.kill();
      });
      task.once('exit', (code) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        utilities.delete(task);
        job.controller.signal.removeEventListener('abort', onAbort);
        if (failure) reject(failure);
        else if (code !== 0 || !received)
          reject(new HybridError('SQLITE_FAILED', 'SQLite 工作进程没有成功返回结果。'));
        else resolve({ ...received, workerPid, mechanism: 'electron.utilityProcess' });
      });
    });
  }

  function serialSqlite<T>(job: Job, operation: () => Promise<T>): Promise<T> {
    const queued = sqliteTail.then(() => {
      aborted(job.controller.signal);
      return operation();
    });
    sqliteTail = queued.catch(() => undefined);
    return new Promise((resolve, reject) => {
      const onAbort = () => reject(new HybridError('CANCELLED', '排队的 SQLite 任务已取消。'));
      if (job.controller.signal.aborted) {
        onAbort();
        return;
      }
      job.controller.signal.addEventListener('abort', onAbort, { once: true });
      queued
        .then(resolve, reject)
        .finally(() => job.controller.signal.removeEventListener('abort', onAbort));
    });
  }

  function localJSON(
    route: 'models' | 'generate',
    job: Job,
    payload?: Record<string, unknown>,
  ): Promise<Record<string, unknown>> {
    aborted(job.controller.signal);
    const body = payload ? JSON.stringify(payload) : undefined;
    return new Promise((resolve, reject) => {
      const request = http.request({
        hostname: '127.0.0.1',
        port: 11434,
        path: route === 'models' ? '/api/tags' : '/api/generate',
        method: route === 'models' ? 'GET' : 'POST',
        agent: false,
        headers: {
          Accept: 'application/json',
          ...(body
            ? { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(body) }
            : {}),
        },
      });
      requests.add(request);
      let settled = false;
      const onAbort = () => {
        request.destroy(new HybridError('CANCELLED', '本机模型请求已取消。'));
      };
      const timer = setTimeout(
        () => request.destroy(new HybridError('TIMEOUT', '本机模型服务超过时间限制。')),
        route === 'models' ? 5000 : 60000,
      );
      job.controller.signal.addEventListener('abort', onAbort, { once: true });
      const finish = (error?: Error, data?: Record<string, unknown>) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        requests.delete(request);
        job.controller.signal.removeEventListener('abort', onAbort);
        if (error) reject(error);
        else resolve(data!);
      };
      request.once('response', (response) => {
        if (response.statusCode !== 200) {
          response.resume();
          finish(
            new HybridError(
              'MODEL_HTTP_ERROR',
              '本机模型服务返回 HTTP ' + String(response.statusCode) + '；未跟随重定向。',
            ),
          );
          request.destroy();
          return;
        }
        if (!/^application\/json(?:;|$)/i.test(String(response.headers['content-type'] ?? ''))) {
          response.resume();
          finish(new HybridError('INVALID_OUTPUT', '本机模型接口没有返回 JSON。'));
          request.destroy();
          return;
        }
        const chunks: Buffer[] = [];
        let bytes = 0;
        response.on('data', (chunk: Buffer) => {
          bytes += chunk.length;
          if (bytes > HYBRID_LIMITS.outputBytes) {
            finish(new HybridError('OUTPUT_LIMIT', '本机模型结果超过输出限制。'));
            request.destroy();
          } else chunks.push(chunk);
        });
        response.once('error', () =>
          finish(new HybridError('MODEL_UNAVAILABLE', '本机模型连接中断。')),
        );
        response.once('end', () => {
          if (settled) return;
          try {
            finish(undefined, parseBoundedJSON(Buffer.concat(chunks).toString('utf8')));
          } catch (error) {
            finish(error as Error);
          }
        });
      });
      request.once('error', (error) =>
        finish(
          error instanceof HybridError
            ? error
            : new HybridError('MODEL_UNAVAILABLE', '无法连接固定本机模型服务 127.0.0.1:11434。'),
        ),
      );
      request.end(body);
    });
  }

  ctx.register('hybrid.status', async (payload, event) => {
    assertHybridPayload(payload, []);
    if (modelState.state === 'available' && Date.now() - modelsCheckedAt > 5 * 60 * 1000) {
      checkedModels.clear();
      modelsCheckedAt = 0;
      modelState = {
        state: 'not-checked',
        endpoint: OLLAMA_ENDPOINT,
        reason: '上一次本机模型检测已过期，请手动重新检测。',
      };
    }
    return withJob('status', event, async (job) => {
      const [sqlite, python, ffmpeg, ffprobe] = await Promise.all([
        (async (): Promise<RuntimeState> => {
          try {
            const result = await sqliteWorker({ op: 'probe' }, job, 8000);
            return {
              state: 'available',
              path: await script('sqlite'),
              version: String(result.sqliteVersion),
              engine: String(result.engine),
            };
          } catch (error) {
            aborted(job.controller.signal);
            return {
              state: 'unavailable',
              reason: error instanceof Error ? error.message : 'SQLite 探针失败。',
            };
          }
        })(),
        (async (): Promise<RuntimeState> => {
          try {
            await script('python');
            return await probeExecutable('python', job);
          } catch (error) {
            aborted(job.controller.signal);
            return {
              state: 'unavailable',
              reason: error instanceof Error ? error.message : 'Python 脚本缺失。',
            };
          }
        })(),
        probeExecutable('ffmpeg', job),
        probeExecutable('ffprobe', job),
      ]);
      return {
        platform: process.platform,
        packaged: app.isPackaged,
        resourceRoot,
        runtimes: { sqlite, python, ffmpeg, ffprobe, ollama: { ...modelState } },
      };
    });
  });

  ctx.register('hybrid.sqlite.index', (payload, event) => {
    assertHybridPayload(payload, []);
    return withJob('sqlite.index', event, (job) =>
      serialSqlite(job, async () => {
        const notes = ctx.getWorkspace().notes;
        if (
          notes.length > 500 ||
          Buffer.byteLength(JSON.stringify(notes), 'utf8') > HYBRID_LIMITS.indexBytes
        )
          throw new HybridError('INPUT_LIMIT', '当前笔记超过 500 条或 8 MB 索引限制。');
        const result = await sqliteWorker(
          { op: 'index', dataDir: dataDirectory, notes },
          job,
          20000,
        );
        return { ...result, indexedAt: new Date().toISOString(), state: 'available' };
      }),
    );
  });
  ctx.register('hybrid.sqlite.search', (payload, event) => {
    assertHybridPayload(payload, ['query']);
    const query = boundedText(payload.query, '搜索文本', 800).trim();
    if (
      Array.from(query).length > 200 ||
      query.split(/\s+/).length > 8 ||
      query.includes(String.fromCharCode(0))
    )
      throw new HybridError('INPUT_LIMIT', '搜索文本最多 200 个字符和 8 个词。');
    return withJob('sqlite.search', event, (job) =>
      serialSqlite(job, () =>
        sqliteWorker({ op: 'search', dataDir: dataDirectory, query }, job, 8000),
      ),
    );
  });

  ctx.register('hybrid.python.analyze', (payload, event) => {
    assertHybridPayload(payload, ['text']);
    const text = boundedText(payload.text, '待分析文本', HYBRID_LIMITS.textBytes, true);
    return withJob('python.analyze', event, async (job) => {
      const filename = await script('python');
      const executable = await requiredExecutable('python', job);
      progress(job, 'running', 'Python 隔离进程通过 JSON 标准输入分析文本。');
      const result = await runBoundedProcess({
        executable,
        args: ['-I', '-S', '-X', 'utf8', filename],
        input: JSON.stringify({ text }),
        signal: job.controller.signal,
        timeoutMs: 10000,
        maximumOutputBytes: 64 * 1024,
        hooks: processHooks,
      });
      const data = parseBoundedJSON(result.stdout, 64 * 1024);
      if (
        typeof data.characters !== 'number' ||
        !Number.isInteger(data.characters) ||
        data.characters < 0 ||
        typeof data.wordCount !== 'number' ||
        !Array.isArray(data.topWords) ||
        data.topWords.length > 20 ||
        typeof data.pythonVersion !== 'string'
      )
        throw new HybridError('INVALID_OUTPUT', '固定 Python 程序返回了无效统计。');
      return { ...data, mechanism: 'python3 -I / JSON stdio', state: 'available' };
    });
  });

  ctx.register('hybrid.media.generate', (payload, event) => {
    assertHybridPayload(payload, []);
    return withJob('media.generate', event, async (job) => {
      const [ffmpeg, ffprobe] = await Promise.all([
        requiredExecutable('ffmpeg', job),
        requiredExecutable('ffprobe', job),
      ]);
      const directory = path.join(dataDirectory, 'media');
      await fs.mkdir(directory, { recursive: true, mode: 0o700 });
      const filename = path.join(directory, 'tone-' + job.id + '.wav');
      try {
        progress(job, 'running', 'FFmpeg 正在生成固定两秒音调 WAV。');
        await runBoundedProcess({
          executable: ffmpeg,
          args: [
            '-hide_banner',
            '-loglevel',
            'error',
            '-nostdin',
            '-y',
            '-f',
            'lavfi',
            '-i',
            'sine=frequency=440:sample_rate=22050:duration=2',
            '-ac',
            '1',
            '-ar',
            '22050',
            '-c:a',
            'pcm_s16le',
            filename,
          ],
          signal: job.controller.signal,
          timeoutMs: 15000,
          maximumOutputBytes: 32 * 1024,
          hooks: processHooks,
        });
        const stat = await fs.stat(filename);
        if (!stat.isFile() || stat.size <= 44 || stat.size > HYBRID_LIMITS.audioBytes)
          throw new HybridError('OUTPUT_LIMIT', '固定 WAV 输出无效或超过 256 KB。');
        const probed = await runBoundedProcess({
          executable: ffprobe,
          args: ['-v', 'error', '-show_format', '-show_streams', '-of', 'json', filename],
          signal: job.controller.signal,
          timeoutMs: 5000,
          maximumOutputBytes: 64 * 1024,
          hooks: processHooks,
        });
        const metadata = parseBoundedJSON(probed.stdout, 64 * 1024);
        const format = metadata.format as Record<string, unknown> | undefined;
        const streams = metadata.streams as Array<Record<string, unknown>> | undefined;
        const audio = Array.isArray(streams)
          ? streams.find((stream) => stream.codec_type === 'audio')
          : undefined;
        const duration = Number(format?.duration);
        if (
          !Number.isFinite(duration) ||
          Math.abs(duration - 2) > 0.05 ||
          !audio ||
          audio.codec_name !== 'pcm_s16le' ||
          Number(audio.sample_rate) !== 22050 ||
          audio.channels !== 1
        )
          throw new HybridError(
            'INVALID_OUTPUT',
            'ffprobe 没有验证固定 WAV 的时长、采样率与格式。',
          );
        const bytes = await fs.readFile(filename);
        if (bytes.length > HYBRID_LIMITS.audioBytes)
          throw new HybridError('OUTPUT_LIMIT', 'WAV 文件超过读取限制。');
        await fs.chmod(filename, 0o600);
        return {
          path: filename,
          mime: 'audio/wav',
          duration,
          audioBase64: bytes.toString('base64'),
          byteLength: bytes.length,
          sampleRate: 22050,
          channels: 1,
          codec: 'pcm_s16le',
          metadata,
          state: 'available',
        };
      } catch (error) {
        await fs.unlink(filename).catch(() => undefined);
        throw error;
      }
    });
  });

  ctx.register('hybrid.ai.models', (payload, event) => {
    assertHybridPayload(payload, []);
    return withJob('ai.models', event, async (job) => {
      const generation = ++modelsGeneration;
      try {
        const response = await localJSON('models', job);
        const models = checkedLocalModels(response.models);
        aborted(job.controller.signal);
        const result: LocalModelState = {
          state: 'available',
          endpoint: OLLAMA_ENDPOINT,
          checkedAt: new Date().toISOString(),
          models,
          ...(models.length
            ? {}
            : { reason: '本机服务可用，但未检测到可用的本地模型。应用不会下载模型。' }),
        };
        if (generation === modelsGeneration) {
          checkedModels = new Set(models.map((model) => model.name));
          modelsCheckedAt = Date.now();
          modelState = result;
        }
        return { ...result };
      } catch (error) {
        if (generation === modelsGeneration) {
          checkedModels.clear();
          modelsCheckedAt = 0;
          modelState = {
            state: job.controller.signal.aborted ? 'not-checked' : 'unavailable',
            endpoint: OLLAMA_ENDPOINT,
            checkedAt: new Date().toISOString(),
            reason: job.controller.signal.aborted
              ? '本次模型检测已取消，服务状态尚未确认。'
              : error instanceof Error
                ? error.message
                : '本机模型服务不可用。',
          };
        }
        throw error;
      }
    });
  });
  ctx.register('hybrid.ai.generate', (payload, event) => {
    assertHybridPayload(payload, ['prompt', 'model']);
    const prompt = boundedText(payload.prompt, '提示词', HYBRID_LIMITS.promptBytes);
    if (!modelsCheckedAt)
      throw new HybridError('MODEL_NOT_CHECKED', '请先检测本机模型，再选择已检测的本地模型。');
    if (Date.now() - modelsCheckedAt > 5 * 60 * 1000)
      throw new HybridError('MODEL_NOT_CHECKED', '模型检测已过期，请先重新检测本机模型。');
    const model = requireCheckedModel(payload.model, checkedModels);
    return withJob('ai.generate', event, async (job) => {
      const started = Date.now();
      const response = await localJSON('generate', job, {
        model,
        prompt,
        stream: false,
        options: { num_predict: 256, temperature: 0.3 },
      });
      if (
        response.done !== true ||
        typeof response.response !== 'string' ||
        !response.response.trim() ||
        Buffer.byteLength(response.response, 'utf8') > 64 * 1024
      )
        throw new HybridError('INVALID_OUTPUT', '本机模型没有返回完整且有界的文本。');
      return {
        model,
        text: response.response,
        done: true,
        durationMs: Date.now() - started,
        endpoint: OLLAMA_ENDPOINT,
        state: 'available',
      };
    });
  });

  ctx.register('hybrid.cancel', (payload, event) => {
    assertHybridPayload(payload, ['jobId']);
    const cancelled = ownedJobIds([...jobs.values()], event.sender.id, payload.jobId);
    for (const id of cancelled) {
      const job = jobs.get(id)!;
      job.controller.abort();
      progress(job, 'cancelled', '已请求取消当前窗口的任务。');
    }
    return { cancelled };
  });

  app.on('will-quit', () => {
    for (const job of jobs.values()) job.controller.abort();
    for (const child of processes)
      if (child.exitCode === null && child.signalCode === null) child.kill('SIGKILL');
    for (const task of utilities) task.kill();
    for (const request of requests) request.destroy();
    jobs.clear();
    processes.clear();
    utilities.clear();
    requests.clear();
  });
}
