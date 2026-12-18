import { app, BrowserWindow, utilityProcess } from 'electron';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import type { ServiceContext } from '../shared/contracts';
import {
  calculateWasm,
  instantiateComputeWasm,
  summarizeJavaScript,
  validateComputeValues,
} from '../src/hybrid/compute';

function artifactDirectory(): string {
  return app.isPackaged
    ? path.join(process.resourcesPath, 'hybrid')
    : path.join(app.getAppPath(), 'resources/hybrid');
}
async function available(filename: string): Promise<boolean> {
  try {
    return (await fs.stat(filename)).isFile();
  } catch {
    return false;
  }
}
export function registerHybridCompute(ctx: ServiceContext): void {
  const children = new Set<Electron.UtilityProcess>();
  let starting = 0;
  let shuttingDown = false;
  const directory = artifactDirectory();
  const nativePath = path.join(directory, 'compute.node'),
    workerPath = path.join(directory, 'native-worker.cjs');
  ctx.register('hybrid.native.status', async () => {
    const built = await available(nativePath),
      worker = await available(workerPath);
    let build: Record<string, unknown> | undefined;
    try {
      const raw = await fs.readFile(path.join(directory, 'compute-build.json'), 'utf8');
      if (raw.length < 4096) build = JSON.parse(raw);
    } catch {
      /* Availability is independent from optional build provenance. */
    }
    return {
      available: built && worker,
      built,
      implementation: 'C++ / Node-API 8',
      process: 'Electron UtilityProcess',
      platform: process.platform,
      arch: process.arch,
      path: nativePath,
      build,
      message:
        built && worker
          ? '原生插件文件已构建；运行实验会在独立 Utility 进程真实加载并验证结果。'
          : '当前平台尚未构建原生插件，请先运行 npm run build:native。不会用 JavaScript 假装插件已加载。',
    };
  });
  ctx.register('hybrid.native.run', async (payload, event) => {
    const values = validateComputeValues(payload.values);
    if (shuttingDown) throw new Error('应用正在退出，不能创建原生计算进程。');
    if (children.size + starting >= 2)
      throw new Error('最多同时运行两个教学原生计算进程，请等待完成。');
    starting++;
    try {
      if (!(await available(nativePath)) || !(await available(workerPath)))
        throw new Error(
          '原生插件未构建。请运行 npm run build:native 后重试；没有 JavaScript 替代执行。',
        );
    } finally {
      starting--;
    }
    if (shuttingDown) throw new Error('应用正在退出，原生计算已停止。');
    const requester = BrowserWindow.fromWebContents(event.sender);
    if (!requester || requester.isDestroyed()) throw new Error('发起实验的窗口已经关闭。');
    const baseline = summarizeJavaScript(values),
      started = performance.now();
    return new Promise((resolve, reject) => {
      let task: Electron.UtilityProcess;
      try {
        task = utilityProcess.fork(workerPath, [nativePath], {
          serviceName: 'Electron Lab C++ Node-API',
          stdio: 'pipe',
        });
      } catch (error) {
        reject(error);
        return;
      }
      children.add(task);
      let settled = false;
      const clean = () => {
        clearTimeout(timer);
        requester?.removeListener('closed', ownerClosed);
      };
      const fail = (error: Error) => {
        if (settled) return;
        settled = true;
        clean();
        task.kill();
        reject(error);
      };
      const ownerClosed = () => fail(new Error('发起实验的窗口已关闭，原生计算进程已停止。'));
      const timer = setTimeout(() => fail(new Error('原生计算超过 10 秒，进程已终止。')), 10_000);
      requester?.once('closed', ownerClosed);
      task.once('spawn', () => {
        ctx.emit('hybrid:native-started', { pid: task.pid, count: values.length });
        task.postMessage({ values });
      });
      task.on('message', (message: unknown) => {
        if (settled || !message || typeof message !== 'object') return;
        const data = message as {
          type?: string;
          message?: string;
          summary?: Record<string, unknown>;
        } & Record<string, unknown>;
        if (data.type === 'error') {
          fail(new Error(typeof data.message === 'string' ? data.message : '原生插件运行失败。'));
          return;
        }
        if (data.type !== 'result' || !data.summary) return;
        const summary = data.summary;
        if (
          !['count', 'sum', 'mean', 'min', 'max', 'variance'].every(
            (key) => typeof summary[key] === 'number' && Number.isFinite(summary[key]),
          )
        ) {
          fail(new Error('原生插件返回了无效统计数据。'));
          return;
        }
        const tolerance = Math.max(1, Math.abs(baseline.sum), Math.abs(baseline.variance)) * 1e-12;
        const verified =
          summary.count === baseline.count &&
          Math.abs(Number(summary.sum) - baseline.sum) <= tolerance &&
          Math.abs(Number(summary.mean) - baseline.mean) <= tolerance &&
          summary.min === baseline.min &&
          summary.max === baseline.max &&
          Math.abs(Number(summary.variance) - baseline.variance) <= tolerance;
        settled = true;
        clean();
        task.kill();
        const result = {
          ...data,
          verified,
          baseline,
          roundTripMs: performance.now() - started,
          count: values.length,
          mainProcessId: process.pid,
          nativePath,
          message: verified
            ? 'C++ Node-API 插件已在独立 Utility 进程运行，统计结果与 JavaScript 基准一致。计时包含不同环节，不能据此断言原生更快。'
            : '原生插件已运行，但结果未通过 JavaScript 基准核对。',
        };
        ctx.emit('hybrid:native-completed', {
          count: values.length,
          verified,
          pid: data.processId,
        });
        resolve(result);
      });
      task.stderr?.on('data', (chunk) =>
        ctx.log('warn', '原生计算进程 stderr', String(chunk).slice(0, 1200)),
      );
      task.once('error', () => fail(new Error('原生 Utility 进程发生错误，已终止本次实验。')));
      task.once('exit', (code) => {
        children.delete(task);
        clean();
        if (!settled) {
          settled = true;
          reject(new Error('原生计算进程退出，未返回结果：' + code));
        }
      });
    });
  });
  ctx.register('hybrid.wasm.run', async (payload) => {
    const values = validateComputeValues(payload.values),
      filename = path.join(directory, 'compute.wasm');
    if (!(await available(filename)))
      throw new Error('真实 WASM 文件不存在，请运行 npm run build:wasm。');
    const bytes = await fs.readFile(filename);
    if (bytes.length > 1_000_000) throw new Error('WASM 教学文件超过 1 MB 限制。');
    const started = performance.now(),
      exports = await instantiateComputeWasm(bytes),
      compilationMs = performance.now() - started;
    const result = calculateWasm(exports, values);
    return {
      ...result,
      implementation: 'WebAssembly f64 / bundled WAT module',
      compilationMs,
      moduleBytes: bytes.length,
      path: filename,
      message: result.verified
        ? '真实 WebAssembly sum / mean 已运行并通过 JavaScript 基准核对。模块编译、内存复制与函数计算是不同阶段；本实验不宣称 WASM 更快。'
        : 'WASM 已运行，但结果与基准不同，请检查浮点数和线性内存。',
    };
  });
  app.once('before-quit', () => {
    shuttingDown = true;
    for (const child of children) child.kill();
    children.clear();
  });
}
