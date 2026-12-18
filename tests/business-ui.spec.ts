import {
  test as base,
  expect,
  _electron,
  type ElectronApplication,
  type Page,
} from '@playwright/test';
import { promises as fs } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { BusinessData, BusinessState } from '../shared/business-contracts';
import type { LabBridge, LabResult, Workspace } from '../shared/contracts';

type ProbeWindow = Window & { electronLab: LabBridge };
interface Desktop {
  app: ElectronApplication;
  page: Page;
  dataDir: string;
  restart(): Promise<void>;
}

async function stopElectron(app: ElectronApplication): Promise<void> {
  const ownedProcess = app.process();
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    await Promise.race([
      app.close(),
      new Promise<never>((_resolve, reject) => {
        timer = setTimeout(() => reject(new Error('Business UI Electron close timeout')), 7000);
      }),
    ]);
  } catch {
    if (ownedProcess.exitCode === null && !ownedProcess.killed) ownedProcess.kill('SIGKILL');
  } finally {
    if (timer) clearTimeout(timer);
  }
}
async function waitForBridge(page: Page): Promise<void> {
  await page.waitForFunction(
    () => Boolean((window as unknown as ProbeWindow).electronLab),
    undefined,
    { timeout: 20_000 },
  );
}
async function read<T>(page: Page, action: string): Promise<T> {
  const result = (await page.evaluate(
    (name) => (window as unknown as ProbeWindow).electronLab.invoke(name),
    action,
  )) as LabResult<T>;
  expect(result.ok, result.error ?? action).toBe(true);
  return result.data as T;
}
async function openBusinessLab(page: Page): Promise<void> {
  await page.getByRole('button', { name: '业务实战', exact: true }).click();
  await expect(page.getByRole('heading', { name: '业务场景实验室', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: '保存报价表', exact: true })).toBeEnabled();
}

const test = base.extend<{ desktop: Desktop }>({
  desktop: async ({}, use) => {
    const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'electron-business-ui-'));
    const dataDir = path.join(directory, 'profile');
    let app: ElectronApplication | undefined;
    let page: Page;
    async function launch() {
      const env: Record<string, string> = Object.fromEntries(
        Object.entries(process.env).filter(
          (entry): entry is [string, string] => entry[1] !== undefined,
        ),
      );
      delete env.ELECTRON_RUN_AS_NODE;
      delete env.ELECTRON_RENDERER_URL;
      env.ELECTRON_LAB_DATA_DIR = dataDir;
      app = await _electron.launch({
        args: [process.cwd()],
        cwd: process.cwd(),
        env,
        timeout: 30_000,
      });
      page = await app.firstWindow();
      await waitForBridge(page);
      // Only OS dialog answers are replaced. Rendering, IPC, storage, playback, and files remain real.
      await app.evaluate(({ dialog }) => {
        dialog.showMessageBox = (async () => ({
          response: 0,
          checkboxChecked: false,
        })) as typeof dialog.showMessageBox;
        dialog.showOpenDialog = (async () => ({
          canceled: true,
          filePaths: [],
        })) as typeof dialog.showOpenDialog;
        dialog.showSaveDialog = (async () => ({
          canceled: true,
          filePath: '',
        })) as typeof dialog.showSaveDialog;
        dialog.showErrorBox = () => undefined;
      });
    }
    try {
      await launch();
      await use({
        get app() {
          return app!;
        },
        get page() {
          return page;
        },
        dataDir,
        async restart() {
          await stopElectron(app!);
          app = undefined;
          await launch();
        },
      });
    } finally {
      if (app) await stopElectron(app);
      await fs.rm(directory, { recursive: true, force: true });
    }
  },
});

