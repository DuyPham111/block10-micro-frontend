// Cổng kiểm tra trước khi ghi manifest.
//   G1–G6 (đề thực hành, slide 26): khi deploy/rollback một REMOTE, so với shell ĐANG PHỤC VỤ.
//   S1–S4 (câu hỏi kết thúc số 8):   khi deploy/rollback SHELL, so với MỌI remote đang có trong manifest.
// Cổng chỉ phát hiện lỗi đọc được từ thông tin build: lỗi lúc chạy (F3, F7) và lỗi logic thì không.
import fs from 'node:fs';
import path from 'node:path';
import { satisfies } from '../shell/semver.js';
import { checkCssScope } from './css-scope.js';
import { diffFiles, hashDir, listFiles, readJson, sha256 } from './fsx.js';

const SHARED_BANNER = /\/\*!\s*(@shop\/[\w-]+)\s+(\d+\.\d+\.\d+)/;

// Nguyên vẹn: (1) sha256 từng tệp khớp meta ghi lúc build; (2) nếu đã publish, digest cả thư mục
// khớp lúc publish. (2) phủ cả tệp meta, nên sửa remote-meta.json ngay trong store cũng bị bắt.
function integrity(dir, metaName, meta, { name, version }) {
  const problems = [];
  if (name && meta.name !== name) problems.push(`meta.name=${meta.name}, cần ${name}`);
  if (version && meta.version !== version) problems.push(`meta.version=${meta.version}, cần ${version}`);
  const listed = Object.keys(meta.sha256 ?? {});
  const present = listFiles(dir).filter((f) => f !== metaName);
  for (const f of listed) {
    if (!fs.existsSync(path.join(dir, f))) problems.push(`thiếu ${f}`);
    else if (sha256(fs.readFileSync(path.join(dir, f))) !== meta.sha256[f]) problems.push(`${f} đã bị sửa sau build`);
  }
  for (const f of present) if (!listed.includes(f)) problems.push(`${f} không có trong meta`);
  const pubFile = path.join(dir, '.published.json');
  const published = fs.existsSync(pubFile) ? readJson(pubFile) : null;
  if (published) {
    const now = hashDir(dir);
    if (now.digest !== published.digest) problems.push(`khác lúc publish: ${diffFiles(published.files, now.files).join(', ')}`);
  }
  return { problems, detail: `${listed.length} tệp khớp sha256${published ? `, digest khớp lúc publish (${published.digest.slice(0, 12)}…)` : ''}` };
}

function readMetaIn(dir, metaName) {
  const file = path.join(dir, metaName);
  return fs.existsSync(file) ? readJson(file) : null;
}

// shell = { version, platform, routes } của bản shell đang phục vụ (artifacts.shellInfo).
export function runGates(dir, { name, version, shell }) {
  const checks = [];
  const add = (id, title, ok, detail) => checks.push({ id, title, ok: Boolean(ok), detail });
  const meta = readMetaIn(dir, 'remote-meta.json');

  // G1: artifact và remote-meta.json tồn tại, sha256 khớp
  if (!meta) {
    add('G1', 'Artifact và remote-meta.json tồn tại, sha256 khớp', false, `không có ${path.basename(dir)}/remote-meta.json`);
    return { ok: false, checks, meta: null };
  }
  const g1 = integrity(dir, 'remote-meta.json', meta, { name, version });
  add('G1', 'Artifact và remote-meta.json tồn tại, sha256 khớp', g1.problems.length === 0, g1.problems.join('; ') || g1.detail);

  // G2: contractMajor thuộc danh sách shell đang phục vụ hỗ trợ
  const { platform, routes } = shell;
  add(
    'G2',
    'contractMajor thuộc danh sách shell hỗ trợ',
    platform.supportedContractMajors.includes(meta.contractMajor),
    `remote cần major ${meta.contractMajor}, shell ${platform.shell} hỗ trợ major ${platform.supportedContractMajors.join(', ')}`,
  );

  // G3: bản thư viện chia sẻ shell cung cấp thỏa dải remote cần
  const ranges = Object.entries(meta.requires ?? {}).map(([pkg, range]) => {
    const provided = platform.shared[pkg]?.version ?? null;
    return { pkg, range, provided, ok: Boolean(provided) && satisfies(provided, range) };
  });
  add(
    'G3',
    'Bản thư viện chia sẻ shell cung cấp thỏa dải remote cần',
    ranges.every((r) => r.ok),
    ranges.map((r) => `${r.pkg}: cần ${r.range}, shell có ${r.provided ?? 'KHÔNG'}`).join('; ') || 'không cần thư viện chia sẻ',
  );

  // G4: remote không đóng gói thư viện shell chia sẻ (đọc bundledPackages, và dò thêm trong tệp)
  const shared = Object.keys(platform.shared);
  const declared = (meta.bundledPackages ?? []).filter((p) => shared.includes(p));
  const found = [];
  for (const f of listFiles(dir).filter((x) => x !== 'remote-meta.json')) {
    const banner = SHARED_BANNER.exec(fs.readFileSync(path.join(dir, f), 'utf8'));
    if (banner && shared.includes(banner[1])) found.push(`${f} chứa ${banner[1]} ${banner[2]}`);
  }
  add(
    'G4',
    'Remote không đóng gói thư viện shell chia sẻ',
    declared.length === 0 && found.length === 0,
    declared.length || found.length ? `bundledPackages: [${(meta.bundledPackages ?? []).join(', ')}]${found.length ? `; ${found.join('; ')}` : ''}` : 'bundledPackages: []',
  );

  // G5: route của remote khớp bảng sở hữu route của shell đang phục vụ
  const routeProblems = (meta.routes ?? []).filter((r) => routes[r]?.owner !== meta.name).map((r) => `${r} thuộc ${routes[r]?.owner ?? 'không ai'}`);
  add(
    'G5',
    'Route của remote khớp bảng sở hữu route',
    (meta.routes ?? []).length > 0 && routeProblems.length === 0,
    routeProblems.join('; ') || `[${(meta.routes ?? []).join(', ')}] thuộc ${meta.name}`,
  );

  // G6: CSS của remote nằm trong phạm vi [data-remote]
  const css = meta.css && fs.existsSync(path.join(dir, meta.css)) ? fs.readFileSync(path.join(dir, meta.css), 'utf8') : '';
  const scope = checkCssScope(css, meta.name);
  add(
    'G6',
    `CSS của remote nằm trong [data-remote="${meta.name}"]`,
    scope.violations.length === 0,
    scope.violations.length
      ? scope.violations
          .slice(0, 6)
          .map((v) => `dòng ${v.line}: "${v.selector}"`)
          .join('; ') + (scope.violations.length > 6 ? ` (+${scope.violations.length - 6})` : '')
      : `${scope.rules} rule, tất cả trong phạm vi`,
  );

  return { ok: checks.every((c) => c.ok), checks, meta };
}

