# Bằng chứng: H0, F1–F8 và E1–E2

Sinh bởi `npm run cases` (hoặc `npm run evidence`). 11/11 ca đạt, 65/65 phép kiểm.
Môi trường lần chạy gần nhất: Node v22.16.0 · Windows_NT 10.0.26300 · Edg/158.0.4370.45.

- Máy chủ thực hành riêng ở cổng 4321 (`.lab-state/`), trình duyệt headless. Trước mỗi ca: `POST /__reset` (giỏ, session, fault, log, manifest H0).
- Mỗi ca một thư mục `evidence/<ca>/`: `result.md` (bảng phép kiểm), `commands.txt` (lệnh và output), `console.txt`, các tệp đề yêu cầu (deploy-log, manifest trước/sau, request log, /__log/client…) và ảnh.
- H0, F1–F8 theo "kết quả cần đạt" của đề. E1–E2 là ca nhóm thêm: deploy shell khi đổi contract major, và R5/R7.
- Ảnh chụp chỉ để minh họa; kết luận dựa trên các phép kiểm.

| Ca | Nội dung | Kết quả | Kiểm | Thư mục |
|---|---|---|---|---|
| H0 | Luồng bình thường | ĐẠT | 5/5 | [H0/](H0/result.md) |
| F1 | Entry của catalog trả 404 | ĐẠT | 6/6 | [F1/](F1/result.md) |
| F2 | catalog trễ 10 giây, sang /cart ở giây 4 | ĐẠT | 5/5 | [F2/](F2/result.md) |
| F3 | catalog 1.5.0 phát sinh lỗi trong mount | ĐẠT | 5/5 | [F3/](F3/result.md) |
| F4 | cart 2.0.0 cần contract major 2 | ĐẠT | 6/6 | [F4/](F4/result.md) |
| F5 | cart 1.4.0 đóng gói bản ds riêng | ĐẠT | 6/6 | [F5/](F5/result.md) |
| F6 | catalog 1.6.0 có CSS toàn cục | ĐẠT | 5/5 | [F6/](F6/result.md) |
| F7 | Listener không được hủy, back và forward, đăng xuất | ĐẠT | 6/6 | [F7/](F7/result.md) |
| F8 | Deploy catalog 1.7.0, rồi rollback | ĐẠT | 8/8 | [F8/](F8/result.md) |
| E1 | Mở rộng: đổi contract major — shell deploy trước, expand → migrate → contract | ĐẠT | 9/9 | [E1/](E1/result.md) |
| E2 | Mở rộng: R5 module sai hình dạng, R7 chờ unmount xong mới mount | ĐẠT | 4/4 | [E2/](E2/result.md) |

## H0 — Luồng bình thường

| | Kiểm | Cần thấy | Thấy |
|---|---|---|---|
| ✓ | Đăng nhập u1, mở /products?category=tea&page=2 | catalog 1.4.0 đang chạy, “Trà · trang 2/2” | catalog@1.4.0: mounted, user u1, “Trà · trang 2/2” |
| ✓ | Thêm T-01 rồi sang /cart | badge 1; giỏ có T-01 | URL /cart, badge 1, giỏ [T-01], cart@1.3.0: mounted |
| ✓ | Back: URL và bộ lọc giữ nguyên | URL /products?category=tea&page=2, catalog hiện “Trà · trang 2/2” có T-01 | URL /products?category=tea&page=2, “Trà · trang 2/2”, thẻ T-01: có |
| ✓ | Không lỗi console | 0 lỗi | 0 lỗi |
| ✓ | Mỗi entry một request (request log) | catalog 1, cart 1, @shop/ds 1 — kể cả sau khi Back gắn lại catalog | {"catalog":1,"cart":1,"ds":1} |

Tệp: [request-log.json](H0/request-log.json) · [commands.txt](H0/commands.txt) · [console.txt](H0/console.txt) · ảnh: [cart.png](H0/cart.png) · [back.png](H0/back.png)

## F1 — Entry của catalog trả 404

