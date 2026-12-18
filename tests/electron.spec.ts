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
import type { LabBridge, LabEvent, LabResult, Note, Workspace } from '../shared/contracts';
import type {
  BusinessState,
  BusinessChatState,
  BusinessMessage,
  BusinessCalendarEvent,
  BusinessAgentPlan,
} from '../shared/business-contracts';

const projectRoot = process.cwd();
type ProbeWindow = Window & { electronLab: LabBridge; __labE2EEvents?: LabEvent[] };
interface Desktop {
  app: ElectronApplication;
  page: Page;
  dataDir: string;
  restart(): Promise<void>;
}

async function stopElectron(app: ElectronApplication): Promise<void> {
  const ownedProcess = app.process();
  let timeout: ReturnType<typeof setTimeout> | undefined;
  try {
    await Promise.race([
      app.close(),
      new Promise<never>((_resolve, reject) => {
        timeout = setTimeout(() => reject(new Error('Electron close timeout')), 7_000);
      }),
    ]);
  } catch {
    if (ownedProcess.exitCode === null && !ownedProcess.killed) ownedProcess.kill('SIGKILL');
  } finally {
    if (timeout) clearTimeout(timeout);
  }
}

async function collectEvents(page: Page): Promise<void> {
  await page.evaluate(() => {
    const probe = window as unknown as ProbeWindow;
    probe.__labE2EEvents = [];
    probe.electronLab.onEvent((event) => probe.__labE2EEvents!.push(event));
  });
}

async function invoke<T = unknown>(
  page: Page,
  action: string,
  payload: Record<string, unknown> = {},
): Promise<LabResult<T>> {
  return page.evaluate(
    ({ action, payload }) => (window as unknown as ProbeWindow).electronLab.invoke(action, payload),
    { action, payload },
  ) as Promise<LabResult<T>>;
}

async function success<T = Record<string, unknown>>(
  page: Page,
  action: string,
  payload: Record<string, unknown> = {},
): Promise<T> {
  const result = await invoke<T>(page, action, payload);
  expect(result.ok, result.error || action).toBe(true);
  return result.data as T;
}

async function waitForBridge(page: Page): Promise<void> {
  await page.waitForFunction(
    () => Boolean((window as unknown as ProbeWindow).electronLab),
    undefined,
    { timeout: 20_000 },
  );
}

async function mockFileDialogs(
  app: ElectronApplication,
  openPath: string,
  savePath: string,
): Promise<void> {
  await app.evaluate(
    ({ dialog }, { openPath, savePath }) => {
      dialog.showOpenDialog = (async () => ({
        canceled: false,
        filePaths: [openPath],
      })) as typeof dialog.showOpenDialog;
      dialog.showSaveDialog = (async () => ({
        canceled: false,
        filePath: savePath,
      })) as typeof dialog.showSaveDialog;
    },
    { openPath, savePath },
  );
}

const test = base.extend<{ desktop: Desktop }>({
  desktop: async ({}, use) => {
    const testDirectory = await fs.mkdtemp(path.join(os.tmpdir(), 'electron-lab-e2e-'));
    const dataDir = path.join(testDirectory, 'profile'); // Deliberately absent before the first launch.
    let app: ElectronApplication | undefined;
    let page: Page;
    const launch = async () => {
      const env: Record<string, string> = Object.fromEntries(
        Object.entries(process.env).filter(
          (entry): entry is [string, string] => entry[1] !== undefined,
        ),
      );
      delete env.ELECTRON_RUN_AS_NODE;
      delete env.ELECTRON_RENDERER_URL;
      env.ELECTRON_LAB_DATA_DIR = dataDir;
      app = await _electron.launch({ args: [projectRoot], cwd: projectRoot, env, timeout: 30_000 });
      page = await app.firstWindow();
      await waitForBridge(page);
      // Dialogs never wait for manual interaction in automated tests. Individual tests
      // override only the answer they need, keeping real file I/O and IPC unchanged.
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
      await collectEvents(page);
    };
    try {
      await launch();
      const desktop: Desktop = {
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
      };
      await use(desktop);
    } finally {
      if (app) await stopElectron(app);
      await fs.rm(testDirectory, { recursive: true, force: true });
    }
  },
});

test('built Electron launches through the production protocol and secure preload', async ({
  desktop,
}, testInfo) => {
  expect(desktop.page.url()).toMatch(/^lab:\/\/app\/index\.html/);
  const info = await success<{ name: string; version: string; electron: string; userData: string }>(
    desktop.page,
    'app.info',
  );
  expect(info.name).toBe('Electron Lab');
  expect(info.version).toMatch(/^[0-9]+[.][0-9]+[.][0-9]+$/);
  expect(info.electron).toMatch(/^45\./);
  expect(info.userData).toBe(desktop.dataDir);
  const boundary = await desktop.page.evaluate(() => ({
    require: typeof (window as unknown as { require?: unknown }).require,
    process: typeof (window as unknown as { process?: unknown }).process,
    invoke: typeof (window as unknown as ProbeWindow).electronLab.invoke,
  }));
  expect(boundary).toEqual({ require: 'undefined', process: 'undefined', invoke: 'function' });
  await expect(desktop.page.locator('#root')).not.toBeEmpty();
  await expect(desktop.page.locator('.app-shell')).toBeVisible();
  await expect(desktop.page.locator('.hero-card')).toBeVisible();
  await desktop.page.screenshot({ path: testInfo.outputPath('electron-desktop.png') });
});

test('workspace and theme persist across a real Electron process restart', async ({ desktop }) => {
  const workspace = await success<Workspace>(desktop.page, 'workspace.get');
  const note = {
    id: 'e2e-persisted',
    title: '持久化实验',
    body: 'e2e-private-content-not-for-logs',
    tags: ['测试'],
    updatedAt: new Date().toISOString(),
  };
  await success<Workspace>(desktop.page, 'workspace.save', {
    patch: {
      notes: [...workspace.notes, note],
      completedLessons: ['lifecycle'],
      bookmarks: ['windows'],
    },
  });
  await success(desktop.page, 'settings.update', { settings: { theme: 'dark' } });
  const beforePID = await desktop.app.evaluate(({ app }) => ({
    pid: process.pid,
    name: app.getName(),
  }));
  await desktop.restart();
  const afterPID = await desktop.app.evaluate(() => process.pid);
  expect(afterPID).not.toBe(beforePID.pid);
  const restored = await success<Workspace>(desktop.page, 'workspace.get');
  expect(restored.notes.find((item) => item.id === note.id)).toEqual(note);
  expect(restored.completedLessons).toEqual(['lifecycle']);
  expect(restored.bookmarks).toEqual(['windows']);
  expect(restored.settings.theme).toBe('dark');
  const persisted = JSON.parse(
    await fs.readFile(path.join(desktop.dataDir, 'workspace.json'), 'utf8'),
  ) as Workspace;
  expect(persisted.settings.theme).toBe('dark');
  const logs = await success<{ entries: unknown[] }>(desktop.page, 'logs.read');
  expect(JSON.stringify(logs.entries)).not.toContain(note.body);
});

