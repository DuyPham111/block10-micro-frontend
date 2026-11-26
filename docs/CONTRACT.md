# Contract giữa shell và remote

Contract là thỏa thuận cho phép shell và remote phát hành riêng mà vẫn chạy cùng nhau trên một
trang. Những gì không ghi ở đây là chi tiết nội bộ: đội nào sở hữu thì tự đổi.

Bản có kiểu (TypeScript, như starter của thầy): [`shell/contract.d.ts`](../shell/contract.d.ts). Tài liệu
này giải thích bằng lời.

## 1. Version của contract: `major.minor`

| Contract | Khác gì | Shell hỗ trợ |
|---|---|---|
| `1.0` | Đổi trang bằng `ctx.navigate(path)` | 2.3.0 (starter), 2.5.0 |
| `2.0` | `navigate` đổi tên thành `ctx.router.push(path)` / `ctx.router.replace(path)` | 2.5.0, 2.6.0 |

- **Thêm** thông tin mà remote cũ không cần: tăng **minor**. Remote cũ vẫn chạy; remote mới phải chạy
  được cả khi thiếu thông tin đó (trên shell cũ).
- **Đổi tên hoặc bỏ** một thông tin: tăng **major**. Thứ tự deploy (expand → migrate → contract):
  1. shell hỗ trợ cả major cũ và mới, deploy trước (shell 2.5.0);
  2. các remote chuyển sang major mới (cart 2.0.0, catalog 2.0.0);
  3. khi không còn remote nào dùng major cũ và không cần rollback về đó, shell bỏ major cũ (shell 2.6.0).

  Cổng chặn mọi thứ tự sai: G2 khi deploy remote, S2 khi deploy shell. Ca E1 chạy đủ chuỗi.

## 2. Remote export gì

```js
export const contract = '1.0'; // hoặc '2.0'

export async function mount(el, ctx) {
  // vẽ trong el (phần tử gốc [data-remote="<tên>"])
  return {
    unmount() { /* dọn MỌI thứ đã tạo: listener thông báo, listener DOM, bộ đếm giờ, <style>; có thể async */ },
  };
}
```

`ctx` là những gì remote được thấy từ shell (`shell/shell.js:61`, đóng băng bằng `Object.freeze`):

| Trường | Ý nghĩa |
|---|---|
| `contract` | `'1.0'` hoặc `'2.0'`, theo major của remote trong manifest |
| `remote`, `version` | Remote nào, bản nào |
| `route` | `{ path, query, href }`, chỉ đọc. Bộ lọc của catalog nằm trong `query` |
| `navigate(path)` (major 1) / `router.push(path)` (major 2) | Cách duy nhất để đổi URL |
| `user` | `{ id, name }` hoặc `null`, do shell cấp. Remote không tự đăng nhập |
| `events.on(name, fn)` | Nghe thông báo. **Trả về hàm hủy đăng ký; remote phải gọi nó trong `unmount`** |
| `events.emit(name)` | Phát thông báo, không kèm dữ liệu |
| `apiBase` | `'/api'` |
| `signal` | `AbortSignal`, bị hủy khi remote bị gỡ hoặc gắn lỗi |

## 3. Route: chỉ shell đổi URL

- Bảng route và chủ của từng route nằm ở `shell/routes.json`: `/` thuộc platform, `/products` (cả
  `/products/*`) thuộc catalog, `/cart` thuộc cart. Bảng route là một phần của bản shell.
- Remote đổi trang bằng `ctx.navigate` / `ctx.router.push`. Không tự `history.pushState`: nếu catalog tự
  đổi URL bằng router riêng thì URL và nội dung lệch nhau, nút Back hỏng.
- Bộ lọc nằm trong URL (`/products?category=tea&page=2`), nên Back giữ được bộ lọc (H0).
- Remote khai báo route của mình trong `remote-meta.json`. Cổng **G5** kiểm các route đó thuộc đúng
  remote trong bảng của shell đang phục vụ; cổng **S4** kiểm bảng route của shell mới vẫn giao đúng route
  cho mọi remote. Thêm một route cấp cao nhất như `/wishlist` là việc của shell.

## 4. Đăng nhập: shell giữ phiên

- Phiên là cookie `HttpOnly; SameSite=Lax`: JavaScript của shell hay remote đều không đọc được.
- Remote chỉ đọc `ctx.user`. Cart API vẫn **tự kiểm tra phiên** ở server (như Block 6), không tin remote.
- Khi đổi người dùng (đăng xuất, đăng nhập u2), shell gắn lại phần đang hiển thị và dọn thông báo tạm,
  để không còn dữ liệu của người trước trên trang (F7).

## 5. Dữ liệu chung thuộc đội sở hữu nó; thông báo chỉ báo "đã đổi"

- Dữ liệu giỏ hàng nằm ở **Cart API** của đội cart. Catalog và shell không giữ bản sao, và không có biến
  hay store toàn cục giữa các phần. (`window.__shoplite` chỉ là cửa sổ cho test đọc; shell ghi vào đó,
  không đọc lại, remote không dùng. `window.__cartDebug` là bộ đếm đề yêu cầu cho F7.)
