import fs from 'node:fs';
import path from 'node:path';
export interface LogEntry {
  timestamp: string;
  level: 'info' | 'warn' | 'error';
  message: string;
  data?: unknown;
}
export class LocalLogger {
  readonly directory: string;
  readonly filename: string;
  constructor(dataDir: string) {
    this.directory = path.join(dataDir, 'logs');
    this.filename = path.join(this.directory, 'main.jsonl');
    fs.mkdirSync(this.directory, { recursive: true });
  }
  write(level: LogEntry['level'], message: string, data?: unknown): LogEntry {
    const entry: LogEntry = {
      timestamp: new Date().toISOString(),
      level,
      message: message.slice(0, 10000),
      ...(data !== undefined ? { data } : {}),
    };
    try {
      if (fs.existsSync(this.filename) && fs.statSync(this.filename).size > 1_000_000) {
        for (let index = 3; index >= 1; index--) {
          const source = `${this.filename}.${index}`;
          const target = `${this.filename}.${index + 1}`;
          if (index === 3 && fs.existsSync(source)) fs.unlinkSync(source);
          else if (fs.existsSync(source)) fs.renameSync(source, target);
        }
        fs.renameSync(this.filename, `${this.filename}.1`);
      }
      let serialized = JSON.stringify(entry, (_key, value) =>
        value instanceof Error
          ? { name: value.name, message: value.message, stack: value.stack }
          : value,
      );
      if (serialized.length > 100000) {
        entry.data = { truncated: true, originalCharacters: serialized.length };
        serialized = JSON.stringify(entry);
      }
      fs.appendFileSync(this.filename, serialized + '\n', { encoding: 'utf8', mode: 0o600 });
    } catch (error) {
      console.error('[local-logger]', error);
    }
    return entry;
  }
  read(limit = 200): LogEntry[] {
    if (!fs.existsSync(this.filename)) return [];
    return fs
      .readFileSync(this.filename, 'utf8')
      .trim()
      .split('\n')
      .filter(Boolean)
      .slice(-Math.max(1, Math.min(limit, 1000)))
      .flatMap((line) => {
        try {
          return [JSON.parse(line) as LogEntry];
        } catch {
          return [];
        }
      })
      .reverse();
  }
}