test('business UI recalculates a quotation and restores saved editor history after restart', async ({
  desktop,
}, testInfo) => {
  test.setTimeout(60_000);
  let page = desktop.page;
  await openBusinessLab(page);
  await expect(page.getByLabel('单元格 B2', { exact: true })).toHaveValue('49');
  await page.getByLabel('单元格 B2', { exact: true }).fill('50');
  await page.getByLabel('单元格 C2', { exact: true }).fill('3');
  await expect(page.getByLabel('D2 计算结果', { exact: true })).toHaveText('150');
  await expect(page.getByLabel('F2 计算结果', { exact: true })).toHaveText('140');
  await expect(page.getByLabel('F5 计算结果', { exact: true })).toHaveText('448');
  await page.getByRole('button', { name: '保存报价表', exact: true }).click();
  await expect
    .poll(async () => (await read<BusinessState>(page, 'business.get')).sheet.cells[1][1])
    .toBe('50');
  await page.screenshot({ path: testInfo.outputPath('business-labs.png') });

  await page.getByRole('tab', { name: '文本编辑器', exact: true }).click();
  const editor = page.getByLabel('业务文本编辑器', { exact: true });
  const original = 'alpha Electron\nbeta Electron';
  const edited = 'alpha desktop\nbeta Electron';
  await page.getByLabel('文档标题', { exact: true }).fill('E2E 业务文本版本');
  await editor.fill(original);
  await page.getByLabel('查找', { exact: true }).fill('Electron');
  await page.getByLabel('替换为', { exact: true }).fill('desktop');
  await page.getByRole('button', { name: '查找下一处', exact: true }).click();
  expect(
    await editor.evaluate((node: HTMLTextAreaElement) =>
      node.value.slice(node.selectionStart, node.selectionEnd),
    ),
  ).toBe('Electron');
  await page.getByRole('button', { name: '替换当前匹配', exact: true }).click();
  await expect(editor).toHaveValue(edited);
  await page.getByRole('button', { name: '撤销文本编辑', exact: true }).click();
  await expect(editor).toHaveValue(original);
  await page.getByRole('button', { name: '重做文本编辑', exact: true }).click();
  await expect(editor).toHaveValue(edited);
  await page.getByRole('button', { name: '保存文本版本', exact: true }).click();
  await expect
    .poll(async () => (await read<BusinessState>(page, 'business.get')).editor.revision)
    .toBe(1);
  await expect(page.locator('.biz-history').getByRole('button', { name: /^v1 ·/ })).toBeVisible();
  await expect(page.getByRole('button', { name: '保存文本版本', exact: true })).toBeEnabled();
  await editor.fill(edited + '\nversion two');
  await page.getByRole('button', { name: '保存文本版本', exact: true }).click();
  await expect(page.locator('.biz-history').getByRole('button', { name: /^v2 ·/ })).toBeVisible();
  await page.locator('.biz-history').getByRole('button', { name: /^v1 ·/ }).click();
  await expect(editor).toHaveValue(edited);
  await page.getByRole('button', { name: '保存文本版本', exact: true }).click();
  await expect
    .poll(async () => (await read<BusinessState>(page, 'business.get')).editor.revision)
    .toBe(3);
  const disk = JSON.parse(
    await fs.readFile(path.join(desktop.dataDir, 'business.json'), 'utf8'),
  ) as BusinessData;
  expect(disk.sheet.cells[1].slice(1, 3)).toEqual(['50', '3']);
  expect(disk.editor.text).toBe(edited);
  expect(disk.editor.history.slice(0, 3).map((version) => version.revision)).toEqual([3, 2, 1]);

  await desktop.restart();
  page = desktop.page;
  await openBusinessLab(page);
  await expect(page.getByLabel('单元格 B2', { exact: true })).toHaveValue('50');
  await expect(page.getByLabel('F5 计算结果', { exact: true })).toHaveText('448');
  await page.getByRole('tab', { name: '文本编辑器', exact: true }).click();
  await expect(page.getByLabel('业务文本编辑器', { exact: true })).toHaveValue(edited);
  await page.getByRole('button', { name: '版本历史', exact: true }).click();
  await expect(page.locator('.biz-history').getByRole('button', { name: /^v3 ·/ })).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath('business-editor.png') });
});

