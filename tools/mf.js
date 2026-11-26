#!/usr/bin/env node
// CLI phát hành micro frontend. Mỗi lệnh in kết quả cổng để dán làm bằng chứng.
// <thành phần> là "catalog", "cart" (remote) hoặc "shell".
//
//   mf setup                                  xóa state, build + publish artifact của starter, ghi manifest H0
//   mf build    <thành phần> <version>        build từ mã nguồn
//   mf publish  <thành phần> <version>        đưa vào artifact store (không ghi đè)
//   mf release  <thành phần> <version>        build + publish (dùng cho bản nhóm build)
//   mf deploy   <thành phần> <version>        cổng (G1–G6 cho remote, S1–S4 cho shell) → ghi manifest
//   mf rollback <thành phần>                  deploy lại bản trước, qua cùng cổng
//   mf edit-manifest <remote> <version>       mô phỏng sửa manifest bằng tay (KHÔNG qua cổng)
//   mf gate     <thành phần> <version>        chạy thử cổng, không ghi gì
//   mf status | log | verify | h0
//
// Mã thoát: 0 ok · 2 cổng từ chối · 3 ghi đè artifact · 1 lỗi khác.
import path from 'node:path';
import { artifactDir, isPublished, listArtifacts, publish, verifyArtifact } from '../lib/artifacts.js';
import { build, listTeams, loadReleases, loadShellReleases } from '../lib/build.js';
import { MfError } from '../lib/fsx.js';
import { runGates, runShellGates } from '../lib/gate.js';
import { H0, currentShell, deploy, editManifest, readDeployLog, readManifest, resetState, rollback, writeH0 } from '../lib/manifest.js';
import { PATHS } from '../lib/paths.js';

const rel = (p) => path.relative(PATHS.root, p).replaceAll('\\', '/');
const h0Text = () => Object.entries(H0).map(([t, v]) => `${t} ${v}`).join(', ');

function printGate(title, gate) {
  if (!gate) return;
  console.log(title);
  for (const c of gate.checks) console.log(`  ${c.ok ? '✓' : '✗'} ${c.id} ${c.title} — ${c.detail}`);
}

function need(pos, n, usage) {
  if (pos.length < n) throw new MfError('E_USAGE', `cách dùng: npm run mf -- ${usage}`);
}

function doPublish(team, version) {
  try {
    const r = publish(team, version);
    if (r.status === 'unchanged') console.log(`= ${team}@${version} đã có trong artifact store, digest giống hệt (${r.digest.slice(0, 12)}…) → không làm gì.`);
    else console.log(`✓ publish ${team}@${version} → ${rel(artifactDir(team, version))} (digest ${r.digest.slice(0, 12)}…)`);
  } catch (err) {
    if (err.code === 'E_IMMUTABLE') console.log(`  tệp khác: ${err.details.changed.join(', ')}`);
    throw err;
  }
}

function doDeploy(fn) {
  try {
    const r = fn();
    if (r.result === 'noop') return console.log(`= ${r.remote} đang chạy ${r.to}; không ghi manifest (rev ${r.revision} giữ nguyên).`);
    printGate(`Cổng ${r.action} ${r.remote} ${r.from ?? '∅'} → ${r.to}`, r.gate);
    return console.log(`✓ ${r.action} ${r.remote} ${r.from ?? '∅'} → ${r.to} · manifest rev ${r.revision}`);
  } catch (err) {
    if (err.details?.gate) printGate(`Cổng ${err.details.action} ${err.details.remote} ${err.details.from ?? '∅'} → ${err.details.to}`, err.details.gate);
    throw err;
  }
}

