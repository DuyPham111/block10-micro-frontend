# H0 — Luồng bình thường

Kết quả: **ĐẠT** · 5/5 phép kiểm · 1369 ms · 2026-11-26T15:35:13.395Z
Môi trường: Node v22.16.0 · Windows_NT 10.0.26300 · Edg/158.0.4370.45

| | Kiểm | Cần thấy | Thấy |
|---|---|---|---|
| ✓ | Đăng nhập u1, mở /products?category=tea&page=2 | catalog 1.4.0 đang chạy, “Trà · trang 2/2” | catalog@1.4.0: mounted, user u1, “Trà · trang 2/2” |
| ✓ | Thêm T-01 rồi sang /cart | badge 1; giỏ có T-01 | URL /cart, badge 1, giỏ [T-01], cart@1.3.0: mounted |
| ✓ | Back: URL và bộ lọc giữ nguyên | URL /products?category=tea&page=2, catalog hiện “Trà · trang 2/2” có T-01 | URL /products?category=tea&page=2, “Trà · trang 2/2”, thẻ T-01: có |
| ✓ | Không lỗi console | 0 lỗi | 0 lỗi |
| ✓ | Mỗi entry một request (request log) | catalog 1, cart 1, @shop/ds 1 — kể cả sau khi Back gắn lại catalog | {"catalog":1,"cart":1,"ds":1} |

## Tệp bằng chứng trong thư mục này

- [request-log.json](request-log.json)
- [commands.txt](commands.txt)
- [console.txt](console.txt)
- [cart.png](cart.png) (ảnh minh họa, không thay cho assertion)
- [back.png](back.png) (ảnh minh họa, không thay cho assertion)
- [result.json](result.json): toàn bộ phép kiểm, lệnh và dữ liệu

