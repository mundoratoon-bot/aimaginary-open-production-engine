// Renders stills of a three.js page in headless Chromium.
// node shoot.mjs <folder> <out-dir> <name>=<query> [...]   e.g. before=steps= after=
// The page must set window.ready = true once it has drawn. SIZE=1280x720 by default.
import http from 'node:http';
import { createRequire } from 'node:module';
import { mkdir, readFile } from 'node:fs/promises';
import path from 'node:path';

const { chromium } = createRequire(import.meta.url)('playwright');
const [root, out, ...shots] = process.argv.slice(2);
if (!shots.length) { console.error('usage: node shoot.mjs <folder> <out-dir> <name>=<query> ...'); process.exit(2); }
const [width, height] = (process.env.SIZE ?? '1280x720').split('x').map(Number);
const page0 = process.env.PAGE ?? 'demo.html', base = path.resolve(root);
const types = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg' };
const server = http.createServer(async (req, res) => {
  const file = path.join(base, decodeURIComponent(new URL(req.url, 'http://x').pathname));
  try {
    if (!file.startsWith(base + path.sep)) throw new Error('outside');
    const body = await readFile(file);
    res.writeHead(200, { 'content-type': types[path.extname(file)] ?? 'application/octet-stream' }).end(body);
  } catch { res.writeHead(404).end(); }
}).listen(0, '127.0.0.1');
await new Promise((r) => server.once('listening', r));
await mkdir(out, { recursive: true });
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
let failed = false;
try {
  for (const shot of shots) {
    const cut = shot.indexOf('='), name = shot.slice(0, cut), t0 = Date.now(), errors = [];
    const page = await browser.newPage({ viewport: { width, height } });
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && !/GPU stall|favicon|404/.test(m.text())) errors.push(m.text().slice(0, 600)); });
    await page.goto(`http://127.0.0.1:${server.address().port}/${page0}?${shot.slice(cut + 1)}`);
    await page.waitForFunction('window.ready === true', null, { timeout: 240000 }).catch((e) => errors.push(e.message));
    await page.screenshot({ path: path.join(out, `${name}.png`), timeout: 240000 });
    console.log(name, `${((Date.now() - t0) / 1000).toFixed(1)}s`, errors.length ? `\n  ${[...new Set(errors)].join('\n  ')}` : 'ok');
    failed ||= errors.length > 0;
    await page.close();
  }
} finally { await browser.close(); server.close(); }
process.exit(failed ? 1 : 0);
