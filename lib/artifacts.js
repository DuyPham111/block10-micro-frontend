// Artifact store: một (remote, version) chỉ có MỘT nội dung, không bao giờ ghi đè.
//   publish lần đầu           → chép vào store, ghi digest
//   publish lại, cùng digest  → không làm gì (build tái lập được)
//   publish lại, khác digest  → E_IMMUTABLE: muốn sửa thì build version mới
// Publish KHÔNG chạy cổng: store chứa cả bản lỗi (như starter). Cổng chạy khi ghi manifest.
import fs from 'node:fs';
import path from 'node:path';
import { MfError, diffFiles, hashDir, readJson } from './fsx.js';
import { PATHS } from './paths.js';

const META = '.published.json';

export const artifactDir = (team, version) => path.join(PATHS.artifacts, team, version);
export const isPublished = (team, version) => fs.existsSync(path.join(artifactDir(team, version), META));
export const metaFileOf = (team) => (team === 'shell' ? 'shell-meta.json' : 'remote-meta.json');
export const readMeta = (team, version) => readJson(path.join(artifactDir(team, version), metaFileOf(team)));
export const publishedDigest = (team, version) => readJson(path.join(artifactDir(team, version), META)).digest;

// Thông tin của một bản shell đã publish mà cổng remote cần: contract hỗ trợ, thư viện, bảng route.
export function shellInfo(version) {
  const dir = artifactDir('shell', version);
  return { version, platform: readJson(path.join(dir, 'platform.json')), routes: readJson(path.join(dir, 'routes.json')) };
}

export function publish(team, version) {
  const src = path.join(PATHS.dist, team, version);
  if (!fs.existsSync(path.join(src, metaFileOf(team)))) {
    throw new MfError('E_NOT_BUILT', `chưa build ${team}@${version} (chạy: npm run mf -- build ${team} ${version})`);
  }
  const { digest, files } = hashDir(src);
  const dest = artifactDir(team, version);
  if (isPublished(team, version)) {
    const published = readJson(path.join(dest, META));
    if (published.digest === digest) return { status: 'unchanged', team, version, digest };
    throw new MfError(
      'E_IMMUTABLE',
      `${team}@${version} đã có trong artifact store với digest ${published.digest.slice(0, 12)}…, bản mới có digest ${digest.slice(0, 12)}…. Artifact không được ghi đè — hãy build version mới.`,
      { changed: diffFiles(published.files, files) },
    );
  }
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  const tmp = `${dest}.tmp-${process.pid}`;
  fs.rmSync(tmp, { recursive: true, force: true });
  fs.cpSync(src, tmp, { recursive: true });
  fs.writeFileSync(path.join(tmp, META), `${JSON.stringify({ name: team, version, digest, files, publishedAt: new Date().toISOString() }, null, 2)}\n`);
  fs.renameSync(tmp, dest); // chép vào thư mục tạm rồi đổi tên: không ai thấy artifact chép dở
  return { status: 'published', team, version, digest };
}

export function listArtifacts() {
  if (!fs.existsSync(PATHS.artifacts)) return [];
  const out = [];
  for (const team of fs.readdirSync(PATHS.artifacts).sort()) {
    const dir = path.join(PATHS.artifacts, team);
    if (!fs.statSync(dir).isDirectory()) continue;
    for (const version of fs.readdirSync(dir).sort()) if (isPublished(team, version)) out.push({ team, version });
  }
  return out;
}

export function verifyArtifact(team, version) {
  const dir = artifactDir(team, version);
  const published = readJson(path.join(dir, META));
  const now = hashDir(dir);
  return { ok: now.digest === published.digest, digest: published.digest, changed: diffFiles(published.files, now.files) };
}
