# F4 — cart 2.0.0 cần contract major 2

Kết quả: **ĐẠT** · 6/6 phép kiểm · 865 ms · 2026-11-26T15:35:26.862Z
Môi trường: Node v22.16.0 · Windows_NT 10.0.26300 · Edg/158.0.4370.45

| | Kiểm | Cần thấy | Thấy |
|---|---|---|---|
| ✓ | Cổng từ chối G2 | exit 2, G2 ✗ | exit 2 · ✗ G2 contractMajor thuộc danh sách shell hỗ trợ — remote cần major 2, shell 2.3.0 hỗ trợ major 1 |
| ✓ | Manifest không đổi | rev 1, cart 1.3.0 | rev 1, cart 1.3.0 |
| ✓ | deploy-log có dòng từ chối | result=rejected, failed=[G2] | {"action":"deploy","to":"2.0.0","result":"rejected","failed":["G2"]} |
| ✓ | Ghi manifest thủ công: fallback INCOMPATIBLE | fallback INCOMPATIBLE | cart@2.0.0: fallback / INCOMPATIBLE — cart 2.0.0 cần contract major 2; shell 2.3.0 hỗ trợ major 1 |
| ✓ | Không có request đến entry 2.0.0 (R2: kiểm trước import) | 0 request /artifacts/cart/2.0.0/remote.js | 0 request |
| ✓ | Catalog dùng được | catalog 1.4.0 đang chạy | catalog@1.4.0: mounted |

## Tệp bằng chứng trong thư mục này

- [manifest-before.json](manifest-before.json)
- [manifest-after-rejected.json](manifest-after-rejected.json)
- [manifest-after-manual-edit.json](manifest-after-manual-edit.json)
- [deploy-log.jsonl](deploy-log.jsonl)
- [request-log.json](request-log.json)
- [commands.txt](commands.txt)
- [console.txt](console.txt)
- [incompatible.png](incompatible.png) (ảnh minh họa, không thay cho assertion)
- [result.json](result.json): toàn bộ phép kiểm, lệnh và dữ liệu