test('native file grants authorize real reads and writes and are bound to the issuing window', async ({
  desktop,
}) => {
  const source = path.join(desktop.dataDir, 'lesson.md');
  const destination = path.join(desktop.dataDir, 'saved.md');
  await fs.writeFile(source, '# Electron 文件授权\n安全边界由主进程维护。', 'utf8');
  await mockFileDialogs(desktop.app, source, destination);
  const selected = await success<{ token: string; path: string; expiresAt: string }>(
    desktop.page,
    'dialog.open',
  );
  expect(selected.path).toBe(source);
  expect(Date.parse(selected.expiresAt)).toBeGreaterThan(Date.now());
  const loaded = await success<{ content: string }>(desktop.page, 'file.read', {
    token: selected.token,
  });
  expect(loaded.content).toContain('安全边界');
  expect((await invoke(desktop.page, 'file.read', { path: source })).ok).toBe(false);
  expect(
    (await invoke(desktop.page, 'file.write', { token: selected.token, content: 'denied' })).ok,
  ).toBe(false);
  const saved = await success<{ token: string }>(desktop.page, 'dialog.save', {
    fileName: 'saved.md',
  });
  await success(desktop.page, 'file.write', { token: saved.token, content: '真实的本地写入' });
  expect(await fs.readFile(destination, 'utf8')).toBe('真实的本地写入');
  await success(desktop.page, 'window.create', { kind: 'lesson' });
  await expect.poll(() => desktop.app.windows().length).toBe(2);
  const child = desktop.app.windows().find((page) => page !== desktop.page)!;
  await waitForBridge(child);
  expect((await invoke(child, 'file.read', { token: selected.token })).ok).toBe(false);
  const imported = await success<{ path: string; content: string; token: string }>(
    desktop.page,
    'file.import',
  );
  expect(imported.path).toBe(source);
  expect(imported.content).toBe(loaded.content);
  const exported = await success<{ path: string; saved: boolean; token: string }>(
    desktop.page,
    'file.export',
    { fileName: 'export.md', content: '# 导出的笔记' },
  );
  expect(exported.saved).toBe(true);
  expect(await fs.readFile(destination, 'utf8')).toBe('# 导出的笔记');
});

test('workspace file watching survives repeated atomic file replacement', async ({ desktop }) => {
  await success(desktop.page, 'file.watch');
  const countEvents = () =>
    desktop.page.evaluate(
      () =>
        (window as unknown as ProbeWindow).__labE2EEvents?.filter(
          (event) => event.topic === 'file:changed',
        ).length ?? 0,
    );
  await success(desktop.page, 'workspace.save', { patch: { bookmarks: ['first-write'] } });
  await expect.poll(countEvents).toBeGreaterThan(0);
  const countBefore = await countEvents();
  await success(desktop.page, 'workspace.save', { patch: { bookmarks: ['second-write'] } });
  await expect.poll(countEvents).toBeGreaterThan(countBefore);
  await success(desktop.page, 'file.watch', { enabled: false });
});

test('media export writes binary data and authorization can be explicitly refused', async ({
  desktop,
}) => {
  const destination = path.join(desktop.dataDir, 'capture.png');
  await mockFileDialogs(desktop.app, destination, destination);
  const base64 =
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';
  const exported = await success<{ bytes: number; saved: boolean }>(
    desktop.page,
    'file.exportBinary',
    { fileName: 'capture.png', mime: 'image/png', base64 },
  );
  expect(exported.saved).toBe(true);
  expect(await fs.readFile(destination)).toEqual(Buffer.from(base64, 'base64'));
  expect(
    (await invoke(desktop.page, 'file.exportBinary', { mime: 'application/x-executable', base64 }))
      .ok,
  ).toBe(false);
  const permission = await success<{ granted: boolean }>(desktop.page, 'media.authorize', {
    kind: 'display',
  });
  expect(permission.granted).toBe(false);
  expect((await success<{ revoked: boolean }>(desktop.page, 'media.revoke')).revoked).toBe(true);
});

test('multiple native windows exchange events and dispose cleanly', async ({ desktop }) => {
  const created = await success<{ id: number }>(desktop.page, 'window.create', { kind: 'notes' });
  await expect.poll(() => desktop.app.windows().length).toBe(2);
  const child = desktop.app.windows().find((page) => page !== desktop.page)!;
  await waitForBridge(child);
  await collectEvents(child);
  const broadcast = await success<{ delivered: number }>(desktop.page, 'window.broadcast', {
    message: 'e2e-window-message',
  });
  expect(broadcast.delivered).toBe(2);
  await child.waitForFunction(() =>
    (window as unknown as ProbeWindow).__labE2EEvents?.some(
      (event) =>
        event.topic === 'window:message' &&
        (event.data as { message?: string }).message === 'e2e-window-message',
    ),
  );
  const list = await success<Array<{ id: number; kind: string }>>(desktop.page, 'window.list');
  expect(list.some((win) => win.id === created.id && win.kind === 'notes')).toBe(true);
  const closed = await success<{ closed: boolean }>(desktop.page, 'window.action', {
    id: created.id,
    operation: 'close',
  });
  expect(closed.closed).toBe(true);
  await expect.poll(() => desktop.app.windows().length).toBe(1);
});