- Catalog thêm vào giỏ bằng cách gọi Cart API, rồi `emit('cart:changed')`.
- Thông báo `cart:changed` **không kèm danh sách sản phẩm**. Bên nhận tự hỏi lại Cart API: badge của shell
  hỏi lấy `count`, trang giỏ hỏi lấy danh sách. Phần nào chưa được gắn sẽ bỏ lỡ thông báo; vì thông báo
  không mang dữ liệu, bỏ lỡ chỉ làm chậm cập nhật chứ không làm phần đó giữ dữ liệu cũ.
- Mọi thông báo phải đăng ký trong `shell/events.json`. Thêm loại thông báo mới: bên nghe deploy trước và
  bỏ qua thông báo chưa biết; bên phát deploy sau.

## 6. CSS và tài nguyên chung khác

| Tài nguyên chung | Đội được thay đổi | Remote dùng thế nào |
|---|---|---|
| URL và lịch sử trình duyệt | platform (shell) | `ctx.navigate` / `ctx.router.push` |
| Phiên đăng nhập | platform (shell) | Đọc `ctx.user` |
| Dữ liệu giỏ hàng | cart, qua Cart API | Gọi Cart API; nghe `cart:changed` |
| CSS và màu chủ đạo của trang | platform (shell) | CSS của remote chỉ áp trong `[data-remote="<tên>"]` |
| Design system `@shop/ds` | platform (shell) | Dùng bản shell cung cấp qua import map |

- Mọi selector CSS của remote bắt đầu bằng `[data-remote="<tên>"]`. Biến CSS cũng đổi được trong phạm vi
  đó, vì biến kế thừa theo cây DOM nên không lan lên header (catalog 1.6.1).
- Remote tự gắn `<style>` khi mount và **tự gỡ khi unmount**. Cổng **G6** kiểm phạm vi; việc gỡ được kiểm
  lúc chạy (F6).

## 7. Thư viện dùng chung

- Shell cung cấp `@shop/ds 3.2.0` qua import map. Remote `import ... from '@shop/ds'`, **không đóng gói**
  thư viện này (`bundledPackages: []`), và khai báo dải version cần (`"@shop/ds": "^3.0.0"`).
- Chỉ chia sẻ thư viện giữ trạng thái chung của trang. `@shop/ds` đăng ký tên thẻ `ds-button` cho cả trang,
  nên hai bản cùng chạy sẽ phát sinh `NotSupportedError` (F5). Thư viện khác, ví dụ định dạng ngày, remote
  tự đóng gói được.
- Cổng **G3** kiểm dải version, **G4** kiểm không đóng gói, **S3** kiểm shell mới vẫn thỏa mọi remote.
  Loader kiểm lại dải version trước `import()`.

## 8. Loader: R1–R9 và mã lỗi

Loader là phần mã của shell tải và gắn remote (`shell/loader.js`). Mã lỗi hiện trong fallback và được gửi
về `/__log/client`.

| Mã | Quy tắc | Khi nào | Ở đâu |
|---|---|---|---|
| — | R1 | Đọc manifest lúc khởi động và khi bấm Thử lại, `cache: "no-store"` | `shell/shell.js:52`, `shell/loader.js:81` |
| `INCOMPATIBLE` | R2 | `contractMajor` trong manifest không được hỗ trợ, hoặc dải thư viện không khớp. Kiểm **trước** `import()` | `shell/loader.js:111` |
| `TIMEOUT` | R3 | Tải và gắn quá 3000 ms. Quá hạn chỉ là shell ngừng chờ | `shell/loader.js:28` |
| `LATE_IGNORED` | R4 | Kết quả về sau khi đã quá hạn hoặc sau khi người dùng rời route. Không gắn; chỉ ghi log | `shell/loader.js:59`, `:137`, `:207` |
| `LOAD_FAILED` | R5 | `import()` bị từ chối: 404, lỗi mạng, lỗi khi chạy module | `shell/loader.js:135` |
| `INVALID_MODULE` | R5 | Module thiếu `mount`, sai contract, `mount` không trả `{ unmount }` | `shell/loader.js:139` |
| `MOUNT_ERROR` | R6 | `mount` ném lỗi. Phần DOM vẽ dở bị bỏ; phần tử gốc chỉ còn fallback | `shell/loader.js:145`, `:178` |
| — | R7 | Chờ `unmount` của remote cũ xong (kể cả async) rồi mới gắn remote mới | `shell/loader.js:77` |
| — | R8, R9 | Fallback trong vùng remote, có mã lỗi, mã lượt và nút Thử lại; gửi lỗi về `/__log/client` | `shell/loader.js:248`, `:185` |

Loader chỉ bắt lỗi lúc tải và lúc gắn. Lỗi phát sinh sau đó, khi người dùng thao tác trong remote, nằm
ngoài ranh giới này.
