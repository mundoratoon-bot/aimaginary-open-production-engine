// Renders a camera flight over a city.html scene, one PNG per frame; run again to resume.
// node fly.mjs <folder> <out-dir> <flight.json> [workers]
// flight.json: {"query":"data=panama","seconds":8,"fps":24,"fov":42,"shadow":{"to":[lon,lat,m],"reach":1600},
//               "keys":[{"from":[lon,lat,m],"to":[lon,lat,m]}, ...]}   env STEP=2 renders every second frame
import http from 'node:http';
import { createRequire } from 'node:module';
import { access, mkdir, readFile, rename } from 'node:fs/promises';
import path from 'node:path';

const { chromium } = createRequire(import.meta.url)('playwright');
const [root, out, plan, workers = '3'] = process.argv.slice(2);
if (!plan) { console.error('usage: node fly.mjs <folder> <out-dir> <flight.json> [workers]'); process.exit(2); }
const f = JSON.parse(await readFile(plan)), base = path.resolve(root), step = Number(process.env.STEP ?? 1);
const [width, height] = (process.env.SIZE ?? '1280x720').split('x').map(Number), total = Math.round(f.seconds * f.fps);
// Smooth curve through the keys, at an even pace along it.
const spline = (k, t) => {
  const n = f.keys.length - 1, i = Math.min(n - 1, Math.floor(t * n)), u = t * n - i, p = (j) => f.keys[Math.max(0, Math.min(n, j))][k];
  return p(i).map((_, c) => { const [a, b, d, e] = [p(i - 1)[c], p(i)[c], p(i + 1)[c], p(i + 2)[c]]; return 0.5 * (2 * b + (d - a) * u + (2 * a - 5 * b + 4 * d - e) * u * u + (3 * b - a - 3 * d + e) * u ** 3); });
};
const walk = [0]; let last = spline('from', 0);
for (let i = 1; i <= 400; i++) { const q = spline('from', i / 400); walk.push(walk[i - 1] + Math.hypot((q[0] - last[0]) * 1.1e5, (q[1] - last[1]) * 1.1e5, q[2] - last[2])); last = q; }
const even = (s) => { const d = s * walk[400]; let i = 1; while (i < 400 && walk[i] < d) i++; return (i - 1 + (d - walk[i - 1]) / (walk[i] - walk[i - 1] || 1)) / 400; };

const types = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.jpg': 'image/jpeg' };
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
const frames = [];
for (let i = 0; i < total; i += step) { const file = path.join(out, `${String(i / step).padStart(4, '0')}.png`); await access(file).catch(() => frames.push([i, file])); }
console.log(`${frames.length} frames to render`);
const browsers = [];
const t0 = Date.now(); let done = 0;
try {
  await Promise.all(Array.from({ length: Math.min(Number(workers), frames.length) }, async () => {
    // One browser per worker: pages of one browser share a single drawing process.
    const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
    browsers.push(browser);
    const page = await browser.newPage({ viewport: { width, height } });
    page.on('pageerror', (e) => { console.error(e.message); process.exitCode = 1; });
    await page.goto(`http://127.0.0.1:${server.address().port}/city.html?${f.query}`);
    await page.waitForFunction('window.ready === true', null, { timeout: 240000 });
    await page.evaluate(([k, s, fov]) => window.view(k.from, s.to, fov, s.reach), [f.keys[0], f.shadow, f.fov]);
    for (let job; (job = frames.shift());) {
      const [i, file] = job, t = even(i / (total - 1));
      await page.evaluate(([from, to, fov, time]) => { window.view(from, to, fov, 0); window.renderAt(time); }, [spline('from', t), spline('to', t), f.fov, i / f.fps]);
      await page.screenshot({ path: `${file}.part`, type: 'png', timeout: 240000 }); await rename(`${file}.part`, file);
      if (++done % 24 === 0) console.log(`${done} done, ${((Date.now() - t0) / done / 1000).toFixed(2)} s per frame`);
    }
  }));
} finally { await Promise.all(browsers.map((b) => b.close())); server.close(); }
