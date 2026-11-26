// Manifest: bản shell và version của từng remote đang phục vụ. Deploy và rollback chỉ là đổi MỘT
// dòng ở đây, qua cổng (G1–G6 cho remote, S1–S4 cho shell); không build lại, không đụng phần khác.
// - deploy-log.jsonl ghi MỌI lần: ok, rejected (bị cổng từ chối), noop (đã ở đúng version), manual-edit.
// - Mọi lệnh đổi manifest chạy trong khóa (lib/lock.js): đọc → kiểm → ghi không bị lệnh khác chen vào.
import fs from 'node:fs';
import path from 'node:path';
import { artifactDir, isPublished, publishedDigest, readMeta, shellInfo } from './artifacts.js';
import { MfError, appendJsonl, readJsonOr, readJsonl, sleepSync, writeJsonAtomic } from './fsx.js';
import { runGates, runShellGates } from './gate.js';
import { withLock } from './lock.js';
import { PATHS } from './paths.js';

export const H0 = { shell: '2.3.0', catalog: '1.4.0', cart: '1.3.0' };
const REMOTES_H0 = Object.entries(H0).filter(([t]) => t !== 'shell');

export const readManifest = () => readJsonOr(PATHS.manifest, { revision: 0, updatedAt: null, shell: null, remotes: {} });
export const readDeployLog = () => readJsonl(PATHS.deployLog);

export function currentShell(manifest = readManifest()) {
  if (!manifest.shell?.version) throw new MfError('E_NO_SHELL', 'manifest chưa có shell (chạy: npm run setup)');
  return shellInfo(manifest.shell.version);
}

function metaOf(team, version) {
  if (!isPublished(team, version)) {
    throw new MfError('E_NOT_PUBLISHED', `${team}@${version} chưa có trong artifact store (chạy: npm run mf -- release ${team} ${version})`);
  }
  return readMeta(team, version);
}

function remoteEntry(meta) {
  return {
    version: meta.version,
    entry: `/artifacts/${meta.name}/${meta.version}/${meta.entry}`,
    contractMajor: meta.contractMajor,
    requires: meta.requires ?? {},
    routes: meta.routes ?? [],
    sha256: meta.sha256[meta.entry],
  };
}

function shellEntry(meta) {
  const digest = publishedDigest('shell', meta.version);
  return { version: meta.version, base: `/artifacts/shell/${meta.version}/`, supportedContractMajors: meta.supportedContractMajors, build: digest.slice(0, 12), digest };
}

const versionIn = (manifest, team) => (team === 'shell' ? manifest.shell?.version : manifest.remotes[team]?.version) ?? null;

function write(next) {
  next.revision += 1;
  next.updatedAt = new Date().toISOString();
  writeJsonAtomic(PATHS.manifest, next);
  return next;
}

// Đặt lại manifest H0 (POST /__reset, npm run setup). Log bắt đầu lại bằng các dòng khởi tạo.
export function writeH0() {
  return withLock(() => {
    const remotes = Object.fromEntries(REMOTES_H0.map(([team, version]) => [team, remoteEntry(metaOf(team, version))]));
    const manifest = write({ revision: 0, updatedAt: null, shell: shellEntry(metaOf('shell', H0.shell)), remotes });
    fs.mkdirSync(path.dirname(PATHS.deployLog), { recursive: true });
    fs.writeFileSync(PATHS.deployLog, '');
    for (const [team, version] of Object.entries(H0)) {
      appendJsonl(PATHS.deployLog, { at: manifest.updatedAt, action: 'init', remote: team, from: null, to: version, result: 'ok', revision: manifest.revision });
    }
    return manifest;
  });
}

