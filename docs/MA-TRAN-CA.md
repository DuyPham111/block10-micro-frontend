# Ma trận ca: H0, F1–F8, E1–E2

H0, F1–F8 theo "Kết quả cần đạt theo trường hợp" của đề (slide 28). E1–E2 là ca nhóm thêm để phủ
những yêu cầu không có ca riêng: đổi contract major với shell deploy trước (slide 23, câu hỏi kết thúc
1 và 8), R5 `INVALID_MODULE` và R7.

Mọi ca chạy tự động bằng `npm run cases`; trước mỗi ca gọi `POST /__reset` (giỏ, session, fault, log,
manifest H0: shell 2.3.0, catalog 1.4.0, cart 1.3.0). Kết quả lần chạy gần nhất:
[../evidence/SUMMARY.md](../evidence/SUMMARY.md). Ảnh chụp chỉ để minh họa, không thay cho assertion. Với
F6 và F7, lab chạy cả **bản lỗi và bản sửa**.

| Ca | Dựng | Kết quả bắt buộc (assertion trong lab) | Tệp bằng chứng trong `evidence/<ca>/` |
|---|---|---|---|
| **H0** | Baseline | Đăng nhập u1, mở `/products?category=tea&page=2`, thêm T-01, sang `/cart`, Back. Badge 1; giỏ có T-01; sau Back URL và bộ lọc giữ nguyên; console sạch; mỗi entry một request | `request-log.json`, `console.txt` |
| **F1** | `POST /__faults {"remote":"catalog","status":404}` | Fallback `LOAD_FAILED` trong 3 s + sai số; header, badge, `/cart` dùng được; một bản ghi `/__log/client`. Tắt fault, bấm Thử lại: catalog hiển thị. Ghi lại trình duyệt có gửi request mới không; manifest được đọc lại (R1) | `client-log.json`, `request-log-retry.json`, `fallback.png` |
| **F2** | `POST /__faults {"remote":"catalog","delayMs":10000}`; sang `/cart` ở giây 4 | Giây 3: `TIMEOUT`. Giây 4: cart hiển thị. Sau giây 10: không còn nội dung catalog, cart vẫn hiển thị, có bản ghi `LATE_IGNORED` | `timeline.json`, `request-log.json`, `client-log.json`, `dom-after-10s.html` |
| **F3** | Deploy catalog 1.5.0 (qua cổng) | Fallback `MOUNT_ERROR`; phần tử gốc của catalog chỉ chứa fallback; phần còn lại dùng được | `root-innerHTML.html`, `client-log.json` |
| **F4** | Deploy cart 2.0.0; rồi sửa manifest bằng tay | Cổng từ chối G2, manifest không đổi, deploy-log có dòng từ chối. Sau khi sửa tay: không có request tới entry 2.0.0; fallback `INCOMPATIBLE`; catalog dùng được | `deploy-log.jsonl`, `manifest-before.json`, `manifest-after-rejected.json`, `manifest-after-manual-edit.json`, `request-log.json` |
| **F5** | Deploy cart 1.4.0; sửa tay; rồi build cart 1.4.1 | Cổng từ chối G4. Sau khi sửa tay: fallback trong vùng cart, console có `NotSupportedError`, `ds-button` trên header vẫn bấm được. Bản 1.4.1 qua cổng; request log chỉ có một request tới tệp ds | `bundledPackages.json`, `console.txt`, `request-log-fixed.json` |
| **F6** | Deploy catalog 1.6.0; sửa tay; rồi build catalog 1.6.1 | Đo nút giỏ hàng của shell trước khi vào `/products`, khi ở `/products`, sau khi sang `/cart`. 1.6.0: ghi lại giá trị đổi, G6 từ chối. 1.6.1: ba lần đo giống nhau, không còn `<style>` của catalog sau unmount | `computed-style.json`, `gate-1.6.0.txt`, ảnh hai bản |
| **F7** | Deploy cart 1.5.0; rồi build cart 1.5.1 | 5 vòng `/products` ↔ `/cart`, thêm một sản phẩm. 1.5.0: ghi lại `handlerCalls` tăng lớn hơn 1. 1.5.1: tăng đúng 1. Back, forward đúng URL và nội dung. Đăng xuất ở `/cart`: không còn sản phẩm của u1 trong DOM; u2 thấy giỏ của u2 | `handler-calls.json`, `back-forward.json`, `dom-after-logout.txt` |
| **F8** | Tab A mở trước; deploy catalog 1.7.0; tab B; rollback; tab C | Hash shell giống nhau ở cả ba tab; cart vẫn 1.3.0. Tab B hiện 1.7.0, tab C hiện 1.4.0. Ghi lại tab A trước và sau khi tải lại. Deploy log có hai dòng thành công | `tabs.json`, `deploy-log.jsonl`, `manifest-after.json`, `commands.txt` |
| **E1** | Đổi contract major 1 → 2 | cart 2.0.0 trước shell: G2 chặn. Shell 2.6.0 khi remote còn major 1: S2 chặn. Shell 2.5.0 → cart 2.0.0 (chạy với `router.push`) → catalog 2.0.0 → shell 2.6.0: qua. Rollback cart lúc đó: G2 chặn; rollback shell rồi cart: qua. Tab mở từ đầu vẫn chạy shell cũ | `deploy-log.jsonl`, `manifest-before.json`, `manifest-after.json`, `shell-builds.json` |
| **E2** | Deploy catalog 1.4.0-r5, 1.4.0-r7 (bản chỉ để test) | R5: module không có `mount` qua cổng nhưng loader báo `INVALID_MODULE`. R7: unmount async 600 ms của catalog xong rồi cart mới bắt đầu mount | `lifecycle.json`, `client-log.json` |

