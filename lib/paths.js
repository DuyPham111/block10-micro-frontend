// Mọi đường dẫn của dự án ở một chỗ. MF_STATE_DIR cho phép lab/test chạy trên
// artifact store + manifest riêng mà không đụng vào bản demo.
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const STATE = path.resolve(ROOT, process.env.MF_STATE_DIR ?? '.state');

export const PATHS = {
  root: ROOT,
  shell: path.join(ROOT, 'shell'), // mã nguồn shell (đội platform)
  shared: path.join(ROOT, 'shared'),
  teams: path.join(ROOT, 'teams'),
  data: path.join(ROOT, 'data'), // dữ liệu mẫu: sản phẩm, người dùng, giỏ ban đầu
  state: STATE,
  dist: path.join(STATE, 'dist'), // output build của các đội (cả shell)
  artifacts: path.join(STATE, 'artifacts'), // artifact store: bất biến theo version
  manifest: path.join(STATE, 'manifest.json'), // shell và remote nào đang chạy version nào
  deployLog: path.join(STATE, 'deploy-log.jsonl'), // mọi lần deploy/rollback, cả lần bị từ chối
  lock: path.join(STATE, 'manifest.lock'), // khóa: mỗi lúc chỉ một lệnh được đổi manifest
};