test('business UI draws pixels, undoes the stroke and exports a decoded nonblank PNG', async ({
  desktop,
}, testInfo) => {
  const page = desktop.page;
  await openBusinessLab(page);
  await page.getByRole('tab', { name: '画板与图片', exact: true }).click();
  const canvas = page.getByLabel('可绘制的像素画板', { exact: true });
  await canvas.scrollIntoViewIfNeeded();
  const rectangle = await canvas.boundingBox();
  expect(rectangle).not.toBeNull();
  const bounds = rectangle!;
  await page.mouse.move(bounds.x + bounds.width * 0.2, bounds.y + bounds.height * 0.25);
  await page.mouse.down();
  await page.mouse.move(bounds.x + bounds.width * 0.7, bounds.y + bounds.height * 0.65, {
    steps: 12,
  });
  await page.mouse.up();
  async function coloredPixels() {
    return canvas.evaluate((target: HTMLCanvasElement) => {
      const data = target.getContext('2d')!.getImageData(0, 0, target.width, target.height).data;
      let count = 0;
      for (let index = 0; index < data.length; index += 4)
        if (data[index] !== 255 || data[index + 1] !== 255 || data[index + 2] !== 255) count++;
      return count;
    });
  }
  await expect.poll(coloredPixels).toBeGreaterThan(100);
  await page.getByRole('button', { name: '撤销画板', exact: true }).click();
  expect(await coloredPixels()).toBe(0);
  await page.getByRole('button', { name: '重做画板', exact: true }).click();
  expect(await coloredPixels()).toBeGreaterThan(100);
  await page.getByRole('button', { name: '导出 PNG', exact: true }).click();
  await expect(page.getByText('PNG 已编码，你取消了本次保存。', { exact: true })).toBeVisible();
  const destination = path.join(desktop.dataDir, 'business-canvas.png');
  await desktop.app.evaluate(({ dialog }, filePath) => {
    dialog.showSaveDialog = (async () => ({
      canceled: false,
      filePath,
    })) as typeof dialog.showSaveDialog;
  }, destination);
  await page.getByRole('button', { name: '导出 PNG', exact: true }).click();
  await expect(page.getByText('真实 PNG 图像已保存到所选位置。', { exact: true })).toBeVisible();
  const bytes = await fs.readFile(destination);
  expect([...bytes.subarray(0, 8)]).toEqual([137, 80, 78, 71, 13, 10, 26, 10]);
  expect(bytes.readUInt32BE(16)).toBe(640);
  expect(bytes.readUInt32BE(20)).toBe(360);
  const decoded = await desktop.app.evaluate(({ nativeImage }, filePath) => {
    const image = nativeImage.createFromPath(filePath),
      pixels = image.toBitmap();
    let colored = 0;
    for (let index = 0; index < pixels.length; index += 4)
      if (pixels[index] !== 255 || pixels[index + 1] !== 255 || pixels[index + 2] !== 255)
        colored++;
    return { empty: image.isEmpty(), size: image.getSize(), colored };
  }, destination);
  expect(decoded.empty).toBe(false);
  expect(decoded.size).toEqual({ width: 640, height: 360 });
  expect(decoded.colored).toBeGreaterThan(100);
  await testInfo.attach('actual-canvas-png', { path: destination, contentType: 'image/png' });
  await page.screenshot({ path: testInfo.outputPath('business-labs.png') });
});

test('business UI decodes and plays the WAV sample and permits a complete keyboard accessible memory game', async ({
  desktop,
}, testInfo) => {
  const page = desktop.page;
  await openBusinessLab(page);
  await page.getByRole('tab', { name: '音视频播放器', exact: true }).click();
  const audio = page.getByLabel('本地音频播放器', { exact: true });
  await expect.poll(() => audio.evaluate((media: HTMLAudioElement) => media.duration)).toBe(2);
  expect(await audio.evaluate((media: HTMLAudioElement) => media.currentSrc)).toMatch(/^blob:/);
  await page.getByRole('slider', { name: '媒体音量', exact: true }).focus();
  await page.getByRole('slider', { name: '媒体音量', exact: true }).press('Home');
  await expect(page.getByRole('slider', { name: '媒体音量', exact: true })).toHaveValue('0');
  await page.getByRole('button', { name: '播放媒体', exact: true }).click();
  await expect
    .poll(() => audio.evaluate((media: HTMLAudioElement) => media.currentTime), {
      intervals: [100],
    })
    .toBeGreaterThan(0.1);
  await page.getByRole('button', { name: '暂停媒体', exact: true }).click();
  expect(await audio.evaluate((media: HTMLAudioElement) => media.paused)).toBe(true);
  expect(await audio.evaluate((media: HTMLAudioElement) => media.error)).toBeNull();
  await page.screenshot({ path: testInfo.outputPath('business-media.png') });

  await page.getByRole('tab', { name: '翻牌游戏', exact: true }).click();
  const cards = page.locator('.biz-game-card');
  await expect(cards).toHaveCount(12);
  const seen = new Map<string, number[]>();
  // Learn symbols by playing the UI. No hidden deck, game helper, or implementation state is read.
  for (let index = 0; index < 12; index += 2) {
    await cards.nth(index).focus();
    await cards.nth(index).press('Enter');
    const first = await cards.nth(index).locator('span').innerText();
    await cards.nth(index + 1).click();
    const second = await cards
      .nth(index + 1)
      .locator('span')
      .innerText();
    seen.set(first, [...(seen.get(first) ?? []), index]);
    seen.set(second, [...(seen.get(second) ?? []), index + 1]);
    await expect(page.locator('.biz-game-card.revealed')).toHaveCount(0);
  }
  expect(seen.size).toBe(6);
  for (const positions of seen.values()) {
    expect(positions).toHaveLength(2);
    if (await cards.nth(positions[0]).isDisabled()) continue;
    await cards.nth(positions[0]).click();
    await cards.nth(positions[1]).click();
  }
  await expect(page.locator('.biz-game-card.matched')).toHaveCount(12);
  await expect(
    page.getByRole('status').filter({ hasText: /完成！你用.*找到了全部 6 对/ }),
  ).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath('business-labs.png') });
  await page.getByRole('button', { name: '重新开始', exact: true }).click();
  await expect(page.locator('.biz-game-card.matched')).toHaveCount(0);
  await expect(cards.locator('span').filter({ hasText: '?' })).toHaveCount(12);
});