// remotes = manifest.remotes (mỗi mục có version, contractMajor, requires, routes).
export function runShellGates(dir, { version, remotes }) {
  const checks = [];
  const add = (id, title, ok, detail) => checks.push({ id, title, ok: Boolean(ok), detail });
  const meta = readMetaIn(dir, 'shell-meta.json');
  if (!meta) {
    add('S1', 'Artifact shell và shell-meta.json tồn tại, sha256 khớp', false, `không có ${path.basename(dir)}/shell-meta.json`);
    return { ok: false, checks, meta: null };
  }
  const s1 = integrity(dir, 'shell-meta.json', meta, { name: 'shell', version });
  add('S1', 'Artifact shell và shell-meta.json tồn tại, sha256 khớp', s1.problems.length === 0, s1.problems.join('; ') || s1.detail);

  const list = Object.entries(remotes);
  const majors = list.filter(([, e]) => !meta.supportedContractMajors.includes(e.contractMajor)).map(([n, e]) => `${n} ${e.version} cần major ${e.contractMajor}`);
  add(
    'S2',
    'Shell mới hỗ trợ contract major của mọi remote trong manifest',
    majors.length === 0,
    majors.length ? `${majors.join('; ')} — shell ${version} chỉ hỗ trợ major ${meta.supportedContractMajors.join(', ')}` : `major ${meta.supportedContractMajors.join(', ')} phủ: ${list.map(([n, e]) => `${n} ${e.version} (major ${e.contractMajor})`).join(', ')}`,
  );

  const libs = [];
  for (const [n, e] of list) {
    for (const [pkg, range] of Object.entries(e.requires ?? {})) {
      if (!meta.shared[pkg] || !satisfies(meta.shared[pkg], range)) libs.push(`${n} ${e.version} cần ${pkg} ${range}, shell mới có ${meta.shared[pkg] ?? 'KHÔNG'}`);
    }
  }
  add('S3', 'Thư viện shell mới cung cấp thỏa dải mọi remote cần', libs.length === 0, libs.join('; ') || Object.entries(meta.shared).map(([k, v]) => `${k} ${v}`).join(', '));

  const orphans = [];
  for (const [n, e] of list) for (const r of e.routes ?? []) if (meta.routes[r]?.owner !== n) orphans.push(`${r} của ${n} thuộc ${meta.routes[r]?.owner ?? 'không ai'} trong bảng route mới`);
  add('S4', 'Bảng route mới vẫn giao đúng route cho mọi remote', orphans.length === 0, orphans.join('; ') || 'mọi route của remote vẫn đúng chủ');

  return { ok: checks.every((c) => c.ok), checks, meta };
}
