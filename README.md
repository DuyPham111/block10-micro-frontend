# Block 10 — Micro frontend và independent deployment (ShopLite)

Web Nâng Cao, tuần 8, block 10. Nhóm 07.

**ShopLite: một trang, ba đội.**
- **platform** giữ shell: header, đăng nhập, bảng route, badge, design system `@shop/ds`, manifest.
- **catalog** phát hành `/products`.
- **cart** phát hành `/cart` cùng Cart API.

Shell ghép hai remote lúc chạy bằng ES module + import map + manifest. Mỗi đội — kể cả shell — deploy
và rollback bằng một dòng manifest, qua cổng kiểm tra, không build lại phần khác.

Bám theo đề thực hành:
- loader **R1–R9**, cổng **G1–G6**, ca **H0, F1–F8**;
- bản do nhóm build: catalog 1.6.1, cart 1.4.1, cart 1.5.1;
- bảng "Thay đổi nào deploy riêng được".

Nhóm thêm: deploy shell với cổng **S1–S4** (câu hỏi kết thúc 8), catalog 2.0.0, khóa ghi manifest,
và hai ca **E1** (đổi contract major), **E2** (R5, R7).

## Đọc theo thứ tự

| Tệp | Nội dung |
|---|---|
| **README.md** (tệp này) | Triển khai, chạy thử, phát hành, tái tạo bằng chứng, sự cố |
| [REPORT.md](REPORT.md) / [REPORT.html](REPORT.html) | Báo cáo: kết quả cuối cùng, **23 lựa chọn** "Nhóm chọn / Không chọn vì / Đánh đổi", deploy và rollback chi tiết, lỗi đã sửa, câu hỏi kết thúc |
| [AUDIT.md](AUDIT.md) | Đối chiếu từng yêu cầu của đề ↔ nơi hiện thực ↔ bằng chứng |
| [evidence/SUMMARY.md](evidence/SUMMARY.md) | Kết quả 11 ca, 65 phép kiểm; mỗi ca một thư mục `evidence/<ca>/` |
| [docs/CONTRACT.md](docs/CONTRACT.md), [shell/contract.d.ts](shell/contract.d.ts) | Contract shell ↔ remote bằng lời và bằng kiểu TypeScript |
| [docs/DEPLOY-RIENG.md](docs/DEPLOY-RIENG.md) | Bảng nộp: thay đổi nào deploy riêng được |
| [docs/MA-TRAN-CA.md](docs/MA-TRAN-CA.md) | H0, F1–F8, E1–E2: cách dựng, kết quả bắt buộc, tệp bằng chứng; bảng các version |
| [data/README.md](data/README.md) | Dữ liệu mẫu |
| [SUBMISSION.md](SUBMISSION.md) | Thông tin gói nộp, cách tạo gói, kiểm tra checksum |

## 1. Môi trường

| Thành phần | Yêu cầu | Đã thử |
|---|---|---|
| Node.js | ≥ 22 (dùng `fetch`, `node:test`, ES module) | 22.16.0 |
| npm | đi kèm Node | 11.7.0 |
| Trình duyệt (chỉ để chạy lab e2e) | Microsoft Edge hoặc Google Chrome đã cài sẵn | Edge 158 |
| Hệ điều hành | Windows, macOS, Linux | Windows 11 |
| Cổng | 4310 (ứng dụng), 4321 (lab), chỉ nghe `127.0.0.1` | — |

Lúc chạy không cần thư viện nào (`dependencies` rỗng). `puppeteer-core` (devDependency) chỉ dùng để lab
điều khiển trình duyệt có sẵn; nó không tải trình duyệt về.

## 2. Triển khai (3 lệnh)

```powershell
npm ci
```

```powershell
npm run setup
```

```powershell
npm start
```

Mở http://127.0.0.1:4310, bấm **Đăng nhập u1**.

