# Dữ liệu mẫu

Máy chủ thực hành đọc ba tệp này khi khởi động, và đọc lại mỗi lần gọi `POST /__reset`.
Mọi thay đổi lúc chạy (giỏ hàng, phiên đăng nhập) chỉ nằm trong bộ nhớ; reset là về đúng dữ liệu ở đây.

| Tệp | Nội dung | Dùng ở đâu |
|---|---|---|
| `products.json` | 3 loại (`tea`, `coffee`, `tools`), 11 sản phẩm, `pageSize` = 4 | `GET /api/catalog/products?category=&page=` của đội catalog |
| `users.json` | Hai người dùng demo `u1`, `u2` (không mật khẩu, chỉ để thử) | `POST /api/auth/login` của đội platform |
| `carts.json` | Giỏ ban đầu: u1 trống, u2 có `C-02` × 2 | Cart API của đội cart; ca F7 đăng nhập u2 để thấy giỏ của u2 |

Vì sao sắp xếp như vậy:

- Mỗi loại sắp **mới nhất trước** (T-06 → T-01), nên **T-01 nằm ở trang 2 của loại Trà**. Ca H0 mở
  đúng `/products?category=tea&page=2` rồi thêm T-01, như đề yêu cầu.
- u2 có sẵn giỏ riêng để ca F7 kiểm "đăng xuất u1 ở /cart, u2 nhìn thấy giỏ của u2".

Dữ liệu đo được khi chạy (request log, `/__log/client`, deploy-log, manifest trước và sau) không
nằm ở đây mà ở `evidence/`.
