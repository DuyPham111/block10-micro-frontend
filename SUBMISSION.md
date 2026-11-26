# SUBMISSION · Gói nộp Block 10

| | |
|---|---|
| Tệp nộp | `7-Block10-23127045-23127102-23127159-23127183-23127393.zip` |
| Nhóm | 07 |
| MSSV | 23127045 · 23127102 · 23127159 · 23127183 · 23127393 |
| Chủ đề | Block 10 — Micro frontend và independent deployment (ShopLite) |

## 1. Gói gồm những gì

Gói là đúng nội dung commit của repo, tạo bằng `git archive`, nên không lẫn tệp tạm hay tệp chỉ có trên
máy nhóm. Mọi tệp nằm trong một thư mục gốc cùng tên với tệp ZIP.

| Đề yêu cầu | Trong gói |
|---|---|
| Mã nguồn | `shell/`, `teams/catalog/`, `teams/cart/`, `shared/ds/`, `server/`, `lib/`, `tools/`, `tests/`, `package.json`, `package-lock.json` |
| Data | `data/` (dữ liệu ban đầu), `evidence/` (dữ liệu đo được của 11 ca + output test) |
| README.md hướng dẫn triển khai | `README.md` |
| REPORT.md, REPORT.html | `REPORT.md`, `REPORT.html` (dựng từ REPORT.md, mở offline được) |
| Khác | `AUDIT.md` (đối chiếu yêu cầu ↔ code ↔ bằng chứng), `docs/` (contract, ma trận ca, bảng deploy riêng), `CHECKSUMS.sha256` |

**Không có trong gói**, và sinh lại được bằng lệnh:

| Thư mục | Vì sao không nộp | Sinh lại |
|---|---|---|
| `node_modules/` | Chỉ có `puppeteer-core` (devDependency, để chạy lab); tải theo `package-lock.json` | `npm ci` |
| `.state/` | Artifact store, manifest, deploy-log của máy chủ chính: kết quả của build, không phải mã nguồn | `npm run setup` |
| `.lab-state/` | Trạng thái của máy chủ thực hành lúc chạy lab | `npm run cases` |

## 2. Cách tạo gói

```powershell
git archive --format=zip --prefix=7-Block10-23127045-23127102-23127159-23127183-23127393/ -o ../7-Block10-23127045-23127102-23127159-23127183-23127393.zip HEAD
```

Trước đó: `npm run evidence` (bằng chứng mới), `npm run report` (REPORT.html), `npm run checksums`
(CHECKSUMS.sha256), commit.

## 3. Kiểm gói sau khi giải nén

Chạy trong thư mục vừa giải nén, theo đúng thứ tự (bước 1 phải chạy trước khi bước 5 ghi đè `evidence/`):

```powershell
npm run checksums -- --check
```

```powershell
npm ci
```

```powershell
npm test
```

```powershell
npm run setup
```

```powershell
npm run cases
```

Bước 5 cần Edge hoặc Chrome đã cài. Không có trình duyệt thì bước 1–4 vẫn chạy được, vì `npm test`
không cần trình duyệt và không cần thư viện nào ngoài Node.

## 4. Kết quả kiểm gói (26/11/2026)

Giải nén ZIP vào một thư mục trống ngoài repo, chạy các bước ở §3 cùng các lệnh trong README. Môi trường:
Windows 11, Node 22.16.0, npm 11.7.0, Edge 158.

**Lần 1** (commit `f201436`) tìm ra một lỗi: `npm run setup` gọi `mf.js reset`, lệnh không tồn tại (mã
thoát 1). Trên máy nhóm lỗi này không lộ ra, vì `.state/` đã có sẵn và lab tự dựng state riêng. Đã sửa
và ghi vào REPORT §9.9.

**Lần 2** (commit `5043435`, sau khi sửa), trên bản giải nén mới:

| Bước | Kết quả |
|---|---|
| `npm run checksums -- --check` | 150 tệp khớp |
| `npm ci` | exit 0, 0 lỗ hổng |
| `npm test` | 23/23 pass |
| `npm run setup` (chạy hai lần) | exit 0; manifest H0 rev 1: shell 2.3.0, catalog 1.4.0, cart 1.3.0 |
| `npm run mf -- release` / `deploy` / `rollback catalog 1.6.1` | exit 0; rev 2 rồi rev 3 |
| `npm run mf -- deploy cart 2.0.0` trước shell | exit 2, G2 từ chối, manifest giữ rev 3 |
| `release` + `deploy shell 2.5.0`, rồi `deploy cart 2.0.0` | exit 0; S2–S4 qua; rev 5 |
| `npm run mf -- gate catalog 1.6.0` | exit 2, G6 chỉ ra dòng 55 `:root`, 58 `.btn`, 62 `.ct-promo` |
| `npm run mf -- verify` | mọi artifact trong store còn nguyên |
| `npm start` (`PORT=4410`) | `/__health` báo shell 2.5.0; `/products` 200 `no-cache`, nạp `/artifacts/shell/2.5.0/`; artifact cart 2.0.0 `immutable` |
| `npm run fault -- catalog 404`, `-- reset` | entry catalog trả 404; reset về manifest H0 |
| `npm run cases` | 11/11 ca đạt, 65/65 phép kiểm (lần 1 cũng 11/11) |

**Lần 3** (commit `21ca2e9`), sau khi REPORT §4 được bổ sung dòng "đánh đổi" và "bằng chứng" cho cả 23
lựa chọn (chỉ đổi REPORT.md, REPORT.html), giải nén lại từ đầu:
- `npm run checksums -- --check`: 150 tệp khớp;
- `npm ci`, `npm run setup`: exit 0;
- `npm test`: 23/23;
- `npm run cases`: 11/11 ca;
- `npm start`, luồng H0 bằng tay (lần chạy trước trên cùng mã): đăng nhập u1, thêm T-01, sang /cart, Back
  giữ `/products?category=tea&page=2`, badge 1, console không lỗi;
- REPORT.html mở từ bản giải nén: mục lục 46 mục đều trỏ đúng, 4 ảnh tải được.

Commit cuối chỉ khác commit `21ca2e9` ở hai tệp: mục này của SUBMISSION.md và CHECKSUMS.sha256.
