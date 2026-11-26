// Loader (đội platform): phần mã của shell tải và gắn remote vào vùng của nó.
// Ba quy tắc: (1) chờ có giới hạn, (2) lỗi dừng trong vùng của remote, (3) bỏ kết quả về muộn.
// Mã R1–R9 khớp đề thực hành; xem docs/CONTRACT.md §6.
import { satisfies } from './semver.js';

const LABELS = { catalog: 'Danh mục sản phẩm', cart: 'Giỏ hàng' };
const MESSAGES = {
  TIMEOUT: 'Phần này phản hồi quá lâu.',
  LOAD_FAILED: 'Không tải được mã của phần này.',
  INVALID_MODULE: 'Mã tải về không đúng contract.',
  MOUNT_ERROR: 'Phần này gặp lỗi khi hiển thị.',
  INCOMPATIBLE: 'Phiên bản của phần này không tương thích với trang.',
};
const DEADLINE = Symbol('deadline');
let seq = 0;

class LoaderError extends Error {
  constructor(code, message, cause) {
    super(message);
    this.code = code;
    this.cause = cause;
  }
}

const esc = (s) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

// R3: một hạn chót chung cho cả import() và mount(). Quá hạn chỉ là shell NGỪNG CHỜ:
// trình duyệt không hủy được lần tải đang chạy, nên kết quả vẫn có thể về sau (xem late()).
function beforeDeadline(promise, deadlineAt) {
  let timer;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => reject(DEADLINE), Math.max(0, deadlineAt - performance.now()));
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}

function remoteHost(remote, version) {
  const host = document.createElement('div');
  host.dataset.remote = remote; // CSS của remote chỉ được áp trong [data-remote="<tên>"] (cổng G6)
  if (version) host.dataset.version = version;
  return host;
}

export class Loader {
  constructor({ el, shell }) {
    this.el = el;
    this.shell = shell;
    this.attempt = null; // lượt hiện hành; lượt nào khác nó là lượt cũ
    this.mounted = null; // { remote, version, handle, host, abort }
    el.addEventListener('click', (e) => {
      if (e.target.closest?.('[data-loader-retry]')) {
        e.preventDefault();
        this.retry();
      }
    });
  }

  // R4: mỗi lần shell đổi route là một lượt mới, có mã lượt riêng gắn với route đó.
  newAttempt(remote, route) {
    const attempt = { id: `L${++seq}`, remote, route: route.href, state: null };
    this.attempt = attempt;
    return attempt;
  }

  async showShellView(html) {
    this.newAttempt('platform', this.shell.route); // mọi lượt tải đang dở trở thành lượt cũ
    await this.unmount();
    this.el.innerHTML = html;
    this.shell.setSlot(null);
  }

