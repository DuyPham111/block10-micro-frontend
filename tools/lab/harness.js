// Hạ tầng chạy ca: máy chủ thực hành riêng cho lab (.lab-state), Edge/Chrome headless, ghi bằng chứng.
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import puppeteer from 'puppeteer-core';
import { ROOT } from '../../lib/paths.js';

export const LAB_PORT = Number(process.env.LAB_PORT ?? 4321);
export const BASE = `http://127.0.0.1:${LAB_PORT}`;
export const STATE = path.join(ROOT, '.lab-state');
export const EVIDENCE = path.join(ROOT, 'evidence');

export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export function findBrowser() {
  const candidates = [
    process.env.BROWSER_PATH,
    'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
    'C:/Program Files/Google/Chrome/Application/chrome.exe',
    process.env.LOCALAPPDATA && path.join(process.env.LOCALAPPDATA, 'Google/Chrome/Application/chrome.exe'),
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
    '/usr/bin/google-chrome',
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser',
    '/usr/bin/microsoft-edge',
  ].filter(Boolean);
  const found = candidates.find((p) => fs.existsSync(p));
  if (!found) throw new Error('Không tìm thấy Edge/Chrome. Đặt BROWSER_PATH=<đường dẫn trình duyệt>.');
  return found;
}

export function mf(...args) {
  const r = spawnSync(process.execPath, ['tools/mf.js', ...args], { cwd: ROOT, env: { ...process.env, MF_STATE_DIR: STATE }, encoding: 'utf8' });
  return { kind: 'cmd', cmd: `npm run mf -- ${args.join(' ')}`, exit: r.status, out: `${r.stdout}${r.stderr}`.trim() };
}

export async function call(method, p, body) {
  const res = await fetch(BASE + p, { method, headers: body ? { 'content-type': 'application/json' } : {}, body: body ? JSON.stringify(body) : undefined });
  if (res.status === 204) return null;
  return res.json();
}

export async function startServer() {
  const log = fs.createWriteStream(path.join(STATE, 'server.log'));
  const child = spawn(process.execPath, ['server/server.js'], { cwd: ROOT, env: { ...process.env, PORT: String(LAB_PORT), MF_STATE_DIR: STATE }, stdio: ['ignore', 'pipe', 'pipe'] });
  child.stdout.pipe(log);
  child.stderr.pipe(log);
  for (let i = 0; i < 100; i++) {
    try {
      if ((await fetch(`${BASE}/__health`)).ok) return child;
    } catch {
      /* chưa lên */
    }
    if (child.exitCode !== null) break;
    await sleep(100);
  }
  child.kill();
  throw new Error(`máy chủ lab không lên ở ${BASE} (xem .lab-state/server.log)`);
}

// Không dùng puppeteer.launch: Edge trên Windows có thể tự khởi chạy lại thành tiến trình khác,
// puppeteer thấy tiến trình đầu thoát (code 0) và tưởng trình duyệt chết. Thay vào đó: tự spawn,
// đọc cổng DevTools từ DevToolsActivePort trong hồ sơ tạm, rồi connect.
export async function launchBrowser({ headed = false } = {}) {
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'shoplite-lab-'));
  const args = ['--remote-debugging-port=0', `--user-data-dir=${profile}`, '--no-first-run', '--no-default-browser-check', '--disable-extensions', '--window-size=1280,900', ...(headed ? [] : ['--headless=new']), 'about:blank'];
  const child = spawn(findBrowser(), args, { stdio: 'ignore' });
  const portFile = path.join(profile, 'DevToolsActivePort');
  let endpoint = null;
  for (let i = 0; i < 150 && !endpoint; i++) {
    if (fs.existsSync(portFile)) {
      const [port, wsPath] = fs.readFileSync(portFile, 'utf8').split('\n');
      if (port && wsPath) endpoint = `ws://127.0.0.1:${port.trim()}${wsPath.trim()}`;
    }
    if (!endpoint) await sleep(100);
  }
  if (!endpoint) {
    child.kill();
    throw new Error(`trình duyệt không mở cổng DevTools (hồ sơ ${profile})`);
  }
  const browser = await puppeteer.connect({ browserWSEndpoint: endpoint, defaultViewport: { width: 1280, height: 900 } });
  const close = browser.close.bind(browser);
  browser.close = async () => {
    await close().catch(() => {});
    child.kill();
    await sleep(300);
    fs.rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  };
  return browser;
}

// Một tab: ghi console, và vài thao tác hay dùng với shell.
export class Tab {
  constructor(page) {
    this.page = page;
    this.console = [];
    page.on('console', (m) => this.console.push({ type: m.type(), text: m.text() }));
    page.on('pageerror', (e) => this.console.push({ type: 'pageerror', text: e.message }));
  }

  errors() {
    return this.console.filter((c) => c.type === 'error' || c.type === 'pageerror');
  }