| | Kiểm | Cần thấy | Thấy |
|---|---|---|---|
| ✓ | Fallback LOAD_FAILED trong 3000 ms cộng sai số | fallback LOAD_FAILED, ≤ 3500 ms | catalog@1.4.0: fallback / LOAD_FAILED, 11 ms |
| ✓ | Một bản ghi /__log/client | 1 bản ghi LOAD_FAILED, cùng mã lượt với fallback | LOAD_FAILED L3 |
| ✓ | Header, badge, /cart dùng được trong lúc catalog lỗi | header hiện u1 và badge; /cart: cart 1.3.0 đang chạy | user u1, badge 0; tab /cart: cart@1.3.0: mounted |
| ✓ | Tắt fault, bấm Thử lại: catalog hiển thị | catalog 1.4.0 đang chạy, mã lượt mới | catalog@1.4.0: mounted, mã lượt L4 |
| ✓ | Trình duyệt có gửi request mới khi thử lại không | ghi lại từ request log (cùng URL, không thêm query) | 2 request tới cùng URL: 404 → 200 ⇒ CÓ gửi request mới |
| ✓ | R1: bấm Thử lại thì đọc lại manifest (no-store) | /manifest.json tăng thêm 1 request | 2 → 3 |

Tệp: [client-log.json](F1/client-log.json) · [request-log-retry.json](F1/request-log-retry.json) · [commands.txt](F1/commands.txt) · [console.txt](F1/console.txt) · ảnh: [fallback.png](F1/fallback.png)

## F2 — catalog trễ 10 giây, sang /cart ở giây 4

| | Kiểm | Cần thấy | Thấy |
|---|---|---|---|
| ✓ | Giây 3: TIMEOUT | fallback TIMEOUT ở ~3000 ms | catalog@1.4.0: fallback / TIMEOUT ở 3008 ms (đo từ test: 3058 ms) |
| ✓ | Giây 4: cart hiển thị | cart 1.3.0 đang chạy ngay sau khi bấm | cart@1.3.0: mounted lúc 4066 ms |
| ✓ | Sau giây 10: không có nội dung catalog, cart vẫn hiển thị | 0 [data-remote="catalog"], 0 .ct-root, cart vẫn đang chạy | lúc 10094 ms: [data-remote=catalog]=0, .ct-root=0, cart: có, cart@1.3.0: mounted |
| ✓ | Có bản ghi LATE_IGNORED | LATE_IGNORED cho catalog, route cũ /products, route hiện tại /cart | LATE_IGNORED catalog@1.4.0 lượt L3, route /products → đang ở /cart, nhận lúc 10650 ms |
| ✓ | Request log có response lúc 10 giây | response của entry catalog kết thúc sau ≥ 10000 ms | bắt đầu 636 ms, xong 10644 ms (10008 ms), delay 10000 ms |

Tệp: [timeline.json](F2/timeline.json) · [request-log.json](F2/request-log.json) · [client-log.json](F2/client-log.json) · [dom-after-10s.html](F2/dom-after-10s.html) · [commands.txt](F2/commands.txt) · [console.txt](F2/console.txt) · ảnh: [timeout.png](F2/timeout.png) · [after-10s.png](F2/after-10s.png)

## F3 — catalog 1.5.0 phát sinh lỗi trong mount

| | Kiểm | Cần thấy | Thấy |
|---|---|---|---|
| ✓ | Cổng không thấy lỗi lúc chạy: catalog 1.5.0 qua G1–G6 | exit 0 | exit 0: ✓ deploy catalog 1.4.0 → 1.5.0 · manifest rev 2 |
| ✓ | Fallback MOUNT_ERROR | fallback MOUNT_ERROR, lý do từ mount() | catalog@1.5.0: fallback / MOUNT_ERROR — Cannot read properties of undefined (reading 'pageSize') |
| ✓ | Phần tử gốc của catalog chỉ chứa fallback | 1 phần tử con là fallback; không còn phần DOM vẽ dở | 1 phần tử con (fallback); phần vẽ dở: không |
| ✓ | /__log/client | 1 bản ghi MOUNT_ERROR | MOUNT_ERROR catalog@1.5.0: Cannot read properties of undefined (reading 'pageSize') |
| ✓ | Phần còn lại dùng được | header hiện u1; sang /cart được | user u1, cart@1.3.0: mounted |

Tệp: [root-innerHTML.html](F3/root-innerHTML.html) · [client-log.json](F3/client-log.json) · [commands.txt](F3/commands.txt) · [console.txt](F3/console.txt) · ảnh: [mount-error.png](F3/mount-error.png)

## F4 — cart 2.0.0 cần contract major 2

