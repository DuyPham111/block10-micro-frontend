// Máy chủ thực hành: một tiến trình Node, tách vai theo tiền tố đường dẫn.
//   /, /products, /cart → index.html của BẢN SHELL ĐANG DEPLOY (manifest.shell), chèn import map,
//                          mã bản build; no-cache
//   /artifacts/*     → artifact store của shell và remote (immutable, cache 1 năm)
//   /shared/*        → @shop/ds theo version (immutable)
//   /manifest.json   → bản shell và version hiện hành của từng remote (no-cache)
//   /api/*           → API của các đội
//   /__faults, /__log, /__log/client, /__reset → route thực hành, CHỈ nghe loopback
import fs from 'node:fs/promises';
import http from 'node:http';
import path from 'node:path';
import { artifactDir } from '../lib/artifacts.js';
import { readJsonOr } from '../lib/fsx.js';
import { writeH0 } from '../lib/manifest.js';
import { PATHS } from '../lib/paths.js';
import { createApis, readBody, sendEmpty, sendJson } from './apis.js';

const PORT = Number(process.env.PORT ?? 4310);
const HOST = process.env.HOST ?? '127.0.0.1';
const IMMUTABLE = 'public, max-age=31536000, immutable';
const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
};

const startedAt = Date.now();
const apis = createApis();
let faults = []; // { remote | prefix, status?, delayMs? }
let requestLog = []; // { id, method, path, status, startMs, endMs, fault }
let clientLog = []; // bản ghi lỗi do loader gửi về (R9)
let seq = 0;
let epoch = Date.now(); // mốc 0 của request log, đặt lại mỗi lần /__reset

// Bản shell đang deploy, theo manifest. Mã bản build = 12 ký tự đầu digest artifact shell lúc
// publish: deploy hay rollback REMOTE không đổi mã này, chỉ deploy shell mới đổi.
function currentShell() {
  const shell = readJsonOr(PATHS.manifest, {}).shell;
  return shell ? { version: shell.version, build: shell.build, dir: artifactDir('shell', shell.version), base: shell.base } : null;
}
const shellBuild = () => currentShell()?.build ?? null;

