# F7 — Listener không được hủy, back và forward, đăng xuất

Kết quả: **ĐẠT** · 6/6 phép kiểm · 4111 ms · 2026-11-26T15:35:34.400Z
Môi trường: Node v22.16.0 · Windows_NT 10.0.26300 · Edg/158.0.4370.45

| | Kiểm | Cần thấy | Thấy |
|---|---|---|---|
| ✓ | Cổng không thấy listener bị rò: cart 1.5.0 qua G1–G6 | exit 0 | exit 0: ✓ deploy cart 1.3.0 → 1.5.0 · manifest rev 2 |
| ✓ | Bản 1.5.0: 5 vòng /products ↔ /cart rồi thêm một sản phẩm | ghi lại handlerCalls tăng lớn hơn 1 | 5 lần mount cart, 6 listener cart:changed (kể cả của shell), handlerCalls tăng 5 |
| ✓ | Bản 1.5.1: handlerCalls tăng đúng 1 | deploy exit 0; tăng đúng 1 | deploy exit 0; 5 lần mount, 2 listener, handlerCalls tăng 1 |
| ✓ | Back, forward đúng URL và nội dung | back → /products (catalog), back → /cart (cart), forward → /products, forward → /cart | back: /products catalog \| back: /cart cart \| forward: /products catalog \| forward: /cart cart |
| ✓ | Đăng xuất ở /cart: không còn sản phẩm của u1 trong DOM | 0 dòng giỏ; không còn T-06 trong trang | 0 dòng giỏ; còn: []; badge 0 |
| ✓ | u2 nhìn thấy giỏ của u2 | Giỏ của u2: C-02; không có T-06 | Giỏ của u2: [C-02] |

## Tệp bằng chứng trong thư mục này

- [handler-calls.json](handler-calls.json)
- [back-forward.json](back-forward.json)
- [dom-after-logout.txt](dom-after-logout.txt)
- [commands.txt](commands.txt)
- [console.txt](console.txt)
- [u2.png](u2.png) (ảnh minh họa, không thay cho assertion)
- [result.json](result.json): toàn bộ phép kiểm, lệnh và dữ liệu