- `npm ci`: cài đúng phiên bản trong `package-lock.json`.
- `npm run setup`:
  - xóa `.state/`;
  - build và publish các artifact của starter: shell 2.3.0; catalog 1.4.0, 1.5.0, 1.6.0, 1.7.0;
    cart 1.3.0, 1.4.0, 1.5.0, 2.0.0;
  - ghi manifest H0 (shell 2.3.0, catalog 1.4.0, cart 1.3.0).
- `npm start`: chạy máy chủ thực hành.
  - Host của shell, artifact store (`/artifacts/*`), API của các đội.
  - Các route thực hành `/__*`.

Không cần khởi động lại máy chủ khi deploy hay rollback: máy chủ đọc manifest ở mỗi request.

### Biến môi trường

| Biến | Mặc định | Ý nghĩa |
|---|---|---|
| `PORT` | `4310` | Cổng máy chủ |
| `HOST` | `127.0.0.1` | Địa chỉ lắng nghe. Các route `/__*` vẫn chỉ nhận request từ loopback |
| `MF_STATE_DIR` | `.state` | Nơi chứa artifact store, manifest, deploy-log. Lab dùng `.lab-state`, unit test dùng thư mục tạm |
| `LAB_PORT` | `4321` | Cổng máy chủ riêng của lab |
| `BROWSER_PATH` | tự dò Edge/Chrome | Đường dẫn trình duyệt cho lab nếu không tự dò được |
| `SHOP_URL` | `http://127.0.0.1:4310` | Máy chủ mà `npm run fault` điều khiển |
| `MF_PAUSE_BEFORE_WRITE_MS`, `MF_NO_LOCK` | — | Chỉ dùng trong test để chứng minh tác dụng của khóa manifest |

## 3. Dùng thử luồng H0 bằng tay

1. Đăng nhập u1, mở http://127.0.0.1:4310/products?category=tea&page=2.
2. Thêm **T-01**; badge trên header lên 1.
3. Bấm **Giỏ hàng**: giỏ có T-01. Bấm Back: URL và bộ lọc giữ nguyên.

Chân trang có **Bảng shell**:
- bản shell và mã bản build;
- version từng remote theo manifest;
- trạng thái, mã lượt, mã lỗi;
- số listener `cart:changed`.

## 4. Phát hành như một đội

`<thành phần>` là `catalog`, `cart` hoặc `shell`.

```powershell
npm run mf -- release catalog 1.6.1
```

```powershell
npm run mf -- deploy catalog 1.6.1
```

```powershell
npm run mf -- rollback catalog
```

- `release` = build từ mã nguồn + publish vào artifact store. Artifact không bao giờ bị ghi đè
  (publish lại khác nội dung → `E_IMMUTABLE`).
- `deploy`:
  1. khóa manifest;
  2. chạy cổng: **G1–G6** cho remote, **S1–S4** cho shell;
  3. ghi manifest nguyên tử;
  4. ghi `.state/deploy-log.jsonl`, **kể cả khi bị từ chối**.

  Deploy lại đúng version đang chạy là no-op.
- `rollback` = deploy bản trước (lấy từ deploy-log), qua cùng cổng.
- Tải lại trang là thấy bản mới; tab đang mở giữ bản đã tải cho tới khi tải lại.

Đổi contract major, ví dụ cart 2.0.0 dùng `ctx.router.push`: **shell deploy trước**. Thứ tự đầy đủ
trong REPORT §7.5:

```powershell
npm run mf -- release shell 2.5.0
```

```powershell
npm run mf -- deploy shell 2.5.0
```

```powershell
npm run mf -- deploy cart 2.0.0
```

Các lệnh khác:

| Lệnh | Việc |
|---|---|
| `npm run mf -- status` | Manifest hiện tại: bản shell, version từng remote |
| `npm run mf -- log` | Deploy-log |
| `npm run mf -- gate <thành phần> <version>` | Chạy thử cổng, không ghi gì |
| `npm run mf -- verify` | Kiểm digest mọi artifact trong store |
| `npm run mf -- edit-manifest <remote> <version>` | Mô phỏng **sửa manifest bằng tay**, không qua cổng (đề F4–F6) |
| `npm run mf -- h0` | Ghi lại manifest H0 |