test('two windows preserve independent note edits and reject an autosave after deletion', async ({
  desktop,
}) => {
  const a: Note = {
    id: 'e2e-window-a',
    title: 'E2E Window A',
    body: 'Original A',
    tags: [],
    updatedAt: new Date().toISOString(),
  };
  const b: Note = {
    id: 'e2e-window-b',
    title: 'E2E Window B',
    body: 'Original B',
    tags: [],
    updatedAt: new Date().toISOString(),
  };
  await success(desktop.page, 'notes.upsert', { note: a, mode: 'create' });
  await success(desktop.page, 'notes.upsert', { note: b, mode: 'create' });
  await success(desktop.page, 'window.create', { kind: 'notes' });
  await expect.poll(() => desktop.app.windows().length).toBe(2);
  const child = desktop.app.windows().find((page) => page !== desktop.page)!;
  await waitForBridge(child);
  const clientA = await success<Workspace>(desktop.page, 'workspace.get');
  const clientB = await success<Workspace>(child, 'workspace.get');
  await Promise.all([
    success(desktop.page, 'notes.upsert', {
      note: {
        ...clientA.notes.find((note) => note.id === a.id)!,
        body: 'Independent edit A',
        updatedAt: new Date().toISOString(),
      },
    }),
    success(child, 'notes.upsert', {
      note: {
        ...clientB.notes.find((note) => note.id === b.id)!,
        body: 'Independent edit B',
        updatedAt: new Date().toISOString(),
      },
    }),
  ]);
  const merged = await success<Workspace>(desktop.page, 'workspace.get');
  expect(merged.notes.find((note) => note.id === a.id)!.body).toBe('Independent edit A');
  expect(merged.notes.find((note) => note.id === b.id)!.body).toBe('Independent edit B');
  await desktop.page.getByRole('button', { name: '学习笔记', exact: true }).click();
  await desktop.page.locator('.note-item').filter({ hasText: 'E2E Window A' }).click();
  await expect(desktop.page.getByRole('textbox', { name: '笔记标题' })).toHaveValue(a.title);
  await expect(child.getByRole('textbox', { name: '笔记标题' })).toHaveValue(b.title);
  // Trigger the actual native menu handler while the primary editor already has
  // another note selected. The independent window must retain its fixed note ID.
  await desktop.app.evaluate(({ Menu, BrowserWindow }) => {
    const item = Menu.getApplicationMenu()!.getMenuItemById('file.new-note')!;
    const main = BrowserWindow.getAllWindows().find((win) =>
      win.webContents.getURL().includes('window=main'),
    );
    return item.click(item, main, {
      altKey: false,
      ctrlKey: false,
      metaKey: false,
      shiftKey: false,
      triggeredByAccelerator: false,
    });
  });
  await expect
    .poll(async () => (await success<Workspace>(desktop.page, 'workspace.get')).notes.length)
    .toBe(merged.notes.length + 1);
  await expect(desktop.page.getByRole('textbox', { name: '笔记标题' })).toHaveValue('未命名笔记');
  await expect(child.getByRole('textbox', { name: '笔记标题' })).toHaveValue(b.title);
  // Exercise the real debounced editor while the other window writes another note.
  await desktop.page.locator('.note-item').filter({ hasText: 'E2E Window A' }).click();
  await desktop.page
    .getByRole('textbox', { name: '笔记内容' })
    .fill('Saved by the actual main-window editor');
  await success(child, 'notes.upsert', {
    note: {
      ...merged.notes.find((note) => note.id === b.id)!,
      body: 'Concurrent child edit B',
      updatedAt: new Date().toISOString(),
    },
  });
  await expect
    .poll(
      async () =>
        (await success<Workspace>(desktop.page, 'workspace.get')).notes.find(
          (note) => note.id === a.id,
        )?.body,
    )
    .toBe('Saved by the actual main-window editor');
  const afterAutosave = await success<Workspace>(desktop.page, 'workspace.get');
  expect(afterAutosave.notes.find((note) => note.id === b.id)!.body).toBe(
    'Concurrent child edit B',
  );
  await success(desktop.page, 'notes.delete', { id: a.id });
  await success(child, 'notes.upsert', {
    note: {
      ...afterAutosave.notes.find((note) => note.id === b.id)!,
      body: 'B edited after A was deleted',
      updatedAt: new Date().toISOString(),
    },
  });
  const lateAutosave = await invoke(child, 'notes.upsert', {
    note: { ...a, body: 'A must never resurrect' },
  });
  expect(lateAutosave.ok).toBe(false);
  expect(lateAutosave.error).toMatch(/已删除|不存在/);
  const final = await success<Workspace>(desktop.page, 'notes.delete', { id: a.id });
  expect(final.notes.some((note) => note.id === a.id)).toBe(false);
  expect(final.notes.find((note) => note.id === b.id)!.body).toBe('B edited after A was deleted');
});

test('an isolated renderer really crashes while the main classroom remains responsive', async ({
  desktop,
}) => {
  test.setTimeout(60_000);
  const initial = await success<{ windowId: number }>(desktop.page, 'crash.recover');
  const readyCount = () =>
    desktop.page.evaluate(
      (id) =>
        (window as unknown as ProbeWindow).__labE2EEvents?.filter(
          (event) => event.topic === 'window:ready' && (event.data as { id?: number }).id === id,
        ).length ?? 0,
      initial.windowId,
    );
  // getOSProcessId is assigned before the first navigation commits. Wait for the
  // same did-finish-load boundary used by the real crash.renderer demo so reload
  // has a committed application document to recover.
  await expect.poll(readyCount).toBeGreaterThan(0);
  await expect
    .poll(async () => {
      const windows = await success<Array<{ id: number; processId: number }>>(
        desktop.page,
        'window.list',
      );
      return windows.find((win) => win.id === initial.windowId)?.processId ?? 0;
    })
    .toBeGreaterThan(0);
  const windows = await success<Array<{ id: number; kind: string; processId: number }>>(
    desktop.page,
    'window.list',
  );
  const main = windows.find((win) => win.kind === 'main')!;
  const isolated = windows.find((win) => win.id === initial.windowId)!;
  expect(isolated.processId).not.toBe(main.processId);
  const readyBeforeCrash = await readyCount();
  await desktop.app.evaluate(
    ({ BrowserWindow }, id) => BrowserWindow.fromId(id)!.webContents.forcefullyCrashRenderer(),
    initial.windowId,
  );
  await expect
    .poll(
      async () => {
        const status = await success<{ records: Array<{ type: string; windowId: number }> }>(
          desktop.page,
          'crash.status',
        );
        return status.records.some(
          (record) => record.type === 'renderer' && record.windowId === initial.windowId,
        );
      },
      { timeout: 15_000 },
    )
    .toBe(true);
  expect((await success<{ name: string }>(desktop.page, 'app.info')).name).toBe('Electron Lab');
  const recovered = await success<{ recovered: boolean; windowId: number }>(
    desktop.page,
    'crash.recover',
  );
  expect(recovered.recovered).toBe(true);
  await expect.poll(readyCount, { timeout: 15_000 }).toBeGreaterThan(readyBeforeCrash);
  await expect
    .poll(
      async () => {
        const refreshed = await success<Array<{ id: number; processId: number }>>(
          desktop.page,
          'window.list',
        );
        const pid = refreshed.find((win) => win.id === recovered.windowId)?.processId ?? 0;
        return pid > 0 && pid !== isolated.processId;
      },
      { timeout: 15_000 },
    )
    .toBe(true);
});

test('untrusted WebContentsView cannot invoke local IPC even with a test-only probe bridge', async ({
  desktop,
}) => {
  const preloadPath = path.join(desktop.dataDir, 'untrusted-probe.cjs');
  await fs.writeFile(
    preloadPath,
    'const { contextBridge, ipcRenderer } = require("electron"); contextBridge.exposeInMainWorld("labAttackProbe", { invoke: (action, payload = {}) => ipcRenderer.invoke("lab:invoke", action, payload) });',
    'utf8',
  );
  const attack = (await desktop.app.evaluate(
    async ({ BrowserWindow, WebContentsView }, preloadPath) => {
      const owner = BrowserWindow.getAllWindows().find((win) =>
        win.webContents.getURL().includes('window=main'),
      )!;
      const view = new WebContentsView({
        webPreferences: {
          preload: preloadPath,
          nodeIntegration: false,
          sandbox: true,
          contextIsolation: true,
          partition: 'electron-lab-e2e-untrusted',
        },
      });
      owner.contentView.addChildView(view);
      view.setBounds({ x: 0, y: 0, width: 300, height: 180 });
      try {
        await view.webContents.loadURL('data:text/html,<h1>Untrusted test page</h1>');
        return await view.webContents.executeJavaScript(
          'window.labAttackProbe.invoke("workspace.get")',
        );
      } finally {
        owner.contentView.removeChildView(view);
        if (!view.webContents.isDestroyed()) view.webContents.close();
      }
    },
    preloadPath,
  )) as LabResult;
  expect(attack.ok).toBe(false);
  expect(attack.error).toMatch(/未授权|子框架/);
  expect((await invoke(desktop.page, 'shell.external', { url: 'file:///etc/passwd' })).ok).toBe(
    false,
  );
  expect((await invoke(desktop.page, 'web.view', { url: 'javascript:alert(1)' })).ok).toBe(false);
  expect((await invoke(desktop.page, 'made-up-action')).ok).toBe(false);
});

