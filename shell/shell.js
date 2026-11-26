// Shell — đội platform. Sở hữu: URL và bảng route, phiên đăng nhập, header và badge,
// design system (import map), và việc đọc manifest. Remote chỉ thấy shell qua ctx.
import * as ds from '@shop/ds';
import { createAuth } from './auth.js';
import { createBus } from './bus.js';
import { renderPanel } from './devpanel.js';
import { Loader } from './loader.js';

const readJson = (id) => JSON.parse(document.getElementById(id).textContent);
const platform = readJson('sl-platform');
const routes = readJson('sl-routes');
const events = readJson('sl-events');
const build = document.querySelector('meta[name="shell-build"]').content;

// Cửa sổ quan sát cho lab và test tự động: shell chỉ GHI vào đây, không đọc lại, và remote không
// dùng nó. Đây không phải store chung giữa các phần của trang (contract §5).
const lab = (window.__shoplite = {
  ready: false,
  renders: 0,
  shell: { version: platform.shell, build, majors: platform.supportedContractMajors },
  ds: ds.VERSION,
  manifest: null,
  route: null,
  slot: null,
  user: null,
  clientLog: [],
  events: [],
  lifecycle: [], // vết mount/unmount có mốc thời gian, để test kiểm R7
  listeners: () => shell.bus?.count('cart:changed') ?? 0,
});

const esc = (s) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

let renderSeq = 0;
let panelQueued = false;

const shell = {
  platform,
  manifest: null,
  route: null,
  bus: createBus({
    registry: events,
    log: (e) => {
      lab.events.push(e);
      if (lab.events.length > 200) lab.events.shift();
    },
  }),
  auth: null,

  async loadManifest() {
    const res = await fetch('/manifest.json', { cache: 'no-store' }); // R1
    if (!res.ok) throw new Error(`GET /manifest.json → HTTP ${res.status}`);
    shell.manifest = await res.json();
    lab.manifest = shell.manifest;
    queuePanel();
  },

  // ctx: những gì một remote được thấy từ shell (docs/CONTRACT.md §2, kiểu ở shell/contract.d.ts).
  // Loader đã kiểm major thuộc platform.supportedContractMajors trước import() (R2).
  contextFor(remote, version, major, route, signal) {
    const owner = `${remote}@${version}`;
    const ctx = {
      contract: platform.contracts.find((c) => Number(c.split('.')[0]) === major),
      remote,
      version,
      route: Object.freeze({ path: route.path, query: route.query, href: route.href }),
      user: shell.auth.user,
      events: Object.freeze({
        on: (name, fn) => shell.bus.on(name, fn, owner),
        emit: (name) => shell.bus.emit(name, owner),
      }),
      apiBase: '/api',
      signal,
    };
    // Major 1: ctx.navigate(path). Major 2 đổi tên thành ctx.router.push(path) — đổi tên là thay đổi
    // không tương thích, nên phải tăng major; shell 2.5.0 cấp cả hai, shell 2.6.0 chỉ cấp major 2.
    if (major === 1) ctx.navigate = (to) => shell.navigate(to);
    if (major === 2) ctx.router = Object.freeze({ push: (to) => shell.navigate(to), replace: (to) => shell.navigate(to, { replace: true }) });
    return Object.freeze(ctx);
  },

  trace(entry) {
    lab.lifecycle.push({ t: Math.round(performance.now()), ...entry });
    if (lab.lifecycle.length > 200) lab.lifecycle.shift();
  },

  // Chỉ shell đổi URL (contract §3).
  navigate(to, { replace = false } = {}) {
    const url = new URL(to, location.href);
    if (url.origin !== location.origin) throw new Error('navigate() chỉ nhận đường dẫn trong ShopLite');
    if (url.pathname + url.search !== location.pathname + location.search) {
      history[replace ? 'replaceState' : 'pushState'](null, '', url.pathname + url.search);
    }
    return render();
  },

  setSlot(state) {
    lab.slot = state ? { ...state } : null;
    queuePanel();
  },

  clientLog(entry) {
    const e = { at: new Date().toISOString(), shell: build, manifestRev: shell.manifest?.revision ?? null, ...entry };
    lab.clientLog.push(e);
    console.warn(`[shell] ${e.code} ${e.remote ?? ''}@${e.version ?? '?'} ${e.attemptId ?? ''} — ${e.message}`);
    fetch('/__log/client', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(e), keepalive: true }).catch(() => {});
    queuePanel();
  },
};