const commands = {
  setup() {
    resetState();
    for (const [version, r] of Object.entries(loadShellReleases().versions)) {
      if (r.by !== 'starter') continue;
      build('shell', version);
      publish('shell', version);
    }
    for (const team of listTeams()) {
      for (const [version, r] of Object.entries(loadReleases(team).versions)) {
        if (r.by !== 'starter') continue; // bản "nhóm build" và bản test phải được build trong ca tương ứng
        build(team, version);
        publish(team, version);
      }
    }
    const m = writeH0();
    console.log(`✓ setup ${rel(PATHS.state)}: artifact của starter: ${listArtifacts().map((a) => `${a.team} ${a.version}`).join(', ')}`);
    console.log(`✓ manifest H0 rev ${m.revision}: ${h0Text()}`);
  },

  h0() {
    const m = writeH0();
    console.log(`✓ manifest H0 rev ${m.revision}: ${h0Text()}`);
  },

  build({ pos }) {
    need(pos, 2, 'build <thành phần> <version>');
    const { dir, meta } = build(pos[0], pos[1]);
    console.log(`✓ build ${meta.name}@${meta.version} → ${rel(dir)}  (${meta.note})`);
  },

  publish({ pos }) {
    need(pos, 2, 'publish <thành phần> <version>');
    doPublish(pos[0], pos[1]);
  },

  release({ pos }) {
    need(pos, 2, 'release <thành phần> <version>');
    const { meta } = build(pos[0], pos[1]);
    console.log(`✓ build ${meta.name}@${meta.version}  (${meta.note})`);
    doPublish(pos[0], pos[1]);
  },

  deploy({ pos }) {
    need(pos, 2, 'deploy <thành phần> <version>');
    doDeploy(() => deploy(pos[0], pos[1]));
  },

  rollback({ pos }) {
    need(pos, 1, 'rollback <thành phần>');
    doDeploy(() => rollback(pos[0]));
  },

  'edit-manifest'({ pos }) {
    need(pos, 2, 'edit-manifest <remote> <version>');
    const r = editManifest(pos[0], pos[1]);
    console.log(`! SỬA MANIFEST BẰNG TAY (không qua cổng): ${pos[0]} ${r.from ?? '∅'} → ${r.to} · manifest rev ${r.revision}`);
  },

  gate({ pos }) {
    need(pos, 2, 'gate <thành phần> <version>');
    const [team, version] = pos;
    const dir = isPublished(team, version) ? artifactDir(team, version) : build(team, version).dir;
    const manifest = readManifest();
    const gate = team === 'shell' ? runShellGates(dir, { version, remotes: manifest.remotes }) : runGates(dir, { name: team, version, shell: currentShell(manifest) });
    printGate(`Cổng (chạy thử, không ghi) ${team} ${version}`, gate);
    if (!gate.ok) throw new MfError('E_GATE', 'cổng sẽ từ chối');
    console.log('✓ cổng sẽ cho qua');
  },

  status() {
    const m = readManifest();
    console.log(`manifest rev ${m.revision} · ${m.updatedAt ?? '—'} · ${rel(PATHS.manifest)}`);
    if (m.shell) {
      const p = currentShell(m).platform;
      console.log(`  shell    ${m.shell.version.padEnd(6)} bản ${m.shell.build} · contract ${p.contracts.join(', ')} (major ${p.supportedContractMajors.join(', ')}) · ${Object.entries(p.shared).map(([k, v]) => `${k} ${v.version}`).join(', ')}`);
    }
    for (const [name, e] of Object.entries(m.remotes)) console.log(`  ${name.padEnd(8)} ${e.version.padEnd(6)} major ${e.contractMajor}  ${e.entry}`);
  },

  log() {
    const rows = readDeployLog();
    if (!rows.length) return console.log('(deploy-log trống)');
    rows.forEach((h, i) => {
      const what = `${h.action.padEnd(12)} ${h.remote.padEnd(8)} ${(h.from ?? '∅').padEnd(9)} → ${h.to.padEnd(9)}`;
      console.log(`${String(i + 1).padStart(2)}  ${h.at}  ${what}  ${h.result}${h.failed ? ` [${h.failed.join(', ')}]` : ''}${h.revision ? `  rev ${h.revision}` : ''}`);
    });
    return undefined;
  },

  verify() {
    let bad = 0;
    for (const { team, version } of listArtifacts()) {
      const v = verifyArtifact(team, version);
      if (!v.ok) bad++;
      console.log(`  ${v.ok ? '✓' : '✗'} ${team} ${version}  ${v.digest.slice(0, 12)}…${v.ok ? '' : `  tệp đổi: ${v.changed.join(', ')}`}`);
    }
    if (bad) throw new MfError('E_TAMPERED', `${bad} artifact bị sửa sau khi publish`);
    console.log('✓ mọi artifact trong store còn nguyên');
  },
};

const argv = process.argv.slice(2);
const cmd = argv.shift();
try {
  if (!commands[cmd]) throw new MfError('E_USAGE', `lệnh: ${Object.keys(commands).join(' | ')}`);
  commands[cmd]({ pos: argv });
} catch (err) {
  console.log(`✗ ${err.code ?? 'ERROR'}: ${err.message}`);
  if (!(err instanceof MfError)) console.error(err.stack);
  process.exit(err.code === 'E_GATE' ? 2 : err.code === 'E_IMMUTABLE' ? 3 : 1);
}
