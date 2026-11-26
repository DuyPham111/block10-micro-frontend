/*! @shop/ds 3.2.0 | Design system của ShopLite (đội platform). Shell cung cấp qua import map; remote KHÔNG đóng gói bản riêng. */

export const VERSION = '3.2.0';

const money = new Intl.NumberFormat('vi-VN');
export function formatVnd(amount) {
  return `${money.format(amount)} ₫`;
}

const buttonCss = `
  :host { display: inline-block; }
  button {
    font: inherit; font-weight: 600; cursor: pointer;
    border: 1px solid transparent; border-radius: 8px; padding: 0.45rem 0.9rem;
    background: var(--ds-color-primary); color: var(--ds-color-on-primary);
  }
  button:hover { filter: brightness(1.08); }
  :host([variant="ghost"]) button { background: transparent; color: var(--ds-color-primary); border-color: var(--ds-color-line); }
  :host([size="sm"]) button { padding: 0.28rem 0.6rem; font-size: 0.85rem; }
  button:disabled { opacity: 0.5; cursor: not-allowed; filter: none; }
  button:focus-visible { outline: 2px solid var(--ds-color-accent); outline-offset: 2px; }
`;

class DsButton extends HTMLElement {
  static observedAttributes = ['disabled'];
  constructor() {
    super();
    this.attachShadow({ mode: 'open' }).innerHTML = `<style>${buttonCss}</style><button part="button" type="button"><slot></slot></button>`;
  }
  attributeChangedCallback() {
    this.shadowRoot.querySelector('button').disabled = this.hasAttribute('disabled');
  }
}

class DsBadge extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: 'open' }).innerHTML = `<style>
      span { display: inline-block; min-width: 1.5em; padding: 0 0.45em; border-radius: 999px;
             background: var(--ds-color-on-primary); color: var(--ds-color-primary);
             font-size: 0.8em; font-weight: 700; line-height: 1.6; text-align: center; font-variant-numeric: tabular-nums; }
    </style><span><slot></slot></span>`;
  }
}

export function toast(message, ms = 2200) {
  let box = document.querySelector('.ds-toasts');
  if (!box) {
    box = document.createElement('div');
    box.className = 'ds-toasts';
    box.setAttribute('role', 'status');
    document.body.append(box);
  }
  const item = document.createElement('div');
  item.className = 'ds-toast';
  item.textContent = message;
  box.append(item);
  setTimeout(() => item.remove(), ms);
}

// Tên thẻ tự định nghĩa dùng chung cho cả trang và chỉ define được MỘT lần.
// Không kiểm tra customElements.get() trước: bản thứ hai của file này ném NotSupportedError (ca F5).
customElements.define('ds-button', DsButton);
customElements.define('ds-badge', DsBadge);
