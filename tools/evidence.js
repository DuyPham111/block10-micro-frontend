#!/usr/bin/env node
// Tạo lại toàn bộ bằng chứng: unit test → evidence/test-output.txt, lab H0–F8, E1–E2 → evidence/<ca>/
// và evidence/cases-output.txt. Output được in ra màn hình đồng thời ghi vào tệp.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { ROOT } from '../lib/paths.js';

const EVIDENCE = path.join(ROOT, 'evidence');
fs.mkdirSync(EVIDENCE, { recursive: true });

function run(args, outFile) {
  return new Promise((resolve) => {
    const header = `# ${new Date().toISOString()} · node ${args.join(' ')} · Node ${process.version} · ${os.type()} ${os.release()}\n\n`;
    let out = header;
    const child = spawn(process.execPath, args, { cwd: ROOT, env: process.env });
    for (const stream of [child.stdout, child.stderr]) {
      stream.on('data', (d) => {
        process.stdout.write(d);
        out += d;
      });
    }
    child.on('exit', (code) => {
      fs.writeFileSync(path.join(EVIDENCE, outFile), `${out}\n# exit ${code}\n`);
      resolve(code);
    });
  });
}

const tests = fs.readdirSync(path.join(ROOT, 'tests')).filter((f) => f.endsWith('.test.js')).map((f) => path.join('tests', f));
const unit = await run(['--test', ...tests], 'test-output.txt');
const lab = await run(['tools/lab.js', 'run'], 'cases-output.txt');
console.log(`\nunit test: exit ${unit} · lab: exit ${lab} · evidence/test-output.txt, evidence/cases-output.txt, evidence/SUMMARY.md`);
process.exit(unit || lab ? 1 : 0);
