import { chromium } from '@playwright/test';
const browser = await chromium.connectOverCDP('http://127.0.0.1:9324');
try {
  const page = browser
    .contexts()
    .flatMap((context) => context.pages())
    .find((item) => item.url().startsWith('http://127.0.0.1:5173'));
  if (!page) throw new Error('Missing development renderer');
  await page.waitForSelector('.hero-card', { timeout: 10000 });
  console.log(
    JSON.stringify(
      await page.evaluate(() => ({
        url: location.href,
        bridge: !!window.electronLab,
        hero: !!document.querySelector('.hero-card'),
        csp: document.querySelector('meta[http-equiv="Content-Security-Policy"]')?.content,
        refresh: typeof window.$RefreshReg$,
      })),
    ),
  );
  await page.screenshot({ path: '.runtime/screenshots/development.png' });
} finally {
  await browser.close();
}
