// Khóa ghi manifest. Deploy là đọc manifest → kiểm cổng → ghi manifest; hai lệnh chạy cùng lúc
// mà không khóa thì lệnh ghi sau đè mất thay đổi của lệnh ghi trước (lost update, Block 6).
// Khóa là một tệp tạo bằng cờ "wx" (tạo mới, thất bại nếu đã có) — thao tác nguyên tử của hệ điều hành.
import fs from 'node:fs';
import { MfError, sleepSync } from './fsx.js';
import { PATHS } from './paths.js';

export function withLock(fn, { timeoutMs = 15000, staleMs = 60000 } = {}) {
  if (process.env.MF_NO_LOCK === '1') return fn(); // chỉ dùng trong test để chứng minh vì sao cần khóa
  fs.mkdirSync(PATHS.state, { recursive: true });
  const until = Date.now() + timeoutMs;
  for (;;) {
    try {
      const fd = fs.openSync(PATHS.lock, 'wx');
      fs.writeSync(fd, JSON.stringify({ pid: process.pid, at: new Date().toISOString() }));
      fs.closeSync(fd);
      break;
    } catch (err) {
      if (err.code !== 'EEXIST') throw err;
      try {
        // Tiến trình giữ khóa đã chết từ lâu (bị kill giữa chừng): gỡ khóa cũ.
        if (Date.now() - fs.statSync(PATHS.lock).mtimeMs > staleMs) {
          fs.rmSync(PATHS.lock, { force: true });
          continue;
        }
      } catch {
        continue; // khóa vừa được gỡ giữa hai lệnh: thử lại ngay
      }
      if (Date.now() > until) throw new MfError('E_LOCKED', `manifest đang bị lệnh khác giữ quá ${timeoutMs} ms (${PATHS.lock})`);
      sleepSync(20);
    }
  }
  try {
    return fn();
  } finally {
    fs.rmSync(PATHS.lock, { force: true });
  }
}