  async show(remote, route, { retry = false } = {}) {
    const attempt = this.newAttempt(remote, route);
    const isCurrent = () => this.attempt === attempt;

    await this.unmount(); // R7: gỡ xong remote cũ rồi mới gắn remote mới
    if (!isCurrent()) return;

    if (retry) {
      // R1: đọc lại manifest (cache: "no-store") khi bấm thử lại — có thể đã rollback
      await this.shell.loadManifest().catch(() => {});
      if (!isCurrent()) return;
    }

    const { platform } = this.shell;
    const entry = this.shell.manifest?.remotes?.[remote] ?? null;
    const state = (attempt.state = {
      attemptId: attempt.id,
      remote,
      version: entry?.version ?? null,
      route: route.href,
      status: 'loading',
      code: null,
      message: null,
      ms: null,
      retry,
    });
    const t0 = performance.now();
    const deadlineAt = t0 + platform.timeouts.loadMs;
    const abort = new AbortController();
    let host = remoteHost(remote, entry?.version);
    host.innerHTML = `<p class="sh-loading">Đang tải ${esc(LABELS[remote] ?? remote)}…</p>`;
    this.el.replaceChildren(host);
    this.shell.setSlot(state);

    let stage = 'check';
    try {
      if (!entry) throw new LoaderError('LOAD_FAILED', `manifest không có remote "${remote}"`);

      // R2: kiểm contractMajor trong manifest TRƯỚC import(). Sai thì không tải mã.
      if (!platform.supportedContractMajors.includes(entry.contractMajor)) {
        throw new LoaderError(
          'INCOMPATIBLE',
          `${remote} ${entry.version} cần contract major ${entry.contractMajor}; shell ${platform.shell} hỗ trợ major ${platform.supportedContractMajors.join(', ')}`,
        );
      }
      for (const [pkg, range] of Object.entries(entry.requires ?? {})) {
        const provided = platform.shared[pkg]?.version;
        if (!provided || !satisfies(provided, range)) {
          throw new LoaderError('INCOMPATIBLE', `${pkg}: ${remote} ${entry.version} cần ${range}, shell cung cấp ${provided ?? 'không có'}`);
        }
      }

      stage = 'import';
      const importing = import(entry.entry);
      let mod;
      try {
        mod = await beforeDeadline(importing, deadlineAt);
      } catch (err) {
        if (err === DEADLINE) {
          this.watchLate(attempt, importing, 'import');
          throw new LoaderError('TIMEOUT', `quá ${platform.timeouts.loadMs} ms khi tải ${remote} ${entry.version}`);
        }
        throw new LoaderError('LOAD_FAILED', err?.message ?? String(err), err); // R5
      }
      if (!isCurrent()) return this.late(attempt, 'import'); // R4: người dùng đã rời route này

      // R5: module phải đúng hình dạng contract.
      const major = Number(String(mod.contract ?? '').split('.')[0]);
      if (typeof mod.mount !== 'function' || major !== entry.contractMajor) {
        throw new LoaderError('INVALID_MODULE', `module ${remote} ${entry.version} sai hình dạng (contract=${mod.contract}, mount: ${typeof mod.mount})`);
      }

      // R6: mount trong try/catch; lỗi thì bỏ toàn bộ phần DOM remote đã vẽ dở.
      stage = 'mount';
      host.replaceChildren();
      const ctx = this.shell.contextFor(remote, entry.version, entry.contractMajor, route, abort.signal);
      this.shell.trace({ remote, version: entry.version, phase: 'mount:start', attemptId: attempt.id });
      const mounting = Promise.resolve().then(() => mod.mount(host, ctx));
      let handle;
      try {
        handle = await beforeDeadline(mounting, deadlineAt);
      } catch (err) {
        if (err === DEADLINE) {
          this.watchLate(attempt, mounting, 'mount');
          throw new LoaderError('TIMEOUT', `mount ${remote} ${entry.version} quá ${platform.timeouts.loadMs} ms`);
        }
        throw new LoaderError('MOUNT_ERROR', err?.message ?? String(err), err);
      }
      if (!handle || typeof handle.unmount !== 'function') {
        throw new LoaderError('INVALID_MODULE', `mount() của ${remote} ${entry.version} phải trả về { unmount }`);
      }
      if (!isCurrent()) {
        await this.safeUnmount(remote, entry.version, handle);
        return this.late(attempt, 'mount');
      }
      this.mounted = { remote, version: entry.version, handle, host, abort };
      this.shell.trace({ remote, version: entry.version, phase: 'mount:end', attemptId: attempt.id });
      state.status = 'mounted';
    } catch (err) {
      abort.abort();
      if (!isCurrent()) return undefined; // lỗi của lượt cũ: không đụng vào trang hiện tại
      state.status = 'fallback';
      state.code = err instanceof LoaderError ? err.code : stage === 'mount' ? 'MOUNT_ERROR' : 'LOAD_FAILED';
      state.message = err?.message ?? String(err);
      state.ms = Math.round(performance.now() - t0);
      // R6 + R8: thay phần tử gốc bằng phần tử mới chỉ chứa fallback (mã lỗi + nút thử lại).
      // Phần tử cũ bị tách khỏi trang, nên remote có ghi muộn vào đó cũng không hiện ra.
      const fresh = remoteHost(remote, entry?.version);
      fresh.innerHTML = this.fallbackHtml(state);
      host.replaceWith(fresh);
      host = fresh;
      if (err?.cause) console.error(`[shell] ${state.code} ${remote}@${state.version}: ${err.cause.name}: ${err.cause.message}`, err.cause);
      // R9: gửi lỗi về /__log/client
      this.shell.clientLog({ type: 'remote-error', code: state.code, remote, version: state.version, attemptId: attempt.id, route: route.href, stage, message: state.message });
    } finally {
      if (isCurrent()) {
        state.ms ??= Math.round(performance.now() - t0);
        this.shell.setSlot(state);
      }
    }
    return undefined;
  }

  // R4 / quy tắc 3: kết quả về sau khi shell đã ngừng chờ hoặc người dùng đã rời trang.
  watchLate(attempt, promise, stage) {
    promise.then(
      async (value) => {
        if (stage === 'mount' && value?.unmount) await this.safeUnmount(attempt.remote, attempt.state?.version, value);
        this.late(attempt, stage);
      },
      () => {},
    );
  }

  late(attempt, stage) {
    this.shell.clientLog({
      type: 'remote-late',
      code: 'LATE_IGNORED',
      remote: attempt.remote,
      version: attempt.state?.version ?? null,
      attemptId: attempt.id,
      route: attempt.route,
      currentRoute: this.shell.route?.href ?? null,
      stage,
      message: `kết quả ${stage} của lượt ${attempt.id} về muộn, không gắn vào trang`,
    });
  }

  async unmount() {
    const m = this.mounted;
    this.mounted = null;
    if (!m) return;
    this.shell.trace({ remote: m.remote, version: m.version, phase: 'unmount:start' });
    await this.safeUnmount(m.remote, m.version, m.handle); // unmount có thể là async: chờ xong hẳn (R7)
    this.shell.trace({ remote: m.remote, version: m.version, phase: 'unmount:end' });
    m.abort.abort();
    m.host.remove();
  }

  async safeUnmount(remote, version, handle) {
    try {
      await handle.unmount();
    } catch (err) {
      console.error(`[shell] unmount ${remote}@${version} lỗi`, err);
      this.shell.clientLog({ type: 'remote-error', code: 'UNMOUNT_ERROR', remote, version, message: err?.message ?? String(err) });
    }
  }

  retry() {
    const route = this.shell.route;
    const remote = this.attempt?.remote;
    if (!route || !remote || remote === 'platform') return undefined;
    return this.show(remote, route, { retry: true });
  }

  fallbackHtml(s) {
    return `<div class="sh-fallback" role="alert" data-testid="fallback" data-code="${esc(s.code)}">
      <h2>Chưa hiển thị được “${esc(LABELS[s.remote] ?? s.remote)}”</h2>
      <p>${esc(MESSAGES[s.code] ?? 'Phần này đang gặp lỗi.')} Header, đăng nhập và các phần khác của trang vẫn dùng được.</p>
      <p class="sh-meta">Mã <code data-testid="fallback-code">${esc(s.code)}</code> · mã lượt <code data-testid="fallback-attempt">${esc(s.attemptId)}</code> · ${esc(s.remote)}@${esc(s.version ?? '?')}</p>
      <ds-button data-loader-retry data-testid="retry">Thử lại</ds-button>
    </div>`;
  }
}