test('business UI sends between Alice and Bob and writes an Agent note only after approval', async ({
  desktop,
}, testInfo) => {
  const page = desktop.page;
  await openBusinessLab(page);
  await page.getByRole('tab', { name: '即时消息', exact: true }).click();
  await page.getByRole('button', { name: '加入 alice 会话', exact: true }).click();
  await expect(page.getByRole('button', { name: '加入 alice 会话', exact: true })).toBeDisabled();
  await expect(page.getByText('已加入', { exact: true })).toBeVisible();
  const bobWindow = desktop.app.waitForEvent('window');
  await page.getByRole('button', { name: '打开 Bob 会话窗口', exact: true }).click();
  const bob = await bobWindow;
  await waitForBridge(bob);
  await expect(bob.getByRole('heading', { name: 'Bob 会话窗口', exact: true })).toBeVisible();
  await bob.getByRole('button', { name: '加入 bob 会话', exact: true }).click();
  await expect(bob.getByRole('button', { name: '加入 bob 会话', exact: true })).toBeDisabled();
  await expect(bob.getByText('已加入', { exact: true })).toBeVisible();
  await page.bringToFront();
  const text = '真实业务界面发出的本机消息';
  await page.getByLabel('本机聊天消息', { exact: true }).fill(text);
  await page.getByRole('button', { name: '发送本机消息', exact: true }).click();
  const incoming = bob.locator('.biz-chat-list article').filter({ hasText: text });
  const outgoing = page.locator('.biz-chat-list article').filter({ hasText: text });
  await expect(incoming).toBeVisible();
  await expect(outgoing.getByText('已送达', { exact: true })).toBeVisible();
  await bob.bringToFront();
  await incoming.getByRole('button', { name: '标记已读', exact: true }).click();
  await expect(outgoing.getByText('已读', { exact: true })).toBeVisible();
  expect(
    (await read<BusinessState>(page, 'business.get')).chat.messages.find(
      (message) => message.text === text,
    )?.status,
  ).toBe('read');
  await bob.screenshot({ path: testInfo.outputPath('business-chat-bob.png') });
  await page.bringToFront();
  await page.screenshot({ path: testInfo.outputPath('business-chat-alice.png') });

  const before = await read<Workspace>(page, 'workspace.get');
  await page.getByRole('tab', { name: '受控 Agent', exact: true }).click();
  await page.getByRole('button', { name: '生成学习计划', exact: true }).click();
  await expect(page.locator('.biz-agent-plan ol li')).toHaveCount(3);
  const execute = page.getByRole('button', { name: '批准后执行一次', exact: true });
  await expect(execute).toBeDisabled();
  expect((await read<Workspace>(page, 'workspace.get')).notes.length).toBe(before.notes.length);
  await page
    .getByRole('checkbox', { name: '我已查看计划，批准本次创建这份本地笔记', exact: true })
    .check();
  await execute.click();
  await expect(
    page.getByRole('status').filter({ hasText: '工作流已完成，已创建真实本地笔记' }),
  ).toBeVisible();
  const after = await read<Workspace>(page, 'workspace.get');
  const added = after.notes.filter(
    (note) => !before.notes.some((previous) => previous.id === note.id),
  );
  expect(added).toHaveLength(1);
  expect(added[0].tags).toContain('本地工作流');
  expect(added[0].body).toContain('这份摘要来自主进程读取的本地快照，经用户确认后创建。');
  await expect(execute).toBeDisabled();
  await page.screenshot({ path: testInfo.outputPath('business-labs.png') });
  await page.getByRole('button', { name: '查看生成的学习笔记', exact: true }).click();
  await expect(page.getByLabel('笔记标题', { exact: true })).toHaveValue(added[0].title);
  await expect(page.getByLabel('笔记内容', { exact: true })).toHaveValue(added[0].body);
});
