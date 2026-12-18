'use strict';
// Fixed UtilityProcess worker. Renderer-provided SQL, module paths and file names
// never reach this module. The same function is exported for real SQLite tests.
const fs = require('node:fs');
const path = require('node:path');
const MAX_NOTES = 500;
const MAX_INDEX_BYTES = 8 * 1024 * 1024;
const LIMIT = 20;

function failure(code, message) {
  const error = new Error(message);
  error.code = code;
  return error;
}
function record(value) {
  return value && typeof value === 'object' && !Array.isArray(value);
}
function validateRequest(input) {
  if (!record(input) || !['probe', 'index', 'search'].includes(input.op))
    throw failure('INVALID_ARGUMENT', '固定 SQLite 工作任务无效。');
  const allowed =
    input.op === 'probe'
      ? ['op']
      : input.op === 'index'
        ? ['op', 'dataDir', 'notes']
        : ['op', 'dataDir', 'query'];
  if (Object.keys(input).some((key) => !allowed.includes(key)))
    throw failure('INVALID_ARGUMENT', 'SQLite 工作任务包含未开放参数。');
  if (
    input.op !== 'probe' &&
    (typeof input.dataDir !== 'string' || !path.isAbsolute(input.dataDir))
  )
    throw failure('INVALID_ARGUMENT', 'SQLite 数据目录必须来自主进程的绝对管理路径。');
  if (input.op === 'index') {
    if (
      !Array.isArray(input.notes) ||
      input.notes.length > MAX_NOTES ||
      Buffer.byteLength(JSON.stringify(input.notes), 'utf8') > MAX_INDEX_BYTES
    )
      throw failure('INPUT_LIMIT', '笔记索引超过 500 条或 8 MB 限制。');
    const ids = new Set();
    for (const note of input.notes) {
      if (
        !record(note) ||
        typeof note.id !== 'string' ||
        !/^[A-Za-z0-9_-]{1,120}$/.test(note.id) ||
        ids.has(note.id) ||
        typeof note.title !== 'string' ||
        note.title.length > 200 ||
        typeof note.body !== 'string' ||
        note.body.length > 500000 ||
        typeof note.updatedAt !== 'string' ||
        !Number.isFinite(Date.parse(note.updatedAt))
      )
        throw failure('INVALID_ARGUMENT', '笔记索引记录格式无效。');
      ids.add(note.id);
    }
  }
  if (
    input.op === 'search' &&
    (typeof input.query !== 'string' ||
      !input.query.trim() ||
      Array.from(input.query).length > 200 ||
      input.query.includes(String.fromCharCode(0)))
  )
    throw failure('INVALID_ARGUMENT', '搜索文本必须是 1–200 个字符。');
}
function schema(db) {
  db.exec(
    'CREATE TABLE IF NOT EXISTS notes (id TEXT PRIMARY KEY, title TEXT NOT NULL, body TEXT NOT NULL, updated_at TEXT NOT NULL) STRICT',
  );
  db.exec(
    "CREATE VIRTUAL TABLE IF NOT EXISTS notes_fts USING fts5(id UNINDEXED, title, body, tokenize='trigram')",
  );
}
function termsFor(query) {
  const terms = query.trim().split(/\s+/).filter(Boolean);
  if (terms.length > 8) throw failure('INPUT_LIMIT', '最多组合 8 个搜索词。');
  return terms;
}
function literalPattern(value) {
  return '%' + value.replace(/[!%_]/g, '!$&') + '%';
}
function snippet(body, terms) {
  const folded = body.toLocaleLowerCase();
  const positions = terms
    .map((term) => folded.indexOf(term.toLocaleLowerCase()))
    .filter((index) => index >= 0);
  const start = Math.max(0, (positions.length ? Math.min(...positions) : 0) - 50);
  return (
    (start ? '…' : '') + body.slice(start, start + 180) + (start + 180 < body.length ? '…' : '')
  );
}
function runSqliteJob(input) {
  validateRequest(input);
  const mechanism = process.parentPort ? 'electron.utilityProcess' : 'node:sqlite';
  let DatabaseSync;
  try {
    ({ DatabaseSync } = require('node:sqlite'));
  } catch {
    throw failure('SQLITE_UNAVAILABLE', '当前 Electron 运行时没有可用的 node:sqlite。');
  }
  const filename = input.op === 'probe' ? ':memory:' : path.join(input.dataDir, 'notes.sqlite');
  if (input.op === 'search' && !fs.existsSync(filename))
    throw failure('INDEX_REQUIRED', '尚未建立笔记索引，请先执行 SQLite 索引实验。');
  if (input.op === 'index') fs.mkdirSync(input.dataDir, { recursive: true, mode: 0o700 });
  let db;
  try {
    db = new DatabaseSync(filename, {
      readOnly: input.op === 'search',
      allowExtension: false,
      enableDoubleQuotedStringLiterals: false,
      timeout: 3000,
      defensive: true,
    });
    const sqliteVersion = String(db.prepare('SELECT sqlite_version() AS version').get().version);
    if (input.op !== 'search') {
      if (input.op === 'index') {
        fs.chmodSync(filename, 0o600);
        db.exec('PRAGMA journal_mode=WAL');
      }
      try {
        schema(db);
      } catch {
        throw failure('FTS5_UNAVAILABLE', '当前 SQLite 没有可用的 FTS5 trigram 全文索引。');
      }
    }
    if (input.op === 'probe') {
      db.prepare('INSERT INTO notes VALUES (?, ?, ?, ?)').run(
        'probe',
        'Electron 中文安全教学',
        'prepared 事务与中文安全',
        '2026-12-18T00:00:00.000Z',
      );
      db.prepare('INSERT INTO notes_fts (id, title, body) VALUES (?, ?, ?)').run(
        'probe',
        'Electron 中文安全教学',
        'prepared 事务与中文安全',
      );
      const unicodeMatch =
        Number(
          db
            .prepare('SELECT count(*) AS count FROM notes_fts WHERE notes_fts MATCH ?')
            .get('"中文安全"').count,
        ) === 1;
      if (!unicodeMatch) throw failure('FTS5_UNAVAILABLE', 'SQLite 中文 trigram 探针没有通过。');
      return { sqliteVersion, fts5: true, unicode: true, engine: 'SQLite FTS5 trigram', mechanism };
    }
    if (input.op === 'index') {
      db.exec('BEGIN IMMEDIATE');
      try {
        db.exec('DELETE FROM notes');
        db.exec('DELETE FROM notes_fts');
        const insert = db.prepare(
          'INSERT INTO notes (id, title, body, updated_at) VALUES (?, ?, ?, ?)',
        );
        const index = db.prepare('INSERT INTO notes_fts (id, title, body) VALUES (?, ?, ?)');
        for (const note of input.notes) {
          insert.run(note.id, note.title, note.body, note.updatedAt);
          index.run(note.id, note.title, note.body);
        }
        db.exec('COMMIT');
      } catch (error) {
        try {
          db.exec('ROLLBACK');
        } catch {}
        throw error;
      }
      return {
        indexed: input.notes.length,
        dbPath: filename,
        sqliteVersion,
        fts5: true,
        engine: 'SQLite FTS5 trigram',
        mechanism,
      };
    }
    const query = input.query.trim();
    const terms = termsFor(query);
    let hits;
    let total;
    let engine;
    if (terms.every((term) => Array.from(term).length >= 3)) {
      const match = terms.map((term) => '"' + term.replace(/"/g, '""') + '"').join(' AND ');
      hits = db
        .prepare(
          "SELECT n.id, n.title, n.updated_at AS updatedAt, snippet(notes_fts, 2, '[', ']', ' … ', 24) AS snippet, bm25(notes_fts, 0.0, 4.0, 1.0) AS score FROM notes_fts JOIN notes n ON n.id = notes_fts.id WHERE notes_fts MATCH ? ORDER BY score LIMIT 20",
        )
        .all(match);
      total = Number(
        db.prepare('SELECT count(*) AS count FROM notes_fts WHERE notes_fts MATCH ?').get(match)
          .count,
      );
      engine = 'SQLite FTS5 trigram';
    } else {
      const where = terms
        .map(() => "(title LIKE ? ESCAPE '!' OR body LIKE ? ESCAPE '!')")
        .join(' AND ');
      const parameters = terms.flatMap((term) => [literalPattern(term), literalPattern(term)]);
      hits = db
        .prepare(
          'SELECT id, title, body, updated_at AS updatedAt FROM notes WHERE ' +
            where +
            ' ORDER BY title LIMIT 20',
        )
        .all(...parameters)
        .map((row) => ({
          id: row.id,
          title: row.title,
          updatedAt: row.updatedAt,
          snippet: snippet(row.body, terms),
          score: 0,
        }));
      total = Number(
        db.prepare('SELECT count(*) AS count FROM notes WHERE ' + where).get(...parameters).count,
      );
      engine = 'SQLite prepared LIKE (short terms)';
    }
    return { query, hits, total, limit: LIMIT, engine, sqliteVersion, mechanism };
  } finally {
    if (db) db.close();
  }
}
module.exports = { runSqliteJob };
if (process.parentPort) {
  let used = false;
  process.parentPort.on('message', ({ data }) => {
    if (used) return;
    used = true;
    try {
      process.parentPort.postMessage({ type: 'result', data: runSqliteJob(data) });
    } catch (error) {
      process.parentPort.postMessage({
        type: 'error',
        code: error.code || 'SQLITE_FAILED',
        message: error.code ? error.message : '固定 SQLite 工作程序未完成。',
      });
    }
    setTimeout(() => process.exit(0), 30);
  });
} else if (require.main === module) {
  process.stderr.write('This fixed worker must run through Electron UtilityProcess.\n');
  process.exitCode = 2;
}
