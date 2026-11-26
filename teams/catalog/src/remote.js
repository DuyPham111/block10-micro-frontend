// Đội catalog — remote "catalog": danh sách sản phẩm có bộ lọc theo loại và phân trang.
// Contract 1.0 (docs/CONTRACT.md): export contract + mount(el, ctx) → { unmount }.
// Các khối /*#if cờ*/ … /*#endif*/ được build giữ hoặc bỏ theo releases.json.
import { formatVnd, toast } from '@shop/ds';

const BUILD = /*__BUILD__*/{};
const CSS = /*__CSS__*/'';
export const contract = BUILD.contract;

const esc = (s) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

/*#if !noMount*/
export async function mount(el, ctx) {
/*#endif*/
/*#if noMount*/
// 1.4.0-r5 (chỉ để test R5): đổi tên mount → start; module tải được nhưng sai hình dạng contract.
export async function start(el, ctx) {
/*#endif*/
  /*#if contractV2*/
  // 2.0.0: contract major 2 — đổi trang bằng ctx.router.push (major 1 là ctx.navigate).
  const go = (to) => ctx.router.push(to);
  /*#endif*/
  /*#if !contractV2*/
  const go = (to) => ctx.navigate(to);
  /*#endif*/

  // CSS của remote nằm trong <style> riêng; remote gắn khi mount và phải tự gỡ khi unmount.
  const style = document.createElement('style');
  style.dataset.remoteStyle = 'catalog';
  style.textContent = CSS;
  document.head.append(style);

  const root = document.createElement('section');
  root.className = 'ct-root';
  el.append(root);

  /*#if throwInMount*/
  // 1.5.0: vẽ trước phần đầu trang, rồi đọc ctx.config — contract 1.0 không có trường này → lỗi giữa mount.
  root.innerHTML = `<h2 class="ct-title">Sản phẩm</h2><p class="ct-sub" data-testid="ct-partial">Đang dựng bộ lọc…</p>`;
  const pageSize = ctx.config.pageSize;
  /*#endif*/

  const query = ctx.route.query;
  const category = query.category ?? 'all';
  const page = Number(query.page ?? 1) || 1;

  const onClick = async (e) => {
    const link = e.target.closest('a[data-to]');
    if (link) {
      e.preventDefault();
      go(link.dataset.to); // chỉ shell đổi URL; bộ lọc nằm trong URL nên Back giữ được
      return;
    }
    const add = e.target.closest('[data-add]');
    if (add) await addToCart(ctx, root, add.dataset.add);
  };
  root.addEventListener('click', onClick);

  const params = new URLSearchParams({ category, page: String(page) });
  const res = await fetch(`${ctx.apiBase}/catalog/products?${params}`, { signal: ctx.signal });
  if (!res.ok) throw new Error(`GET /catalog/products → HTTP ${res.status}`);
  root.innerHTML = html(await res.json());

  return {
    /*#if slowUnmount*/
    // 1.4.0-r7 (chỉ để test R7): unmount bất đồng bộ, mất 600 ms (ví dụ chờ lưu nháp bộ lọc).
    async unmount() {
      await new Promise((resolve) => setTimeout(resolve, 600));
    /*#endif*/
    /*#if !slowUnmount*/
    unmount() {
    /*#endif*/
      root.removeEventListener('click', onClick);
      root.remove();
      /*#if !keepStyleOnUnmount*/
      style.remove();
      /*#endif*/
    },
  };
}

// Dữ liệu giỏ thuộc Cart API của đội cart. Catalog gọi API rồi chỉ báo "giỏ đã đổi".
async function addToCart(ctx, root, sku) {
  const note = root.querySelector('[data-testid="ct-note"]');
  if (!ctx.user) {
    note.textContent = 'Đăng nhập (góc trên bên phải) để thêm vào giỏ.';
    note.hidden = false;
    return;
  }
  const res = await fetch(`${ctx.apiBase}/cart/items`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ sku, qty: 1 }),
  });
  if (!res.ok) {
    note.textContent = `Chưa thêm được vào giỏ (HTTP ${res.status}).`;
    note.hidden = false;
    return;
  }
  note.hidden = true;
  ctx.events.emit('cart:changed');
  toast(`Đã thêm ${sku} vào giỏ`);
}

function link(category, page) {
  return `/products?category=${encodeURIComponent(category)}&page=${page}`;
}

function html(d) {
  const tabs = d.categories
    .map(
      (c) => `<a class="ct-tab" href="${link(c.id, 1)}" data-to="${link(c.id, 1)}" data-testid="ct-cat-${c.id}"
        ${c.id === d.category ? 'aria-current="true"' : ''}>${esc(c.name)} <span class="ct-count">${c.count}</span></a>`,
    )
    .join('');
  const cards = d.items
    .map(
      (p) => `<li class="ct-card" data-testid="ct-card-${p.sku}">
        <span class="ct-thumb" aria-hidden="true">${p.emoji}</span>
        <span class="ct-sku">${esc(p.sku)}</span>
        <span class="ct-name">${esc(p.name)}</span>
        <span class="ct-price">${formatVnd(p.priceVnd)}</span>
        <ds-button size="sm" data-add="${esc(p.sku)}" data-testid="add-${esc(p.sku)}">Thêm vào giỏ</ds-button>
      </li>`,
    )
    .join('');
  const pages = Array.from({ length: d.pages }, (_, i) => i + 1)
    .map(
      (n) => `<a class="ct-page" href="${link(d.category, n)}" data-to="${link(d.category, n)}" data-testid="ct-page-${n}"
        ${n === d.page ? 'aria-current="page"' : ''}>${n}</a>`,
    )
    .join('');
  return `
    <div class="ct-head">
      <h2 class="ct-title">Sản phẩm</h2>
      <span class="ct-sub" data-testid="ct-state">${esc(d.categoryName)} · trang ${d.page}/${d.pages}</span>
    </div>
    <nav class="ct-tabs" aria-label="Loại sản phẩm">${tabs}</nav>
    /*#if promo*/
    <div class="ct-promo"><span>Tuần lễ trà: giảm 10% khi mua từ 2 hộp.</span><a class="btn" href="${link('tea', 1)}" data-to="${link('tea', 1)}" data-testid="ct-promo">Xem trà</a></div>
    /*#endif*/
    <p class="ct-note" data-testid="ct-note" hidden></p>
    <ul class="ct-grid">${cards}</ul>
    <nav class="ct-pages" aria-label="Phân trang">${pages}</nav>
    /*#if showVersion*/
    <p class="ct-foot" data-testid="ct-version">catalog ${BUILD.version}</p>
    /*#endif*/
  `;
}
