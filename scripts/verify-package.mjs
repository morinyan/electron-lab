import { chromium } from '@playwright/test';
import { spawn } from 'node:child_process';
import {
  access,
  mkdir,
  mkdtemp,
  readFile,
  realpath,
  unlink,
  rm,
  writeFile,
} from 'node:fs/promises';
import { createRequire } from 'node:module';
import { parseArgs } from 'node:util';
import os from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';
const require = createRequire(import.meta.url);
const { getCurrentFuseWire, FuseV1Options } = require('@electron/fuses');
const root = process.cwd();
const packageVersion = JSON.parse(await readFile('package.json', 'utf8')).version;
const { values: options } = parseArgs({
  strict: true,
  allowPositionals: false,
  options: { app: { type: 'string' }, output: { type: 'string' } },
});
if (process.platform !== 'darwin')
  throw new Error('当前脚本验证 macOS arm64 教学包；其他平台请使用对应系统。');
if (options.app)
  assert.ok(
    path.isAbsolute(options.app) && options.app.endsWith('.app'),
    '--app must be an absolute path to a verified .app directory',
  );
const appPath = await realpath(
  options.app ?? path.join(root, 'release/mac-arm64/Electron Lab.app'),
);
const outputPath = options.output ? path.resolve(options.output) : undefined;
if (outputPath) {
  const relativeOutput = path.relative(appPath, outputPath);
  assert.ok(
    relativeOutput === '..' ||
      relativeOutput.startsWith('..' + path.sep) ||
      path.isAbsolute(relativeOutput),
    '--output must be outside the tested application',
  );
}
const screenshotDirectory = outputPath
  ? path.join(path.dirname(outputPath), 'screenshots')
  : path.join(root, '.runtime', 'screenshots');
const screenshotPath = (name) => path.join(screenshotDirectory, name);
const screenshotReference = (name) =>
  outputPath ? screenshotPath(name) : path.join('.runtime', 'screenshots', name);
