#!/usr/bin/env node
// Chạy H0, F1–F8 (đề) và E1–E2 (mở rộng), ghi bằng chứng vào evidence/<ca>/.
//   npm run lab -- list            danh sách ca
//   npm run cases                  chạy tất cả
//   npm run cases -- F2 E1         chạy vài ca
//   thêm --headed để xem trình duyệt chạy
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { CASES } from './lab/cases.js';
import { EVIDENCE, Run, STATE, call, launchBrowser, mf, startServer } from './lab/harness.js';

const argv = process.argv.slice(2);
const cmd = argv[0] ?? 'run';

if (cmd === 'list') {
  for (const c of CASES) console.log(`${c.id.padEnd(4)} ${c.title}`);
  process.exit(0);
}
if (cmd !== 'run') {
  console.log('cách dùng: npm run lab -- list | run [H0 F1 …] [--headed]');
  process.exit(1);
}

const wanted = argv.slice(1).filter((a) => !a.startsWith('--')).map((a) => a.toUpperCase());
const selected = wanted.length ? CASES.filter((c) => wanted.includes(c.id)) : CASES;
if (!selected.length) {
  console.log(`không có ca nào khớp: ${wanted.join(', ')}`);
  process.exit(1);
}

fs.mkdirSync(EVIDENCE, { recursive: true });
const setup = mf('setup');
if (setup.exit !== 0) {
  console.log(setup.out);
  process.exit(1);
}
const server = await startServer();
const browser = await launchBrowser({ headed: argv.includes('--headed') });
const browserVersion = await browser.version();
const results = [];

try {
  for (const def of selected) {
    const t = new Run(def, browser);
    const started = Date.now();
    let error = null;
    const reset = await call('POST', '/__reset');
    t.steps.push({ kind: 'note', text: `POST /__reset → manifest H0 rev ${reset.manifest.revision} (shell ${reset.manifest.shell.version} bản ${reset.shellBuild})` });
    try {
      await def.run(t);
    } catch (err) {
      error = err.stack ?? String(err);
      const tab = t.tabs.at(-1);
      if (tab) await t.shot(tab, 'error').catch(() => {});
    }
    const consoleLines = t.tabs.flatMap((tab, i) => tab.console.map((c) => `[tab ${i + 1}] ${c.type}: ${c.text}`));
    await t.close();
    const pass = !error && t.checks.length > 0 && t.checks.every((c) => c.ok);
    const record = {
      id: def.id,
      title: def.title,
      pass,
      durationMs: Date.now() - started,
      ranAt: new Date().toISOString(),
      environment: { node: process.version, os: `${os.type()} ${os.release()}`, browser: browserVersion },
      checks: t.checks,
      steps: t.steps,
      data: t.data,
      screenshots: t.shots,
      files: t.files,
      error,
    };
    t.attach('commands.txt', t.steps.map((s) => (s.kind === 'cmd' ? `> ${s.cmd}\n${s.out}\n(exit ${s.exit})\n` : `# ${s.text}\n`)).join('\n'));
    t.attach('console.txt', consoleLines.length ? `${consoleLines.join('\n')}\n` : '(không có dòng console nào)\n');
    record.files = t.files;
    fs.writeFileSync(path.join(t.dir, 'result.json'), `${JSON.stringify(record, null, 2)}\n`);
    fs.writeFileSync(path.join(t.dir, 'result.md'), caseMarkdown(record));
    results.push(record);
    const ok = t.checks.filter((c) => c.ok).length;
    console.log(`${pass ? 'ĐẠT ' : 'TRƯỢT'} ${def.id.padEnd(3)} ${ok}/${t.checks.length} kiểm  ${String(record.durationMs).padStart(6)} ms  ${def.title}`);
    for (const c of t.checks.filter((x) => !x.ok)) console.log(`       ✗ ${c.what}\n         cần: ${c.expected}\n         thấy: ${c.observed}`);
    if (error) console.log(`       lỗi: ${error.split('\n').slice(0, 4).join('\n       ')}`);
  }
} finally {
  await browser.close();
  server.kill();
}

writeSummary(results);
const passed = results.filter((r) => r.pass).length;
console.log(`\n${passed}/${results.length} ca đạt · bằng chứng: evidence/SUMMARY.md · server log: ${path.relative(process.cwd(), path.join(STATE, 'server.log'))}`);
process.exit(passed === results.length ? 0 : 1);

function esc(s) {
  return String(s).replaceAll('|', '\\|').replaceAll('\n', ' ');
}

