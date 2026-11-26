// Contract giữa shell và remote, viết thành kiểu TypeScript (đề: "contract đã được viết thành kiểu
// TypeScript trong starter"). Mã chạy là JavaScript; tệp này là bản đặc tả có kiểu mà shell
// (shell/shell.js, shell/loader.js), remote (teams/*/src/remote.js), build (lib/build.js) và cổng
// (lib/gate.js) cùng tuân theo. Giải thích bằng lời: docs/CONTRACT.md.

/** "major.minor". Thêm thông tin tùy chọn → tăng minor; đổi tên hoặc bỏ thông tin → tăng major. */
export type ContractVersion = '1.0' | '2.0';

/** Mã lỗi loader hiện trong fallback và gửi về /__log/client (R2–R6, R4, R9). */
export type LoaderCode = 'INCOMPATIBLE' | 'TIMEOUT' | 'LATE_IGNORED' | 'LOAD_FAILED' | 'INVALID_MODULE' | 'MOUNT_ERROR' | 'UNMOUNT_ERROR';

/** Thông báo đã đăng ký trong shell/events.json. Không kèm dữ liệu: bên nhận tự hỏi lại API. */
export type NotificationName = 'cart:changed';

export interface RouteInfo {
  readonly path: string; // "/products"
  readonly query: Readonly<Record<string, string>>; // { category: "tea", page: "2" }
  readonly href: string; // "/products?category=tea&page=2"
}

export interface User {
  readonly id: string;
  readonly name: string;
}

export interface Notifications {
  /** Trả về hàm hủy đăng ký. Shell KHÔNG tự hủy hộ: remote phải gọi trong unmount() (ca F7). */
  on(name: NotificationName, handler: () => void | Promise<void>): () => void;
  emit(name: NotificationName): { delivered: number };
}

/** Phần chung mọi major: những gì remote được thấy từ shell. */
interface ShellContextBase {
  readonly remote: string;
  readonly version: string;
  readonly route: RouteInfo;
  /** Người dùng do shell cấp, hoặc null. Remote không tự đăng nhập; API vẫn tự kiểm tra phiên. */
  readonly user: User | null;
  readonly events: Notifications;
  readonly apiBase: '/api';
  /** Bị hủy khi remote bị gỡ hoặc gắn lỗi; truyền vào fetch. */
  readonly signal: AbortSignal;
}

/** Contract 1.0 (shell 2.3.0, 2.5.0). */
export interface ShellContextV1 extends ShellContextBase {
  readonly contract: '1.0';
  /** Cách duy nhất để đổi URL: chỉ shell đổi URL. */
  navigate(path: string): Promise<void>;
}

/** Contract 2.0 (shell 2.5.0, 2.6.0): navigate đổi tên thành router.push → tăng major. */
export interface ShellContextV2 extends ShellContextBase {
  readonly contract: '2.0';
  readonly router: { push(path: string): Promise<void>; replace(path: string): Promise<void> };
}

export interface RemoteHandle {
  /** Dọn mọi thứ remote đã tạo: listener thông báo, listener DOM, bộ đếm giờ, <style>. Có thể async (R7). */
  unmount(): void | Promise<void>;
}

/** Hình dạng module mà loader chấp nhận (R5). Sai hình dạng → INVALID_MODULE. */
export interface RemoteModuleV1 {
  readonly contract: '1.0';
  mount(el: HTMLElement, ctx: ShellContextV1): RemoteHandle | Promise<RemoteHandle>;
}
export interface RemoteModuleV2 {
  readonly contract: '2.0';
  mount(el: HTMLElement, ctx: ShellContextV2): RemoteHandle | Promise<RemoteHandle>;
}

/** remote-meta.json — thông tin build mà cổng G1–G6 đọc. */
export interface RemoteMeta {
  name: 'catalog' | 'cart';
  version: string;
  by: 'starter' | 'nhóm' | 'test';
  contract: ContractVersion;
  contractMajor: 1 | 2;
  entry: 'remote.js';
  css: 'remote.css';
  /** Route remote sở hữu; phải khớp shell/routes.json (G5). */
  routes: string[];
  /** Dải version thư viện chia sẻ cần, ví dụ { "@shop/ds": "^3.0.0" } (G3). */
  requires: Record<string, string>;
  /** Thư viện bị đóng gói vào artifact; phải rỗng với thư viện shell chia sẻ (G4). */
  bundledPackages: string[];
  note: string;
  /** sha256 từng tệp lúc build (G1). */
  sha256: Record<string, string>;
}

/** shell-meta.json — thông tin build mà cổng S1–S4 đọc khi deploy shell. */
export interface ShellMeta {
  name: 'shell';
  version: string;
  contracts: ContractVersion[];
  supportedContractMajors: Array<1 | 2>;
  shared: Record<string, string>;
  routes: Record<string, { owner: string; prefix?: boolean; title: string }>;
  sha256: Record<string, string>;
}

/** /manifest.json — bản shell và version hiện hành của từng remote. */
export interface Manifest {
  revision: number;
  updatedAt: string;
  shell: { version: string; base: string; supportedContractMajors: Array<1 | 2>; build: string; digest: string };
  remotes: Record<
    string,
    { version: string; entry: string; contractMajor: 1 | 2; requires: Record<string, string>; routes: string[]; sha256: string }
  >;
}
