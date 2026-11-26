import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

export class MfError extends Error {
  constructor(code, message, details = {}) {
    super(message);
    this.code = code;
    this.details = details;
  }
}

export const readJson = (file) => JSON.parse(fs.readFileSync(file, 'utf8'));

export function readJsonOr(file, fallback) {
  try {
    return readJson(file);
  } catch (err) {
    if (err.code === 'ENOENT') return fallback;
    throw err;
  }
}

export function sleepSync(ms) {
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
}

// Ghi file mới rồi rename: người đọc (server) chỉ thấy bản cũ hoặc bản mới, không thấy nửa vời.
// Windows đôi khi trả EPERM/EBUSY nếu file đang được đọc, nên thử lại vài lần.
export function writeJsonAtomic(file, value) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const tmp = `${file}.${process.pid}.${Date.now()}.tmp`;
  fs.writeFileSync(tmp, `${JSON.stringify(value, null, 2)}\n`);
  for (let attempt = 0; ; attempt++) {
    try {
      fs.renameSync(tmp, file);
      return;
    } catch (err) {
      if ((err.code === 'EPERM' || err.code === 'EBUSY') && attempt < 20) {
        sleepSync(25);
        continue;
      }
      throw err;
    }
  }
}

export function appendJsonl(file, value) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.appendFileSync(file, `${JSON.stringify(value)}\n`);
}

export function readJsonl(file) {
  if (!fs.existsSync(file)) return [];
  return fs
    .readFileSync(file, 'utf8')
    .split('\n')
    .filter(Boolean)
    .map((line) => JSON.parse(line));
}

export const sha256 = (data) => crypto.createHash('sha256').update(data).digest('hex');

// Liệt kê file (đường dẫn kiểu posix, đã sắp xếp). Bỏ qua file/thư mục bắt đầu bằng "."
// vì đó là siêu dữ liệu của artifact store (.published.json), không thuộc artifact.
export function listFiles(dir, prefix = '') {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name.startsWith('.')) continue;
    const rel = prefix ? `${prefix}/${entry.name}` : entry.name;
    if (entry.isDirectory()) out.push(...listFiles(path.join(dir, entry.name), rel));
    else out.push(rel);
  }
  return out.sort();
}

// Digest của cả thư mục: đổi một byte ở bất kỳ file nào là digest đổi.
export function hashDir(dir) {
  const files = {};
  for (const rel of listFiles(dir)) files[rel] = sha256(fs.readFileSync(path.join(dir, rel)));
  const digest = sha256(
    Object.entries(files)
      .map(([rel, hash]) => `${rel}:${hash}\n`)
      .join(''),
  );
  return { files, digest };
}

export function diffFiles(before = {}, after = {}) {
  const names = new Set([...Object.keys(before), ...Object.keys(after)]);
  return [...names].filter((n) => before[n] !== after[n]).sort();
}
