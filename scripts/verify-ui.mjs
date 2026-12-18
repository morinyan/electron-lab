import { _electron } from '@playwright/test';
import { mkdir, mkdtemp, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
const root = process.cwd();
const screenshotDir = path.join(root, '.runtime', 'screenshots');
await mkdir(screenshotDir, { recursive: true });
const testProfile = await mkdtemp(path.join(os.tmpdir(), 'electron-lab-ui-'));
const env = { ...process.env, ELECTRON_LAB_DATA_DIR: testProfile };
delete env.ELECTRON_RUN_AS_NODE;
delete env.ELECTRON_RENDERER_URL;
const app = await _electron.launch({ args: [root], cwd: root, env, timeout: 45000 });
const errors = [];
async function waitUntil(check, description, timeout = 12000) {
  const deadline = Date.now() + timeout;
  while (Date.now() < deadline) {
    if (await check()) return;
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  throw new Error('Timed out waiting for ' + description);
}
try {
  const page = await app.firstWindow();
  page.on('pageerror', (error) => errors.push(error.message));
  await page.waitForSelector('.hero-card', { timeout: 20000 });
  await page.evaluate(async () =>
    window.electronLab.invoke('settings.update', { settings: { theme: 'dark' } }),
  );
  await page.waitForFunction(() => document.documentElement.dataset.theme === 'dark');
  await page.screenshot({ path: path.join(screenshotDir, 'dashboard.png') });
  console.log('Dashboard rendered with actual secure Electron bridge.');
  await page.getByRole('button', { name: '能力实验室', exact: false }).first().click();
  await page.waitForSelector('.lesson-grid');
  await page.getByRole('textbox', { name: '搜索实验', exact: true }).fill('contextBridge');
  const matches = await page.locator('.lesson-card').count();
  if (!matches) throw new Error('Search did not find contextBridge lessons');
  await page.locator('.lesson-card-body').first().click();
  await page.waitForSelector('.lesson-detail');
  await page.getByRole('button', { name: '原理与源码', exact: true }).click();
  await page.waitForSelector('.code-block');
  await page.screenshot({ path: path.join(screenshotDir, 'lesson.png') });
  await page.getByRole('button', { name: '学习笔记', exact: true }).click();
  await page.waitForSelector('.note-editor');
  await page.getByRole('textbox', { name: '笔记标题', exact: true }).fill('我的 Electron 实验记录');
  await page
    .getByRole('textbox', { name: '笔记内容', exact: true })
    .fill(
      '# 我的第一项桌面实验' +
        String.fromCharCode(10, 10) +
        '主进程管理系统能力，渲染进程负责界面。' +
        String.fromCharCode(10, 10) +
        '## 实验观察' +
        String.fromCharCode(10) +
        '- 笔记自动写入本地工作区' +
        String.fromCharCode(10) +
        '- 重启应用后数据仍然保留',
    );
  await waitUntil(
    () =>
      page.evaluate(async () => {
        const result = await window.electronLab.invoke('workspace.get');
        return (
          result.ok && result.data.notes.some((note) => note.title === '我的 Electron 实验记录')
        );
      }),
    'the actual note save',
  );
  await page.getByRole('button', { name: '预览', exact: true }).click();
  await page.screenshot({ path: path.join(screenshotDir, 'notes.png') });
  await page.getByRole('button', { name: '任务清单', exact: true }).click();
  await page
    .getByRole('textbox', { name: '新任务标题', exact: true })
    .fill('UI 自动保存与任务完成验证');
  await page.getByRole('button', { name: '添加任务', exact: false }).click();
  await page.getByRole('button', { name: '完成 UI 自动保存与任务完成验证', exact: true }).click();
  const tasks = await page.evaluate(
    async () => (await window.electronLab.invoke('workspace.get')).data.tasks,
  );
  if (!tasks.some((task) => task.title === 'UI 自动保存与任务完成验证' && task.done))
    throw new Error('Task completion did not persist');
  await page.getByRole('button', { name: '发布与更新', exact: true }).click();
  await page.getByRole('button', { name: '体验完整流程', exact: true }).click();
  await waitUntil(
    () =>
      page.evaluate(async () => {
        const result = await window.electronLab.invoke('update.status');
        return (
          result.ok && result.data.mode === 'simulation' && result.data.status === 'downloaded'
        );
      }),
    'the complete simulation',
  );
  await page.waitForFunction(
    () =>
      document.querySelector('.update-guide')?.classList.contains('simulation') &&
      document.querySelector('.update-state-icon')?.classList.contains('downloaded'),
    undefined,
    { timeout: 5000 },
  );
  await page.screenshot({ path: path.join(screenshotDir, 'updates.png') });
  await page.getByRole('button', { name: '学习概览', exact: true }).click();
  await page.keyboard.press(process.platform === 'darwin' ? 'Meta+k' : 'Control+k');
  await page.getByRole('textbox', { name: '搜索课程与命令', exact: true }).fill('安全');
  await page.waitForSelector('.palette-results button');
  await page.keyboard.press('Escape');
  await page.waitForSelector('.hero-card');
  const layout = await page.evaluate(() => ({
    width: innerWidth,
    height: innerHeight,
    overflow: document.documentElement.scrollWidth > innerWidth,
    title: document.title,
    url: location.href,
  }));
  if (layout.overflow) throw new Error('Desktop UI has horizontal overflow');
  if (errors.length) throw new Error(errors.join('; '));
  console.log(
    JSON.stringify({ ok: true, matches, layout, screenshots: screenshotDir, pageErrors: errors }),
  );
} finally {
  await app.close();
  await rm(testProfile, { recursive: true, force: true });
}