test('child frames receive no local preload bridge and CSP blocks application embedding', async ({
  desktop,
}) => {
  const policy = await desktop.page.evaluate(async () =>
    (await fetch(location.href)).headers.get('content-security-policy'),
  );
  expect(policy).toContain("frame-ancestors 'none'");
  const blocked: string[] = [];
  const onConsole = (message: { text(): string }) => {
    if (message.text().includes('frame-ancestors')) blocked.push(message.text());
  };
  desktop.page.on('console', onConsole);
  try {
    await desktop.page.evaluate(() => {
      const iframe = document.createElement('iframe');
      iframe.id = 'e2e-untrusted-frame';
      iframe.src = 'about:blank';
      document.body.append(iframe);
    });
    await expect.poll(() => desktop.page.frames().length).toBe(2);
    const frame = desktop.page
      .frames()
      .find((frame) => frame.parentFrame() === desktop.page.mainFrame())!;
    const boundary = await frame.evaluate(() => ({
      bridge: typeof (window as unknown as { electronLab?: unknown }).electronLab,
      require: typeof (window as unknown as { require?: unknown }).require,
      process: typeof (window as unknown as { process?: unknown }).process,
    }));
    expect(boundary).toEqual({ bridge: 'undefined', require: 'undefined', process: 'undefined' });
    await desktop.page.evaluate(() => {
      (document.querySelector('#e2e-untrusted-frame') as HTMLIFrameElement).src = location.href;
    });
    await expect.poll(() => blocked.length).toBeGreaterThan(0);
    expect((await success<{ name: string }>(desktop.page, 'app.info')).name).toBe('Electron Lab');
  } finally {
    await desktop.page.evaluate(() => document.querySelector('#e2e-untrusted-frame')?.remove());
    desktop.page.off('console', onConsole);
  }
});

test('native menus and representative read-only capabilities return real platform data', async ({
  desktop,
}) => {
  const actions = [
    'app.metrics',
    'app.paths',
    'logs.read',
    'crash.status',
    'update.status',
    'screen.info',
    'system.info',
    'system.permissions',
    'theme.status',
    'protocol.status',
    'shortcuts.status',
    'network.status',
    'safeStorage.status',
    'login.status',
    'power.status',
    'session.info',
    'accessibility.status',
  ];
  for (const action of actions)
    await test.step(action, async () => {
      expect(await success(desktop.page, action)).toBeDefined();
    });
  await success(desktop.page, 'menu.rebuild');
  const menuLabels = await desktop.app.evaluate(({ Menu }) =>
    Menu.getApplicationMenu()!.items.map((item) => item.label),
  );
  expect(menuLabels).toContain('文件');
  expect(menuLabels).toContain('学习');
  expect(menuLabels).toContain('帮助');
  const image = await success<{ dataURL: string; size: { width: number; height: number } }>(
    desktop.page,
    'image.create',
  );
  expect(image.dataURL).toMatch(/^data:image\/png;base64,/);
  expect(image.size.width).toBe(64);
  const resized = await success<{ size: { width: number; height: number } }>(
    desktop.page,
    'image.transform',
    { width: 128, height: 96 },
  );
  expect(resized.size).toEqual({ width: 128, height: 96 });
});

test('dedicated sessions, MessagePort, workers and utility processes perform real operations', async ({
  desktop,
}) => {
  const cookie = await success<{ cookies: Array<{ name: string }> }>(
    desktop.page,
    'session.cookie',
  );
  expect(cookie.cookies.some((cookie) => cookie.name === 'electron_lab_demo')).toBe(true);
  await success(desktop.page, 'session.clear');
  const session = await success<{ cookies: unknown[]; partition: string }>(
    desktop.page,
    'session.info',
  );
  expect(session.cookies).toEqual([]);
  expect(session.partition).toBe('persist:electron-lab-native');
  await success(desktop.page, 'session.headers', { enabled: true });
  await success(desktop.page, 'session.headers', { enabled: false });
  const port = await success<{ mechanism: string; echo: { text: string } }>(
    desktop.page,
    'ipc.port',
  );
  expect(port.mechanism).toBe('MessageChannelMain');
  expect(port.echo.text).toContain('MessagePort');
  const thread = await success<{ mechanism: string; checksum: number; threadId: number }>(
    desktop.page,
    'worker.run',
    { iterations: 50_000 },
  );
  expect(thread.mechanism).toBe('node:worker_threads');
  expect(Number.isFinite(thread.checksum)).toBe(true);
  expect(thread.threadId).toBeGreaterThan(0);
  const utility = await success<{ mechanism: string; checksum: number; pid: number }>(
    desktop.page,
    'worker.run',
    { mechanism: 'utility', iterations: 50_000 },
  );
  const mainPid = await desktop.app.evaluate(() => process.pid);
  expect(utility.mechanism).toBe('electron.utilityProcess');
  expect(Number.isFinite(utility.checksum)).toBe(true);
  expect(utility.pid).not.toBe(mainPid);
});

test('clipboard text and images round-trip with the original clipboard restored', async ({
  desktop,
}) => {
  await desktop.app.evaluate(async ({ clipboard, ClipboardItem }) => {
    const original = await clipboard.read();
    const snapshot = await Promise.all(
      // An empty macOS pasteboard can expose an item without MIME representations.
      // There is no content to snapshot, and constructing ClipboardItem({}) is invalid.
      original
        .filter((item) => item.types.length > 0)
        .map(async (item) => {
          const types: Record<string, Blob | Electron.ClipboardBookmark> = {};
          for (const type of item.types) types[type] = await item.getType(type);
          return new ClipboardItem(types);
        }),
    );
    (
      globalThis as unknown as { __labClipboardSnapshot: Electron.ClipboardItem[] }
    ).__labClipboardSnapshot = snapshot;
  });
  try {
    await success(desktop.page, 'clipboard.write', {
      text: 'Electron Lab E2E temporary clipboard',
    });
    const text = await success<{ text: string }>(desktop.page, 'clipboard.read');
    expect(text.text).toBe('Electron Lab E2E temporary clipboard');
    const image = await success<{ written: boolean; dataURL: string }>(
      desktop.page,
      'clipboard.image',
    );
    expect(image.written).toBe(true);
    expect(image.dataURL).toMatch(/^data:image\/png;base64,/);
  } finally {
    await desktop.app.evaluate(async ({ clipboard }) => {
      const snapshot = (
        globalThis as unknown as { __labClipboardSnapshot: Electron.ClipboardItem[] }
      ).__labClipboardSnapshot;
      if (snapshot.length) await clipboard.write(snapshot);
      else clipboard.clear();
      delete (globalThis as unknown as { __labClipboardSnapshot?: Electron.ClipboardItem[] })
        .__labClipboardSnapshot;
    });
  }
});

