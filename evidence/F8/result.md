# F8 — Deploy catalog 1.7.0, rồi rollback

Kết quả: **ĐẠT** · 8/8 phép kiểm · 1881 ms · 2026-11-26T15:35:36.288Z
Môi trường: Node v22.16.0 · Windows_NT 10.0.26300 · Edg/158.0.4370.45

| | Kiểm | Cần thấy | Thấy |
|---|---|---|---|
| ✓ | Deploy rồi rollback chỉ bằng manifest | deploy exit 0 (1.4.0 → 1.7.0); rollback exit 0 (1.7.0 → 1.4.0) | ✓ deploy catalog 1.4.0 → 1.7.0 · manifest rev 2 \| ✓ rollback catalog 1.7.0 → 1.4.0 · manifest rev 3 |
| ✓ | Hash shell giống nhau ở cả ba tab | 7173a6334692 ở A, B, C | A 7173a6334692, B 7173a6334692, C 7173a6334692 |
| ✓ | cart vẫn 1.3.0 | cart 1.3.0 ở A, B, C | A 1.3.0, B 1.3.0, C 1.3.0 |
| ✓ | Tab B (mở sau deploy) hiển thị 1.7.0 | catalog 1.7.0, chân vùng ghi “catalog 1.7.0” | shell 7173a6334692, catalog 1.7.0 (“catalog 1.7.0”), cart 1.3.0 |
| ✓ | Tab C (mở sau rollback) hiển thị 1.4.0 | catalog 1.4.0, không có dòng version | shell 7173a6334692, catalog 1.4.0, cart 1.3.0 |
| ✓ | Tab A (mở trước deploy): ghi lại bản trước và sau khi tải lại | ghi lại | mở đầu: 1.4.0; sau deploy, chuyển trang không tải lại: 1.4.0; sau rollback, trước khi tải lại: 1.4.0; sau khi tải lại: 1.4.0 |
| ✓ | Tab đã mở giữ bản đã tải tới khi tải lại | tab B sau rollback (chưa tải lại) vẫn 1.7.0 | shell 7173a6334692, catalog 1.7.0 (“catalog 1.7.0”), cart 1.3.0 |
| ✓ | Deploy log có hai dòng thành công | 2 dòng: deploy 1.4.0 → 1.7.0, rollback 1.7.0 → 1.4.0 | deploy 1.4.0 → 1.7.0 (rev 2) \| rollback 1.7.0 → 1.4.0 (rev 3) |

## Tệp bằng chứng trong thư mục này

- [tabs.json](tabs.json)
- [deploy-log.jsonl](deploy-log.jsonl)
- [manifest-after.json](manifest-after.json)
- [commands.txt](commands.txt)
- [console.txt](console.txt)
- [tab-B.png](tab-B.png) (ảnh minh họa, không thay cho assertion)
- [tab-C.png](tab-C.png) (ảnh minh họa, không thay cho assertion)
- [result.json](result.json): toàn bộ phép kiểm, lệnh và dữ liệu

