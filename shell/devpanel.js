// Bảng shell ở chân trang: remote đang gắn, trạng thái, mã lượt, mã lỗi.
// Dùng khi demo và khi đọc ảnh chụp; test đọc window.__shoplite chứ không đọc bảng này.

const esc = (s) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

const STATUS = { loading: 'đang tải', mounted: 'đang chạy', fallback: 'fallback' };

export function renderPanel(el, lab) {
  if (!el) return;
  const s = lab.slot;
  const m = lab.manifest;
  const versions = m ? Object.entries(m.remotes).map(([k, v]) => `${k} ${v.version}`).join(' · ') : '—';
  el.innerHTML = `
    <div class="sh-panel-head">
      <b>Bảng shell</b>
      <span>shell ${esc(lab.shell.version)} · bản <code data-testid="shell-build">${esc(lab.shell.build)}</code></span>
      <span>@shop/ds ${esc(lab.ds)}</span>
      <span>manifest rev ${esc(m?.revision ?? '—')}: ${esc(versions)}</span>
      <span>listener cart:changed: ${lab.listeners()}</span>
      <span>${lab.clientLog.length} bản ghi /__log/client</span>
    </div>
    <table class="sh-panel-table">
      <thead><tr><th>Route</th><th>Remote</th><th>Trạng thái</th><th>Mã lượt</th><th class="sh-num">ms</th><th>Mã lỗi</th></tr></thead>
      <tbody><tr class="sh-st-${esc(s?.status ?? 'empty')}">
        <td>${esc(lab.route?.href ?? '')}</td>
        <td>${s ? `${esc(s.remote)}@${esc(s.version ?? '?')}` : 'shell'}</td>
        <td><span class="sh-pill">${esc(STATUS[s?.status] ?? 'trang của shell')}</span></td>
        <td><code>${esc(s?.attemptId ?? '')}</code></td>
        <td class="sh-num">${esc(s?.ms ?? '')}</td>
        <td>${esc(s?.code ?? '')}</td>
      </tr></tbody>
    </table>`;
}