  async goto(p, { wait = true } = {}) {
    await this.page.goto(BASE + p, { waitUntil: 'domcontentloaded' });
    if (wait) await this.ready();
  }

  ready(timeout = 15000) {
    return this.page.waitForFunction(() => window.__shoplite?.ready && (!window.__shoplite.slot || window.__shoplite.slot.status !== 'loading'), { timeout, polling: 50 });
  }

  snap() {
    return this.page.evaluate(() =>
      JSON.parse(
        JSON.stringify({
          url: location.pathname + location.search,
          slot: window.__shoplite.slot,
          shell: window.__shoplite.shell,
          user: window.__shoplite.user,
          manifest: window.__shoplite.manifest && Object.fromEntries(Object.entries(window.__shoplite.manifest.remotes).map(([k, v]) => [k, v.version])),
          clientLog: window.__shoplite.clientLog,
          listeners: window.__shoplite.listeners(),
          badge: document.querySelector('[data-testid="badge"]')?.textContent,
        }),
      ),
    );
  }

  async click(sel) {
    // Tab bị tab khác cùng hồ sơ che sẽ không nhận sự kiện chuột trong Edge headless: đưa lên trước.
    await this.page.bringToFront();
    await this.page.waitForSelector(sel, { visible: true, timeout: 8000 });
    await this.page.click(sel);
  }

  // Bấm thứ gì đó làm shell render lại (đổi route, đăng nhập…), chờ render xong.
  async clickAndRender(sel) {
    const before = await this.page.evaluate(() => window.__shoplite.renders);
    await this.click(sel);
    await this.page.waitForFunction((b) => window.__shoplite.renders > b, { timeout: 10000, polling: 50 }, before);
    await this.ready();
  }

  async back() {
    const before = await this.page.evaluate(() => window.__shoplite.renders);
    await this.page.goBack();
    await this.page.waitForFunction((b) => window.__shoplite.renders > b, { timeout: 10000, polling: 50 }, before);
    await this.ready();
  }

  async forward() {
    const before = await this.page.evaluate(() => window.__shoplite.renders);
    await this.page.goForward();
    await this.page.waitForFunction((b) => window.__shoplite.renders > b, { timeout: 10000, polling: 50 }, before);
    await this.ready();
  }

  async login(user) {
    await this.clickAndRender(`[data-testid="login-${user}"]`);
  }

  waitFn(fn, ...args) {
    return this.page.waitForFunction(fn, { timeout: 15000, polling: 50 }, ...args);
  }

  waitText(sel, text) {
    return this.waitFn((s, t) => document.querySelector(s)?.textContent.trim() === t, sel, text);
  }

  text(sel) {
    return this.page.$eval(sel, (el) => el.textContent.trim()).catch(() => null);
  }

  exists(sel) {
    return this.page.$(sel).then(Boolean);
  }

  eval(fn, ...args) {
    return this.page.evaluate(fn, ...args);
  }
}

// Ghi lại một ca: lệnh đã chạy, các phép kiểm (cần thấy / thấy), ảnh chụp, tệp bằng chứng.
// Mọi thứ của ca X nằm trong evidence/X/.
export class Run {
  constructor(def, browser) {
    this.def = def;
    this.browser = browser;
    this.dir = path.join(EVIDENCE, def.id);
    fs.rmSync(this.dir, { recursive: true, force: true });
    fs.mkdirSync(this.dir, { recursive: true });
    this.steps = [];
    this.checks = [];
    this.shots = [];
    this.files = [];
    this.data = {};
    this.contexts = [];
    this.tabs = [];
  }

  // Ghi một tệp bằng chứng: chuỗi giữ nguyên, object ghi thành JSON.
  attach(name, content) {
    const text = typeof content === 'string' ? content : `${JSON.stringify(content, null, 2)}\n`;
    fs.writeFileSync(path.join(this.dir, name), text);
    if (!this.files.includes(name)) this.files.push(name);
  }

  mf(...args) {
    const step = mf(...args);
    this.steps.push(step);
    return step;
  }

  note(text) {
    this.steps.push({ kind: 'note', text });
  }

  check(what, expected, observed, ok) {
    this.checks.push({ what, expected, observed: typeof observed === 'string' ? observed : JSON.stringify(observed), ok: Boolean(ok) });
    return Boolean(ok);
  }

  call(method, p, body) {
    return call(method, p, body);
  }

  async context() {
    const ctx = await this.browser.createBrowserContext(); // hồ sơ sạch: không cookie, không cache
    this.contexts.push(ctx);
    return ctx;
  }

  async tab(ctx) {
    const t = new Tab(await (ctx ?? (await this.context())).newPage());
    this.tabs.push(t);
    return t;
  }

  async shot(tab, name) {
    const file = `${name}.png`;
    await tab.page.screenshot({ path: path.join(this.dir, file), fullPage: true });
    this.shots.push(file);
  }

  async close() {
    for (const c of this.contexts) await c.close().catch(() => {});
  }
}