function deployUnlocked(team, version, action) {
  const current = readManifest();
  const from = versionIn(current, team);
  const base = { at: new Date().toISOString(), action, remote: team, from, to: version };
  let gate;
  try {
    metaOf(team, version);
    if (from === version) {
      // Đã chạy đúng version này: không ghi manifest, không tăng revision.
      appendJsonl(PATHS.deployLog, { ...base, result: 'noop', revision: current.revision });
      return { ...base, result: 'noop', revision: current.revision, gate: null };
    }
    const dir = artifactDir(team, version);
    gate = team === 'shell' ? runShellGates(dir, { version, remotes: current.remotes }) : runGates(dir, { name: team, version, shell: currentShell(current) });
  } catch (err) {
    appendJsonl(PATHS.deployLog, { ...base, result: 'rejected', failed: [err.code], reason: err.message, revision: current.revision });
    throw err;
  }
  const failed = gate.checks.filter((c) => !c.ok);
  if (failed.length) {
    appendJsonl(PATHS.deployLog, { ...base, result: 'rejected', failed: failed.map((c) => c.id), reason: failed.map((c) => `${c.id}: ${c.detail}`).join(' | '), revision: current.revision });
    throw new MfError('E_GATE', `cổng từ chối ${action} ${team} ${from ?? '∅'} → ${version} (${failed.map((c) => c.id).join(', ')}); manifest giữ nguyên rev ${current.revision}`, { gate, ...base });
  }
  // Chỉ để test: nới rộng khoảng giữa "đọc manifest" và "ghi manifest" để thấy rõ tác dụng của khóa.
  const pause = Number(process.env.MF_PAUSE_BEFORE_WRITE_MS ?? 0);
  if (pause > 0) sleepSync(pause);
  const next = structuredClone(current);
  if (team === 'shell') next.shell = shellEntry(gate.meta);
  else next.remotes[team] = remoteEntry(gate.meta);
  const written = write(next);
  const record = { ...base, result: 'ok', revision: written.revision };
  appendJsonl(PATHS.deployLog, record);
  return { ...record, gate };
}

export function deploy(team, version, { action = 'deploy' } = {}) {
  return withLock(() => deployUnlocked(team, version, action));
}

// Rollback = deploy bản trước, QUA CÙNG CỔNG. Bản trước: "from" của lần gần nhất đã đưa thành phần
// này lên version hiện tại, bằng deploy hoặc bằng sửa manifest tay (không tính các lần rollback,
// để rollback hai lần liên tiếp không nhảy qua lại giữa hai bản).
export function rollback(team) {
  return withLock(() => {
    const current = versionIn(readManifest(), team);
    if (!current) throw new MfError('E_NOT_DEPLOYED', `${team} chưa có trong manifest`);
    const last = readDeployLog()
      .reverse()
      .find((h) => h.remote === team && h.result !== 'rejected' && (h.action === 'deploy' || h.action === 'manual-edit') && h.to === current && h.from && h.from !== current);
    if (!last) throw new MfError('E_NO_PREVIOUS', `không tìm thấy bản trước ${team}@${current} trong deploy-log`);
    return deployUnlocked(team, last.from, 'rollback');
  });
}

// Mô phỏng "ghi manifest thủ công" (đề F4, F5, F6): sửa thẳng tệp manifest, không qua cổng.
// Dùng để chứng minh loader vẫn tự kiểm tra lại trước import().
export function editManifest(team, version) {
  if (team === 'shell') throw new MfError('E_USAGE', 'chỉ sửa tay được dòng của remote');
  return withLock(() => {
    const meta = metaOf(team, version);
    const current = readManifest();
    const from = current.remotes[team]?.version ?? null;
    const next = structuredClone(current);
    next.remotes[team] = remoteEntry(meta);
    const written = write(next);
    appendJsonl(PATHS.deployLog, { at: written.updatedAt, action: 'manual-edit', remote: team, from, to: version, result: 'unchecked', revision: written.revision });
    return { from, to: version, revision: written.revision };
  });
}

export function resetState() {
  fs.rmSync(PATHS.state, { recursive: true, force: true });
  fs.mkdirSync(PATHS.state, { recursive: true });
}