| | Kiểm | Cần thấy | Thấy |
|---|---|---|---|
| ✓ | Cổng từ chối G2 | exit 2, G2 ✗ | exit 2 · ✗ G2 contractMajor thuộc danh sách shell hỗ trợ — remote cần major 2, shell 2.3.0 hỗ trợ major 1 |
| ✓ | Manifest không đổi | rev 1, cart 1.3.0 | rev 1, cart 1.3.0 |
| ✓ | deploy-log có dòng từ chối | result=rejected, failed=[G2] | {"action":"deploy","to":"2.0.0","result":"rejected","failed":["G2"]} |
| ✓ | Ghi manifest thủ công: fallback INCOMPATIBLE | fallback INCOMPATIBLE | cart@2.0.0: fallback / INCOMPATIBLE — cart 2.0.0 cần contract major 2; shell 2.3.0 hỗ trợ major 1 |
| ✓ | Không có request đến entry 2.0.0 (R2: kiểm trước import) | 0 request /artifacts/cart/2.0.0/remote.js | 0 request |
| ✓ | Catalog dùng được | catalog 1.4.0 đang chạy | catalog@1.4.0: mounted |

Tệp: [manifest-before.json](F4/manifest-before.json) · [manifest-after-rejected.json](F4/manifest-after-rejected.json) · [manifest-after-manual-edit.json](F4/manifest-after-manual-edit.json) · [deploy-log.jsonl](F4/deploy-log.jsonl) · [request-log.json](F4/request-log.json) · [commands.txt](F4/commands.txt) · [console.txt](F4/console.txt) · ảnh: [incompatible.png](F4/incompatible.png)

## F5 — cart 1.4.0 đóng gói bản ds riêng

| | Kiểm | Cần thấy | Thấy |
|---|---|---|---|
| ✓ | Cổng từ chối G4 | exit 2, G4 ✗; bundledPackages chứa @shop/ds | exit 2 · bundledPackages ["@shop/ds"] · ✗ G4 Remote không đóng gói thư viện shell chia sẻ — bundledPackages: [@shop/ds]; vendor/ds.js chứa @shop/ds 3.2.0 |
| ✓ | Fallback trong vùng cart | fallback nằm trong [data-remote="cart"] | cart@1.4.0: fallback / LOAD_FAILED; trong vùng cart: có |
| ✓ | Console có NotSupportedError | dòng console chứa NotSupportedError | error: [shell] LOAD_FAILED cart@1.4.0: NotSupportedError: Failed to execute 'define' on 'CustomElementRegistry': the name "ds-button" has already been used with this r |
| ✓ | ds-button trên header vẫn bấm được | bấm “Đăng xuất” (ds-button) → đã đăng xuất | user sau khi bấm: không ai |
| ✓ | Bản 1.4.1 (nhóm build, ds external) qua cổng | release exit 0, deploy exit 0, G4 ✓ | release exit 0; deploy exit 0 · ✓ G4 Remote không đóng gói thư viện shell chia sẻ — bundledPackages: [] |
| ✓ | Request log của bản sửa chỉ có một request đến tệp của ds | cart 1.4.1 đang chạy; đúng 1 request ds.js | cart@1.4.1: mounted; /shared/ds/3.2.0/ds.js |

Tệp: [bundledPackages.json](F5/bundledPackages.json) · [request-log-fixed.json](F5/request-log-fixed.json) · [commands.txt](F5/commands.txt) · [console.txt](F5/console.txt) · ảnh: [dup-ds.png](F5/dup-ds.png)

## F6 — catalog 1.6.0 có CSS toàn cục

| | Kiểm | Cần thấy | Thấy |
|---|---|---|---|
| ✓ | Bản 1.6.0: G6 từ chối | exit 2, G6 ✗ nêu :root và .btn | exit 2 · ✗ G6 CSS của remote nằm trong [data-remote="catalog"] — dòng 55: ":root"; dòng 58: ".btn"; dòng 62: ".ct-promo" |
| ✓ | Bản 1.6.0: đo nút giỏ hàng của shell ở ba thời điểm | ghi lại giá trị thay đổi khi vào /products | trước: 16px, rgb(118, 83, 67), --ds-color-primary #765343, <style> catalog: 0 \| ở /products: 32px, rgb(204, 0, 0), --ds-color-primary #c00, <style> catalog: 1 \| sau khi sang /cart: 32px, rgb(204, 0, 0), --ds-color-primary #c00, <style> catalog: 1 |
| ✓ | Bản 1.6.1 (nhóm build) qua G6 | release exit 0, deploy exit 0, G6 ✓ | release exit 0; deploy exit 0 · ✓ G6 CSS của remote nằm trong [data-remote="catalog"] — 23 rule, tất cả trong phạm vi |
| ✓ | Bản 1.6.1: ba lần đo giống nhau | trước = ở /products = sau | trước: 16px, rgb(118, 83, 67), --ds-color-primary #765343, <style> catalog: 0 \| ở /products: 16px, rgb(118, 83, 67), --ds-color-primary #765343, <style> catalog: 1 \| sau: 16px, rgb(118, 83, 67), --ds-color-primary #765343, <style> catalog: 0 |
| ✓ | Bản 1.6.1: không còn <style> của catalog sau unmount | 0 thẻ style[data-remote-style="catalog"] ở /cart | ở /products: 1, sau khi sang /cart: 0 |

