# F1 — Entry của catalog trả 404

Kết quả: **ĐẠT** · 6/6 phép kiểm · 1071 ms · 2026-11-26T15:35:14.474Z
Môi trường: Node v22.16.0 · Windows_NT 10.0.26300 · Edg/158.0.4370.45

| | Kiểm | Cần thấy | Thấy |
|---|---|---|---|
| ✓ | Fallback LOAD_FAILED trong 3000 ms cộng sai số | fallback LOAD_FAILED, ≤ 3500 ms | catalog@1.4.0: fallback / LOAD_FAILED, 11 ms |
| ✓ | Một bản ghi /__log/client | 1 bản ghi LOAD_FAILED, cùng mã lượt với fallback | LOAD_FAILED L3 |
| ✓ | Header, badge, /cart dùng được trong lúc catalog lỗi | header hiện u1 và badge; /cart: cart 1.3.0 đang chạy | user u1, badge 0; tab /cart: cart@1.3.0: mounted |
| ✓ | Tắt fault, bấm Thử lại: catalog hiển thị | catalog 1.4.0 đang chạy, mã lượt mới | catalog@1.4.0: mounted, mã lượt L4 |
| ✓ | Trình duyệt có gửi request mới khi thử lại không | ghi lại từ request log (cùng URL, không thêm query) | 2 request tới cùng URL: 404 → 200 ⇒ CÓ gửi request mới |
| ✓ | R1: bấm Thử lại thì đọc lại manifest (no-store) | /manifest.json tăng thêm 1 request | 2 → 3 |

## Tệp bằng chứng trong thư mục này

- [client-log.json](client-log.json)
- [request-log-retry.json](request-log-retry.json)
- [commands.txt](commands.txt)
- [console.txt](console.txt)
- [fallback.png](fallback.png) (ảnh minh họa, không thay cho assertion)
- [result.json](result.json): toàn bộ phép kiểm, lệnh và dữ liệu