Mã thoát: `0` ok · `2` cổng từ chối · `3` ghi đè artifact · `1` lỗi khác. Dùng được trực tiếp làm bước
của CI (REPORT §7.8).

## 5. Máy chủ thực hành

Các route này chỉ nhận request từ loopback.

| Route | Việc |
|---|---|
| `POST /__faults` | `{"remote":"catalog","status":404}` hoặc `{"remote":"catalog","delayMs":10000}`: tạo lỗi cho entry của một remote. `DELETE /__faults` để tắt |
| `GET /__log` | Request log: đường dẫn, status, mốc bắt đầu và kết thúc (ms) |
| `POST /__log/client`, `GET /__log/client` | Lỗi loader gửi về (R9) |
| `POST /__reset` | Đặt lại giỏ hàng, session, fault, log và manifest H0 |
| `GET /__health` | pid, bản shell đang deploy, mã bản build |

Lệnh ngắn khi demo:

| Lệnh | Việc |
|---|---|
| `npm run fault -- catalog 404` | Entry của catalog trả 404 |
| `npm run fault -- catalog delay 10000` | Entry của catalog trả chậm 10 giây |
| `npm run fault -- off` | Tắt mọi fault |
| `npm run fault -- reset` | Gọi `POST /__reset` |
| `npm run fault -- client` | In `/__log/client` |
| `npm run fault -- requests catalog` | In request log, lọc theo chuỗi |

## 6. Kiểm thử và tái tạo bằng chứng

```powershell
npm test
```

```powershell
npm run evidence
```

```powershell
npm run report
```

- `npm test`: **23 unit test**, không cần trình duyệt. Kiểm:
  - cổng trên từng version, sửa meta trong store, no-op;
  - rollback (cả sau sửa tay và khi shell đã bỏ major);
  - chuỗi shell expand → contract, S3;
  - artifact bất biến, khóa (có và không có), phạm vi CSS, semver.
- `npm run evidence`: chạy `npm test` và cả **11 ca** H0, F1–F8, E1, E2. Lab dùng máy chủ riêng ở cổng
  4321 với Edge/Chrome headless, `POST /__reset` trước mỗi ca. Ghi ra:
  - `evidence/test-output.txt`, `evidence/cases-output.txt`;
  - `evidence/SUMMARY.md`;
  - mỗi ca một thư mục `evidence/<ca>/`: `result.md`, `commands.txt`, `console.txt`, các tệp đề yêu cầu
    (`deploy-log.jsonl`, manifest trước/sau, request log, `/__log/client`…), ảnh.
- Chỉ chạy lab: `npm run cases` (hoặc vài ca: `npm run cases -- F2 E1`). Thêm `--headed` để xem trình
  duyệt chạy.
- `npm run report`: dựng lại `REPORT.html` từ `REPORT.md`.

## 7. Triển khai thật