Tệp: [computed-style.json](F6/computed-style.json) · [gate-1.6.0.txt](F6/gate-1.6.0.txt) · [commands.txt](F6/commands.txt) · [console.txt](F6/console.txt) · ảnh: [1.6.0-products.png](F6/1.6.0-products.png) · [1.6.1-products.png](F6/1.6.1-products.png)

## F7 — Listener không được hủy, back và forward, đăng xuất

| | Kiểm | Cần thấy | Thấy |
|---|---|---|---|
| ✓ | Cổng không thấy listener bị rò: cart 1.5.0 qua G1–G6 | exit 0 | exit 0: ✓ deploy cart 1.3.0 → 1.5.0 · manifest rev 2 |
| ✓ | Bản 1.5.0: 5 vòng /products ↔ /cart rồi thêm một sản phẩm | ghi lại handlerCalls tăng lớn hơn 1 | 5 lần mount cart, 6 listener cart:changed (kể cả của shell), handlerCalls tăng 5 |
| ✓ | Bản 1.5.1: handlerCalls tăng đúng 1 | deploy exit 0; tăng đúng 1 | deploy exit 0; 5 lần mount, 2 listener, handlerCalls tăng 1 |
| ✓ | Back, forward đúng URL và nội dung | back → /products (catalog), back → /cart (cart), forward → /products, forward → /cart | back: /products catalog \| back: /cart cart \| forward: /products catalog \| forward: /cart cart |
| ✓ | Đăng xuất ở /cart: không còn sản phẩm của u1 trong DOM | 0 dòng giỏ; không còn T-06 trong trang | 0 dòng giỏ; còn: []; badge 0 |
| ✓ | u2 nhìn thấy giỏ của u2 | Giỏ của u2: C-02; không có T-06 | Giỏ của u2: [C-02] |

Tệp: [handler-calls.json](F7/handler-calls.json) · [back-forward.json](F7/back-forward.json) · [dom-after-logout.txt](F7/dom-after-logout.txt) · [commands.txt](F7/commands.txt) · [console.txt](F7/console.txt) · ảnh: [u2.png](F7/u2.png)

## F8 — Deploy catalog 1.7.0, rồi rollback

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

Tệp: [tabs.json](F8/tabs.json) · [deploy-log.jsonl](F8/deploy-log.jsonl) · [manifest-after.json](F8/manifest-after.json) · [commands.txt](F8/commands.txt) · [console.txt](F8/console.txt) · ảnh: [tab-B.png](F8/tab-B.png) · [tab-C.png](F8/tab-C.png)

## E1 — Mở rộng: đổi contract major — shell deploy trước, expand → migrate → contract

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

Tệp: [deploy-log.jsonl](E1/deploy-log.jsonl) · [manifest-before.json](E1/manifest-before.json) · [manifest-after.json](E1/manifest-after.json) · [shell-builds.json](E1/shell-builds.json) · [commands.txt](E1/commands.txt) · [console.txt](E1/console.txt) · ảnh: [shell-2.6.0.png](E1/shell-2.6.0.png)

## E2 — Mở rộng: R5 module sai hình dạng, R7 chờ unmount xong mới mount

| | Kiểm | Cần thấy | Thấy |
|---|---|---|---|
| ✓ | R5: module tải được nhưng không có mount() → INVALID_MODULE | deploy exit 0 (cổng không đọc export); fallback INVALID_MODULE | exit 0; catalog@1.4.0-r5: fallback / INVALID_MODULE — module catalog 1.4.0-r5 sai hình dạng (contract=1.0, mount: undefined) |
| ✓ | R5: có bản ghi /__log/client | 1 bản ghi INVALID_MODULE | INVALID_MODULE catalog@1.4.0-r5 |
| ✓ | R7: unmount bất đồng bộ của catalog (600 ms) xong rồi cart mới bắt đầu mount | unmount kéo dài ≥ 550 ms; mount:start của cart ≥ unmount:end của catalog | deploy exit 0; unmount 379 → 991 (612 ms); cart mount:start 1001 |
| ✓ | R7: cart vẫn hiển thị đúng | cart 1.3.0 đang chạy | cart@1.3.0: mounted |

Tệp: [lifecycle.json](E2/lifecycle.json) · [client-log.json](E2/client-log.json) · [commands.txt](E2/commands.txt) · [console.txt](E2/console.txt)
