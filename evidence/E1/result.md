# E1 — Mở rộng: đổi contract major — shell deploy trước, expand → migrate → contract

Kết quả: **ĐẠT** · 9/9 phép kiểm · 3362 ms · 2026-11-26T15:35:39.655Z
Môi trường: Node v22.16.0 · Windows_NT 10.0.26300 · Edg/158.0.4370.45

| | Kiểm | Cần thấy | Thấy |
|---|---|---|---|
| ✓ | Remote major 2 lên trước shell thì bị chặn | exit 2, G2 ✗ (shell 2.3.0 chỉ hỗ trợ major 1) | exit 2 · ✗ G2 contractMajor thuộc danh sách shell hỗ trợ — remote cần major 2, shell 2.3.0 hỗ trợ major 1 |
| ✓ | Shell bỏ major 1 khi catalog, cart còn dùng thì bị chặn (câu hỏi 8) | exit 2, S2 ✗ nêu catalog 1.4.0 và cart 1.3.0 | exit 2 · ✗ S2 Shell mới hỗ trợ contract major của mọi remote trong manifest — catalog 1.4.0 cần major 1; cart 1.3.0 cần major 1 — shell 2.6.0 chỉ hỗ trợ major 2 |
| ✓ | EXPAND: shell 2.5.0 (major 1 và 2) deploy trước; remote cũ vẫn chạy | exit 0; tab mới chạy shell 2.5.0, mã bản build khác, catalog 1.4.0 vẫn chạy | exit 0; shell 2.5.0 bản 8c804f3f2c61 (trước 7173a6334692), catalog@1.4.0: mounted |
| ✓ | Sau đó cart 2.0.0 qua cổng và chạy với ctx.router.push | deploy exit 0; cart 2.0.0 đang chạy; bấm link trong cart → shell đổi sang /products | exit 0; cart@2.0.0: mounted; sau khi bấm: /products, catalog@1.4.0: mounted |
| ✓ | Vẫn chưa bỏ được major 1 khi catalog còn dùng | exit 2, S2 ✗ chỉ còn catalog 1.4.0 | exit 2 · ✗ S2 Shell mới hỗ trợ contract major của mọi remote trong manifest — catalog 1.4.0 cần major 1 — shell 2.6.0 chỉ hỗ trợ major 2 |
| ✓ | MIGRATE rồi CONTRACT: catalog 2.0.0, rồi shell 2.6.0 chỉ còn major 2 | cả hai exit 0; tab mới chạy shell 2.6.0, catalog 2.0.0; lọc theo loại vẫn đổi URL qua router.push | exit 0, 0; shell 2.6.0 (major 2), catalog@2.0.0: mounted; sau khi lọc: /products?category=tea&page=1 |
| ✓ | Rollback cart về 1.3.0 bị chặn khi shell đã bỏ major 1 | exit 2, G2 ✗ | exit 2 · ✗ G2 contractMajor thuộc danh sách shell hỗ trợ — remote cần major 1, shell 2.6.0 hỗ trợ major 2 |
| ✓ | Muốn lui: rollback shell trước (2.6.0 → 2.5.0), rồi mới rollback cart | cả hai exit 0 | ✓ rollback shell 2.6.0 → 2.5.0 · manifest rev 6 \| ✓ rollback cart 2.0.0 → 1.3.0 · manifest rev 7 |
| ✓ | Tab A mở từ đầu (shell 2.3.0, chưa tải lại) vẫn chạy bản đã tải | shell 2.3.0, mã bản build không đổi; vẫn chuyển trang được | shell 2.3.0 bản 7173a6334692; /cart: cart@1.3.0: mounted |

## Tệp bằng chứng trong thư mục này

- [deploy-log.jsonl](deploy-log.jsonl)
- [manifest-before.json](manifest-before.json)
- [manifest-after.json](manifest-after.json)
- [shell-builds.json](shell-builds.json)
- [commands.txt](commands.txt)
- [console.txt](console.txt)
- [shell-2.6.0.png](shell-2.6.0.png) (ảnh minh họa, không thay cho assertion)
- [result.json](result.json): toàn bộ phép kiểm, lệnh và dữ liệu

