import { spawn, type ChildProcess } from 'node:child_process';
import path from 'node:path';
import { HybridError } from './hybrid-policy';

export interface ProcessHooks {
  started?(child: ChildProcess): void;
  closed?(child: ChildProcess): void;
}

/** Internal process runner. Every product call supplies a discovered absolute binary and compiled argv. */
export function runBoundedProcess(options: {
  executable: string;
  args: readonly string[];
  signal: AbortSignal;
  input?: string;
  timeoutMs: number;
  maximumOutputBytes: number;
  hooks?: ProcessHooks;
}): Promise<{ stdout: string; stderr: string }> {
  if (
    !path.isAbsolute(options.executable) ||
    options.args.some(
      (value) => typeof value !== 'string' || value.includes(String.fromCharCode(0)),
    )
  )
    return Promise.reject(
      new HybridError('INVALID_ARGUMENT', '运行程序必须是已发现的绝对路径，参数不能包含 NUL。'),
    );
  if (options.signal.aborted) return Promise.reject(new HybridError('CANCELLED', '任务已取消。'));
  return new Promise((resolve, reject) => {
    const child = spawn(options.executable, [...options.args], {
      shell: false,
      windowsHide: true,
      stdio: ['pipe', 'pipe', 'pipe'],
      env: { ...process.env, PYTHONIOENCODING: 'utf-8', PYTHONUTF8: '1' },
    });
    options.hooks?.started?.(child);
    const stdout: Buffer[] = [];
    const stderr: Buffer[] = [];
    let stdoutBytes = 0;
    let stderrBytes = 0;
    let failure: Error | undefined;
    let settled = false;
    let forceKill: ReturnType<typeof setTimeout> | undefined;
    const terminate = (error: Error) => {
      failure ??= error;
      if (child.exitCode === null && child.signalCode === null) child.kill('SIGTERM');
      forceKill ??= setTimeout(() => {
        if (child.exitCode === null && child.signalCode === null) child.kill('SIGKILL');
      }, 300);
      forceKill.unref();
    };
    const onAbort = () => terminate(new HybridError('CANCELLED', '任务已取消。'));
    const timeout = setTimeout(
      () => terminate(new HybridError('TIMEOUT', '运行程序超过时间限制，已终止。')),
      options.timeoutMs,
    );
    options.signal.addEventListener('abort', onAbort, { once: true });
    const finish = (code: number | null) => {
      if (settled) return;
      settled = true;
      clearTimeout(timeout);
      if (forceKill) clearTimeout(forceKill);
      options.signal.removeEventListener('abort', onAbort);
      options.hooks?.closed?.(child);
      if (failure) reject(failure);
      else if (code !== 0)
        reject(
          new HybridError(
            'PROCESS_FAILED',
            '固定运行程序未成功完成（退出码 ' + String(code) + '）。',
          ),
        );
      else
        resolve({
          stdout: Buffer.concat(stdout).toString('utf8'),
          stderr: Buffer.concat(stderr).toString('utf8'),
        });
    };
    child.stdout?.on('data', (chunk: Buffer) => {
      stdoutBytes += chunk.length;
      if (stdoutBytes > options.maximumOutputBytes)
        terminate(new HybridError('OUTPUT_LIMIT', '运行结果超过输出限制，已终止。'));
      else stdout.push(chunk);
    });
    child.stderr?.on('data', (chunk: Buffer) => {
      stderrBytes += chunk.length;
      if (stderrBytes > options.maximumOutputBytes)
        terminate(new HybridError('OUTPUT_LIMIT', '运行诊断超过输出限制，已终止。'));
      else stderr.push(chunk);
    });
    child.once('error', () => {
      failure ??= new HybridError('PROCESS_UNAVAILABLE', '无法启动已检测的运行程序。');
    });
    child.once('close', finish);
    child.stdin?.on('error', () => {
      /* EPIPE accompanies an already-exited process; close supplies the result. */
    });
    child.stdin?.end(options.input ?? '');
  });
}