test('webContents captures and exports the current classroom without system screenshot permissions', async ({
  desktop,
}) => {
  const screenshot = await success<{ dataURL: string; size: { width: number } }>(
    desktop.page,
    'web.capture',
  );
  expect(screenshot.dataURL).toMatch(/^data:image\/png;base64,/);
  expect(screenshot.size.width).toBeGreaterThan(0);
  await success(desktop.page, 'web.zoom', { factor: 1.2 });
  expect((await success<{ factor: number }>(desktop.page, 'web.zoom', { factor: 1 })).factor).toBe(
    1,
  );
  await success(desktop.page, 'web.find', { text: 'Electron' });
  await success(desktop.page, 'web.find', { stop: true });
  const destination = path.join(desktop.dataDir, 'classroom.pdf');
  await mockFileDialogs(desktop.app, destination, destination);
  const pdf = await success<{ path: string; bytes: number }>(desktop.page, 'web.pdf');
  expect(pdf.bytes).toBeGreaterThan(100);
  expect((await fs.readFile(destination)).subarray(0, 5).toString()).toBe('%PDF-');
});

test('updates distinguish simulation, unsupported development mode and completed downloads', async ({
  desktop,
}) => {
  const defaultGitHub = await success<{
    status: string;
    mode: string;
    source: string;
    installMode: string;
  }>(desktop.page, 'update.check');
  expect(defaultGitHub.status).toBe('unsupported');
  expect(defaultGitHub.mode).toBe('real');
  expect(defaultGitHub.source).toBe('github');
  expect(defaultGitHub.installMode).toBe('unavailable');
  await success(desktop.page, 'settings.update', {
    settings: { updateFeed: 'http://127.0.0.1:8787/' },
  });
  const development = await success<{ status: string; mode: string }>(desktop.page, 'update.check');
  expect(development.status).toBe('unsupported');
  expect(development.mode).toBe('real');
  expect(
    (
      await invoke(desktop.page, 'settings.update', {
        settings: { updateFeed: 'http://unsafe.example.com/' },
      })
    ).ok,
  ).toBe(false);
  await success(desktop.page, 'update.simulate', { scenario: 'error' });
  await expect
    .poll(async () => (await success<{ status: string }>(desktop.page, 'update.status')).status)
    .toBe('error');
  await success(desktop.page, 'update.simulate', { scenario: 'available' });
  await expect
    .poll(async () => (await success<{ status: string }>(desktop.page, 'update.status')).status, {
      timeout: 10_000,
    })
    .toBe('downloaded');
  const simulated = await success<{ mode: string; progress: { percent: number } }>(
    desktop.page,
    'update.status',
  );
  expect(simulated.mode).toBe('simulation');
  expect(simulated.progress.percent).toBe(100);
  const install = await success<{ mode: string; message: string }>(desktop.page, 'update.install');
  expect(install.mode).toBe('simulation');
  expect(install.message).toContain('模拟包不能安装');
  expect((await success<{ name: string }>(desktop.page, 'app.info')).name).toBe('Electron Lab');
});

test('hybrid SQLite uses a real utility process and persists English and short Chinese search indexes', async ({
  desktop,
}) => {
  const status = await success<{
    runtimes: { sqlite: { state: string; engine: string }; ollama: { state: string } };
  }>(desktop.page, 'hybrid.status');
  expect(status.runtimes.sqlite.state).toBe('available');
  expect(status.runtimes.sqlite.engine).toContain('FTS5');
  expect(status.runtimes.ollama.state).toBe('not-checked');
  const note = {
    id: 'hybrid-e2e-note',
    title: 'SQLite 中文检索与 Electron',
    body: 'Electron integration uses prepared statements. 中文学习与索引验证。',
    tags: ['hybrid'],
    updatedAt: new Date().toISOString(),
  };
  await success(desktop.page, 'notes.upsert', { note, mode: 'create' });
  const indexed = await success<{ indexed: number; dbPath: string; fts5: boolean }>(
    desktop.page,
    'hybrid.sqlite.index',
  );
  expect(indexed.indexed).toBeGreaterThan(0);
  expect(indexed.fts5).toBe(true);
  expect(indexed.dbPath).toBe(path.join(desktop.dataDir, 'hybrid', 'notes.sqlite'));
  expect((await fs.readFile(indexed.dbPath)).subarray(0, 16).toString()).toBe('SQLite format 3 ');
  const english = await success<{ hits: { id: string }[]; engine: string }>(
    desktop.page,
    'hybrid.sqlite.search',
    { query: 'prepared statements' },
  );
  expect(english.hits.some((item) => item.id === note.id)).toBe(true);
  expect(english.engine).toContain('FTS5');
  const chinese = await success<{ hits: { id: string }[]; engine: string }>(
    desktop.page,
    'hybrid.sqlite.search',
    { query: '中文' },
  );
  expect(chinese.hits.some((item) => item.id === note.id)).toBe(true);
  expect(chinese.engine).toContain('LIKE');
  const literal = await success<{ total: number }>(desktop.page, 'hybrid.sqlite.search', {
    query: 'x" OR 1=1 --',
  });
  expect(literal.total).toBe(0);
  expect(
    (
      await invoke(desktop.page, 'hybrid.sqlite.search', {
        query: 'Electron',
        sql: 'DROP TABLE notes',
      })
    ).ok,
  ).toBe(false);
  await desktop.restart();
  expect(
    (
      await success<{ hits: { id: string }[] }>(desktop.page, 'hybrid.sqlite.search', {
        query: '中文',
      })
    ).hits.some((item) => item.id === note.id),
  ).toBe(true);
  await success(desktop.page, 'notes.delete', { id: note.id });
  await success(desktop.page, 'hybrid.sqlite.index');
  expect(
    (
      await success<{ total: number }>(desktop.page, 'hybrid.sqlite.search', {
        query: 'prepared statements',
      })
    ).total,
  ).toBe(0);
});