Lab gói mọi vai vào một máy. Cách ánh xạ sang hạ tầng thật (object storage + CDN cho artifact, manifest
`no-cache`, mỗi đội một job CI chạy cổng, ghi manifest có điều kiện thay cho tệp khóa, cookie `Secure`)
ở [REPORT §7.8](REPORT.md#78-triển-khai-thật-lab-ánh-xạ-sang-hạ-tầng-thế-nào).

## 8. Mở nhanh khi trình bày (đề, slide 29)

| Cần mở | Ở đâu |
|---|---|
| Kiểm tra contract trước `import()` (R2) | [shell/loader.js:111](shell/loader.js) |
| Mã lượt gắn với route (R4), bỏ kết quả về muộn | [shell/loader.js:59](shell/loader.js), [shell/loader.js:207](shell/loader.js) |
| Hủy đăng ký listener trong `unmount` (cart 1.5.1) | [teams/cart/src/remote.js:75](teams/cart/src/remote.js) |
| Cổng G2 | [lib/gate.js:54](lib/gate.js) |
| Cổng deploy shell S2 (câu hỏi 8) | [lib/gate.js:118](lib/gate.js) |
| Chờ `unmount` của remote cũ (R7) | [shell/loader.js:77](shell/loader.js) |
| Khóa ghi manifest | [lib/lock.js](lib/lock.js), [lib/manifest.js:105](lib/manifest.js) |

## 9. Cấu trúc thư mục

```
shell/                  đội platform — mã nguồn shell
  releases.json         các bản shell: 2.3.0 (major 1), 2.5.0 (major 1+2), 2.6.0 (major 2)
  contract.d.ts         contract viết thành kiểu TypeScript
  index.html            khung trang; server chèn import map, mã bản build, platform/routes/events
  routes.json           bảng route và chủ của từng route (shell định tuyến; cổng G5, S4 đọc)
  events.json           thông báo đã đăng ký: cart:changed (không kèm dữ liệu)
  loader.js             R1–R9
  shell.js              router, header, badge, đăng nhập, ctx cho remote
  bus.js auth.js semver.js devpanel.js shell.css
shared/ds/3.2.0/        @shop/ds: ds-button, ds-badge, token --ds-color-*
teams/<đội>/            catalog · cart
  src/                  mã nguồn; khối /*#if cờ*/ dựng các bản lỗi
  releases.json         các version, ai build (starter / nhóm / test), cờ
data/                   dữ liệu mẫu: sản phẩm, người dùng, giỏ ban đầu
lib/                    build, artifact store, cổng G1–G6 + S1–S4, manifest + deploy-log, khóa
tools/mf.js             CLI phát hành (release, deploy, rollback…)
tools/fault.js          điều khiển máy chủ thực hành khi demo
tools/lab.js, lab/      chạy H0, F1–F8, E1–E2, ghi evidence/<ca>/
tools/evidence.js       chạy unit test + lab, ghi output vào evidence/
tools/build-report.js   REPORT.md → REPORT.html
tools/checksums.js      sinh CHECKSUMS.sha256
server/                 máy chủ thực hành: host shell, artifact store, API, route /__*
tests/                  node:test
evidence/               bằng chứng của lần chạy gần nhất
.state/                 (sinh ra khi chạy) dist, artifacts, manifest.json, deploy-log.jsonl
```

## 10. Sự cố thường gặp

| Hiện tượng | Cách xử lý |
|---|---|
| Trang trả `{"error":"no_shell"}` hoặc `no_manifest` | Chưa setup: `npm run setup` |
| `EADDRINUSE` khi `npm start` | Cổng 4310 đang bận: đặt `PORT=4311` (PowerShell: `$env:PORT=4311; npm start`) |
| Lab báo không tìm thấy Edge/Chrome | Đặt `BROWSER_PATH` tới tệp chạy của trình duyệt |
| Lab treo hoặc Edge thoát ngay khi chạy trong sandbox (Git Bash của một số công cụ) | Chạy `npm run cases` từ PowerShell hoặc Terminal thường |
| `E_LOCKED: manifest đang bị lệnh khác giữ` | Một lệnh khác đang deploy; chờ. Nếu tiến trình trước bị kill, khóa cũ tự hết hạn sau 60 s (hoặc xóa `.state/manifest.lock`) |
| `E_IMMUTABLE` khi publish | Đúng thiết kế: không ghi đè artifact; tăng version |
| `E_GATE` (exit 2) | Đọc dòng ✗ của cổng; deploy-log có dòng `rejected` kèm lý do |
| Windows từ chối cổng trong dải 55377–55476 | Dải Hyper-V giữ riêng; dùng cổng mặc định 4310/4321 |

## 11. Nguồn gốc và giới hạn

- **Starter.** Đề làm trên starter của giảng viên; nhóm chưa có starter nên dựng lại cùng cấu trúc và cùng
  tên mã. Các bản "starter" được tạo từ mã nguồn bằng cờ build.
- **Coding agent.** Repo được dựng cùng coding agent (Claude Code). Mọi kết luận dựa trên output của
  `npm test` và `npm run cases` chạy thật, đã đối chiếu với "kết quả cần đạt" của đề. Các lỗi agent bỏ
  sót mà test bắt được ghi ở REPORT §9.
- **Giới hạn còn lại.** Xem REPORT §10.
