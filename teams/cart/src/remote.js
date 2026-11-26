// Đội cart — remote "cart": trang /cart. Dữ liệu giỏ nằm ở Cart API của đội cart.
// Contract 1.0: export contract + mount(el, ctx) → { unmount }. Khi unmount, remote phải dọn
// mọi thứ nó đã tạo: listener thông báo, listener DOM, <style>.
import { formatVnd } from '@shop/ds';

const BUILD = /*__BUILD__*/{};
const CSS = /*__CSS__*/'';
export const contract = BUILD.contract;

// Bộ đếm để test ca F7 đọc: mỗi lần handler "giỏ đã đổi" của cart chạy thì tăng 1.
window.__cartDebug ??= { handlerCalls: 0, mounts: 0 };

const esc = (s) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

export async function mount(el, ctx) {
  /*#if contractV2*/
  // 2.0.0: contract major 2 đổi tên navigate → router.push. Shell 2.3.0 chỉ có ctx.navigate.
  const go = (to) => ctx.router.push(to);
  /*#endif*/
  /*#if !contractV2*/
  const go = (to) => ctx.navigate(to);
  /*#endif*/

  const style = document.createElement('style');
  style.dataset.remoteStyle = 'cart';
  style.textContent = CSS;
  document.head.append(style);

  const root = document.createElement('section');
  root.className = 'crt-root';
  root.dataset.testid = 'cart-page';
  el.append(root);
  window.__cartDebug.mounts++;

  const load = async () => {
    if (!ctx.user) {
      root.innerHTML = page('<p class="crt-empty" data-testid="cart-login">Đăng nhập (góc trên bên phải) để xem giỏ hàng.</p>');
      return;
    }
    const res = await fetch(`${ctx.apiBase}/cart`, { cache: 'no-store' });
    if (!res.ok) throw new Error(`GET /cart → HTTP ${res.status}`);
    root.innerHTML = page(body(await res.json()));
  };

  // "Giỏ hàng đã đổi" không kèm dữ liệu: nghe được thì hỏi lại Cart API.
  const onChanged = () => {
    window.__cartDebug.handlerCalls++;
    return load();
  };
  const off = ctx.events.on('cart:changed', onChanged);

  const onClick = async (e) => {
    const link = e.target.closest('a[data-to]');
    if (link) {
      e.preventDefault();
      go(link.dataset.to);
      return;
    }
    const inc = e.target.closest('[data-inc]');
    const del = e.target.closest('[data-del]');
    if (!inc && !del) return;
    const res = inc
      ? await fetch(`${ctx.apiBase}/cart/items`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ sku: inc.dataset.inc, qty: 1 }) })
      : await fetch(`${ctx.apiBase}/cart/items/${encodeURIComponent(del.dataset.del)}`, { method: 'DELETE' });
    if (res.ok) ctx.events.emit('cart:changed');
  };
  root.addEventListener('click', onClick);

  await load();

  return {
    unmount() {
      /*#if !leakListener*/
      off(); // hủy đăng ký listener thông báo — thiếu dòng này là bug của 1.5.0 (ca F7)
      /*#endif*/
      root.removeEventListener('click', onClick);
      root.remove();
      style.remove();
    },
  };
}

function page(inner) {
  return `<div class="crt-head"><h2 class="crt-title">Giỏ hàng</h2><span class="crt-sub">đội cart</span></div>${inner}`;
}

function body(cart) {
  if (!cart.items.length) {
    return `<p class="crt-empty" data-testid="cart-empty">Giỏ của ${esc(cart.user.name)} đang trống. <a class="crt-link" href="/products" data-to="/products">Xem sản phẩm →</a></p>`;
  }
  return `
    <p class="crt-owner" data-testid="cart-owner">Giỏ của ${esc(cart.user.name)}</p>
    <table class="crt-table">
      <thead><tr><th>Mã</th><th>Sản phẩm</th><th class="crt-num">SL</th><th class="crt-num">Thành tiền</th><th></th></tr></thead>
      <tbody>
        ${cart.items
          .map(
            (i) => `<tr data-testid="cart-row" data-sku="${esc(i.sku)}">
              <td>${esc(i.sku)}</td>
              <td><span aria-hidden="true">${i.emoji}</span> ${esc(i.name)}</td>
              <td class="crt-num" data-testid="qty-${esc(i.sku)}">${i.qty}</td>
              <td class="crt-num">${formatVnd(i.priceVnd * i.qty)}</td>
              <td class="crt-actions">
                <ds-button size="sm" variant="ghost" data-inc="${esc(i.sku)}" data-testid="inc-${esc(i.sku)}">+1</ds-button>
                <ds-button size="sm" variant="ghost" data-del="${esc(i.sku)}" data-testid="del-${esc(i.sku)}">Xoá</ds-button>
              </td>
            </tr>`,
          )
          .join('')}
      </tbody>
    </table>
    <div class="crt-total"><span>Tạm tính</span><b data-testid="cart-total">${formatVnd(cart.totalVnd)}</b></div>
    /*#if showVersion*/
    <p class="crt-foot">cart ${BUILD.version}</p>
    /*#endif*/`;
}
