// Phiên đăng nhập do shell giữ (contract §4). Phiên là cookie HttpOnly do server đặt:
// JavaScript của shell hay remote đều không đọc được. Remote chỉ nhận thông tin người dùng
// (ctx.user) do shell cấp; Cart API vẫn tự kiểm tra phiên ở phía server.

export function createAuth({ onChange }) {
  let user = null;

  async function post(path, body) {
    const res = await fetch(`/api/auth/${path}`, {
      method: 'POST',
      headers: body ? { 'content-type': 'application/json' } : {},
      body: body ? JSON.stringify(body) : undefined,
    });
    if (!res.ok) throw new Error(`auth/${path} → HTTP ${res.status}`);
    return res.json();
  }

  return {
    get user() {
      return user ? { ...user } : null;
    },
    async init() {
      const res = await fetch('/api/auth/me', { cache: 'no-store' });
      user = res.status === 200 ? (await res.json()).user : null; // 204: chưa đăng nhập
    },
    async login(id) {
      user = (await post('login', { user: id })).user;
      await onChange();
    },
    async logout() {
      await post('logout');
      user = null;
      await onChange();
    },
  };
}
