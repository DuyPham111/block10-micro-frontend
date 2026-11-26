# E2 — Mở rộng: R5 module sai hình dạng, R7 chờ unmount xong mới mount

Kết quả: **ĐẠT** · 4/4 phép kiểm · 2273 ms · 2026-11-26T15:35:41.932Z
Môi trường: Node v22.16.0 · Windows_NT 10.0.26300 · Edg/158.0.4370.45

| | Kiểm | Cần thấy | Thấy |
|---|---|---|---|
| ✓ | R5: module tải được nhưng không có mount() → INVALID_MODULE | deploy exit 0 (cổng không đọc export); fallback INVALID_MODULE | exit 0; catalog@1.4.0-r5: fallback / INVALID_MODULE — module catalog 1.4.0-r5 sai hình dạng (contract=1.0, mount: undefined) |
| ✓ | R5: có bản ghi /__log/client | 1 bản ghi INVALID_MODULE | INVALID_MODULE catalog@1.4.0-r5 |
| ✓ | R7: unmount bất đồng bộ của catalog (600 ms) xong rồi cart mới bắt đầu mount | unmount kéo dài ≥ 550 ms; mount:start của cart ≥ unmount:end của catalog | deploy exit 0; unmount 379 → 991 (612 ms); cart mount:start 1001 |
| ✓ | R7: cart vẫn hiển thị đúng | cart 1.3.0 đang chạy | cart@1.3.0: mounted |

## Tệp bằng chứng trong thư mục này

- [lifecycle.json](lifecycle.json)
- [client-log.json](client-log.json)
- [commands.txt](commands.txt)
- [console.txt](console.txt)
- [result.json](result.json): toàn bộ phép kiểm, lệnh và dữ liệu

