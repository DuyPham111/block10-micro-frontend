# F2 — catalog trễ 10 giây, sang /cart ở giây 4

Kết quả: **ĐẠT** · 5/5 phép kiểm · 10795 ms · 2026-11-26T15:35:25.276Z
Môi trường: Node v22.16.0 · Windows_NT 10.0.26300 · Edg/158.0.4370.45

| | Kiểm | Cần thấy | Thấy |
|---|---|---|---|
| ✓ | Giây 3: TIMEOUT | fallback TIMEOUT ở ~3000 ms | catalog@1.4.0: fallback / TIMEOUT ở 3008 ms (đo từ test: 3058 ms) |
| ✓ | Giây 4: cart hiển thị | cart 1.3.0 đang chạy ngay sau khi bấm | cart@1.3.0: mounted lúc 4066 ms |
| ✓ | Sau giây 10: không có nội dung catalog, cart vẫn hiển thị | 0 [data-remote="catalog"], 0 .ct-root, cart vẫn đang chạy | lúc 10094 ms: [data-remote=catalog]=0, .ct-root=0, cart: có, cart@1.3.0: mounted |
| ✓ | Có bản ghi LATE_IGNORED | LATE_IGNORED cho catalog, route cũ /products, route hiện tại /cart | LATE_IGNORED catalog@1.4.0 lượt L3, route /products → đang ở /cart, nhận lúc 10650 ms |
| ✓ | Request log có response lúc 10 giây | response của entry catalog kết thúc sau ≥ 10000 ms | bắt đầu 636 ms, xong 10644 ms (10008 ms), delay 10000 ms |

## Tệp bằng chứng trong thư mục này

- [timeline.json](timeline.json)
- [request-log.json](request-log.json)
- [client-log.json](client-log.json)
- [dom-after-10s.html](dom-after-10s.html)
- [commands.txt](commands.txt)
- [console.txt](console.txt)
- [timeout.png](timeout.png) (ảnh minh họa, không thay cho assertion)
- [after-10s.png](after-10s.png) (ảnh minh họa, không thay cho assertion)
- [result.json](result.json): toàn bộ phép kiểm, lệnh và dữ liệu

