// Opens the real game in headless Chrome with manual frames. Used by every test and by tests/shot.mjs.
import { createRequire } from 'node:module'; import fs from 'node:fs'; import { serve } from './serve.mjs';
const require = createRequire(process.env.LOST_DEPS ?? '/tmp/v/'); const { chromium } = require('playwright-core');
const CHROME = process.env.CHROME ?? ['/opt/pw-browsers/chromium', '/usr/bin/google-chrome', '/usr/bin/chromium'].find((p) => fs.existsSync(p));
export async function open({ query = 'manual', width = 960, height = 600, init = null, quiet = false } = {}) {
  const srv = await serve(); const b = await chromium.launch({ executablePath: CHROME, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required', '--disable-features=LocalNetworkAccessChecks'] });
  const page = await b.newPage({ viewport: { width, height } }); const logs = []; page.on('console', (m) => { const t = `[${m.type()}] ${m.text()}`; logs.push(t); if (!quiet && ['error', 'warning'].includes(m.type()) && !/GPU stall|GL Driver/.test(t)) console.log(t); }); page.on('pageerror', (e) => { logs.push('[pageerror] ' + e.stack); console.log('[pageerror]', e.stack); });
  if (init) await page.addInitScript(init); await page.goto(`${srv.url}?${query}`); await page.waitForFunction('window.LOST_READY||window.LOST_ERROR', null, { timeout: 120000 }); const err = await page.evaluate('window.LOST_ERROR'); if (err) throw new Error(err);
  return { page, logs, url: srv.url, browser: b, ev: (f, a) => page.evaluate(f, a), async shot(file) { const d = await page.evaluate('LOST.png()'); fs.writeFileSync(file, Buffer.from(d.split(',')[1], 'base64')); return file; }, async close() { await b.close(); srv.close(); } };
}