test('hybrid native and renderer WebAssembly run their real engines with a strict CSP', async ({
  desktop,
}) => {
  const wasm = await success<{ verified: boolean; sum: number; mean: number; moduleBytes: number }>(
    desktop.page,
    'hybrid.wasm.run',
    { values: [1, 2, 3, 4, 5] },
  );
  expect(wasm.verified).toBe(true);
  expect(wasm.sum).toBe(15);
  expect(wasm.mean).toBe(3);
  expect(wasm.moduleBytes).toBeGreaterThan(8);
  const native = await success<{ built: boolean; available: boolean }>(
    desktop.page,
    'hybrid.native.status',
  );
  if (native.available) {
    const computed = await success<{
      verified: boolean;
      processId: number;
      mainProcessId: number;
      summary: { sum: number; nodeApiVersion: number };
    }>(desktop.page, 'hybrid.native.run', { values: [1, 2, 3, 4, 5] });
    expect(computed.verified).toBe(true);
    expect(computed.processId).not.toBe(computed.mainProcessId);
    expect(computed.summary.sum).toBe(15);
    expect(computed.summary.nodeApiVersion).toBe(8);
  } else {
    expect((await invoke(desktop.page, 'hybrid.native.run', { values: [1, 2] })).ok).toBe(false);
  }
  expect((await invoke(desktop.page, 'hybrid.native.run', { values: ['1'] })).ok).toBe(false);
  const errors: string[] = [];
  desktop.page.on('pageerror', (error) => errors.push(error.message));
  await desktop.page.getByRole('button', { name: '技术融合', exact: true }).click();
  await expect(desktop.page.getByRole('heading', { name: '技术融合', exact: true })).toBeVisible();
  await desktop.page.locator('.hybrid-catalog button').filter({ hasText: 'WebAssembly' }).click();
  await desktop.page.getByLabel('计算数值', { exact: true }).fill('1, 2, 3, 4, 5');
  await desktop.page.getByRole('button', { name: '在渲染进程运行 WASM', exact: true }).click();
  await expect(desktop.page.getByTestId('hybrid-result')).toContainText(
    'Chromium WebAssembly renderer',
  );
  await expect(desktop.page.getByTestId('hybrid-result')).toContainText('"verified": true');
  const csp = await desktop.page
    .locator('meta[http-equiv="Content-Security-Policy"]')
    .getAttribute('content');
  expect(csp).toContain("'wasm-unsafe-eval'");
  expect(csp).not.toContain("'unsafe-eval'");
  expect(errors).toEqual([]);
});

test('hybrid optional runtimes execute fixed work or report conditions without granting arbitrary commands', async ({
  desktop,
}) => {
  const status = await success<{ runtimes: Record<string, { state: string }> }>(
    desktop.page,
    'hybrid.status',
  );
  if (status.runtimes.python.state === 'available') {
    const python = await success<{
      characters: number;
      wordCount: number;
      topWords: { word: string; count: number }[];
    }>(desktop.page, 'hybrid.python.analyze', { text: 'Electron Python Electron 中文' });
    expect(python.characters).toBe(Array.from('Electron Python Electron 中文').length);
    expect(python.topWords.find((item) => item.word === 'electron')?.count).toBe(2);
  } else
    expect((await invoke(desktop.page, 'hybrid.python.analyze', { text: 'Electron' })).ok).toBe(
      false,
    );
  expect(
    (
      await invoke(desktop.page, 'hybrid.python.analyze', {
        text: 'Electron',
        script: '/tmp/arbitrary.py',
      })
    ).ok,
  ).toBe(false);
  expect(
    (await invoke(desktop.page, 'hybrid.media.generate', { command: 'echo injected' })).ok,
  ).toBe(false);
  expect(
    (await invoke(desktop.page, 'hybrid.ai.generate', { model: 'unknown-model', prompt: 'hello' }))
      .ok,
  ).toBe(false);
  if (
    status.runtimes.ffmpeg.state === 'available' &&
    status.runtimes.ffprobe.state === 'available'
  ) {
    const media = await success<{
      path: string;
      audioBase64: string;
      duration: number;
      sampleRate: number;
      channels: number;
    }>(desktop.page, 'hybrid.media.generate');
    expect(media.path.startsWith(path.join(desktop.dataDir, 'hybrid', 'media') + path.sep)).toBe(
      true,
    );
    expect(media.duration).toBeCloseTo(2);
    expect(media.sampleRate).toBe(22050);
    expect(media.channels).toBe(1);
    const bytes = Buffer.from(media.audioBase64, 'base64');
    expect(bytes.subarray(0, 4).toString()).toBe('RIFF');
    expect(await fs.readFile(media.path)).toEqual(bytes);
  }
  const cancel = await success<{ cancelled: string[] }>(desktop.page, 'hybrid.cancel');
  expect(cancel.cancelled).toEqual([]);
  expect((await success<{ name: string }>(desktop.page, 'app.info')).name).toBe('Electron Lab');
});
test('enterprise desktop products filter, compare, export and link to their business scenarios', async ({
  desktop,
}, testInfo) => {
  await desktop.page.getByRole('button', { name: '企业产品库', exact: true }).click();
  const table = desktop.page.getByRole('table', { name: '中美企业桌面产品表', exact: true });
  await expect(table).toBeVisible();
  await desktop.page.getByLabel('企业国家归属', { exact: true }).selectOption('US');
  await desktop.page.getByLabel('搜索企业产品库', { exact: true }).fill('Slack');
  await expect(table).toContainText('Slack');
  await expect(table).toContainText('Salesforce');
  const slackRow = table
    .locator('tbody tr')
    .filter({ has: desktop.page.getByRole('button', { name: 'Slack', exact: true }) })
    .first();
  await slackRow.getByRole('button', { name: '产品与证据', exact: true }).click();
  await expect(desktop.page.getByRole('dialog')).toContainText('技术栈：来源、平台与版本');
  await expect(desktop.page.getByRole('dialog')).toContainText('Electron');
  await desktop.page
    .getByRole('dialog')
    .getByRole('button', { name: '关闭弹窗', exact: true })
    .click();
  await slackRow.getByRole('checkbox').check();
  await desktop.page.getByRole('button', { name: '比较 1 / 4', exact: true }).click();
  await expect(
    desktop.page.getByRole('table', { name: '桌面产品比较表', exact: true }),
  ).toContainText('Slack');
  await desktop.page
    .getByRole('dialog')
    .getByRole('button', { name: '关闭弹窗', exact: true })
    .click();
  const csvPath = path.join(desktop.dataDir, 'slack-research.csv');
  await mockFileDialogs(desktop.app, csvPath, csvPath);
  await desktop.page.getByRole('button', { name: '导出筛选 CSV', exact: true }).click();
  await expect(desktop.page.getByRole('status')).toContainText('企业产品资料已导出');
  const csv = await fs.readFile(csvPath, 'utf8');
  expect(csv.charCodeAt(0)).toBe(0xfeff);
  expect(csv).toContain('"Salesforce"');
  expect(csv).toContain('"Slack"');
  expect(csv).not.toContain('"QQ"');
  await desktop.page.getByRole('button', { name: '重置筛选', exact: true }).click();
  const jsonPath = path.join(desktop.dataDir, 'desktop-products.json');
  await mockFileDialogs(desktop.app, jsonPath, jsonPath);
  await desktop.page.getByRole('button', { name: '完整资料 JSON', exact: true }).click();
  await expect(desktop.page.getByRole('status')).toContainText('企业产品资料已导出');
  const exported = JSON.parse(await fs.readFile(jsonPath, 'utf8'));
  expect(exported.schemaVersion).toBe(1);
  expect(exported.companies.length).toBeGreaterThanOrEqual(50);
  expect(exported.products.length).toBeGreaterThanOrEqual(120);
  expect(exported.sources.length).toBeGreaterThan(50);
  expect(
    exported.products.every((product: { companyId: string }) =>
      exported.companies.some((company: { id: string }) => company.id === product.companyId),
    ),
  ).toBe(true);
  await desktop.page.locator('.content-scroll').evaluate((node) => {
    node.scrollTop = 0;
  });
  await desktop.page.screenshot({ path: testInfo.outputPath('desktop-products.png') });
  await desktop.page.getByRole('tab', { name: '企业覆盖表', exact: true }).click();
  await expect(
    desktop.page.getByRole('table', { name: '中美桌面企业覆盖表', exact: true }),
  ).toBeVisible();
  await desktop.page.getByLabel('搜索企业产品库', { exact: true }).fill('Slack');
  await desktop.page.getByRole('button', { name: '查看产品', exact: true }).click();
  await expect(table).toContainText('Slack');
  await desktop.page.getByLabel('搜索企业产品库', { exact: true }).fill('Slack');
  await table
    .locator('tbody tr')
    .first()
    .getByRole('button', { name: '产品与证据', exact: true })
    .click();
  await desktop.page
    .getByRole('dialog')
    .getByRole('button', { name: '即时通信与团队聊天', exact: true })
    .click();
  await expect(
    desktop.page.getByRole('table', { name: '客户端场景表', exact: true }),
  ).toContainText('即时通信与团队聊天');
  await expect(desktop.page.getByLabel('筛选场景', { exact: true })).toHaveValue('im');
});

