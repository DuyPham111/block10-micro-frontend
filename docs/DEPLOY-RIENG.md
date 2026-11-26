# Thay đổi nào deploy riêng được

Bảng này là một phần bài nộp (đề, slide 24). Áp dụng cho ShopLite với shell 2.3.0 (contract major 1,
`@shop/ds 3.2.0`). Cột cuối chỉ ra chỗ nhóm đã **chạy thật** trường hợp đó.

| Thay đổi | Remote deploy riêng? | Lý do và thứ tự | Đã chạy ở |
|---|---|---|---|
| Sửa giao diện catalog, thêm trang con `/products/compare` | **Được** | Nằm trong route `/products/*` và vùng của catalog; contract không đổi. G5 cho qua vì `/products` có `prefix` thuộc catalog | F8 (catalog 1.7.0 đổi giao diện, deploy riêng) |
| Remote dùng thông tin mới, tùy chọn, do shell cấp (ví dụ `ctx.locale`) | **Được**, nếu remote vẫn chạy khi thiếu thông tin đó | Shell thêm thông tin trước (contract `1.0` → `1.1`, tăng minor). Trên shell cũ, remote bỏ qua tính năng mới | — (lý thuyết) |
| Đổi tên hoặc bỏ thông tin shell cấp (ví dụ `navigate` → `router.push`) | **Không** | Tăng major. Shell hỗ trợ cả major 1 và 2 rồi deploy trước (2.5.0); sau đó deploy remote; cuối cùng bỏ major 1 (2.6.0) khi không remote nào dùng và không cần rollback về đó | **E1**: cart 2.0.0 trước shell → G2 chặn; shell 2.6.0 khi remote còn major 1 → S2 chặn; đúng thứ tự thì qua |
| Nâng `@shop/ds` từ 3.2 lên 3.3 | **Shell deploy, remote không đổi** | Remote cần `^3.0.0` nên 3.3 vẫn thỏa (G3, S3). Shell cung cấp thư viện nên shell deploy | unit test (semver) |
| Remote cần `@shop/ds` 4.0 | **Không** | Shell phải cung cấp 4.0 trước (G3 chặn cho tới lúc đó). Nếu remote khác còn cần 3.x thì S3 chặn shell bỏ 3.x; trang phải chứa hai bản ds, với rủi ro trùng tên thẻ `ds-button` (F5) | unit test 7 (G3), 15 (S3) |
| Thêm loại thông báo mới giữa các phần | **Sau khi contract được duyệt** | Đăng ký trong `shell/events.json` (một phần bản shell). Bên nghe deploy trước và bỏ qua thông báo chưa biết; bên phát deploy sau | — (lý thuyết) |
| Thêm route cấp cao nhất `/wishlist` | **Không** | Bảng route thuộc shell (`shell/routes.json`); G5 chặn remote tự khai route chưa có chủ | unit test 8 (G5) |
| Rollback catalog về bản trước | **Được** | Trỏ manifest về bản cũ, qua cùng cổng G1–G6. Chỉ ảnh hưởng lần tải trang sau | F8 |
| Rollback remote về bản dùng major mà shell đã bỏ | **Không** | G2 chạy lại khi rollback và chặn; phải rollback shell trước | **E1**: rollback cart về 1.3.0 khi shell 2.6.0 → G2 chặn |
| Shell bỏ một contract major | **Không**, khi còn remote dùng major đó | Cổng S2 khi deploy shell kiểm major của mọi remote trong manifest (câu hỏi kết thúc 8) | **E1**: S2 chặn hai lần |

**Hai quy tắc rút ra:**

- Thay đổi chỉ nằm trong route và vùng của một remote, contract và thư viện chung không đổi: remote đó
  deploy riêng.
- Thay đổi chạm vào thứ shell sở hữu (contract major, thư viện chung, bảng route, loại thông báo): shell
  đi trước, và cổng chặn thứ tự ngược lại — cả khi deploy lẫn khi rollback.
