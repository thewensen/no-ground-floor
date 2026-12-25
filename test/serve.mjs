// Serves the game and opens it in headless Chromium.
import { createRequire } from 'node:module'; import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
const { chromium } = createRequire(process.env.PLAYWRIGHT || import.meta.url)('playwright'); const ROOT = new URL('../', import.meta.url).pathname;
export async function open({ width = 1000, height = 600, dpr = 1, touch = false, page = '/', extra = {} } = {}) {
  const T = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.webp': 'image/webp', '.jpg': 'image/jpeg' };
  const srv = http.createServer((q, r) => { const u = q.url.split('?')[0].replace(/^\/$/, '/index.html'); if (extra[u]) { r.writeHead(200, { 'content-type': 'text/html' }); return r.end(extra[u]); } const f = [path.join(ROOT, u), path.join(ROOT, 'game', u)].find(q => fs.existsSync(q)) || path.join(ROOT, u); if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': T[path.extname(f)] || 'text/plain' }); r.end(fs.readFileSync(f)); }).listen(0);
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), p = await (await b.newContext({ viewport: { width, height }, deviceScaleFactor: dpr, hasTouch: touch, isMobile: touch })).newPage(), log = [];
  p.on('console', m => log.push(m.type() + ': ' + m.text())); p.on('pageerror', e => log.push('ERROR ' + e.stack)); await p.goto(`http://localhost:${srv.address().port}${page}`); return { p, log, end: async () => { await b.close(); srv.close(); } };
}