const isLoopback = (req) => ['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(req.socket.remoteAddress);

async function serveFile(res, root, rel, cacheControl) {
  const base = path.resolve(root);
  const abs = path.resolve(base, `.${path.posix.normalize(`/${rel}`)}`);
  if (!abs.startsWith(base + path.sep) || rel.split('/').some((seg) => seg.startsWith('.'))) return sendJson(res, 404, { error: 'not_found', path: rel });
  try {
    const data = await fs.readFile(abs);
    res.writeHead(200, { 'content-type': TYPES[path.extname(abs)] ?? 'application/octet-stream', 'content-length': data.length, 'cache-control': cacheControl });
    return res.end(data);
  } catch (err) {
    if (err.code === 'ENOENT' || err.code === 'EISDIR') return sendJson(res, 404, { error: 'not_found', path: rel });
    throw err;
  }
}

async function renderShell(res) {
  const shell = currentShell();
  if (!shell) return sendJson(res, 503, { error: 'no_shell', hint: 'chạy: npm run setup' });
  const read = (f) => fs.readFile(path.join(shell.dir, f), 'utf8');
  const [template, platformText, routes, events] = await Promise.all([read('index.html'), read('platform.json'), read('routes.json'), read('events.json')]);
  const platform = JSON.parse(platformText);
  const json = (id, text) => `<script id="${id}" type="application/json">${JSON.stringify(JSON.parse(text)).replace(/</g, '\\u003c')}</script>`;
  const head = [
    `<meta name="shell-build" content="${shell.build}">`,
    `<script type="importmap">${JSON.stringify({ imports: Object.fromEntries(Object.entries(platform.shared).map(([k, v]) => [k, v.url])) })}</script>`,
    ...Object.values(platform.shared)
      .filter((s) => s.css)
      .map((s) => `<link rel="stylesheet" href="${s.css}">`),
    json('sl-platform', platformText),
    json('sl-routes', routes),
    json('sl-events', events),
  ].join('\n  ');
  const html = Buffer.from(template.replace('<!--PLATFORM-->', head).replaceAll('%SHELL%', shell.base));
  res.writeHead(200, { 'content-type': TYPES['.html'], 'content-length': html.length, 'cache-control': 'no-cache' });
  return res.end(html);
}

async function practice(req, res, p, url) {
  if (!isLoopback(req)) return sendJson(res, 403, { error: 'loopback_only' });
  const m = req.method;
  if (p === '/__faults' && m === 'GET') return sendJson(res, 200, faults);
  if (p === '/__faults' && m === 'POST') {
    // { "remote": "catalog", "status": 404 } hoặc { "remote": "catalog", "delayMs": 10000 } — áp cho entry của remote
    const f = await readBody(req);
    if (!f.remote && !f.prefix) return sendJson(res, 400, { error: 'cần remote hoặc prefix' });
    faults = faults.filter((x) => (x.remote ?? x.prefix) !== (f.remote ?? f.prefix)).concat(f);
    return sendJson(res, 200, faults);
  }
  if (p === '/__faults' && m === 'DELETE') {
    faults = [];
    return sendJson(res, 200, faults);
  }
  if (p === '/__log' && m === 'GET') {
    const filter = url.searchParams.get('path');
    return sendJson(res, 200, filter ? requestLog.filter((r) => r.path.includes(filter)) : requestLog);
  }
  if (p === '/__log/client' && m === 'GET') return sendJson(res, 200, clientLog);
  if (p === '/__log/client' && m === 'POST') {
    clientLog.push({ receivedMs: Date.now() - epoch, ...(await readBody(req)) });
    return sendEmpty(res, 204);
  }
  if (p === '/__reset' && m === 'POST') {
    // Đặt lại giỏ hàng, session, fault, log và manifest H0.
    apis.reset();
    faults = [];
    requestLog = [];
    clientLog = [];
    epoch = Date.now();
    const manifest = writeH0();
    return sendJson(res, 200, { ok: true, manifest, shellBuild: shellBuild() });
  }
  if (p === '/__health' && m === 'GET') return sendJson(res, 200, { ok: true, pid: process.pid, startedAt, shell: currentShell()?.version ?? null, shellBuild: shellBuild() });
  return sendJson(res, 404, { error: 'not_found' });
}

function faultFor(p) {
  return faults.find((f) => (f.remote ? p.startsWith(`/artifacts/${f.remote}/`) && p.endsWith('/remote.js') : p.startsWith(f.prefix)));
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host ?? HOST}`);
  const p = decodeURIComponent(url.pathname);
  const logged = !p.startsWith('/__');
  const entry = logged ? { id: ++seq, method: req.method, path: p + url.search, status: null, startMs: Date.now() - epoch, endMs: null, fault: null } : null;
  if (entry) {
    requestLog.push(entry);
    res.on('finish', () => {
      entry.status = res.statusCode;
      entry.endMs = Date.now() - epoch;
    });
  }
  try {
    if (p.startsWith('/__')) return await practice(req, res, p, url);

    const fault = faultFor(p);
    if (fault) {
      entry.fault = fault.status ? `status ${fault.status}` : `delay ${fault.delayMs} ms`;
      if (fault.delayMs) await new Promise((r) => setTimeout(r, fault.delayMs));
      if (fault.status) return sendJson(res, fault.status, { error: 'injected_fault', fault });
    }

    if (p === '/manifest.json') {
      try {
        const data = await fs.readFile(PATHS.manifest);
        res.writeHead(200, { 'content-type': TYPES['.json'], 'content-length': data.length, 'cache-control': 'no-cache' });
        return res.end(data);
      } catch {
        return sendJson(res, 503, { error: 'no_manifest', hint: 'chạy: npm run setup' });
      }
    }
    if (p.startsWith('/api/')) return await apis.handle(req, res, p, url);
    if (p.startsWith('/artifacts/')) return await serveFile(res, PATHS.artifacts, p.slice('/artifacts/'.length), IMMUTABLE);
    if (p.startsWith('/shared/')) return await serveFile(res, PATHS.shared, p.slice('/shared/'.length), IMMUTABLE);
    if (p === '/favicon.ico') return sendEmpty(res, 204);
    if (path.extname(p)) return sendJson(res, 404, { error: 'not_found', path: p });
    return await renderShell(res); // mọi route còn lại thuộc bảng route của shell (deep link)
  } catch (err) {
    console.error(err);
    if (!res.headersSent) sendJson(res, err.status ?? 500, { error: err.status ? 'bad_request' : 'internal', message: err.message });
    else res.destroy();
  }
  return undefined;
});

server.listen(PORT, HOST, () => {
  const shell = currentShell();
  console.log(`ShopLite: http://${HOST}:${PORT}  (state: ${path.relative(PATHS.root, PATHS.state) || '.'}, shell ${shell ? `${shell.version} bản ${shell.build}` : 'CHƯA SETUP — chạy npm run setup'}, pid ${process.pid})`);
});

for (const sig of ['SIGINT', 'SIGTERM']) {
  process.on(sig, () => {
    server.closeAllConnections();
    server.close(() => process.exit(0));
  });
}