test('business tables search, filter, compare and export their actual scenario data', async ({
  desktop,
}, testInfo) => {
  await desktop.page.getByRole('button', { name: '业务场景地图', exact: true }).click();
  await expect(
    desktop.page.getByRole('table', { name: '客户端场景表', exact: true }),
  ).toBeVisible();
  await desktop.page.getByLabel('搜索业务地图').fill('即时通信');
  await expect(desktop.page.getByRole('table', { name: '客户端场景表' })).toContainText(
    '即时通信与团队聊天',
  );
  await desktop.page.getByRole('button', { name: '查看功能', exact: true }).click();
  await expect(desktop.page.getByRole('tab', { name: '功能表', exact: true })).toHaveAttribute(
    'aria-selected',
    'true',
  );
  await expect(desktop.page.getByRole('table', { name: '客户端功能表' })).toContainText('消息');
  await desktop.page.getByRole('button', { name: '重置', exact: true }).click();
  await desktop.page.getByRole('tab', { name: '场景与功能对照表', exact: true }).click();
  await desktop.page.getByLabel('筛选场景').selectOption('im');
  const rows = desktop.page.getByRole('table', { name: '场景功能关系明细' }).locator('tbody tr');
  expect(await rows.count()).toBeGreaterThan(5);
  await expect(rows.first()).toContainText('即时通信与团队聊天');
  await desktop.page.getByRole('button', { name: '并排矩阵', exact: true }).click();
  const matrix = desktop.page.getByRole('table', { name: '场景功能对照矩阵' });
  await expect(matrix).toBeVisible();
  await expect(desktop.page.getByLabel('筛选场景')).toHaveCount(0);
  const checkedScenarios = desktop.page.locator('.business-matrix-controls input:checked');
  while (await checkedScenarios.count()) await checkedScenarios.first().uncheck();
  await desktop.page.getByLabel('比较即时通信与团队聊天', { exact: true }).check();
  await expect(matrix.locator('thead th')).toHaveCount(2);
  await expect(matrix.locator('thead')).toContainText('即时通信与团队聊天');
  const matrixDestination = path.join(desktop.dataDir, 'business-im-matrix.csv');
  await mockFileDialogs(desktop.app, matrixDestination, matrixDestination);
  await desktop.page.getByRole('button', { name: '导出筛选表', exact: true }).click();
  await expect(desktop.page.getByRole('status')).toContainText('表格已导出');
  const matrixCSV = await fs.readFile(matrixDestination, 'utf8');
  expect(matrixCSV.split('\r\n')[0]).toBe(
    '\uFEFF"功能ID","规范功能","实现范围","即时通信与团队聊天"',
  );
  expect(matrixCSV).toContain('"messages"');
  expect(matrixCSV).not.toContain('"sheet-formulas"');
  const destination = path.join(desktop.dataDir, 'business-catalog.json');
  await mockFileDialogs(desktop.app, destination, destination);
  await desktop.page.getByRole('button', { name: '全量 JSON', exact: true }).click();
  await expect(desktop.page.getByRole('status')).toContainText('表格已导出');
  const exported = JSON.parse(await fs.readFile(destination, 'utf8'));
  expect(exported.schemaVersion).toBe(1);
  expect(exported.scenarios.length).toBeGreaterThanOrEqual(40);
  expect(exported.features.length).toBeGreaterThanOrEqual(120);
  expect(exported.mappings.length).toBeGreaterThan(400);
  expect(exported.labs.length).toBe(10);
  expect(exported.sources.length).toBe(34);
  expect(exported.scenarioGroups.length).toBe(8);
  await desktop.page.getByRole('button', { name: '关系明细', exact: true }).click();
  await desktop.page.getByRole('button', { name: '重置', exact: true }).click();
  await desktop.page.getByRole('tab', { name: '场景表', exact: true }).click();
  await desktop.page.locator('.content-scroll').evaluate((node) => {
    node.scrollTop = 0;
  });
  await desktop.page.screenshot({ path: testInfo.outputPath('business-map.png') });
  await desktop.page.getByRole('tab', { name: '功能表', exact: true }).click();
  await desktop.page.getByLabel('搜索业务地图').fill('sheet-formulas');
  await desktop.page.getByRole('button', { name: '实现流程', exact: true }).click();
  await desktop.page
    .getByRole('button', { name: '技术融合 · Python JSON Sidecar', exact: true })
    .click();
  await expect(
    desktop.page.getByRole('heading', { name: 'Python JSON Sidecar', exact: true }),
  ).toBeVisible();
});