Mọi ca còn có `result.md` (bảng phép kiểm), `result.json`, `commands.txt` (lệnh, output, mã thoát) và
`console.txt`.

## Bản lỗi và bản sửa

| Thành phần | Version | Ai build | Đặc điểm |
|---|---|---|---|
| shell | 2.3.0 | starter | Contract 1.0 (major 1), `@shop/ds 3.2.0` |
| shell | **2.5.0** | **nhóm** | Expand: hỗ trợ major 1 và 2 |
| shell | **2.6.0** | **nhóm** | Contract: chỉ major 2 |
| catalog | 1.4.0 | starter | Bản chuẩn |
| catalog | 1.5.0 | starter | `mount` vẽ một phần DOM rồi đọc `ctx.config.pageSize` (không có trong contract) → lỗi |
| catalog | 1.6.0 | starter | Khối khuyến mãi: `.btn { font-size: 2rem; background: #c00 }` trùng class của shell, ghi đè `:root { --ds-color-primary }`, không gỡ `<style>` |
| catalog | **1.6.1** | **nhóm** | CSS trong `[data-remote="catalog"]`, gỡ `<style>` khi unmount |
| catalog | 1.7.0 | starter | Như 1.4.0, chân vùng ghi "catalog 1.7.0" |
| catalog | **2.0.0** | **nhóm** | Contract 2.0 (`ctx.router.push`) — bước migrate của E1 |
| catalog | 1.4.0-r5, 1.4.0-r7 | test | Chỉ để test R5 (không có `mount`) và R7 (unmount async 600 ms) |
| cart | 1.3.0 | starter | Bản chuẩn |
| cart | 1.4.0 | starter | Đóng gói bản sao `@shop/ds`, `define("ds-button")` không kiểm tra trước |
| cart | **1.4.1** | **nhóm** | `@shop/ds` external |
| cart | 1.5.0 | starter | `unmount` không hủy đăng ký listener, `window.__cartDebug.handlerCalls` tăng nhiều lần |
| cart | **1.5.1** | **nhóm** | `unmount` hủy đăng ký listener |
| cart | 2.0.0 | starter | `contractMajor` 2, dùng `ctx.router.push` |

Repo không có starter của thầy, nên các bản "starter" cũng được dựng từ mã nguồn bằng cờ build
(`teams/<đội>/releases.json`, `shell/releases.json`). Mã lỗi chỉ có trong artifact của đúng version đó.
Bản sửa là version mới; artifact có sẵn không bị sửa.
