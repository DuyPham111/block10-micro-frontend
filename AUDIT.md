# AUDIT · Đối chiếu yêu cầu ↔ hiện thực ↔ bằng chứng

Tệp này để người chấm kiểm nhanh: mỗi yêu cầu của đề (deck Block 10) và của phần nộp bài nằm ở dòng
nào, chứng minh bằng tệp nào. Lý do chọn, không chọn nằm trong [REPORT.md](REPORT.md); tệp này chỉ đối
chiếu.

- **Đạt** — có assertion tự động trong `npm test` hoặc `npm run cases`, kết quả nằm trong `evidence/`.
- **Đạt (tài liệu)** — yêu cầu là viết ra hoặc giải thích, không có phép kiểm tự động.
- **Lệch đề** — làm khác đề, có ghi lý do.

Lần chạy gần nhất: [evidence/SUMMARY.md](evidence/SUMMARY.md), [evidence/test-output.txt](evidence/test-output.txt),
[evidence/cases-output.txt](evidence/cases-output.txt).

## 1. Yêu cầu nộp bài

| Yêu cầu | Tệp | Trạng thái |
|---|---|---|
| Mã nguồn | `shell/`, `teams/catalog/`, `teams/cart/`, `shared/ds/`, `server/`, `lib/`, `tools/`, `tests/` | Đạt |
| Data | [`data/`](data/README.md): `products.json`, `users.json`, `carts.json`; máy chủ nạp lại từ đây mỗi lần `POST /__reset` (`server/apis.js`). Dữ liệu đo được: [`evidence/`](evidence/SUMMARY.md) | Đạt |
| README.md hướng dẫn triển khai | [README.md](README.md): môi trường, 3 lệnh chạy, biến môi trường, phát hành từng đội (kể cả shell), rollback, máy chủ thực hành, triển khai thật, sự cố | Đạt (tài liệu) |
| REPORT.md: "Nhóm chọn X vì…, không chọn Y vì…" | [REPORT.md §4](REPORT.md#4-các-lựa-chọn-và-lý-do): 23 lựa chọn, mỗi mục có *Nhóm chọn / Không chọn vì / Đánh đổi / Bằng chứng*; tóm tắt ở §5 | Đạt (tài liệu) |
| REPORT.html | [REPORT.html](REPORT.html), dựng từ REPORT.md bằng `npm run report`, không cần mạng | Đạt |
| Tên tệp `<STTNhom>-<Block>-MSSV….zip` | `7-Block10-23127045-23127102-23127159-23127183-23127393.zip`, đóng gói bằng `git archive` ([SUBMISSION.md](SUBMISSION.md)) | Đạt |

## 2. Starter (slide 25) — phần đề nói giảng viên chuẩn bị

Repo nộp **không có starter của giảng viên** (đề ghi "repo tài liệu không chứa starter"). Để chạy được
mọi ca, nhóm tự dựng các phần starter có, và tách rõ phần nào là "starter", phần nào nhóm build:

| Starter có | Ở repo này | Ghi chú |
|---|---|---|
| Shell, catalog 1.4.0, cart 1.3.0 chạy đúng H0 | `shell/`, `teams/*/src/`; `npm run setup` build và publish | Ca H0 đạt |
| `@shop/ds` | `shared/ds/3.2.0/ds.js` (`ds-button`, `ds-badge`, `toast()`) | Nhóm tự viết, giữ đúng hành vi `define` không kiểm tra trước để F5 tái hiện được |
| Kiểu contract | [`shell/contract.d.ts`](shell/contract.d.ts) | Major 1 (`navigate`) và major 2 (`router.push`) |
| Artifact lỗi build sẵn | `teams/<đội>/releases.json` cột `by: "starter"`, dựng bằng cờ build | Mã lỗi chỉ có trong artifact của đúng version đó ([docs/MA-TRAN-CA.md](docs/MA-TRAN-CA.md)) |
| Máy chủ thực hành: route tạo lỗi, request log | `server/server.js:84` (`/__faults`, `/__log`, `/__log/client`, `/__reset`), chỉ nghe loopback (`:46`, `:85`) | Đúng slide 27 |
| Test runner | `npm run cases` (`tools/lab.js`, `tools/lab/cases.js`) | puppeteer-core + Edge/Chrome có sẵn |

**Lệch đề:** khi có starter thật, các bản "starter" ở đây sẽ được thay bằng artifact của giảng viên;
loader, cổng, deploy và lab không phụ thuộc vào cách build bản starter.

## 3. Loader R1–R9 (slide 26)

| Mã | Đề yêu cầu | Code | Ca kiểm | Trạng thái |
|---|---|---|---|---|
| R1 | Đọc manifest khi khởi động và khi bấm thử lại, `cache: "no-store"` | `shell/shell.js:52`, `shell/loader.js:81` | F1: `/manifest.json` 2 → 3 khi thử lại | Đạt |
| R2 | Kiểm `contractMajor` trong manifest **trước** `import()`; sai → `INCOMPATIBLE` | `shell/loader.js:111` | F4: 0 request tới entry cart 2.0.0 | Đạt |
| R3 | Chờ tối đa 3 s → `TIMEOUT` | `shell/loader.js:28` | F2: fallback ở ≈ 3000 ms | Đạt |
| R4 | Mã lượt gắn với route; bỏ kết quả muộn → `LATE_IGNORED` | `shell/loader.js:59`, `:137`, `:207` | F2: response 10 s bị bỏ, có bản ghi | Đạt |
| R5 | Import bị từ chối → `LOAD_FAILED`; module sai hình dạng → `INVALID_MODULE` | `shell/loader.js:135`, `:139` | F1 (`LOAD_FAILED`), E2 (`INVALID_MODULE`, catalog 1.4.0-r5) | Đạt |
| R6 | `mount` trong try/catch; lỗi thì xóa DOM vẽ dở → `MOUNT_ERROR` | `shell/loader.js:145`, `:178` | F3: [root-innerHTML.html](evidence/F3/root-innerHTML.html) chỉ có fallback | Đạt |
| R7 | Chờ `unmount` của remote cũ trước khi mount remote mới | `shell/loader.js:77` | E2: unmount async 600 ms xong rồi cart mới `mount:start` ([lifecycle.json](evidence/E2/lifecycle.json)) | Đạt |
| R8 | Fallback trong vùng remote, có mã và nút thử lại | `shell/loader.js:248` | F1, F2, F3, F4 | Đạt |
| R9 | Gửi lỗi về `/__log/client` | `shell/loader.js:185` | F1 (1 bản ghi), F2, F3, F4 [client-log.json] | Đạt |

## 4. Cổng G1–G6 (slide 26) và cổng shell S1–S4 (nhóm thêm)

| Mã | Đề yêu cầu | Code | Kiểm | Trạng thái |
|---|---|---|---|---|
| G1 | Artifact và `remote-meta.json` tồn tại, sha256 khớp | `lib/gate.js:15` (kể cả digest lúc publish, nên sửa meta trên store cũng bị bắt) | unit test "G1: tệp bị sửa sau build…", "G1: sửa remote-meta.json ngay trong artifact store…" | Đạt |
| G2 | `contractMajor` thuộc danh sách shell hỗ trợ | `lib/gate.js:54` | F4, E1; unit test "Cổng: mỗi bản lỗi…" | Đạt |
| G3 | Bản thư viện shell cung cấp thỏa dải remote cần | `lib/gate.js:63` | unit test "G3: remote cần @shop/ds 4.0…", "semver…" | Đạt |
| G4 | Remote không đóng gói thư viện shell chia sẻ | `lib/gate.js:75` (`bundledPackages` + quét banner) | F5 ([bundledPackages.json](evidence/F5/bundledPackages.json)) | Đạt |
| G5 | Route của remote khớp bảng sở hữu route | `lib/gate.js:90` | unit test "G5: remote khai báo route của đội khác…" | Đạt |
| G6 | CSS của remote trong `[data-remote]` | `lib/gate.js:99`, `lib/css-scope.js` | F6 ([gate-1.6.0.txt](evidence/F6/gate-1.6.0.txt)); 3 unit test G6 | Đạt |
| S1 | Deploy shell: artifact shell nguyên vẹn | `lib/gate.js:118` | E1 | Đạt |
| S2 | Shell mới hỗ trợ major của **mọi** remote trong manifest (câu hỏi kết thúc 8) | `lib/gate.js:118` | E1: chặn shell 2.6.0 hai lần; unit test "Shell: bỏ major 1…" | Đạt |
| S3 | Thư viện shell mới vẫn thỏa mọi remote | `lib/gate.js:118` | unit test "Shell: S3 chặn…" | Đạt |
| S4 | Bảng route của shell mới vẫn giao đúng route cho mọi remote | `lib/gate.js:118` | E1 (qua) | Đạt |

Cổng chạy **trước khi ghi manifest** (`lib/manifest.js:70`), cả khi deploy lẫn rollback. Bị từ chối thì
manifest không đổi và `deploy-log.jsonl` có dòng `rejected` kèm mã cổng (F4, F5, F6, E1).

## 5. Version (slide 27)

| Thành phần | Đề | Ở repo | Trạng thái |
|---|---|---|---|
| catalog 1.4.0 / 1.5.0 / 1.6.0 / 1.7.0 | starter | `teams/catalog/releases.json` | Đạt |
| catalog **1.6.1** | nhóm build: CSS có phạm vi, xóa `<style>` khi unmount | `teams/catalog/releases.json`: `promo.scoped.css`, bỏ cờ `keepStyleOnUnmount` | Đạt (F6 bản sửa) |
| cart 1.3.0 / 1.4.0 / 1.5.0 / 2.0.0 | starter | `teams/cart/releases.json` | Đạt |
| cart **1.4.1** | nhóm build: `@shop/ds` external | `teams/cart/releases.json`: không có cờ `bundleShared` | Đạt (F5 bản sửa) |
| cart **1.5.1** | nhóm build: `unmount` hủy listener | `teams/cart/src/remote.js:75` | Đạt (F7 bản sửa) |
| Không sửa artifact có sẵn | bản sửa là version mới | `lib/artifacts.js:25`: publish lại khác một byte → `E_IMMUTABLE` (mã thoát 3) | Đạt, unit test "Artifact bất biến…" |
| shell 2.5.0, 2.6.0; catalog 2.0.0 | (nhóm thêm cho E1) | `shell/releases.json`, `teams/catalog/releases.json` | Đạt |

## 6. Ca H0, F1–F8 (slide 28) và E1–E2

Mỗi ca có `evidence/<ca>/result.md` (bảng *cần thấy / thấy*), `commands.txt`, `console.txt` và các tệp đề
gọi tên. Ma trận chi tiết: [docs/MA-TRAN-CA.md](docs/MA-TRAN-CA.md).

| Ca | Kết quả bắt buộc của đề | Bằng chứng đề yêu cầu → tệp | Trạng thái |
|---|---|---|---|
| H0 | Badge 1; giỏ có T-01; Back giữ URL và bộ lọc; console sạch; mỗi entry một request | Output test, request log, console → [H0/](evidence/H0/result.md) | Đạt 5/5 |
| F1 | Fallback `LOAD_FAILED` trong 3 s + sai số; phần còn lại dùng được; 1 bản ghi `/__log/client`; Thử lại hiển thị catalog; ghi lại có request mới không | → [F1/](evidence/F1/result.md): có gửi request mới (404 → 200) | Đạt 6/6 |
| F2 | Giây 3 `TIMEOUT`; giây 4 cart; sau giây 10 không có catalog, có `LATE_IGNORED` | Timeline, request log, DOM sau 10 s → [F2/](evidence/F2/result.md) | Đạt 5/5 |
| F3 | `MOUNT_ERROR`; phần tử gốc chỉ còn fallback; phần còn lại dùng được | innerHTML phần tử gốc, client log → [F3/](evidence/F3/result.md) | Đạt 5/5 |
| F4 | Cổng từ chối G2; manifest không đổi; sửa tay → 0 request tới 2.0.0, `INCOMPATIBLE` | deploy-log, manifest trước/sau, request log → [F4/](evidence/F4/result.md) | Đạt 6/6 |
| F5 | Cổng từ chối G4; sửa tay → fallback trong vùng cart, `NotSupportedError`, header vẫn dùng được; 1.4.1 chỉ một request tới ds | bundledPackages, console, request log → [F5/](evidence/F5/result.md) | Đạt 6/6 |
| F6 | 1.6.0: ghi lại giá trị đổi, G6 từ chối; 1.6.1: 3 lần đo giống nhau, không còn `<style>` | computed style, output cổng, ảnh **hai bản** → [F6/](evidence/F6/result.md) | Đạt 5/5 |
| F7 | 1.5.0: `handlerCalls` tăng > 1; 1.5.1: đúng 1; Back/forward đúng; đăng xuất không còn dữ liệu u1; u2 thấy giỏ u2 | handlerCalls **hai bản**, back/forward, DOM sau đăng xuất → [F7/](evidence/F7/result.md) | Đạt 6/6 |
| F8 | Hash shell giống nhau ở 3 tab; cart vẫn 1.3.0; tab B 1.7.0, tab C 1.4.0; tab A trước/sau tải lại; deploy-log 2 dòng ok | tabs, deploy-log, manifest, lệnh → [F8/](evidence/F8/result.md) | Đạt 8/8 |
| E1 | (nhóm thêm) Đổi contract major: shell trước, expand → migrate → contract; cổng chặn mọi thứ tự sai, kể cả rollback | → [E1/](evidence/E1/result.md) | Đạt 9/9 |
| E2 | (nhóm thêm) R5 `INVALID_MODULE`, R7 chờ unmount async | → [E2/](evidence/E2/result.md) | Đạt 4/4 |

Ảnh chỉ để minh họa; mọi kết luận dựa trên assertion (đúng ghi chú của slide 28).

## 7. Tiêu chí phản hồi (slide 29)

| Tiêu chí | "Đạt khi" theo đề | Ở đâu |
|---|---|---|
| Lựa chọn kiến trúc | So sánh bằng tiêu chí cụ thể, nêu chi phí và phương án ít thành phần hơn (modular monolith) | REPORT [§4.1](REPORT.md#41-tách-thành-micro-frontend) (tiêu chí tách, modular monolith + CODEOWNERS), [§4.2](REPORT.md#42-phương-pháp-tích-hợp-runtime-composition), [§4.3](REPORT.md#43-cơ-chế-ghép-es-module--import-map--manifest-json) |
| Contract | Route, xác thực, sự kiện, vòng đời được viết ra và có test; không store toàn cục | [docs/CONTRACT.md](docs/CONTRACT.md), [shell/contract.d.ts](shell/contract.d.ts); test: H0 (route), F7 (vòng đời, đăng xuất), G5; không có store toàn cục (CONTRACT §5) |
| Cô lập lỗi | F1, F2, F3 đúng mã fallback; phần còn lại dùng được; không mount kết quả muộn | F1, F2, F3 |
| Tương thích | Cổng chặn F4, F5 trước khi ghi manifest; shell kiểm lại trước `import()` | F4, F5 (manifest trước/sau giống nhau); `shell/loader.js:111` |
| CSS và dependency | Computed style của shell không đổi; request log chỉ một request tới ds | F6 (1.6.1), F5 (1.4.1), H0 |
| Deploy riêng | Hash shell giữ nguyên qua deploy và rollback; nêu đúng trường hợp phải deploy shell | F8 (hash 3 tab); [docs/DEPLOY-RIENG.md](docs/DEPLOY-RIENG.md), REPORT [§7.5](REPORT.md#75-khi-nào-shell-phải-deploy-trước-đổi-contract-major-e1), E1 |
| Bằng chứng | Assertion, request log, manifest trước và sau; kết luận của agent đã được đối chiếu | `evidence/<ca>/`; REPORT [§9](REPORT.md#9-lỗi-đã-gặp-và-cách-sửa) (các chỗ agent kết luận sai, phát hiện nhờ test) |
| Trình bày một trường hợp; mở được đoạn mã | Kiểm contract trước `import()`, mã lượt, hủy listener trong `unmount`, cổng G2 | `shell/loader.js:111`; `shell/loader.js:59`; `teams/cart/src/remote.js:75`; `lib/gate.js:54` (README §8 liệt kê) |

## 8. Câu hỏi kết thúc (slide 30)

Cả 8 câu trả lời ở REPORT [§11](REPORT.md#11-trả-lời-câu-hỏi-kết-thúc). Câu nào kiểm được bằng chạy thật
thì có trỏ tới ca:

| Câu | Ca chứng minh |
|---|---|
| 1. Cart đổi tên thông tin shell cấp | E1 |
| 2. Cart 404 khi đang ở /products | F1 (cùng cơ chế, với catalog) |
| 3. Catalog về ở giây 10 | F2 |
| 4. Thông báo không kèm danh sách | F7 (badge và trang giỏ tự hỏi Cart API) |
| 5. Tab mở từ trước sau rollback | F8 (tab B) |
| 6. Hai đội một repo | Tài liệu (REPORT §4.1) |
| 7. Vì sao không iframe | Tài liệu (REPORT §4.2) |
| 8. Shell bỏ major 1 khi catalog còn dùng | E1, unit test "Shell: bỏ major 1…" |

## 9. Kiểm tra riêng phần deploy

Ngoài các ca của đề, nhóm tự soát những tính chất một quy trình deploy phải có. Bốn lỗi đầu được tìm ra
khi soát, tái hiện bằng test trước khi sửa (REPORT §9):

| Tính chất | Hiện thực | Kiểm |
|---|---|---|
| Artifact bất biến theo version | `lib/artifacts.js:25`; HTTP `immutable` cho `/artifacts/` | unit test "Artifact bất biến…" |
| Sửa artifact hoặc meta trên store bị phát hiện | G1 so digest lúc publish | unit test "G1: sửa remote-meta.json…" |
| Deploy lại đúng bản đang chạy là no-op | `lib/manifest.js:70` (`result: "noop"`) | unit test "Deploy lại đúng version…" |
| Ghi manifest nguyên tử, tuần tự | `lib/fsx.js` (tmp + rename), `lib/lock.js:8` | unit test "Không khóa… mất một cập nhật", "Có khóa… đều được ghi" |
| Rollback qua cùng cổng | `lib/manifest.js:112` | unit test "Rollback cũng qua cổng…"; E1 (G2 chặn rollback cart) |
| Rollback được sau khi manifest bị sửa tay | `lib/manifest.js:112`, `:126` (dòng `manual-edit`) | unit test "Sửa manifest tay…" |
| Shell là artifact có version, deploy qua manifest, có cổng | `lib/build.js` (`buildShell`), `lib/gate.js:118` | E1; F8 (hash shell) |
| Mọi kết quả đều được ghi | `deploy-log.jsonl`: `ok` / `rejected` / `noop` / `unchecked` | F4, F8, E1 `deploy-log.jsonl` |
| Deploy có hiệu lực ở lần tải sau, không cần build lại shell | manifest và `index.html` `no-cache`; artifact `immutable` | F8 (tab B, tab C) |

## 10. Điều chưa làm hoặc làm khác đề

| Điểm | Lý do |
|---|---|
| Không dùng starter của giảng viên | Starter chưa phát; nhóm dựng lại theo slide 25–27 (§2) |
| Dữ liệu giỏ và session nằm trong bộ nhớ máy chủ | Đủ cho lab; `POST /__reset` nạp lại từ `data/`. Triển khai thật cần CSDL (REPORT §7.8, §10) |
| Một máy chủ phục vụ cả shell, remote và API | Lab chạy trên một máy; REPORT §7.8 ánh xạ sang CDN + object storage |
| Không có CI thật | Cổng chạy trong CLI `npm run mf -- deploy`; REPORT §7.8 nêu cách đặt vào pipeline |
| Loader không bắt lỗi xảy ra sau khi mount | Đúng ranh giới đề đặt (CONTRACT §8) |