const executablePath = path.join(appPath, 'Contents/MacOS/Electron Lab');
await access(executablePath);
const fuses = await getCurrentFuseWire(appPath);
assert.equal(fuses[FuseV1Options.RunAsNode], 48, 'Packaged RunAsNode must be disabled');
assert.equal(
  fuses[FuseV1Options.EnableNodeCliInspectArguments],
  48,
  'Main inspector must be disabled',
);
assert.equal(fuses[FuseV1Options.OnlyLoadAppFromAsar], 49, 'Packaged application must load ASAR');
const env = { ...process.env };
delete env.ELECTRON_RUN_AS_NODE;
delete env.ELECTRON_RENDERER_URL;
delete env.NODE_OPTIONS;
const profile = await realpath(await mkdtemp(path.join(os.tmpdir(), 'electron-lab-package-')));
const startedAt = new Date().toISOString();
let result, failure;
let owned, browser;
const stop = async () => {
  if (browser) {
    await browser.close().catch(() => {});
    browser = undefined;
  }
  const child = owned;
  if (child && child.exitCode === null) {
    child.kill('SIGTERM');
    await new Promise((resolve) => {
      const timeout = setTimeout(() => {
        if (child.exitCode === null) child.kill('SIGKILL');
        resolve();
      }, 3000).unref();
      child.once('exit', () => {
        clearTimeout(timeout);
        resolve();
      });
    });
  }
  owned = undefined;
};
const launch = async () => {
  await unlink(path.join(profile, 'DevToolsActivePort')).catch(() => {});
  owned = spawn(
    executablePath,
    [
      '--user-data-dir=' + profile,
      '--remote-debugging-port=0',
      '--remote-debugging-address=127.0.0.1',
    ],
    { cwd: os.tmpdir(), env, stdio: ['ignore', 'pipe', 'pipe'] },
  );
  let stderr = '';
  owned.stderr.on('data', (data) => {
    stderr += data.toString();
  });
  let port;
  for (let i = 0; i < 100; i++) {
    if (owned.exitCode !== null)
      throw new Error('Package exited: ' + owned.exitCode + ' ' + stderr);
    try {
      const raw = await readFile(path.join(profile, 'DevToolsActivePort'), 'utf8');
      const candidate = Number(raw.split(String.fromCharCode(10))[0]);
      if (candidate > 0) {
        port = candidate;
        break;
      }
    } catch {}
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  if (!port)
    throw new Error('Package did not publish a loopback Chromium debugging port: ' + stderr);
  browser = await chromium.connectOverCDP('http://127.0.0.1:' + port);
  let page;
  for (let i = 0; i < 100; i++) {
    page = browser
      .contexts()
      .flatMap((context) => context.pages())
      .find((item) => item.url().startsWith('lab://app/'));
    if (page) break;
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  if (!page) throw new Error('Package did not create the trusted renderer');
  await page.waitForSelector('.hero-card', { timeout: 20000 });
  return page;
};
const invoke = (page, action, payload = {}) =>
  page.evaluate(async ({ action, payload }) => window.electronLab.invoke(action, payload), {
    action,
    payload,
  });
const requireData = (result, action) => {
  assert.equal(result.ok, true, result.error ?? action + ' failed');
  assert.ok(result.data !== undefined, action + ' did not return data');
  return result.data;
};
const readUiResult = async (page, action) => {
  const ready = await page.waitForFunction(
    (action) =>
      document.querySelector('.business-labs .result-heading')?.textContent.trim() === action &&
      !!document.querySelector('.business-labs .result-view pre')?.textContent,
    action,
    { timeout: 15000 },
  );
  await ready.dispose();
  return JSON.parse(await page.locator('.business-labs .result-view pre').textContent());
};
const waitForBusiness = async (page, expected) => {
  // Await real IPC results in Node. An async waitForFunction predicate can make a Promise,
  // including one resolving to false, pass the browser's synchronous truthiness check.
  const deadline = Date.now() + 15000;
  let observed;
  while (Date.now() < deadline) {
    observed = requireData(await invoke(page, 'business.get'), 'business.get');
    const cellMatches =
      !expected.sheetCell ||
      observed.sheet.cells[expected.sheetCell.row][expected.sheetCell.column] ===
        expected.sheetCell.value;
    const editorMatches =
      !expected.editor ||
      (observed.editor.title === expected.editor.title &&
        observed.editor.text === expected.editor.text);
    const bookmarkMatches =
      !expected.bookmark ||
      observed.bookmarks.some(
        (item) => item.title === expected.bookmark.title && item.url === expected.bookmark.url,
      );
    if (
      cellMatches &&
      editorMatches &&
      bookmarkMatches &&
      observed.revision > expected.afterRevision
    )
      return observed;
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  throw new Error(
    'Timed out waiting for persisted business data: ' +
      JSON.stringify({
        expected,
        observed: observed && {
          revision: observed.revision,
          sheet: observed.sheet,
          editor: observed.editor,
          bookmarks: observed.bookmarks,
        },
      }),
  );
};
try {
  await mkdir(screenshotDirectory, { recursive: true });
  let page = await launch();
  const info = await invoke(page, 'app.info');
  assert.equal(info.ok, true);
  assert.equal(info.data.packaged, true);
  assert.equal(info.data.version, packageVersion);
  assert.match(info.data.appPath, /app[.]asar$/);
  assert.equal(info.data.userData, profile);
  await invoke(page, 'settings.update', { settings: { theme: 'dark' } });
  await page.waitForFunction(() => document.documentElement.dataset.theme === 'dark');
  const workspace = await invoke(page, 'workspace.get');
  assert.equal(workspace.ok, true, workspace.error);
  const originalNotes = workspace.data.notes.length;
  const note = {
    id: 'packaged-acceptance',
    title: '打包版运行验证',
    body: '独立于项目工作目录，资源从 ASAR 加载。',
    tags: ['打包'],
    updatedAt: new Date().toISOString(),
  };
  const save = await invoke(page, 'notes.upsert', { note, mode: 'create' });
  assert.equal(save.ok, true, save.error);
  const utility = await invoke(page, 'worker.run', { mechanism: 'utility', iterations: 200000 });
  assert.equal(utility.ok, true, utility.error);
  const hybridStatus = await invoke(page, 'hybrid.status');
  assert.equal(hybridStatus.ok, true, hybridStatus.error);
  assert.equal(hybridStatus.data.runtimes.sqlite.state, 'available');
  const indexed = await invoke(page, 'hybrid.sqlite.index');
  assert.equal(indexed.ok, true, indexed.error);
  assert.ok(indexed.data.dbPath.startsWith(path.join(profile, 'hybrid') + path.sep));
  const searched = await invoke(page, 'hybrid.sqlite.search', { query: '打包版运行验证' });
  assert.equal(searched.ok, true, searched.error);
  assert.ok(searched.data.hits.some((item) => item.id === note.id));
  const nativeCompute = await invoke(page, 'hybrid.native.run', { values: [1, 2, 3, 4, 5] });
  assert.equal(nativeCompute.ok, true, nativeCompute.error);
  assert.equal(nativeCompute.data.verified, true);
  assert.equal(nativeCompute.data.summary.sum, 15);
  assert.notEqual(nativeCompute.data.processId, info.data.pid);
  assert.ok(
    nativeCompute.data.nativePath.startsWith(
      path.join(appPath, 'Contents', 'Resources', 'hybrid') + path.sep,
    ),
  );
  const wasmCompute = await invoke(page, 'hybrid.wasm.run', { values: [1, 2, 3, 4, 5] });
  assert.equal(wasmCompute.ok, true, wasmCompute.error);
  assert.equal(wasmCompute.data.verified, true);
  await page.getByRole('button', { name: '技术融合', exact: true }).click();
  await page.locator('.hybrid-catalog button').filter({ hasText: 'WebAssembly' }).click();
  await page.getByRole('button', { name: '在渲染进程运行 WASM', exact: true }).click();
  await page.waitForFunction(
    () =>
      document
        .querySelector('[data-testid="hybrid-result"]')
        ?.textContent.includes('Chromium WebAssembly renderer') &&
      document
        .querySelector('[data-testid="hybrid-result"]')
        ?.textContent.includes('"verified": true'),
  );
  await page.screenshot({
    path: outputPath
      ? screenshotPath('hybrid-packaged.png')
      : path.join(root, '.runtime', 'hybrid-packaged.png'),
    fullPage: true,
    animations: 'disabled',
  });
  await page.getByRole('button', { name: '企业产品库', exact: true }).click();
  const productsTable = page.getByRole('table', { name: '中美企业桌面产品表', exact: true });
  await productsTable.waitFor();
  const productCards = await page.locator('.products-summary > div').evaluateAll((cards) =>
    cards.map((card) => ({
      label: card.querySelector('span')?.textContent.trim(),
      count: Number(card.querySelector('strong')?.textContent.trim()),
    })),
  );
  const productCount = (label) => {
    const count = productCards.find((card) => card.label === label)?.count;
    assert.ok(Number.isSafeInteger(count), 'Invalid bundled product count for ' + label);
    return count;
  };
  const productCatalog = {
    companies: productCount('企业研究分组'),
    products: productCount('桌面产品记录'),
    sources: productCount('公开资料来源'),
    documentedStackProducts: productCount('具有技术栈资料的产品'),
  };
  assert.deepEqual(productCatalog, {
    companies: 113,
    products: 278,
    sources: 263,
    documentedStackProducts: 41,
  });
  const productGuidePath = path.join(
    appPath,
    'Contents',
    'Resources',
    'docs',
    'DESKTOP_PRODUCTS.md',
  );
  const productGuide = await readFile(productGuidePath, 'utf8');
  assert.ok(productGuide.includes('113 个企业研究分组、278 条产品记录、263 条来源'));
  for (const recordId of ['cn-wechat', 'us-p-salesforce-slack', 'us-s-slack-electron'])
    assert.ok(
      productGuide.includes('`' + recordId + '`'),
      'Missing packaged research record ' + recordId,
    );
  await page
    .locator('.content-scroll')
    .evaluate((container) => container.scrollTo({ top: 0, left: 0, behavior: 'instant' }));
  await page.screenshot({
    path: screenshotPath('packaged-desktop-products.png'),
    animations: 'disabled',
  });
  await page.getByLabel('企业国家归属', { exact: true }).selectOption('US');
  await page.getByLabel('搜索企业产品库', { exact: true }).fill('Slack');
  await productsTable.getByRole('button', { name: 'Slack', exact: true }).waitFor();
  assert.equal(await productsTable.locator('tbody tr').count(), 1);
  assert.ok((await productsTable.textContent()).includes('Salesforce'));
  await productsTable.getByRole('button', { name: '产品与证据', exact: true }).click();
  const productDialog = page.getByRole('dialog');
  await productDialog.waitFor();
  const evidenceText = await productDialog.textContent();
  for (const phrase of ['Electron', '2016', '2020', '历史架构证据'])
    assert.ok(evidenceText.includes(phrase), 'Packaged Slack evidence must preserve ' + phrase);
  await productDialog.getByRole('button', { name: '关闭弹窗', exact: true }).click();
  await productsTable.getByRole('checkbox', { name: '比较产品 Slack', exact: true }).check();
  await page.getByRole('button', { name: '比较 1 / 4', exact: true }).click();
  const comparison = page.getByRole('table', { name: '桌面产品比较表', exact: true });
  await comparison.waitFor();
  assert.ok((await comparison.textContent()).includes('Slack'));
  assert.ok((await comparison.textContent()).includes('Salesforce'));
  await page.getByRole('dialog').getByRole('button', { name: '关闭弹窗', exact: true }).click();
  await productsTable.getByRole('button', { name: '产品与证据', exact: true }).click();
  await page
    .getByRole('dialog')
    .getByRole('button', { name: '即时通信与团队聊天', exact: true })
    .click();
  await page.getByRole('table', { name: '客户端场景表', exact: true }).waitFor();
  assert.equal(await page.getByLabel('筛选场景', { exact: true }).inputValue(), 'im');
  assert.ok(
    (await page.getByRole('table', { name: '客户端场景表', exact: true }).textContent()).includes(
      '即时通信与团队聊天',
    ),
  );
  // Navigate real packaged React views and read the bundled catalog from its rendered statistics.
  await page.getByRole('button', { name: '业务场景地图', exact: true }).click();
  await page.getByRole('table', { name: '客户端场景表', exact: true }).waitFor();
  await page.getByRole('button', { name: '重置', exact: true }).click();
  const catalogCards = await page.locator('.business-summary > div').evaluateAll((cards) =>
    cards.map((card) => ({
      label: card.querySelector('span')?.textContent.trim(),
      count: Number(card.querySelector('strong')?.textContent.trim()),
    })),
  );
  const catalogCount = (label) => {
    const count = catalogCards.find((card) => card.label === label)?.count;
    assert.ok(Number.isSafeInteger(count), 'Invalid bundled catalog count for ' + label);
    return count;
  };
  const businessCatalog = {
    scenarios: catalogCount('产品使用场景'),
    features: catalogCount('去重规范功能'),
    links: catalogCount('场景功能关系'),
    labs: catalogCount('代表性实战'),
  };
  assert.ok(businessCatalog.scenarios >= 40, 'Packaged catalog needs at least 40 scenarios');
  assert.ok(businessCatalog.features >= 120, 'Packaged catalog needs at least 120 features');
  assert.ok(
    businessCatalog.links >= 400,
    'Packaged catalog needs at least 400 scenario-feature links',
  );
  assert.ok(businessCatalog.labs >= 10, 'Packaged catalog needs at least 10 representative labs');
  assert.ok((await page.locator('.business-table tbody tr').count()) > 0);
  await page.getByRole('tab', { name: '功能表', exact: true }).click();
  await page.getByRole('table', { name: '客户端功能表', exact: true }).waitFor();
  assert.ok((await page.locator('.business-table tbody tr').count()) > 0);
  await page.getByRole('tab', { name: '场景与功能对照表', exact: true }).click();
  await page.getByRole('table', { name: '场景功能关系明细', exact: true }).waitFor();
  assert.ok((await page.locator('.business-table tbody tr').count()) > 0);
  await page.getByRole('button', { name: '并排矩阵', exact: true }).click();
  const matrix = page.getByRole('table', { name: '场景功能对照矩阵', exact: true });
  await matrix.waitFor();
  assert.equal(
    await page.locator('.business-matrix-controls input:checked').count(),
    5,
    'Matrix should start with five compared scenarios',
  );
  assert.equal(await matrix.locator('thead th').count(), 6);
  for (let i = 0; i < 3; i++)
    await page
      .locator('.business-matrix-controls input:not(:checked):not(:disabled)')
      .first()
      .check();
  assert.equal(await page.locator('.business-matrix-controls input:checked').count(), 8);
  assert.equal(
    await matrix.locator('thead th').count(),
    9,
    'Matrix must show eight scenario columns plus its feature column',
  );
  assert.ok(
    (await page.locator('.business-matrix-controls input:not(:checked):disabled').count()) > 0,
    'A ninth scenario must be disabled',
  );
  await page.getByRole('tab', { name: '场景表', exact: true }).click();
  await page.getByRole('table', { name: '客户端场景表', exact: true }).waitFor();
  await page
    .locator('.content-scroll')
    .evaluate((container) => container.scrollTo({ top: 0, left: 0, behavior: 'instant' }));
  await page.screenshot({
    path: path.join(screenshotDirectory, 'packaged-business-map.png'),
    fullPage: true,
    animations: 'disabled',
  });

  const initialBusiness = requireData(await invoke(page, 'business.get'), 'business.get');
  assert.equal(initialBusiness.schemaVersion, 1);
  assert.equal(initialBusiness.sheet.cells.length, 5);
  assert.ok(
    initialBusiness.sheet.cells.every(
      (row) => row.length === 6 && row.every((cell) => typeof cell === 'string'),
    ),
  );
  assert.equal(initialBusiness.chat.peer, null);
  assert.equal(initialBusiness.chat.messages.length, 0);
  await page.getByRole('button', { name: '进入业务实战', exact: true }).click();
  await page.getByRole('table', { name: '5 行 6 列可编辑报价表', exact: true }).waitFor();
  const previousPrice = Number(initialBusiness.sheet.cells[1][1]);
  const quantity = Number(initialBusiness.sheet.cells[1][2]);
  assert.ok(Number.isFinite(previousPrice) && Number.isFinite(quantity));
  const newPrice = String(previousPrice + 13);
  await page.getByLabel('单元格 B2', { exact: true }).fill(newPrice);
  const recalculated = await page.waitForFunction(
    (value) => document.querySelector('output[aria-label="D2 计算结果"]')?.textContent === value,
    String(Number(newPrice) * quantity),
    { timeout: 15000 },
  );
  await recalculated.dispose();
  assert.equal(
    await page.locator('output[aria-label="D2 计算结果"]').textContent(),
    String(Number(newPrice) * quantity),
  );
  await page.getByRole('button', { name: '保存报价表', exact: true }).click();
  const afterSheet = await waitForBusiness(page, {
    sheetCell: { row: 1, column: 1, value: newPrice },
    afterRevision: initialBusiness.revision,
  });
  assert.equal(afterSheet.sheet.revision, initialBusiness.sheet.revision + 1);
  await page
    .locator('.content-scroll')
    .evaluate((container) => container.scrollTo({ top: 0, left: 0, behavior: 'instant' }));
  await page.screenshot({
    path: path.join(screenshotDirectory, 'packaged-business-sheet.png'),
    fullPage: true,
    animations: 'disabled',
  });

  await page.getByRole('tab', { name: '文本编辑器', exact: true }).click();
  const editorDraft = {
    title: '打包版业务文档验证',
    text: [
      '# Electron 业务实验',
      '',
      '真实主进程保存，与应用重启后的磁盘数据对照。',
      '<script>这是原文，不执行。</script>',
    ].join(String.fromCharCode(10)),
  };
  await page.getByLabel('文档标题', { exact: true }).fill(editorDraft.title);
  await page.getByLabel('业务文本编辑器', { exact: true }).fill(editorDraft.text);
  await page.getByRole('button', { name: '保存文本版本', exact: true }).click();
  const afterEditor = await waitForBusiness(page, {
    editor: editorDraft,
    afterRevision: afterSheet.revision,
  });
  assert.equal(afterEditor.editor.revision, initialBusiness.editor.revision + 1);
  const editorHistory = requireData(
    await invoke(page, 'business.editor.history'),
    'business.editor.history',
  );
  assert.ok(editorHistory.length > 0 && editorHistory.length <= 20);
  assert.equal(editorHistory[0].text, editorDraft.text);
  assert.equal(editorHistory[0].revision, afterEditor.editor.revision);

  await page.getByRole('tab', { name: '浏览器', exact: true }).click();
  const bookmarkDraft = {
    title: '打包版业务书签验证',
    url: 'https://developer.mozilla.org/zh-CN/docs/Web/JavaScript',
  };
  await page.getByLabel('教学浏览器地址', { exact: true }).fill(bookmarkDraft.url);
  await page.getByLabel('业务书签名称', { exact: true }).fill(bookmarkDraft.title);
  await page.getByRole('button', { name: '保存书签', exact: true }).click();
  const afterBookmark = await waitForBusiness(page, {
    bookmark: bookmarkDraft,
    afterRevision: afterEditor.revision,
  });
  const bookmark = afterBookmark.bookmarks.find(
    (item) => item.title === bookmarkDraft.title && item.url === bookmarkDraft.url,
  );
  assert.ok(bookmark);
  assert.equal(afterBookmark.bookmarks.length, initialBusiness.bookmarks.length + 1);

  await page.getByRole('tab', { name: '诊断终端', exact: true }).click();
  await page.getByLabel('受限诊断命令', { exact: true }).fill('version');
  await page.getByRole('button', { name: '执行诊断', exact: true }).click();
  const diagnostic = requireData(
    await readUiResult(page, 'business.terminal.run'),
    'business.terminal.run',
  );
  assert.equal(diagnostic.label, '受限诊断终端');
  assert.equal(diagnostic.command, 'version');
  assert.equal(diagnostic.exitCode, 0);
  assert.ok(diagnostic.stdout.includes('Electron ' + info.data.electron));
  assert.ok(diagnostic.stdout.includes('Node ' + info.data.node));

  await page.getByRole('tab', { name: '受控 Agent', exact: true }).click();
  await page.getByRole('button', { name: '生成学习计划', exact: true }).click();
  const agentPlan = requireData(
    await readUiResult(page, 'business.agent.plan'),
    'business.agent.plan',
  );
  assert.equal(agentPlan.status, 'planned');
  assert.equal(agentPlan.steps.length, 3);
  const approveExecution = page.getByRole('button', { name: '批准后执行一次', exact: true });
  assert.equal(
    await approveExecution.isDisabled(),
    true,
    'An unapproved workflow must be disabled in the UI',
  );
  const deniedWorkflow = await invoke(page, 'business.agent.run', {
    planId: agentPlan.id,
    approve: false,
  });
  assert.equal(deniedWorkflow.ok, false);
  assert.equal(deniedWorkflow.code, 'APPROVAL_REQUIRED');
  await page
    .getByRole('checkbox', { name: '我已查看计划，批准本次创建这份本地笔记', exact: true })
    .check();
  await approveExecution.click();
  const agentRun = requireData(
    await readUiResult(page, 'business.agent.run'),
    'business.agent.run',
  );
  assert.equal(agentRun.status, 'completed');
  assert.equal(agentRun.planId, agentPlan.id);
  const repeatedWorkflow = await invoke(page, 'business.agent.run', {
    planId: agentPlan.id,
    approve: true,
  });
  assert.equal(repeatedWorkflow.ok, false);
  assert.equal(repeatedWorkflow.code, 'PLAN_USED');
  const afterWorkflow = requireData(await invoke(page, 'workspace.get'), 'workspace.get');
  const agentNote = afterWorkflow.notes.find((item) => item.id === agentRun.noteId);
  assert.ok(agentNote, 'Approved workflow must create a real workspace note');
  assert.equal(agentNote.title, agentPlan.noteTitle);
  assert.equal(agentNote.body, agentPlan.noteBody);
  const createdNoteIds = [note.id, agentNote.id];
  assert.equal(new Set(createdNoteIds).size, 2);
  assert.equal(afterWorkflow.notes.length, originalNotes + createdNoteIds.length);
  const businessBeforeRestart = JSON.parse(
    await readFile(path.join(profile, 'business.json'), 'utf8'),
  );
  assert.equal(businessBeforeRestart.schemaVersion, 1);
  assert.deepEqual(businessBeforeRestart.sheet, afterSheet.sheet);
  assert.equal(businessBeforeRestart.editor.text, editorDraft.text);
  assert.deepEqual(businessBeforeRestart.editor.history, editorHistory);
  assert.ok(businessBeforeRestart.bookmarks.some((item) => item.id === bookmark.id));
  await page.getByRole('button', { name: '学习概览', exact: true }).click();
  const update = await invoke(page, 'update.check');
  assert.equal(update.data.mode, 'real');
  assert.equal(update.data.source, 'github');
  assert.equal(update.data.installMode, 'manual');
  assert.ok(['not-available', 'available', 'error'].includes(update.data.status));
  await page.screenshot({
    path: screenshotPath('packaged-dashboard.png'),
  });
  await stop();
  await new Promise((resolve) => setTimeout(resolve, 200));
  page = await launch();
  const restored = await invoke(page, 'workspace.get');
  assert.equal(restored.ok, true, restored.error);
  assert.equal(restored.data.notes.length, originalNotes + createdNoteIds.length);
  assert.ok(restored.data.notes.some((item) => item.id === note.id && item.body === note.body));
  assert.ok(
    restored.data.notes.some((item) => item.id === agentNote.id && item.body === agentNote.body),
  );
  const persisted = JSON.parse(await readFile(path.join(profile, 'workspace.json'), 'utf8'));
  assert.ok(persisted.notes.some((item) => item.id === note.id));
  assert.ok(persisted.notes.some((item) => item.id === agentNote.id));
  const restoredBusiness = requireData(await invoke(page, 'business.get'), 'business.get');
  assert.equal(restoredBusiness.schemaVersion, 1);
  assert.deepEqual(restoredBusiness.sheet, afterSheet.sheet);
  assert.deepEqual(restoredBusiness.editor, afterEditor.editor);
  assert.ok(
    restoredBusiness.bookmarks.some((item) => item.id === bookmark.id && item.url === bookmark.url),
  );
  assert.deepEqual(
    requireData(await invoke(page, 'business.editor.history'), 'business.editor.history'),
    editorHistory,
  );
  const persistedBusiness = JSON.parse(await readFile(path.join(profile, 'business.json'), 'utf8'));
  assert.deepEqual(
    persistedBusiness,
    businessBeforeRestart,
    'Business data must survive a packaged restart without rewriting or losing records',
  );
  result = {
    ok: true,
    packaged: info.data.packaged,
    version: info.data.version,
    asar: info.data.appPath,
    userData: info.data.userData,
    cwd: os.tmpdir(),
    utility: utility.data,
    notesPersistedAcrossRestart: true,
    secureFuses: true,
    update: update.data.mode,
    hybrid: {
      sqlite: indexed.data.indexed,
      native: nativeCompute.data.verified,
      nativeProcessId: nativeCompute.data.processId,
      wasm: wasmCompute.data.verified,
      rendererWasm: true,
    },
    desktopProducts: {
      catalog: productCatalog,
      packagedGuide: productGuidePath,
      slackEvidenceHistoricalScope: true,
      comparison: true,
      businessScenario: 'im',
      screenshot: screenshotReference('packaged-desktop-products.png'),
    },
    business: {
      schemaVersion: restoredBusiness.schemaVersion,
      catalog: businessCatalog,
      navigation: ['scenarios', 'features', 'links', 'matrix'],
      matrixDefaultScenarios: 5,
      matrixMaximumScenarios: 8,
      sheetPersistedAcrossRestart: true,
      editorHistoryPersistedAcrossRestart: editorHistory.length,
      bookmarkPersistedAcrossRestart: bookmark.id,
      terminal: { command: diagnostic.command, label: diagnostic.label },
      agent: {
        planId: agentPlan.id,
        noteId: agentNote.id,
        approvalRequired: true,
        executedOnce: true,
      },
      screenshots: [
        screenshotReference('packaged-business-map.png'),
        screenshotReference('packaged-business-sheet.png'),
      ],
    },
    screenshot: screenshotReference('packaged-dashboard.png'),
  };
} catch (error) {
  failure = error;
} finally {
  try {
    await stop();
    await rm(profile, { recursive: true, force: true });
  } catch (error) {
    failure ??= error;
  }
}
if (outputPath) {
  await mkdir(path.dirname(outputPath), { recursive: true });
  await writeFile(
    outputPath,
    JSON.stringify(
      {
        startedAt,
        finishedAt: new Date().toISOString(),
        scope: 'mac-arm64-ASAR-package',
        appPath,
        exitCode: failure ? 1 : 0,
        result: failure ? { ...result, ok: false } : result,
        ...(failure ? { error: { name: failure.name, message: failure.message } } : {}),
      },
      null,
      2,
    ) + '\n',
    { mode: 0o600, flag: 'wx' },
  );
}
if (failure) throw failure;
console.log(JSON.stringify(result));