function caseMarkdown(r) {
  return [
    `# ${r.id} — ${r.title}`,
    '',
    `Kết quả: **${r.pass ? 'ĐẠT' : 'TRƯỢT'}** · ${r.checks.filter((c) => c.ok).length}/${r.checks.length} phép kiểm · ${r.durationMs} ms · ${r.ranAt}`,
    `Môi trường: Node ${r.environment.node} · ${r.environment.os} · ${r.environment.browser}`,
    '',
    '| | Kiểm | Cần thấy | Thấy |',
    '|---|---|---|---|',
    ...r.checks.map((c) => `| ${c.ok ? '✓' : '✗'} | ${esc(c.what)} | ${esc(c.expected)} | ${esc(c.observed)} |`),
    '',
    '## Tệp bằng chứng trong thư mục này',
    '',
    ...r.files.map((f) => `- [${f}](${f})`),
    ...r.screenshots.map((f) => `- [${f}](${f}) (ảnh minh họa, không thay cho assertion)`),
    '- [result.json](result.json): toàn bộ phép kiểm, lệnh và dữ liệu',
    '',
    r.error ? `## Lỗi khi chạy\n\n\`\`\`\n${r.error}\n\`\`\`\n` : '',
  ].join('\n');
}

function writeSummary(rows) {
  const store = path.join(EVIDENCE, 'summary.json');
  const all = fs.existsSync(store) ? JSON.parse(fs.readFileSync(store, 'utf8')) : {};
  for (const r of rows) all[r.id] = { id: r.id, title: r.title, pass: r.pass, checks: r.checks, durationMs: r.durationMs, ranAt: r.ranAt, environment: r.environment, files: r.files, screenshots: r.screenshots };
  const known = new Set(CASES.map((c) => c.id));
  for (const id of Object.keys(all)) if (!known.has(id)) delete all[id];
  fs.writeFileSync(store, `${JSON.stringify(all, null, 2)}\n`);

  const list = CASES.map((c) => all[c.id]).filter(Boolean);
  const total = list.reduce((s, r) => s + r.checks.length, 0);
  const okChecks = list.reduce((s, r) => s + r.checks.filter((c) => c.ok).length, 0);
  const env = list[0]?.environment;
  const lines = [
    '# Bằng chứng: H0, F1–F8 và E1–E2',
    '',
    `Sinh bởi \`npm run cases\` (hoặc \`npm run evidence\`). ${list.filter((r) => r.pass).length}/${list.length} ca đạt, ${okChecks}/${total} phép kiểm.`,
    env ? `Môi trường lần chạy gần nhất: Node ${env.node} · ${env.os} · ${env.browser}.` : '',
    '',
    '- Máy chủ thực hành riêng ở cổng 4321 (`.lab-state/`), trình duyệt headless. Trước mỗi ca: `POST /__reset` (giỏ, session, fault, log, manifest H0).',
    '- Mỗi ca một thư mục `evidence/<ca>/`: `result.md` (bảng phép kiểm), `commands.txt` (lệnh và output), `console.txt`, các tệp đề yêu cầu (deploy-log, manifest trước/sau, request log, /__log/client…) và ảnh.',
    '- H0, F1–F8 theo "kết quả cần đạt" của đề. E1–E2 là ca nhóm thêm: deploy shell khi đổi contract major, và R5/R7.',
    '- Ảnh chụp chỉ để minh họa; kết luận dựa trên các phép kiểm.',
    '',
    '| Ca | Nội dung | Kết quả | Kiểm | Thư mục |',
    '|---|---|---|---|---|',
    ...list.map((r) => `| ${r.id} | ${esc(r.title)} | ${r.pass ? 'ĐẠT' : '**TRƯỢT**'} | ${r.checks.filter((c) => c.ok).length}/${r.checks.length} | [${r.id}/](${r.id}/result.md) |`),
    '',
  ];
  for (const r of list) {
    lines.push(`## ${r.id} — ${r.title}`, '', '| | Kiểm | Cần thấy | Thấy |', '|---|---|---|---|');
    for (const c of r.checks) lines.push(`| ${c.ok ? '✓' : '✗'} | ${esc(c.what)} | ${esc(c.expected)} | ${esc(c.observed)} |`);
    lines.push('', `Tệp: ${r.files.map((f) => `[${f}](${r.id}/${f})`).join(' · ')}${r.screenshots.length ? ` · ảnh: ${r.screenshots.map((f) => `[${f}](${r.id}/${f})`).join(' · ')}` : ''}`, '');
  }
  fs.writeFileSync(path.join(EVIDENCE, 'SUMMARY.md'), lines.join('\n'));
}
