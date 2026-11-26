# REPORT · Block 10: Micro frontend và independent deployment (ShopLite)

Nhóm 07 · 23127045 · 23127102 · 23127159 · 23127183 · 23127393

Báo cáo này giải thích **các lựa chọn của nhóm dẫn tới kết quả cuối cùng**: chọn gì, không chọn gì,
vì sao, và chấp nhận đánh đổi nào.

- Mọi con số lấy từ lượt chạy thật `npm run evidence`, lưu trong [evidence/](evidence/). Tổng hợp ở
  [evidence/SUMMARY.md](evidence/SUMMARY.md); mỗi ca có thư mục riêng `evidence/<ca>/`.
- Bản HTML: [REPORT.html](REPORT.html), dựng từ chính tệp này bằng `npm run report`, mở offline được.
- Đối chiếu từng yêu cầu của đề với nơi hiện thực và bằng chứng: [AUDIT.md](AUDIT.md). Hướng dẫn
  triển khai: [README.md](README.md).

## Mục lục

1. [Kết quả cuối cùng](#1-kết-quả-cuối-cùng)
2. [Bài toán và phạm vi](#2-bài-toán-và-phạm-vi)
3. [Kiến trúc tổng thể](#3-kiến-trúc-tổng-thể)
4. [Các lựa chọn và lý do](#4-các-lựa-chọn-và-lý-do)
5. [Bảng tóm tắt lựa chọn](#5-bảng-tóm-tắt-lựa-chọn)
6. [R1–R9, G1–G6, S1–S4: ở đâu trong code, kiểm bằng ca nào](#6-r1r9-g1g6-s1s4-ở-đâu-trong-code-kiểm-bằng-ca-nào)
7. [Deploy và rollback](#7-deploy-và-rollback)
8. [Kiểm thử và bằng chứng](#8-kiểm-thử-và-bằng-chứng)
9. [Lỗi đã gặp và cách sửa](#9-lỗi-đã-gặp-và-cách-sửa)
10. [Giới hạn và hướng phát triển](#10-giới-hạn-và-hướng-phát-triển)
11. [Trả lời câu hỏi kết thúc](#11-trả-lời-câu-hỏi-kết-thúc)
12. [Kết luận](#12-kết-luận)
13. [Phụ lục: môi trường và phiên bản](#phụ-lục-môi-trường-và-phiên-bản)

## 1. Kết quả cuối cùng

| Đại lượng | Kết quả | Minh chứng |
|---|---|---|
| H0, F1–F8 đạt "kết quả cần đạt" của đề | **9/9 ca** | [SUMMARY.md](evidence/SUMMARY.md) |
| Ca nhóm thêm: E1 (đổi contract major, shell deploy trước), E2 (R5, R7) | **2/2 ca** | [E1](evidence/E1/result.md), [E2](evidence/E2/result.md) |
| Tổng phép kiểm, mỗi phép ghi "cần thấy" và "thấy" | **65/65** | [SUMMARY.md](evidence/SUMMARY.md) |
| Unit test (cổng, deploy, rollback, khóa, bất biến, CSS, semver) | **23/23** | [test-output.txt](evidence/test-output.txt) |
| H0: mỗi entry một request, kể cả sau khi Back gắn lại catalog | catalog **1**, cart **1**, `@shop/ds` **1** | [H0/request-log.json](evidence/H0/request-log.json) |
| F2: catalog trễ 10 s, người dùng sang /cart ở giây 4 | TIMEOUT ở **≈ 3 000 ms**, cart hiện ở **≈ 4 000 ms**, response catalog ở **≈ 10 000 ms** bị bỏ (`LATE_IGNORED`) | [F2/timeline.json](evidence/F2/timeline.json) |
| F4: cart 2.0.0 cần contract major 2 | Cổng từ chối **G2**, manifest **không đổi**; sửa tay manifest thì **0 request** tới entry 2.0.0, fallback `INCOMPATIBLE` | [F4/](evidence/F4/result.md) |
| F6: CSS toàn cục của catalog 1.6.0 | Nút giỏ của shell **16px → 32px**, nền **#765343 → #c00**; bản 1.6.1 đo 3 lần **giống hệt**, không còn `<style>` sau unmount | [F6/computed-style.json](evidence/F6/computed-style.json) |
| F7: listener không được hủy | handlerCalls: 1.5.0 tăng **5**, 1.5.1 tăng **đúng 1** | [F7/handler-calls.json](evidence/F7/handler-calls.json) |
| F8: deploy catalog 1.7.0 rồi rollback | Hash shell **giống nhau ở 3 tab**; tab B 1.7.0, tab C 1.4.0; deploy-log **2 dòng ok** | [F8/tabs.json](evidence/F8/tabs.json), [F8/deploy-log.jsonl](evidence/F8/deploy-log.jsonl) |
| E1: đổi contract major | Shell 2.6.0 bị **S2** chặn khi remote còn major 1; đúng thứ tự shell 2.5.0 → cart, catalog 2.0.0 → shell 2.6.0 thì qua; rollback cart lúc đó bị **G2** chặn | [E1/deploy-log.jsonl](evidence/E1/deploy-log.jsonl) |
| Khóa ghi manifest | Không khóa: 2 deploy song song **mất 1**; có khóa: **cả 2** được ghi | unit test 18, 19 |

Các con số đếm (số request, số bản ghi, handlerCalls, version, mã bản build) giống nhau ở mọi lần
chạy; số mili giây lệch nhẹ giữa các lần.

### 1.1 Đối chiếu với yêu cầu nộp

| Yêu cầu của thầy | Đáp ứng ở đâu |
|---|---|
| Mã nguồn | `shell/`, `teams/catalog/`, `teams/cart/`, `shared/ds/`, `server/`, `lib/`, `tools/`, `tests/` |
| Data | [`data/`](data/README.md): sản phẩm, người dùng, giỏ ban đầu; dữ liệu đo được của 11 ca ở [`evidence/`](evidence/SUMMARY.md) |
| README.md hướng dẫn triển khai | [README.md](README.md): môi trường, cài đặt, chạy, biến môi trường, phát hành từng đội, triển khai thật, sự cố thường gặp |
| REPORT.md giải thích lựa chọn "chọn X vì…, không chọn Y vì…" | [§4](#4-các-lựa-chọn-và-lý-do): **23 lựa chọn**, mỗi lựa chọn có *Nhóm chọn / Không chọn vì / Đánh đổi chấp nhận / Ở đâu, bằng chứng*; [§5](#5-bảng-tóm-tắt-lựa-chọn) tóm tắt |
| Ví dụ "chọn stack … vì …" | [§4.20](#420-máy-chủ-nodejs-22-http-thuần-một-tiến-trình) (Node.js `http` thay vì Express), [§4.4](#44-remote-viết-bằng-javascript-thuần-không-framework-ui) (không framework UI) |
| Ví dụ "chọn công cụ … vì, các giải pháp khác bất lợi …" | [§4.3](#43-cơ-chế-ghép-es-module--import-map--manifest-json) (import map thay Module Federation/single-spa), [§4.22](#422-kiểm-thử-nodetest--puppeteer-core-điều-khiển-trình-duyệt-có-sẵn) (puppeteer-core thay Playwright) |
| Ví dụ "dùng … cho logging vì …, không dùng … vì …" | [§4.13](#413-báo-lỗi-phía-trình-duyệt-về-__logclient-kèm-mã-lượt), [§4.19](#419-deploy-logjsonl-ghi-mọi-kết-quả) |
| REPORT.html | [REPORT.html](REPORT.html), dựng bằng `npm run report` |
| Tên tệp nộp | `7-Block10-23127045-23127102-23127159-23127183-23127393.zip` (xem [SUBMISSION.md](SUBMISSION.md)) |

## 2. Bài toán và phạm vi

**ShopLite: một trang, ba đội.** Đội *platform* giữ shell (header, đăng nhập, bảng route, badge
giỏ hàng, design system `@shop/ds`, manifest, cổng kiểm tra). Đội *catalog* làm `/products` (bộ lọc
theo loại, phân trang). Đội *cart* làm `/cart` và Cart API.

Trước khi tách, ba đội sửa chung một repo và build một bundle: mỗi lần deploy hay rollback đều gồm
mã của cả ba đội, nên catalog sửa xong lỗi bộ lọc vẫn phải chờ chuyến phát hành chung. Mục tiêu là
**mỗi đội deploy và rollback phần của mình mà không build lại phần khác**, và **một phần hỏng không
kéo cả trang hỏng theo**.

Phạm vi theo đề thực hành:
- loader R1–R9;
- cổng G1–G6;
- deploy và rollback bằng manifest;
- ba bản sửa do nhóm build (catalog 1.6.1, cart 1.4.1, cart 1.5.1);
- assertion cho H0, F1–F8, cùng bảng "Thay đổi nào deploy riêng được".

Ngoài đề, nhóm thêm:
- deploy shell có cổng S1–S4, để trả lời câu hỏi kết thúc số 8 bằng mã chạy được;
- catalog 2.0.0, để đi hết expand → migrate → contract khi đổi contract major;
- khóa ghi manifest;
- hai ca E1, E2.

**Về starter.** Đề làm trên starter của giảng viên. Nhóm không có starter nên dựng lại cùng cấu trúc
và cùng tên mã (R1–R9, G1–G6, H0, F1–F8, các version catalog 1.4.0–1.7.0, cart 1.3.0–2.0.0, shell
2.3.0, `@shop/ds 3.2.0`). Các bản "starter" được tạo từ mã nguồn bằng cờ build (`teams/*/releases.json`);
mã lỗi cố ý chỉ có trong artifact của đúng version đó.

## 3. Kiến trúc tổng thể

```
Trình duyệt
  GET /products ─────────────► index.html của BẢN SHELL ĐANG DEPLOY (no-cache)
                               ├─ import map: "@shop/ds" → /shared/ds/3.2.0/ds.js   (immutable)
                               ├─ platform.json, routes.json, events.json của bản shell đó
                               └─ /artifacts/shell/<version>/shell.js, loader.js… (immutable)
  shell: đọc /manifest.json (no-store) ─► { shell, remotes: { catalog, cart } }
  loader: kiểm contractMajor + dải @shop/ds ─► import(/artifacts/<remote>/<version>/remote.js) ≤ 3 s
          ─► mount(<div data-remote="catalog">, ctx) ─► unmount() khi rời route
  remote: gọi /api/catalog, /api/cart (Cart API tự kiểm phiên); phát/nghe "cart:changed" qua ctx.events

Đội phát hành (CLI = pipeline của đội)
  build ─► remote-meta.json / shell-meta.json (sha256)
  publish ─► /artifacts/<thành phần>/<version>/ (không bao giờ ghi đè)
  deploy ─► khóa ─► cổng G1–G6 (remote) | S1–S4 (shell) ─► ghi manifest (nguyên tử) ─► deploy-log.jsonl
  rollback ─► deploy bản trước, qua cùng cổng
```

| Thành phần | Đội sở hữu | Mã |
|---|---|---|
| Shell: router, header, badge, đăng nhập, `ctx`, loader | platform | `shell/` (version: `shell/releases.json`) |
| Design system `@shop/ds` (`ds-button`, `ds-badge`, token `--ds-color-*`) | platform | `shared/ds/3.2.0/` |
| Remote catalog | catalog | `teams/catalog/` |
| Remote cart | cart | `teams/cart/` |
| Build, artifact store, cổng, manifest, khóa | platform (công cụ chung) | `lib/`, `tools/mf.js` |
| Máy chủ thực hành: host shell, artifact store, API, `/__faults`, `/__log`, `/__reset` | (môi trường lab) | `server/` |

## 4. Các lựa chọn và lý do

### 4.1 Tách thành micro frontend

- **Nhóm chọn:** tách theo miền nghiệp vụ thành shell + hai remote, vì ba đội cần deploy và rollback
  theo lịch riêng, ranh giới sản phẩm/giỏ hàng đã ổn định, và có đội platform duy trì shell, manifest,
  cổng.
- **Không chọn modular monolith** (một ứng dụng, quy tắc import và CODEOWNERS kiểm trong CI, feature
  flag): cách này giữ được ranh giới mã mà không có lỗi tải lúc chạy, nhưng mỗi lần deploy hay
  rollback vẫn gồm mã của cả ba đội — đúng thứ ShopLite cần bỏ. Nếu chỉ có một hai đội phát hành cùng
  nhịp, nhóm sẽ chọn modular monolith.
- **Đánh đổi chấp nhận:** thêm manifest, contract có version, cổng kiểm tra, test xuyên repo; lỗi ghép
  mà compiler bắt được khi build chung nay chỉ lộ ra lúc chạy, nên phải có cổng (§4.14) và loader (§4.11).
- **Bằng chứng:** F8 (deploy rồi rollback catalog, hash shell không đổi ở cả ba tab).

### 4.2 Phương pháp tích hợp: runtime composition

- **Nhóm chọn:** ghép lúc chạy trong trình duyệt, vì người dùng chuyển qua lại catalog ↔ cart nhiều
  lần, header và badge giữ nguyên, mỗi đội deploy riêng.
- **Không chọn:**

  | Phương pháp | Vì sao không |
  |---|---|
  | Route-based (mỗi phần một ứng dụng) | Mỗi lần chuyển giữa catalog và cart là tải lại trang; header và đăng nhập phải đồng bộ giữa các ứng dụng |
  | Build-time package | Không deploy riêng được: đổi remote là build lại shell |
  | Web Components làm cơ chế ghép | Là cách đóng gói, không giải quyết tải theo version; tên thẻ dùng chung cả trang |
  | iframe | Mã của ba đội là mã nội bộ, không cần mức cô lập đó; phải đồng bộ URL giữa khung và trang, kích thước khung, focus, thông điệp; mỗi khung tải một bản design system |

- **Đánh đổi chấp nhận:** lỗi JS, CSS và thư viện không tự cô lập; phải có ranh giới lỗi (§4.11),
  phạm vi CSS (§4.9), một bản thư viện chung (§4.10).
- **Bằng chứng:** H0 (chuyển trang không tải lại, mỗi entry một request).

### 4.3 Cơ chế ghép: ES module + import map + manifest JSON

- **Nhóm chọn:** shell `import()` entry ES module của remote, URL lấy từ `manifest.json`; thư viện
  chung giải qua import map do shell chèn vào `index.html`. Đây là chuẩn của trình duyệt, không cần
  runtime riêng, và cơ chế nhìn thấy được trực tiếp trong mã nguồn trang và request log.
- **Không chọn Module Federation** (webpack/rspack): gắn chặt với một bundler và cấu hình shared
  scope; cả ba đội phải dùng cùng bundler. **Không chọn single-spa**: thêm một framework điều phối
  vòng đời, trong khi vòng đời cần chỉ là `mount`/`unmount`. **Không chọn SystemJS**: là polyfill cho
  thứ trình duyệt hiện đại đã hỗ trợ sẵn.
- **Đánh đổi chấp nhận:** tự viết loader (timeout, mã lượt, fallback); không có tối ưu chia chunk
  của bundler.
- **Ở đâu:** `server/server.js` (`renderShell` chèn import map), `shell/loader.js`.

### 4.4 Remote viết bằng JavaScript thuần, không framework UI

- **Nhóm chọn:** remote là ES module thuần, dựng HTML bằng template string, dùng custom element
  `ds-button`, `ds-badge` của `@shop/ds`. Giữ trọng tâm vào việc ghép, contract và deploy; artifact nhỏ
  (≈ 5–8 KB) và đọc được trực tiếp khi chấm.
- **Không chọn React/Vue dùng chung `ui-runtime`** như starter: thêm một thư viện chia sẻ phải thống
  nhất một bản (cùng loại vấn đề với `@shop/ds`, đã được thể hiện ở F5) mà không thêm điều gì mới cho
  bài; đòi hỏi bundler/JSX.
- **Đánh đổi chấp nhận:** tự escape HTML (`esc()` trong mỗi remote và shell); giao diện phức tạp hơn
  sẽ tốn công hơn so với có framework.
- **Ở đâu, bằng chứng:** `teams/catalog/src/remote.js`, `teams/cart/src/remote.js`; cả 11 ca chạy trên
  các remote này mà không cần thư viện nào lúc chạy (`dependencies` rỗng).

### 4.5 Contract: `mount`/`unmount`, `ctx` đóng băng, version `major.minor`, viết thành kiểu TypeScript

- **Nhóm chọn:** remote export `contract` và `mount(el, ctx)`, `mount` trả `{ unmount }` (có thể
  async). `ctx` là object đóng băng do shell cấp: `route`, `navigate` (major 1) hoặc `router.push`
  (major 2), `user`, `events`, `apiBase`, `signal`. Version `major.minor`: thêm thông tin tùy chọn
  thì tăng minor, đổi tên hay bỏ thì tăng major. Contract viết thành kiểu ở `shell/contract.d.ts`
  (như starter viết bằng TypeScript); mô tả bằng lời ở `docs/CONTRACT.md`.
- **Không chọn** để remote đọc biến toàn cục của shell (`window.shell…`): không kiểm được version,
  không đổi được mà không làm vỡ remote. **Không chọn** semver đủ ba số cho contract: patch không có
  nghĩa với một giao diện.
- **Đánh đổi chấp nhận:** mã chạy là JavaScript nên kiểu không được kiểm lúc build; bù lại loader kiểm
  hình dạng module lúc chạy (R5) và test E2 chứng minh.
- **Bằng chứng:** F4, E1 (đổi `navigate` → `router.push` là đổi major), E2 (R5 `INVALID_MODULE`).

### 4.6 Route: chỉ shell đổi URL, bộ lọc nằm trong URL

- **Nhóm chọn:** bảng route và chủ của từng route ở `shell/routes.json`; remote đổi trang bằng
  `ctx.navigate`/`ctx.router.push`; bộ lọc của catalog nằm trong query (`?category=tea&page=2`).
- **Không chọn** router riêng trong mỗi remote: URL và nội dung lệch nhau, nút Back hỏng. **Không
  chọn** giữ bộ lọc trong bộ nhớ của remote: mất khi unmount, Back không giữ được.
- **Đánh đổi chấp nhận:** đổi bộ lọc là một lần gắn lại catalog (module đã cache nên không có request
  mới — H0 đo được mỗi entry 1 request).
- **Bằng chứng:** H0 (Back giữ URL và bộ lọc), F7 (back/forward đúng URL và nội dung), G5/S4.

### 4.7 Đăng nhập: phiên là cookie HttpOnly, remote chỉ đọc `ctx.user`

- **Nhóm chọn:** shell gọi `/api/auth/login`; server đặt cookie `sid` `HttpOnly; SameSite=Lax`. Remote
  chỉ đọc `ctx.user`; Cart API tự kiểm phiên ở server. Đổi người dùng thì shell gắn lại phần đang
  hiển thị và dọn thông báo tạm.
- **Không chọn** JWT trong `localStorage` hay truyền token cho remote: token rải khắp các đội, JavaScript
  đọc được (rủi ro XSS), đăng xuất không đồng bộ. Block 5–6 đã dùng OAuth2/JWT cho server-to-server;
  ở đây là trình duyệt cùng origin nên cookie phiên đơn giản và an toàn hơn.
- **Đánh đổi chấp nhận:** cookie chưa có cờ `Secure` vì lab chạy http trên loopback (triển khai thật
  phải bật, §7.8).
- **Bằng chứng:** F7 (đăng xuất ở /cart không còn dữ liệu u1; u2 thấy giỏ của u2).

### 4.8 Dữ liệu chung: Cart API + thông báo "giỏ đã đổi" không kèm dữ liệu

- **Nhóm chọn:** dữ liệu giỏ chỉ nằm ở Cart API. Catalog thêm hàng bằng `POST /api/cart/items` rồi
  `emit('cart:changed')`; badge của shell và trang giỏ nghe thông báo và **tự hỏi lại Cart API**.
- **Không chọn** store toàn cục (Redux dùng chung) hay thông báo kèm danh sách sản phẩm: phần nào chưa
  gắn sẽ bỏ lỡ thông báo và giữ dữ liệu cũ; các đội bị buộc vào cấu trúc dữ liệu của nhau.
- **Đánh đổi chấp nhận:** mỗi thông báo kéo theo một request tới Cart API.
- **Ở đâu:** `shell/events.json`, `shell/bus.js`, `teams/cart/src/remote.js`.

### 4.9 CSS: phạm vi `[data-remote]`, remote tự gỡ `<style>`, cổng G6

- **Nhóm chọn:** mọi selector của remote bắt đầu bằng `[data-remote="<tên>"]`; remote gắn `<style>`
  khi mount và gỡ khi unmount; cổng G6 dùng parser kiểm từng selector (kể cả trong `@media`) và chặn
  `:root`, `.btn`, `h2`…
- **Không chọn Shadow DOM:** cô lập mạnh hơn nhưng khó với font, form, portal/modal, và biến màu vẫn
  đi xuyên qua. **Không chọn** chỉ quy ước tiền tố class (BEM): không kiểm tự động được, và không
  chặn được `:root`. **Không chọn CSS Modules:** cần bundler.
- **Đánh đổi chấp nhận:** CSS vẫn chung một trang; phạm vi dựa trên cổng + quy ước, không phải cô lập
  cứng. Biến CSS đổi trong `[data-remote="catalog"]` chỉ có tác dụng trong vùng catalog (bản 1.6.1).
- **Bằng chứng:** F6 (1.6.0 làm nút giỏ của shell 16px → 32px, nền → #c00; 1.6.1 ba lần đo giống hệt,
  0 `<style>` sau unmount).

### 4.10 Thư viện dùng chung: chỉ `@shop/ds`, qua import map của shell

- **Nhóm chọn:** chỉ chia sẻ thư viện giữ trạng thái chung của trang. `@shop/ds` đăng ký tên thẻ
  `ds-button` cho cả trang, nên phải đúng một bản. Remote không đóng gói, chỉ khai dải cần (`^3.0.0`);
  shell cung cấp bản cụ thể (3.2.0).
- **Không chọn** chia sẻ mọi thư viện: mỗi lần nâng một thư viện, kể cả thư viện chỉ một remote dùng,
  thành một lần deploy shell. **Không chọn** để remote tự đóng gói `ds`: hai bản cùng `define` →
  `NotSupportedError`.
- **Đánh đổi chấp nhận:** remote cần `@shop/ds` 4.0 phải chờ shell cung cấp trước.
- **Bằng chứng:** F5 (1.4.0 bị G4 chặn; sửa tay thì `NotSupportedError`; bản 1.4.1 chỉ 1 request
  tới `ds.js`).

### 4.11 Loader: một hạn chót 3 s, mã lượt gắn với route, bỏ kết quả muộn

- **Nhóm chọn:** một hạn chót chung cho `import()` và `mount()` (3 000 ms, giả định của ShopLite). Mỗi
  lần đổi route là một **lượt** có mã riêng (`L3`…). Kết quả về khi lượt đã quá hạn hoặc người dùng đã
  rời route thì không gắn, chỉ ghi `LATE_IGNORED`. Chờ `unmount` của remote cũ xong mới gắn remote
  mới (R7). Thử lại thì đọc lại manifest với `no-store` (R1).
- **Không chọn** hủy lần tải bằng AbortController: trình duyệt không hủy được `import()` đang chạy;
  quá hạn chỉ là shell ngừng chờ. **Không chọn** chờ vô hạn: vùng remote trống mãi. **Không chọn**
  thêm query ngẫu nhiên khi thử lại: đo được Edge 158/Chrome hiện tại tự gửi lại request sau lỗi
  (F1: 404 → 200 cùng URL), nên giữ URL sạch để cache `immutable` có tác dụng.
- **Đánh đổi chấp nhận:** băng thông của lần tải bị bỏ vẫn tốn; 3 giây quá ngắn với mạng chậm, quá dài
  với người dùng — là tham số cần chỉnh theo số đo thật.
- **Bằng chứng:** F1, F2 (timeline), F3, E2 (R7: unmount 600 ms xong rồi mới mount).

### 4.12 Fallback nằm trong vùng của remote

- **Nhóm chọn:** khi lỗi, loader thay phần tử gốc `[data-remote]` bằng phần tử mới chỉ chứa fallback
  (mã lỗi, mã lượt, nút Thử lại). Phần tử cũ bị tách khỏi trang, nên remote có ghi muộn vào đó cũng
  không hiện ra; phần DOM vẽ dở biến mất (R6).
- **Không chọn** trang lỗi chung: header, đăng nhập và remote còn lại không phụ thuộc remote đang lỗi.
- **Đánh đổi chấp nhận:** fallback chỉ có mã lỗi và nút Thử lại, không có nội dung dự phòng (ví dụ danh
  sách sản phẩm cũ từ cache); người dùng phải tự bấm Thử lại.
- **Bằng chứng:** F3 (phần tử gốc chỉ còn 1 phần tử con là fallback), F1, F4, F5.

### 4.13 Báo lỗi phía trình duyệt về `/__log/client`, kèm mã lượt

- **Nhóm chọn:** loader `POST /__log/client` mỗi lỗi (mã, remote, version, mã lượt, route, manifest
  rev, bản shell); mã lượt cũng hiện trên fallback để người dùng đọc cho đội vận hành.
- **Không chọn** chỉ ghi console: đội vận hành không thấy. **Không chọn** Sentry hay ELK: ngoài phạm vi
  lab; endpoint JSON này là thứ sẽ được chuyển tiếp sang hệ thống log thật.
- **Đánh đổi chấp nhận:** gửi một lần, không thử lại (`fetch` + `keepalive`), nên lỗi mạng làm mất bản
  ghi; endpoint chỉ nghe loopback như mọi route thực hành, nên chưa nhận lỗi từ máy khác. Triển khai thật
  cần endpoint công khai có giới hạn tần suất (§7.8).
- **Bằng chứng:** F1 (đúng 1 bản ghi, cùng mã lượt với fallback), F2 (`LATE_IGNORED`), F3, E2.

### 4.14 Cổng kiểm tra chạy lúc deploy: G1–G6 cho remote, S1–S4 cho shell

- **Nhóm chọn:** cổng chạy **trước khi ghi manifest**, kể cả khi rollback; đọc thông tin build
  (`remote-meta.json`, `shell-meta.json`) và bản shell đang phục vụ. Artifact store chứa cả bản lỗi
  (như starter), nên publish không chặn; chỉ deploy mới chặn.
- **Không chọn** chỉ kiểm lúc build: không biết shell nào đang phục vụ. **Không chọn** chỉ dựa vào
  loader: lỗi lộ ra trên trình duyệt người dùng. Nhóm làm **cả hai lớp**: loader vẫn kiểm lại contract
  trước `import()` vì manifest có thể bị sửa tay (F4).
- **Đánh đổi chấp nhận:** cổng chỉ thấy lỗi đọc được từ thông tin build: catalog 1.5.0 (F3) và
  cart 1.5.0 (F7) đều qua cổng.
- **Ở đâu, bằng chứng:** `lib/gate.js`; F4 (G2), F5 (G4), F6 (G6), E1 (G2, S2); unit test 2, 5–8, 12,
  14, 15.

### 4.15 Artifact store bất biến theo version, có digest

- **Nhóm chọn:** `/artifacts/<thành phần>/<version>/` chỉ có một nội dung. Publish lại giống hệt thì
  không làm gì; khác một byte là `E_IMMUTABLE` (exit 3). Build tái lập được (không nhét thời gian).
  Cache `public, max-age=31536000, immutable`.
- **Không chọn** ghi đè "latest": tab đang mở và CDN có thể giữ hai nội dung khác nhau cùng một URL;
  rollback không có gì để trỏ về.
- **Đánh đổi chấp nhận:** store chỉ lớn lên, chưa tự dọn bản cũ (thực tế cần chính sách giữ N bản gần
  nhất); sửa một byte cũng phải tăng version.
- **Bằng chứng:** unit test 16; G1 so cả digest lúc publish (§9.1).

### 4.16 Manifest: một tệp JSON, ghi nguyên tử, có khóa

- **Nhóm chọn:** `manifest.json` ghi bản shell và version từng remote. Ghi bằng tệp tạm rồi rename
  (người đọc thấy bản cũ hoặc bản mới, không thấy nửa vời). Mọi lệnh đổi manifest chạy trong khóa (tệp
  tạo bằng cờ `wx`).
- **Không chọn** CSDL hay dịch vụ cấu hình (Consul, LaunchDarkly): thêm hạ tầng; một tệp JSON đặt sau
  CDN với `no-cache` là đủ cho bài toán này. **Không chọn** sửa trực tiếp `index.html`: deploy remote
  sẽ thành deploy shell.
- **Đánh đổi chấp nhận:** khóa theo tệp chỉ đúng trên một máy (lab); triển khai thật dùng ghi có điều
  kiện của object storage (§7.8).
- **Bằng chứng:** unit test 18–19 (không khóa mất 1 deploy, có khóa đủ 2).

### 4.17 Shell cũng là artifact có version, deploy qua manifest

- **Nhóm chọn:** shell được build thành `/artifacts/shell/<version>/` (bất biến), `index.html` tham
  chiếu tệp của bản shell đang deploy. Deploy shell qua cổng S1–S4: shell mới phải hỗ trợ contract major
  và thư viện của **mọi** remote trong manifest, và bảng route mới vẫn giao đúng route.
- **Không chọn** để shell là tệp tĩnh ghi đè: không trả lời được câu hỏi 8 (shell bỏ major 1 khi
  catalog còn dùng); không rollback shell được; tab đang mở có thể nhận nửa cũ nửa mới.
- **Đánh đổi chấp nhận:** đội platform không sửa thẳng shell được nữa; S2 có thể chặn shell mới cho tới
  khi mọi remote đã chuyển major. `index.html` vẫn là một tệp `no-cache` để luôn trỏ đúng bản shell.
- **Bằng chứng:** E1 (§7.5).

### 4.18 Rollback = deploy bản trước, qua cùng cổng

- **Nhóm chọn:** bản trước lấy từ `deploy-log`: lần gần nhất đưa thành phần lên version hiện tại (bằng
  deploy hoặc sửa tay), bỏ qua các lần rollback để rollback hai lần không nhảy qua lại. Không build
  lại; bản lỗi vẫn ở lại store để điều tra.
- **Không chọn** khôi phục bản sao manifest cũ: sẽ lùi luôn thay đổi của đội khác đã deploy sau đó.
- **Đánh đổi chấp nhận:** mỗi lần chỉ lùi một bước theo log; muốn về một bản cụ thể thì
  `deploy <thành phần> <version>` (cũng qua cổng). Tab đang mở vẫn chạy bản cũ tới khi tải lại (F8).
- **Bằng chứng:** F8, E1 (rollback cart bị G2 chặn khi shell đã bỏ major 1), unit test 11–13.

### 4.19 `deploy-log.jsonl` ghi mọi kết quả

- **Nhóm chọn:** một dòng JSON cho mỗi lần `init`, `deploy`, `rollback`, `manual-edit`, với kết quả
  `ok`, `rejected` (kèm cổng nào chặn), `noop`, `unchecked`, và revision manifest.
- **Không chọn** chỉ ghi lần thành công: đề yêu cầu "log có dòng từ chối" (F4); không có thì không biết
  ai đã thử deploy gì. **Không chọn** CSDL: append-only JSONL đủ và đọc được bằng mắt.
- **Đánh đổi chấp nhận:** log là tệp cục bộ, không ghi người thực hiện, không xoay vòng. Thực tế ghi vào
  lịch sử của pipeline CI, nơi biết ai chạy (§7.8).
- **Bằng chứng:** [F4/deploy-log.jsonl](evidence/F4/deploy-log.jsonl), [F8/deploy-log.jsonl](evidence/F8/deploy-log.jsonl).

### 4.20 Máy chủ: Node.js 22 `http` thuần, một tiến trình

- **Nhóm chọn:** một tiến trình Node đóng 4 vai: host của shell, artifact store, API của các đội,
  route thực hành `/__faults`, `/__log`, `/__reset` (chỉ nghe loopback). Không phụ thuộc thư viện nào
  lúc chạy (`dependencies` rỗng).
- **Không chọn Express 5** (đã dùng ở các tuần trước): ở đây chỉ có ít route, cần kiểm soát chính xác
  header cache và thời điểm response (request log đo `startMs`/`endMs`), nên `http` thuần rõ hơn. **Không
  chọn** tách nhiều service + nginx: đúng hơn với thực tế nhưng không thêm gì cho các ca của đề.
- **Đánh đổi chấp nhận:** tự viết phân tuyến và đọc body; API của ba đội chung một tiến trình (thực tế
  mỗi đội một service).
- **Ở đâu, bằng chứng:** `server/server.js`; request log có `startMs`/`endMs` dùng cho F2
  ([F2/timeline.json](evidence/F2/timeline.json)); header cache (`no-cache` cho trang, `immutable` cho
  artifact) kiểm trên bản giải nén sạch ([SUBMISSION.md](SUBMISSION.md) §4).

### 4.21 Build: script tự viết, cờ build, tái lập được

- **Nhóm chọn:** `lib/build.js` ghép mã nguồn với cờ của từng version (`/*#if cờ*/ … /*#endif*/`), nhúng
  CSS, ghi `remote-meta.json` gồm sha256 từng tệp. Cùng version luôn ra cùng byte.
- **Không chọn** Vite/webpack/Rollup: remote không cần bundle (ES module thuần), và bundler làm khó thấy
  "đóng gói nhầm thư viện" — mà F5 cần dựng đúng lỗi đó (cờ `bundleShared`).
- **Đánh đổi chấp nhận:** không minify, không tách chunk.
- **Ở đâu, bằng chứng:** `lib/build.js`; unit test 16 (build lại cùng version ra đúng byte cũ nên publish
  lại là no-op), unit test 17 (sha256 và `bundledPackages` trong meta khớp tệp).

### 4.22 Kiểm thử: `node:test` + puppeteer-core điều khiển trình duyệt có sẵn

- **Nhóm chọn:** unit test bằng `node:test` (có sẵn trong Node 22); lab e2e bằng `puppeteer-core` điều
  khiển Edge/Chrome đã cài trên máy, đi đúng các bước của từng ca và ghi bằng chứng ra `evidence/<ca>/`.
- **Không chọn Playwright/Cypress:** tải thêm trình duyệt riêng (vài trăm MB). **Không chọn Jest/Vitest:**
  thêm phụ thuộc mà `node:test` đã đủ.
- **Đánh đổi chấp nhận:** cần Edge hoặc Chrome trên máy chạy lab (README ghi cách đặt `BROWSER_PATH`).
- **Bằng chứng:** [test-output.txt](evidence/test-output.txt), [cases-output.txt](evidence/cases-output.txt).

### 4.23 Triển khai: Node + npm, không Docker

- **Nhóm chọn:** chạy bằng `npm ci`, `npm run setup`, `npm start`. Hệ thống chỉ có một tiến trình Node,
  không CSDL hay broker; phiên bản khóa bằng `package-lock.json` và `"engines": { "node": ">=22" }`.
- **Không chọn Docker Compose** như tuần 8: tuần 8 cần PostgreSQL và RabbitMQ; tuần này không có dịch vụ
  ngoài, Docker chỉ thêm một lớp mà không thêm tính tái lập. Lab e2e còn cần trình duyệt trên máy chủ thật.
- **Đánh đổi chấp nhận:** người chấm cần Node 22 trên máy. Triển khai thật ánh xạ sang CDN + object
  storage + CI ở §7.8.
- **Bằng chứng:** giải nén gói ZIP vào thư mục trống và chạy đúng các lệnh của README trên Node 22:
  23/23 test, 11/11 ca ([SUBMISSION.md](SUBMISSION.md) §4).

## 5. Bảng tóm tắt lựa chọn

| # | Vấn đề | Nhóm chọn | Không chọn |
|---|---|---|---|
| 4.1 | Có tách không | Micro frontend theo miền | Modular monolith (khi 1–2 đội cùng nhịp) |
| 4.2 | Tích hợp | Runtime composition | Route-based, build-time, iframe |
| 4.3 | Cơ chế ghép | ES module + import map + manifest | Module Federation, single-spa, SystemJS |
| 4.4 | UI trong remote | JavaScript thuần + custom element | React/Vue dùng chung ui-runtime |
| 4.5 | Contract | `mount`/`unmount`, `ctx`, `major.minor`, `contract.d.ts` | Biến toàn cục, semver 3 số |
| 4.6 | Route | Shell giữ URL, bộ lọc trong URL | Router riêng mỗi remote |
| 4.7 | Đăng nhập | Cookie HttpOnly, `ctx.user` | JWT trong localStorage |
| 4.8 | Dữ liệu chung | Cart API + "đã đổi" không dữ liệu | Store toàn cục, thông báo kèm dữ liệu |
| 4.9 | CSS | `[data-remote]` + G6 + gỡ `<style>` | Shadow DOM, BEM, CSS Modules |
| 4.10 | Thư viện chung | Chỉ `@shop/ds`, qua import map | Chia sẻ mọi thư viện; remote tự đóng gói ds |
| 4.11 | Loader | Hạn chót 3 s, mã lượt, `LATE_IGNORED` | Hủy import, chờ vô hạn, query ngẫu nhiên |
| 4.12 | Fallback | Trong vùng remote | Trang lỗi chung |
| 4.13 | Báo lỗi client | `/__log/client` + mã lượt | Chỉ console |
| 4.14 | Cổng | Lúc deploy, G1–G6 + S1–S4, loader kiểm lại | Chỉ lúc build; chỉ loader |
| 4.15 | Artifact | Bất biến theo version, digest | Ghi đè "latest" |
| 4.16 | Manifest | Tệp JSON, ghi nguyên tử, khóa | CSDL, dịch vụ cấu hình, sửa index.html |
| 4.17 | Shell | Artifact có version, deploy qua S1–S4 | Tệp tĩnh ghi đè |
| 4.18 | Rollback | Deploy bản trước qua cùng cổng | Khôi phục bản sao manifest |
| 4.19 | Nhật ký deploy | JSONL mọi kết quả | Chỉ lần thành công |
| 4.20 | Máy chủ | Node `http` thuần | Express 5, nhiều service + nginx |
| 4.21 | Build | Script tự viết, tái lập | Vite/webpack |
| 4.22 | Kiểm thử | `node:test` + puppeteer-core | Playwright, Cypress, Jest |
| 4.23 | Triển khai | Node + npm | Docker Compose |

## 6. R1–R9, G1–G6, S1–S4: ở đâu trong code, kiểm bằng ca nào

| Mã | Yêu cầu | Ở đâu | Ca |
|---|---|---|---|
| R1 | Đọc manifest lúc khởi động và khi Thử lại, `no-store` | `shell/shell.js:52`, `shell/loader.js:81` | F1 (manifest +1 khi thử lại) |
| R2 | Kiểm `contractMajor` trước `import()` → `INCOMPATIBLE` | `shell/loader.js:111` | F4 (0 request tới entry 2.0.0) |
| R3 | Chờ tối đa 3 giây → `TIMEOUT` | `shell/loader.js:28` | F2 |
| R4 | Mã lượt gắn với route; bỏ kết quả muộn → `LATE_IGNORED` | `shell/loader.js:59`, `:137`, `:207` | F2 |
| R5 | Import bị từ chối → `LOAD_FAILED`; sai hình dạng → `INVALID_MODULE` | `shell/loader.js:135`, `:139` | F1, F5, E2 |
| R6 | `mount` trong try/catch, xóa DOM vẽ dở → `MOUNT_ERROR` | `shell/loader.js:145`, `:178` | F3 |
| R7 | Chờ `unmount` cũ xong mới mount mới | `shell/loader.js:77` | E2 (unmount 600 ms) |
| R8–R9 | Fallback có mã và nút thử lại; gửi `/__log/client` | `shell/loader.js:248`, `:185` | F1, F3 |
| G1 | Artifact + `remote-meta.json` có đủ, sha256 khớp, digest khớp lúc publish | `lib/gate.js:15`, `:46` | unit test 5, 6 |
| G2 | `contractMajor` thuộc danh sách shell hỗ trợ | `lib/gate.js:54` | F4, E1 |
| G3 | Thư viện shell cung cấp thỏa dải remote cần | `lib/gate.js:63` | unit test 7 |
| G4 | Không đóng gói thư viện shell chia sẻ | `lib/gate.js:75` | F5 |
| G5 | Route khớp bảng sở hữu route | `lib/gate.js:90` | unit test 8 |
| G6 | CSS nằm trong `[data-remote]` | `lib/gate.js:99` | F6 |
| S1–S4 | Deploy shell: artifact nguyên vẹn; hỗ trợ major, thư viện, route của mọi remote | `lib/gate.js:118` | E1, unit test 14, 15 |
| Hủy listener trong `unmount` | cart 1.5.1 | `teams/cart/src/remote.js:75` | F7 |

## 7. Deploy và rollback

### 7.1 Một đội phát hành thế nào

```
npm run mf -- release catalog 1.6.1     # build từ mã nguồn → publish vào artifact store
npm run mf -- deploy catalog 1.6.1      # khóa → cổng G1–G6 → ghi manifest → deploy-log
                                         # người dùng nhận bản mới ở lần tải trang sau
npm run mf -- rollback catalog          # deploy lại bản trước, qua cùng cổng
```

Deploy **không** build lại, **không** đụng shell hay remote kia, **không** restart máy chủ. Lệnh thoát mã
`2` khi cổng từ chối, `3` khi cố ghi đè artifact — dùng được trực tiếp trong CI.

### 7.2 Một lần deploy đi qua những bước nào

1. **Khóa** (`lib/lock.js`): chỉ một lệnh được đổi manifest tại một thời điểm.
2. **Đọc manifest** hiện tại và bản shell đang phục vụ.
3. **No-op** nếu đã chạy đúng version đó: không ghi, không tăng revision, log `noop`.
4. **Cổng**: G1–G6 (remote) hoặc S1–S4 (shell). Trượt một điều kiện thì log `rejected` kèm điều kiện,
   manifest giữ nguyên.
5. **Ghi manifest nguyên tử** (tệp tạm + rename), tăng revision; log `ok`.
6. **Mở khóa.**

### 7.3 Cache: vì sao deploy có hiệu lực ngay ở lần tải sau

| Tài nguyên | `Cache-Control` | Lý do |
|---|---|---|
| `/artifacts/<thành phần>/<version>/…` (shell và remote) | `public, max-age=31536000, immutable` | Không bao giờ ghi đè, nên cache vĩnh viễn an toàn |
| `/shared/ds/<version>/…` | `public, max-age=31536000, immutable` | Có version trong URL |
| `/manifest.json` | `no-cache`; shell còn đọc bằng `cache: "no-store"` | Đổi manifest là deploy |
| `index.html` (`/`, `/products`, `/cart`) | `no-cache` | Trỏ tới bản shell đang deploy |

### 7.4 Rollback và tab đang mở

- Rollback trỏ manifest về bản cũ; **chỉ ảnh hưởng lần tải trang sau**. F8 đo được tab B mở sau deploy
  vẫn chạy 1.7.0 sau khi rollback cho tới khi tải lại; tab C mở sau rollback chạy 1.4.0; hash shell
  `7173a6334692` giống nhau ở cả ba tab.
- Cổng chạy lại khi rollback: nếu shell đã bỏ major của bản cũ thì rollback bị từ chối (E1).

### 7.5 Khi nào shell phải deploy trước: đổi contract major (E1)

Đổi tên `ctx.navigate` → `ctx.router.push` là thay đổi không tương thích, tức major 2. Chuỗi trong E1,
từng bước kèm kết quả cổng:

| Bước | Lệnh | Kết quả |
|---|---|---|
| Thử remote trước | `deploy cart 2.0.0` | **Bị chặn G2**: shell 2.3.0 chỉ hỗ trợ major 1 |
| Thử bỏ major cũ ngay | `deploy shell 2.6.0` | **Bị chặn S2**: catalog 1.4.0 và cart 1.3.0 còn dùng major 1 (câu hỏi 8) |
| **Expand** | `deploy shell 2.5.0` (major 1 và 2) | Qua; remote cũ vẫn chạy; mã bản build shell đổi |
| Remote mới | `deploy cart 2.0.0` | Qua; cart chạy, bấm link trong cart → `router.push` → /products |
| Thử bỏ major cũ lần 2 | `deploy shell 2.6.0` | **Bị chặn S2**: còn catalog 1.4.0 |
| **Migrate** | `deploy catalog 2.0.0` | Qua |
| **Contract** | `deploy shell 2.6.0` (chỉ major 2) | Qua |
| Thử lui | `rollback cart` (về 1.3.0) | **Bị chặn G2**: shell 2.6.0 đã bỏ major 1 |
| Lui đúng thứ tự | `rollback shell` rồi `rollback cart` | Qua cả hai |

Tab mở từ đầu (shell 2.3.0) không tải lại thì vẫn chạy shell cũ và vẫn dùng được.

### 7.6 Thay đổi nào deploy riêng được

Bảng nộp theo đề ở [docs/DEPLOY-RIENG.md](docs/DEPLOY-RIENG.md). Tóm tắt quy tắc:
- Thay đổi chỉ nằm trong route và vùng của một remote, contract và thư viện chung không đổi: remote
  đó deploy riêng.
- Thay đổi chạm vào thứ shell sở hữu (contract major, thư viện chung, bảng route): shell đi trước, và
  cổng chặn thứ tự ngược lại.

### 7.7 Hai lớp phòng thủ khi manifest bị sửa tay

`npm run mf -- edit-manifest <remote> <version>` mô phỏng việc sửa tay (đề F4–F6): ghi thẳng manifest,
không qua cổng, nhưng vẫn để lại dòng `manual-edit` trong deploy-log. Loader vẫn tự chặn:

- `INCOMPATIBLE` trước `import()` (F4, 0 request);
- `LOAD_FAILED` khi bản ds thứ hai ném lỗi (F5);
- rollback về bản trước lần sửa tay vẫn được (unit test 13).

### 7.8 Triển khai thật: lab ánh xạ sang hạ tầng thế nào

| Trong lab | Triển khai thật |
|---|---|
| `.state/artifacts/` + `/artifacts/*` | Object storage (S3/GCS) sau CDN, cache `immutable`; mỗi đội chỉ có quyền ghi vào thư mục của mình |
| `.state/manifest.json` + `/manifest.json` | Một tệp JSON trên CDN với `no-cache` (hoặc TTL vài giây); ghi bằng điều kiện ETag/generation của object storage thay cho tệp khóa |
| `tools/mf.js release` / `deploy` / `rollback` | Job CI của từng đội, kích hoạt khi đội đó merge; cổng là một bước bắt buộc của job; exit 2/3 làm job thất bại |
| `tools/mf.js deploy shell` | Job CI của đội platform, chạy cổng S1–S4 với manifest đang phục vụ |
| `deploy-log.jsonl` | Log có cấu trúc của CI, kèm người kích hoạt |
| `/__log/client` | Endpoint thu lỗi chuyển tiếp sang hệ thống log/giám sát |
| Cookie `sid` | Thêm `Secure`, phiên lưu ở kho dùng chung |
| `/__faults`, `/__reset` | Không triển khai (chỉ tồn tại trong lab, đã chặn ngoài loopback) |

## 8. Kiểm thử và bằng chứng

- `npm test` — 23 unit test, không cần trình duyệt: cổng trên từng version, sửa meta trong store, no-op,
  rollback (kể cả sau sửa tay, và khi shell đã bỏ major), chuỗi shell expand → contract, S3, artifact
  bất biến, khóa (có và không có), phạm vi CSS, semver.
- `npm run cases` — 11 ca e2e trên máy chủ thực hành riêng (cổng 4321, `.lab-state/`) với Edge/Chrome
  headless; trước mỗi ca `POST /__reset`.
- `npm run evidence` — chạy cả hai, ghi `evidence/test-output.txt`, `evidence/cases-output.txt` và
  `evidence/<ca>/`.

Mỗi `evidence/<ca>/` gồm:
- `result.md`: bảng phép kiểm;
- `commands.txt`: lệnh, output, mã thoát;
- `console.txt`;
- các tệp đề gọi tên: `deploy-log.jsonl`, `manifest-before.json`/`manifest-after*.json`,
  `request-log*.json`, `client-log.json`, `root-innerHTML.html`, `computed-style.json`,
  `handler-calls.json`, `back-forward.json`, `tabs.json`, `timeline.json`, `lifecycle.json`;
- ảnh chụp (chỉ để minh họa, không thay assertion).

Kết luận của coding agent đều được đối chiếu với các lần chạy này. Mọi chỗ agent "nói là đúng" mà
test trượt đều được sửa bằng mã, không sửa test cho qua (xem §9).

Ảnh minh họa từ lần chạy lab (kết luận vẫn dựa trên assertion):

| F2: giây 3, fallback `TIMEOUT` trong vùng catalog | F3: phần tử gốc catalog chỉ còn fallback `MOUNT_ERROR` |
|---|---|
| ![F2 timeout](evidence/F2/timeout.png) | ![F3 mount error](evidence/F3/mount-error.png) |
| **F6 · 1.6.0**: CSS toàn cục làm nút giỏ của shell to và đỏ | **F6 · 1.6.1**: CSS trong `[data-remote]`, nút giỏ của shell giữ nguyên |
| ![F6 1.6.0](evidence/F6/1.6.0-products.png) | ![F6 1.6.1](evidence/F6/1.6.1-products.png) |

## 9. Lỗi đã gặp và cách sửa

| # | Lỗi | Phát hiện bằng | Sửa |
|---|---|---|---|
| 9.1 | **G1 không bảo vệ chính `remote-meta.json`**: sửa `contractMajor` của cart 2.0.0 trong store từ 2 thành 1 thì deploy qua cả G1, G2 | Tự rà soát, tái hiện bằng lệnh | G1 so thêm digest cả thư mục với lúc publish (phủ cả tệp meta). Unit test 6 |
| 9.2 | **Rollback hỏng sau khi sửa manifest tay**: `E_NO_PREVIOUS` | Tái hiện bằng lệnh | Rollback tính cả dòng `manual-edit`, vẫn bỏ qua dòng rollback để không nhảy qua lại. Unit test 13 |
| 9.3 | **Deploy lại đúng version** vẫn tăng revision và ghi thêm dòng `ok`, làm nhiễu "deploy log có hai dòng thành công" (F8) | Tái hiện bằng lệnh | Thành `noop`: không ghi manifest. Unit test 10 |
| 9.4 | **Mất cập nhật khi hai deploy chạy song song** (đọc rồi ghi không khóa) | Unit test 18 (chèn 400 ms giữa đọc và ghi) | Khóa tệp `wx` quanh mọi lệnh đổi manifest. Unit test 19 |
| 9.5 | **Đăng xuất vẫn lộ dữ liệu của u1**: toast "Đã thêm T-06 vào giỏ" còn trên trang | Ca F7 trượt | Shell dọn thông báo tạm khi đổi người dùng |
| 9.6 | Thêm `?retry=` vào URL khi thử lại là không cần | Đo trong trình duyệt (F1) | Bỏ; giữ URL sạch để cache có tác dụng |
| 9.7 | Edge trên Windows tự khởi chạy lại thành tiến trình khác, `puppeteer.launch` báo trình duyệt chết | Lab không chạy được | Lab tự spawn Edge với `--remote-debugging-port=0`, đọc `DevToolsActivePort`, rồi `connect` |
| 9.8 | Tab bị tab khác cùng hồ sơ che không nhận sự kiện chuột trong Edge headless (F1 treo) | Lab treo | `bringToFront()` trước mỗi lần bấm |
| 9.9 | **`npm run setup` gọi lệnh không tồn tại** (`mf.js reset`): trên máy nhóm không lộ ra vì `.state/` đã có sẵn, và lab tự dựng state riêng | Giải nén gói ZIP vào thư mục sạch rồi chạy đúng các bước trong README ([SUBMISSION.md](SUBMISSION.md)) | Sửa script thành `mf.js setup`; kiểm lại toàn bộ trên bản giải nén mới |

## 10. Giới hạn và hướng phát triển

- **Không có starter của thầy.** Các bản "starter" được dựng lại từ mã nguồn bằng cờ build. Nếu có starter,
  chuyển loader, cổng và test sang; tên mã đã khớp đề.
- **Không có SSR**: lần vẽ đầu chậm hơn ghép ở server.
- **CSS cô lập bằng phạm vi + cổng**, không phải cô lập cứng như Shadow DOM.
- **Không kiểm toàn vẹn lúc chạy (SRI)**: `import()` động không nhận `integrity`; manifest có ghi sha256
  của entry, cổng G1 kiểm lúc deploy. Hướng phát triển: chèn `integrity` vào import map cho các entry
  đang deploy.
- **Khóa manifest chỉ đúng trên một máy**; ghi manifest xong mới ghi log, nên nếu tiến trình chết đúng
  giữa hai bước thì mất một dòng log (manifest vẫn đúng).
- **API của ba đội chạy chung một tiến trình**; thực tế mỗi đội một service.
- **Remote không dùng framework**; với React/Vue cần chia sẻ thêm `ui-runtime` theo đúng quy tắc của
  `@shop/ds`.

## 11. Trả lời câu hỏi kết thúc

1. **Cart đổi tên một thông tin shell cấp — deploy riêng được không?** Không: đổi tên là tăng major.
   Thứ tự đúng:
   - shell hỗ trợ cả major cũ và mới, deploy trước;
   - deploy cart;
   - khi không remote nào dùng major cũ và không cần rollback về đó, shell bỏ major cũ.

   E1 chạy đúng chuỗi này, và cổng chặn mọi thứ tự sai.
2. **Cart 404 khi người dùng đang ở /products — người dùng thấy gì?** Ở /products không có gì thay đổi,
   vì cart chỉ được tải khi vào /cart. Vào /cart thì thấy fallback `LOAD_FAILED` trong vùng cart; header,
   badge và catalog vẫn dùng được. Shell bắt lỗi tải, thay vùng remote bằng fallback và gửi
   `/__log/client` (tương tự F1 với catalog).
3. **Catalog về ở giây 10, sau khi shell đã báo lỗi ở giây 3?** Bỏ, không gắn, ghi `LATE_IGNORED`.
   Trình duyệt không hủy được lần tải; gắn vào sẽ thay trang người dùng đang xem (F2).
4. **Vì sao "giỏ hàng đã đổi" không kèm danh sách?** Dữ liệu giỏ thuộc Cart API. Phần chưa gắn sẽ bỏ lỡ
   thông báo; nếu thông báo mang dữ liệu, phần đó giữ dữ liệu cũ. Chỉ báo "đã đổi" thì bên nhận hỏi lại
   API, nên bỏ lỡ chỉ làm chậm cập nhật.
5. **Sau rollback, tab mở từ trước chạy bản nào?** Bản đã tải, cho tới khi tải lại. Bằng chứng (F8):
   - tab B vẫn hiện "catalog 1.7.0" sau rollback;
   - máy chủ không nhận request mới tới catalog;
   - hash shell không đổi.
6. **Hai đội phát hành cùng ngày trong một repo — có nên tách?** Không. Dùng modular monolith với quy
   tắc import, CODEOWNERS, kiểm tra kiến trúc trong CI (§4.1).
7. **Vì sao không iframe?** Mã nội bộ không cần mức cô lập đó, trong khi vẫn phải trả chi phí đồng bộ URL,
   kích thước khung, focus, thông điệp, và mỗi khung tải một bản design system (§4.2).
8. **Shell chỉ hỗ trợ major 2 trong khi catalog còn dùng major 1 — kiểm tra nào phải chặn?** Cổng khi
   deploy **shell**: shell mới phải hỗ trợ major của mọi remote trong manifest. Cổng khi deploy remote
   chỉ chạy khi remote đổi, nên không thấy thay đổi phía shell; không chặn thì catalog lỗi
   `INCOMPATIBLE` ngay trên trình duyệt người dùng. Nhóm hiện thực bằng cổng **S2** (`lib/gate.js:118`),
   và E1 cho thấy S2 chặn shell 2.6.0 hai lần trước khi cho qua.

## 12. Kết luận

ShopLite tách thành shell + hai remote, ghép lúc chạy bằng ES module, import map và manifest. Mỗi đội
deploy và rollback bằng một dòng manifest, qua cổng; shell cũng vậy. Loader giữ lỗi trong vùng của
remote và bỏ kết quả về muộn. Cả 9 ca của đề và 2 ca mở rộng đạt với 65 phép kiểm. Đánh đổi lớn nhất
là phải tự duy trì contract, cổng và loader — đúng chi phí mà phần 1 của bài đã nêu khi quyết định tách.

## Phụ lục: môi trường và phiên bản

| Thành phần | Phiên bản |
|---|---|
| Node.js | 22.16.0 (`engines: >=22`) |
| Hệ điều hành chạy evidence | Windows 11 (`Windows_NT 10.0.26300`) |
| Trình duyệt chạy lab | Microsoft Edge 158 (headless) |
| `puppeteer-core` (chỉ để chạy lab) | 25.19.0 |
| Thư viện lúc chạy | không có (`dependencies` rỗng) |
| Shell | 2.3.0 (starter), 2.5.0, 2.6.0 (nhóm) |
| Remote | catalog 1.4.0, 1.5.0, 1.6.0, 1.7.0 (starter), 1.6.1, 2.0.0 (nhóm), 1.4.0-r5, 1.4.0-r7 (test); cart 1.3.0, 1.4.0, 1.5.0, 2.0.0 (starter), 1.4.1, 1.5.1 (nhóm) |
| `@shop/ds` | 3.2.0 |
