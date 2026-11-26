// "Build" của từng đội → .state/dist/<đội>/<version>/
// Remote (teams/<đội>/src + releases.json[version]):
//   remote.js          entry (CSS nhúng sẵn bên trong)
//   remote.css         cùng nội dung CSS, để cổng G6 đọc
//   remote-meta.json   thông tin build: contract, route, thư viện cần, thư viện đóng gói, sha256
// Shell (shell/ + shell/releases.json[version]):
//   index.html, *.js, *.css, routes.json, events.json   mã của shell
//   platform.json      cấu hình của bản shell này: contract hỗ trợ, thư viện cung cấp, timeout
//   shell-meta.json    thông tin build cho cổng S1–S4, sha256
// Build TÁI LẬP ĐƯỢC (không nhét thời gian, không random): build lại cùng version ra cùng byte.
import fs from 'node:fs';
import path from 'node:path';
import { MfError, readJson, sha256 } from './fsx.js';
import { PATHS } from './paths.js';

const BUILD_MARKER = '/*__BUILD__*/{}';
const CSS_MARKER = "/*__CSS__*/''";
const SHELL_SOURCE_SKIP = new Set(['releases.json', 'contract.d.ts']);

export function listTeams() {
  return fs
    .readdirSync(PATHS.teams, { withFileTypes: true })
    .filter((d) => d.isDirectory() && fs.existsSync(path.join(PATHS.teams, d.name, 'releases.json')))
    .map((d) => d.name);
}

export function loadShellReleases() {
  return readJson(path.join(PATHS.shell, 'releases.json'));
}

export function buildShell(version) {
  const releases = loadShellReleases();
  const rel = releases.versions[version];
  if (!rel) throw new MfError('E_NO_RELEASE', `shell không có bản ${version} (có: ${Object.keys(releases.versions).join(', ')})`);
  const r = { ...releases.defaults, ...rel };
  const out = path.join(PATHS.dist, 'shell', version);
  fs.rmSync(out, { recursive: true, force: true });
  fs.mkdirSync(out, { recursive: true });

  const files = fs.readdirSync(PATHS.shell).filter((f) => !SHELL_SOURCE_SKIP.has(f) && fs.statSync(path.join(PATHS.shell, f)).isFile());
  for (const f of files) fs.copyFileSync(path.join(PATHS.shell, f), path.join(out, f));
  const majors = r.contracts.map((c) => Number(c.split('.')[0]));
  const platform = { shell: version, contract: r.contracts.at(-1), contracts: r.contracts, supportedContractMajors: majors, shared: r.shared, timeouts: r.timeouts };
  fs.writeFileSync(path.join(out, 'platform.json'), `${JSON.stringify(platform, null, 2)}\n`);

  const listed = [...files, 'platform.json'].sort();
  const meta = {
    name: 'shell',
    version,
    by: r.by ?? 'nhóm',
    contracts: r.contracts,
    supportedContractMajors: majors,
    shared: Object.fromEntries(Object.entries(r.shared).map(([k, v]) => [k, v.version])),
    routes: readJson(path.join(out, 'routes.json')),
    note: r.note ?? '',
    sha256: Object.fromEntries(listed.map((f) => [f, sha256(fs.readFileSync(path.join(out, f)))])),
  };
  fs.writeFileSync(path.join(out, 'shell-meta.json'), `${JSON.stringify(meta, null, 2)}\n`);
  return { dir: out, meta };
}

export function loadReleases(team) {
  const file = path.join(PATHS.teams, team, 'releases.json');
  if (!fs.existsSync(file)) throw new MfError('E_NO_TEAM', `không có remote "${team}" (có: ${listTeams().join(', ')})`);
  return readJson(file);
}

export function loadRelease(team, version) {
  const releases = loadReleases(team);
  const rel = releases.versions[version];
  if (!rel) throw new MfError('E_NO_RELEASE', `${team} không có bản ${version} (có: ${Object.keys(releases.versions).join(', ')})`);
  return { team: releases.team, ...releases.defaults, ...rel, flags: { ...(rel.flags ?? {}) } };
}

// /*#if cờ*/ … /*#endif*/ và /*#if !cờ*/ … /*#endif*/: giữ hoặc bỏ đoạn mã theo cờ của bản phát hành.
// Mã lỗi cố ý (để dựng ca F) chỉ có trong artifact của đúng version đó.
export function preprocess(source, flags) {
  return source.replace(/[ \t]*\/\*#if (!?)(\w+)\*\/\r?\n?([\s\S]*?)[ \t]*\/\*#endif\*\/\r?\n?/g, (_, neg, flag, body) =>
    Boolean(flags[flag]) !== (neg === '!') ? body : '',
  );
}

const once = (text, marker, file) => {
  if (text.split(marker).length !== 2) throw new MfError('E_BUILD', `${file} phải có đúng một chỗ ${marker}`);
};

export function build(team, version) {
  if (team === 'shell') return buildShell(version);
  const r = loadRelease(team, version);
  const src = path.join(PATHS.teams, team, 'src');
  const out = path.join(PATHS.dist, team, version);
  fs.rmSync(out, { recursive: true, force: true });
  fs.mkdirSync(out, { recursive: true });

  const css = r.css.map((f) => fs.readFileSync(path.join(src, f), 'utf8')).join('\n');
  let js = preprocess(fs.readFileSync(path.join(src, 'remote.js'), 'utf8'), r.flags);
  once(js, BUILD_MARKER, `teams/${team}/src/remote.js`);
  once(js, CSS_MARKER, `teams/${team}/src/remote.js`);
  js = js.replace(BUILD_MARKER, JSON.stringify({ name: team, version, contract: r.contract }));
  js = js.replace(CSS_MARKER, JSON.stringify(css));

  const bundledPackages = [];
  if (r.flags.bundleShared) {
    // Mô phỏng bundler cấu hình sai: @shop/ds không được đánh dấu external nên bị gói vào artifact.
    fs.mkdirSync(path.join(out, 'vendor'));
    fs.copyFileSync(path.join(PATHS.shared, 'ds', '3.2.0', 'ds.js'), path.join(out, 'vendor', 'ds.js'));
    js = js.replaceAll("'@shop/ds'", "'./vendor/ds.js'");
    bundledPackages.push('@shop/ds');
  }

  fs.writeFileSync(path.join(out, 'remote.js'), `/* ${team}@${version} — build từ teams/${team}/src. Không sửa tay artifact. */\n${js}`);
  fs.writeFileSync(path.join(out, 'remote.css'), css);

  const files = ['remote.js', 'remote.css', ...(bundledPackages.length ? ['vendor/ds.js'] : [])];
  const meta = {
    name: team,
    version,
    by: r.by ?? 'nhóm',
    contract: r.contract,
    contractMajor: Number(r.contract.split('.')[0]),
    entry: 'remote.js',
    css: 'remote.css',
    routes: r.routes,
    requires: r.requires,
    bundledPackages,
    note: r.note ?? '',
    sha256: Object.fromEntries(files.map((f) => [f, sha256(fs.readFileSync(path.join(out, f)))])),
  };
  fs.writeFileSync(path.join(out, 'remote-meta.json'), `${JSON.stringify(meta, null, 2)}\n`);
  return { dir: out, meta };
}
