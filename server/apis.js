// API của các đội, gộp vào một tiến trình cho gọn lab. Thực tế mỗi đội có API riêng:
//   /api/auth/*     platform: phiên đăng nhập (cookie HttpOnly)
//   /api/catalog/*  catalog: danh sách sản phẩm
//   /api/cart/*     cart: Cart API — tự kiểm tra phiên, không tin remote nào
// Dữ liệu mẫu nằm ở data/ (xem data/README.md), đọc lại mỗi lần reset.
import crypto from 'node:crypto';
import path from 'node:path';
import { readJson } from '../lib/fsx.js';
import { PATHS } from '../lib/paths.js';

let CATEGORIES = [];
let PRODUCTS = []; // mỗi loại sắp "mới nhất trước", nên T-01 nằm ở trang 2 của loại Trà (ca H0)
let PAGE_SIZE = 4;
let USERS = {};
let SEED_CARTS = {}; // u2 có sẵn giỏ riêng (ca F7: đăng xuất u1, đăng nhập u2)

function loadData() {
  const catalog = readJson(path.join(PATHS.data, 'products.json'));
  CATEGORIES = catalog.categories;
  PRODUCTS = catalog.products;
  PAGE_SIZE = catalog.pageSize;
  USERS = Object.fromEntries(readJson(path.join(PATHS.data, 'users.json')).map((u) => [u.id, u]));
  SEED_CARTS = readJson(path.join(PATHS.data, 'carts.json'));
}
const bySku = (sku) => PRODUCTS.find((p) => p.sku === sku);

export function sendJson(res, status, body, headers = {}) {
  const data = Buffer.from(JSON.stringify(body));
  res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'content-length': data.length, 'cache-control': 'no-store', ...headers });
  res.end(data);
}

export function sendEmpty(res, status = 204, headers = {}) {
  res.writeHead(status, { 'cache-control': 'no-store', ...headers });
  res.end();
}

export async function readBody(req, limit = 64 * 1024) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > limit) throw Object.assign(new Error('body quá lớn'), { status: 413 });
    chunks.push(chunk);
  }
  if (!size) return {};
  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } catch {
    throw Object.assign(new Error('JSON không hợp lệ'), { status: 400 });
  }
}

function cookie(req, name) {
  for (const part of (req.headers.cookie ?? '').split(';')) {
    const [k, ...v] = part.trim().split('=');
    if (k === name) return decodeURIComponent(v.join('='));
  }
  return null;
}

export function createApis() {
  let sessions = new Map(); // sid → user id
  let carts = new Map(); // user id → Map<sku, qty>

  function reset() {
    loadData();
    sessions = new Map();
    carts = new Map(Object.entries(SEED_CARTS).map(([u, items]) => [u, new Map(Object.entries(items))]));
  }
  reset();

  const userOf = (req) => USERS[sessions.get(cookie(req, 'sid'))] ?? null;

  function cartView(user) {
    const items = [...(carts.get(user.id) ?? new Map())].map(([sku, qty]) => {
      const p = bySku(sku);
      return { sku, qty, name: p.name, emoji: p.emoji, priceVnd: p.priceVnd };
    });
    return {
      user,
      items,
      count: items.reduce((s, i) => s + i.qty, 0),
      totalVnd: items.reduce((s, i) => s + i.qty * i.priceVnd, 0),
    };
  }

  async function handle(req, res, p, url) {
    const m = req.method;

    // platform: phiên đăng nhập
    if (p === '/api/auth/me' && m === 'GET') {
      const user = userOf(req);
      return user ? sendJson(res, 200, { user }) : sendEmpty(res, 204); // 204: chưa đăng nhập, không phải lỗi
    }
    if (p === '/api/auth/login' && m === 'POST') {
      const user = USERS[(await readBody(req)).user];
      if (!user) return sendJson(res, 400, { error: 'unknown_user', allowed: Object.keys(USERS) });
      const sid = crypto.randomBytes(18).toString('base64url');
      sessions.set(sid, user.id);
      return sendJson(res, 200, { user }, { 'set-cookie': `sid=${sid}; HttpOnly; SameSite=Lax; Path=/` });
    }
    if (p === '/api/auth/logout' && m === 'POST') {
      sessions.delete(cookie(req, 'sid'));
      return sendJson(res, 200, { ok: true }, { 'set-cookie': 'sid=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0' });
    }

    // catalog
    if (p === '/api/catalog/products' && m === 'GET') {
      const category = CATEGORIES.some((c) => c.id === url.searchParams.get('category')) ? url.searchParams.get('category') : 'all';
      const list = category === 'all' ? PRODUCTS : PRODUCTS.filter((x) => x.category === category);
      const pages = Math.max(1, Math.ceil(list.length / PAGE_SIZE));
      const page = Math.min(pages, Math.max(1, Number(url.searchParams.get('page')) || 1));
      return sendJson(res, 200, {
        category,
        categoryName: category === 'all' ? 'Tất cả' : CATEGORIES.find((c) => c.id === category).name,
        page,
        pages,
        total: list.length,
        items: list.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE),
        categories: [{ id: 'all', name: 'Tất cả', count: PRODUCTS.length }, ...CATEGORIES.map((c) => ({ ...c, count: PRODUCTS.filter((x) => x.category === c.id).length }))],
      });
    }

    // cart: Cart API tự kiểm tra phiên (như Block 6), không tin thông tin remote gửi lên
    if (p.startsWith('/api/cart')) {
      const user = userOf(req);
      if (!user) return sendJson(res, 401, { error: 'unauthorized' });
      const lines = carts.get(user.id) ?? new Map();
      carts.set(user.id, lines);
      if (p === '/api/cart' && m === 'GET') return sendJson(res, 200, cartView(user));
      if (p === '/api/cart/items' && m === 'POST') {
        const body = await readBody(req);
        const qty = Number(body.qty ?? 1);
        if (!bySku(body.sku)) return sendJson(res, 400, { error: 'unknown_sku' });
        if (!Number.isInteger(qty) || qty < 1 || qty > 99) return sendJson(res, 400, { error: 'bad_qty' });
        lines.set(body.sku, (lines.get(body.sku) ?? 0) + qty);
        return sendJson(res, 200, cartView(user));
      }
      const del = /^\/api\/cart\/items\/([\w-]+)$/.exec(p);
      if (del && m === 'DELETE') {
        lines.delete(del[1]);
        return sendJson(res, 200, cartView(user));
      }
    }

    return sendJson(res, 404, { error: 'not_found', path: p });
  }

  return { handle, reset };
}
