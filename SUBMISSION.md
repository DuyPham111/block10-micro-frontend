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