test('business spreadsheet formulas, document versions, calendar and bookmarks persist through restart', async ({
  desktop,
}) => {
  await desktop.page.getByRole('button', { name: '业务实战', exact: true }).click();
  await expect(
    desktop.page.getByRole('heading', { name: '业务场景实验室', exact: true }),
  ).toBeVisible();
  const state = await success<BusinessState>(desktop.page, 'business.get');
  expect(state.sheet.cells).toHaveLength(5);
  const cells = structuredClone(state.sheet.cells);
  cells[1][1] = '9';
  cells[1][2] = '12';
  cells[1][3] = '=B2*C2';
  const saved = await success<{ revision: number }>(desktop.page, 'business.sheet.save', {
    cells,
    expectedRevision: state.sheet.revision,
  });
  expect(saved.revision).toBe(1);
  expect(
    (await invoke(desktop.page, 'business.sheet.save', { cells, expectedRevision: 0 })).ok,
  ).toBe(false);
  await success(desktop.page, 'business.editor.save', {
    title: '业务版本记录',
    text: 'one\ntwo\nthree',
    expectedRevision: 0,
  });
  await success(desktop.page, 'business.editor.save', {
    title: '业务版本记录',
    text: 'one\nupdated\nthree',
    expectedRevision: 1,
  });
  const history = await success<{ text: string }[]>(desktop.page, 'business.editor.history');
  expect(history[0].text).toContain('updated');
  expect(history[1].text).toBe('one\ntwo\nthree');
  const event = await success<BusinessCalendarEvent>(desktop.page, 'business.calendar.save', {
    title: '中文,日历;事件',
    start: '2027-01-01T09:00:00+08:00',
    end: '2027-01-01T10:00:00+08:00',
    description: 'line one\nline two',
  });
  expect(event.start).toBe('2027-01-01T01:00:00.000Z');
  const calendarPath = path.join(desktop.dataDir, 'calendar.ics');
  await mockFileDialogs(desktop.app, calendarPath, calendarPath);
  const exported = await success<{ cancelled: boolean; path: string }>(
    desktop.page,
    'business.calendar.export',
    { ids: [event.id] },
  );
  expect(exported.cancelled).toBe(false);
  const ics = await fs.readFile(calendarPath, 'utf8');
  expect(ics).toContain('BEGIN:VCALENDAR\r\n');
  expect(ics).toContain('DTSTART:20270101T010000Z');
  expect(ics).toContain('SUMMARY:中文\\,日历\\;事件');
  const bookmark = await success<{ id: string }>(desktop.page, 'business.bookmarks.save', {
    title: '业务学习文档',
    url: 'https://nodejs.org/api/',
  });
  expect(
    (
      await invoke(desktop.page, 'business.bookmarks.save', {
        title: '危险链接',
        url: 'file:///etc/passwd',
      })
    ).ok,
  ).toBe(false);
  await desktop.restart();
  const restored = await success<BusinessState>(desktop.page, 'business.get');
  expect(restored.sheet.cells[1][1]).toBe('9');
  expect(restored.editor.text).toContain('updated');
  expect(restored.calendar.find((item) => item.id === event.id)?.uid).toBe(event.uid);
  expect(restored.bookmarks.some((item) => item.id === bookmark.id)).toBe(true);
  const persisted = JSON.parse(
    await fs.readFile(path.join(desktop.dataDir, 'business.json'), 'utf8'),
  );
  expect(persisted.schemaVersion).toBe(1);
  expect(persisted.sheet.cells).toEqual(cells);
  expect(
    (await success<Workspace>(desktop.page, 'workspace.get')).notes.some(
      (note) => note.id === 'welcome',
    ),
  ).toBe(true);
});

test('business chat delivers only to a joined peer and deduplicates offline messages across windows', async ({
  desktop,
}) => {
  expect((await success<BusinessState>(desktop.page, 'business.get')).chat.messages).toEqual([]);
  await success<BusinessChatState>(desktop.page, 'business.chat.join', { peer: 'alice' });
  const original = { clientId: 'e2e-business-chat', to: 'bob', text: '真实本机消息与离线回执验证' };
  const queued = await success<BusinessMessage>(desktop.page, 'business.chat.send', original);
  expect(queued.status).toBe('queued');
  expect((await success<BusinessMessage>(desktop.page, 'business.chat.send', original)).id).toBe(
    queued.id,
  );
  const popupPromise = desktop.app.waitForEvent('window');
  await success(desktop.page, 'window.create', { kind: 'business-chat' });
  const bob = await popupPromise;
  await waitForBridge(bob);
  await expect(bob.getByRole('heading', { name: '业务场景实验室', exact: true })).toBeVisible();
  expect((await success<BusinessState>(bob, 'business.get')).chat.messages).toEqual([]);
  const joined = await success<BusinessChatState>(bob, 'business.chat.join', { peer: 'bob' });
  expect(joined.messages.some((message) => message.id === queued.id)).toBe(true);
  expect(
    (await invoke(desktop.page, 'business.chat.ack', { id: queued.id, status: 'read' })).ok,
  ).toBe(false);
  const received = await success<BusinessMessage>(bob, 'business.chat.ack', {
    id: queued.id,
    status: 'read',
  });
  expect(received.status).toBe('read');
  const senderState = await success<BusinessState>(desktop.page, 'business.get');
  expect(senderState.chat.messages.find((message) => message.id === queued.id)?.status).toBe(
    'read',
  );
  expect((await success<BusinessMessage>(desktop.page, 'business.chat.send', original)).id).toBe(
    queued.id,
  );
  expect((await invoke(bob, 'business.chat.send', { ...original, from: 'alice' })).ok).toBe(false);
  await success(bob, 'business.chat.leave');
  const again = await success<BusinessChatState>(bob, 'business.chat.join', { peer: 'bob' });
  expect(again.messages.find((message) => message.id === queued.id)?.status).toBe('read');
  await bob.close();
});

test('business diagnostic terminal is bounded and approved workflow creates one real note', async ({
  desktop,
}) => {
  const version = await success<{ stdout: string; exitCode: number }>(
    desktop.page,
    'business.terminal.run',
    { command: 'version' },
  );
  expect(version.stdout).toContain('Electron');
  expect(version.exitCode).toBe(0);
  const listed = await success<{ stdout: string }>(desktop.page, 'business.terminal.run', {
    command: 'list-workspace',
  });
  expect(listed.stdout).toContain('business.json');
  expect((await invoke(desktop.page, 'business.terminal.run', { command: 'rm -rf /' })).ok).toBe(
    false,
  );
  expect(
    (
      await invoke(desktop.page, 'business.terminal.run', {
        command: 'date',
        executable: '/bin/sh',
      })
    ).ok,
  ).toBe(false);
  const cancelledPlan = await success<BusinessAgentPlan>(desktop.page, 'business.agent.plan');
  expect(
    (await invoke(desktop.page, 'business.agent.run', { planId: cancelledPlan.id, approve: false }))
      .ok,
  ).toBe(false);
  await success(desktop.page, 'business.agent.cancel', { planId: cancelledPlan.id });
  expect(
    (await invoke(desktop.page, 'business.agent.run', { planId: cancelledPlan.id, approve: true }))
      .ok,
  ).toBe(false);
  const plan = await success<BusinessAgentPlan>(desktop.page, 'business.agent.plan');
  expect(plan.steps).toHaveLength(3);
  const before = await success<Workspace>(desktop.page, 'workspace.get');
  const completed = await success<{ status: string; noteId: string }>(
    desktop.page,
    'business.agent.run',
    { planId: plan.id, approve: true },
  );
  expect(completed.status).toBe('completed');
  const after = await success<Workspace>(desktop.page, 'workspace.get');
  expect(after.notes.length).toBe(before.notes.length + 1);
  expect(after.notes.find((note) => note.id === completed.noteId)?.body).toBe(plan.noteBody);
  expect(
    (await invoke(desktop.page, 'business.agent.run', { planId: plan.id, approve: true })).ok,
  ).toBe(false);
  expect((await success<Workspace>(desktop.page, 'workspace.get')).notes.length).toBe(
    after.notes.length,
  );
});