const loader = new Loader({ el: document.getElementById('sh-outlet'), shell });

function resolve(pathname) {
  for (const [path, r] of Object.entries(routes)) {
    if (pathname === path || (r.prefix && pathname.startsWith(`${path}/`))) return { path, ...r };
  }
  return { path: null, owner: 'platform', title: 'Không tìm thấy' };
}

const HOME = `<section class="sh-home">
  <h1>ShopLite</h1>
  <p>Trang chủ của shell. Danh mục do đội catalog phát hành, giỏ hàng do đội cart phát hành; mỗi đội deploy riêng.</p>
  <p><a class="sh-link" href="/products" data-nav>Xem sản phẩm →</a></p>
</section>`;
const NOT_FOUND = `<section class="sh-home"><h1>Không có trang này</h1><p><a class="sh-link" href="/products" data-nav>← Về trang sản phẩm</a></p></section>`;

async function render() {
  const seq = ++renderSeq;
  lab.ready = false;
  const url = new URL(location.href);
  const r = resolve(url.pathname);
  shell.route = Object.freeze({
    path: url.pathname,
    query: Object.freeze(Object.fromEntries(url.searchParams)),
    href: url.pathname + url.search,
    owner: r.owner,
  });
  lab.route = shell.route;
  document.title = `${r.title} · ShopLite`;
  for (const a of document.querySelectorAll('.sh-nav a')) a.toggleAttribute('aria-current', url.pathname.startsWith(a.getAttribute('href')));

  if (r.owner === 'platform') await loader.showShellView(r.path === '/' ? HOME : NOT_FOUND);
  else await loader.show(r.owner, shell.route);

  if (seq === renderSeq) {
    lab.renders++;
    lab.ready = true;
    queuePanel();
  }
}

// Badge thuộc header của shell. Shell không giữ bản sao giỏ: mỗi lần "giỏ đã đổi" thì hỏi lại Cart API.
async function refreshBadge() {
  const badge = document.querySelector('[data-testid="badge"]');
  if (!shell.auth.user) {
    badge.textContent = '0';
    return;
  }
  const res = await fetch('/api/cart', { cache: 'no-store' });
  badge.textContent = res.ok ? String((await res.json()).count) : '?';
}

function renderAuth() {
  const box = document.getElementById('sh-auth');
  const user = shell.auth.user;
  lab.user = user;
  box.innerHTML = user
    ? `<span class="sh-user" data-testid="user">${esc(user.name)}</span><ds-button variant="ghost" size="sm" data-auth="logout" data-testid="logout">Đăng xuất</ds-button>`
    : `<ds-button size="sm" data-auth="u1" data-testid="login-u1">Đăng nhập u1</ds-button><ds-button size="sm" variant="ghost" data-auth="u2" data-testid="login-u2">Đăng nhập u2</ds-button>`;
}

function queuePanel() {
  if (panelQueued) return;
  panelQueued = true;
  queueMicrotask(() => {
    panelQueued = false;
    renderPanel(document.getElementById('sh-panel'), lab);
  });
}

async function boot() {
  window.addEventListener('popstate', () => render());
  document.addEventListener('click', (e) => {
    const a = e.target.closest?.('a[data-nav]');
    if (!a || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    shell.navigate(a.getAttribute('href'));
  });
  document.getElementById('sh-auth').addEventListener('click', async (e) => {
    const action = e.target.closest?.('[data-auth]')?.dataset.auth;
    if (action === 'logout') await shell.auth.logout();
    else if (action) await shell.auth.login(action);
  });

  // Đổi người dùng: gắn lại phần đang hiển thị và dọn thông báo tạm (toast "Đã thêm T-06…"),
  // để không còn dữ liệu của người trước trên trang (ca F7).
  shell.auth = createAuth({
    onChange: async () => {
      document.querySelector('.ds-toasts')?.remove();
      renderAuth();
      await Promise.all([refreshBadge(), render()]);
    },
  });
  shell.bus.on('cart:changed', () => refreshBadge(), `shell@${platform.shell}`);

  await Promise.all([shell.loadManifest().catch((err) => console.error('[shell] manifest', err)), shell.auth.init()]);
  renderAuth();
  await Promise.all([refreshBadge(), render()]);
}

boot();
