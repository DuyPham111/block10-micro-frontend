# F3 — catalog 1.5.0 phát sinh lỗi trong mount

Kết quả: **ĐẠT** · 5/5 phép kiểm · 711 ms · 2026-11-26T15:35:25.992Z
Môi trường: Node v22.16.0 · Windows_NT 10.0.26300 · Edg/158.0.4370.45

| | Kiểm | Cần thấy | Thấy |
|---|---|---|---|
| ✓ | Cổng không thấy lỗi lúc chạy: catalog 1.5.0 qua G1–G6 | exit 0 | exit 0: ✓ deploy catalog 1.4.0 → 1.5.0 · manifest rev 2 |
| ✓ | Fallback MOUNT_ERROR | fallback MOUNT_ERROR, lý do từ mount() | catalog@1.5.0: fallback / MOUNT_ERROR — Cannot read properties of undefined (reading 'pageSize') |
| ✓ | Phần tử gốc của catalog chỉ chứa fallback | 1 phần tử con là fallback; không còn phần DOM vẽ dở | 1 phần tử con (fallback); phần vẽ dở: không |
| ✓ | /__log/client | 1 bản ghi MOUNT_ERROR | MOUNT_ERROR catalog@1.5.0: Cannot read properties of undefined (reading 'pageSize') |
| ✓ | Phần còn lại dùng được | header hiện u1; sang /cart được | user u1, cart@1.3.0: mounted |

## Tệp bằng chứng trong thư mục này

- [root-innerHTML.html](root-innerHTML.html)
- [client-log.json](client-log.json)
- [commands.txt](commands.txt)
- [console.txt](console.txt)
- [mount-error.png](mount-error.png) (ảnh minh họa, không thay cho assertion)
- [result.json](result.json): toàn bộ phép kiểm, lệnh và dữ liệu

