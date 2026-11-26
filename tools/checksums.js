#!/usr/bin/env node
// CHECKSUMS.sha256 cho bài nộp (npm run checksums).
//   npm run checksums             ghi CHECKSUMS.sha256: sha256 của mọi tệp được nộp, trừ chính tệp này
//   npm run checksums -- --check  tính lại và so; lệch, thiếu hay thừa tệp thì mã thoát 1
// Trong repo git: danh sách tệp lấy từ `git ls-files` (đúng những gì `git archive` đóng gói).
// Ngoài git (sau khi giải nén ZIP): đi cây thư mục, bỏ node_modules/ và thư mục trạng thái.
// Định dạng giống `sha256sum`, nên cũng kiểm được bằng `sha256sum -c CHECKSUMS.sha256`.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { ROOT } from '../lib/paths.js';

const OUT = 'CHECKSUMS.sha256';
const SKIP_DIRS = new Set(['node_modules', '.git', '.state', '.lab-state', '.audit-state']);

function gitFiles() {
  if (!fs.existsSync(path.join(ROOT, '.git'))) return null;
  try {
    return execFileSync('git', ['ls-files', '-z'], { cwd: ROOT, encoding: 'utf8' }).split('\0').filter(Boolean);
  } catch {
    return null;
  }
}

function walk(dir = ROOT, rel = '') {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const r = rel ? `${rel}/${entry.name}` : entry.name;
    if (entry.isDirectory()) {
      if (!SKIP_DIRS.has(entry.name)) out.push(...walk(path.join(dir, entry.name), r));
    } else if (entry.isFile()) out.push(r);
  }
  return out;
}

const files = (gitFiles() ?? walk()).filter((f) => f !== OUT).sort();
const hash = (f) => crypto.createHash('sha256').update(fs.readFileSync(path.join(ROOT, f))).digest('hex');

if (process.argv.includes('--check')) {
  // Kiểm ngay sau khi giải nén: chạy lại `npm run cases` / `npm run report` sẽ ghi đè evidence/ và REPORT.html.
  const listed = new Map(
    fs
      .readFileSync(path.join(ROOT, OUT), 'utf8')
      .split(/\r?\n/)
      .map((line) => /^([0-9a-f]{64}) [ *](.+)$/.exec(line))
      .filter(Boolean)
      .map(([, sum, file]) => [file, sum]),
  );
  const problems = [];
  for (const [file, sum] of listed) {
    if (!fs.existsSync(path.join(ROOT, file))) problems.push(`THIẾU   ${file}`);
    else if (hash(file) !== sum) problems.push(`KHÁC    ${file}`);
  }
  for (const f of files) if (!listed.has(f)) problems.push(`THỪA    ${f}`);
  if (problems.length) {
    console.error(problems.join('\n'));
    console.error(`✗ ${problems.length} vấn đề trên ${listed.size} tệp trong ${OUT}`);
    process.exit(1);
  }
  console.log(`✓ ${listed.size} tệp khớp ${OUT}`);
} else {
  const lines = files.map((f) => `${hash(f)}  ${f}`);
  fs.writeFileSync(path.join(ROOT, OUT), `${lines.join('\n')}\n`);
  console.log(`✓ ${OUT}: ${lines.length} tệp`);
}
