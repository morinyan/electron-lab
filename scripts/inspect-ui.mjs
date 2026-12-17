import { _electron } from '@playwright/test';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
const root = process.cwd();
const env = { ...process.env, ELECTRON_LAB_DATA_DIR: path.join(root, '.runtime', 'ui-debug') };
delete env.ELECTRON_RUN_AS_NODE;
delete env.ELECTRON_RENDERER_URL;
const app = await _electron.launch({ args: [root], cwd: root, env });
try {
  const page = await app.firstWindow();
  page.on('pageerror', (e) => console.log('PAGEERROR: ' + e.message));
  page.on('console', (m) => console.log('PAGECONSOLE ' + m.type() + ': ' + m.text()));
  await page.waitForTimeout(2000);
  console.log(
    JSON.stringify(
      await page.evaluate(async () => ({
        url: location.href,
        ready: document.readyState,
        bridge: !!window.electronLab,
        root: document.getElementById('root')?.outerHTML.slice(0, 12000),
        info: await window.electronLab?.invoke('app.info'),
        workspace: await window.electronLab?.invoke('workspace.get'),
      })),
    ),
  );
  await mkdir(path.join(root, '.runtime', 'screenshots'), { recursive: true });
  await page.screenshot({ path: path.join(root, '.runtime', 'screenshots', 'debug.png') });
} finally {
  await app.close();
}
