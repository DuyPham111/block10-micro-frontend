// Build → artifact store → cổng → manifest + deploy-log, trên state tạm (không đụng .state của demo).
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { after, beforeEach, test } from 'node:test';

process.env.MF_STATE_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'mf-test-'));
const { build } = await import('../lib/build.js');
const { runGates, runShellGates } = await import('../lib/gate.js');
const { artifactDir, publish } = await import('../lib/artifacts.js');
const { currentShell, deploy, editManifest, readDeployLog, readManifest, resetState, rollback, writeH0 } = await import('../lib/manifest.js');
const { PATHS, ROOT } = await import('../lib/paths.js');
const { readJson, sha256 } = await import('../lib/fsx.js');

const STARTER = [['shell', '2.3.0'], ['catalog', '1.4.0'], ['catalog', '1.5.0'], ['catalog', '1.6.0'], ['catalog', '1.7.0'], ['cart', '1.3.0'], ['cart', '1.4.0'], ['cart', '1.5.0'], ['cart', '2.0.0']];
const release = (t, v) => {
  build(t, v);
  return publish(t, v);
};
const failedOf = (t, v) => runGates(build(t, v).dir, { name: t, version: v, shell: currentShell() }).checks.filter((c) => !c.ok).map((c) => c.id);
const rejected = (fn) => {
  try {
    fn();
  } catch (err) {
    return { code: err.code, failed: err.details?.gate?.checks.filter((c) => !c.ok).map((c) => c.id) ?? [] };
  }
  return assert.fail('mong đợi bị từ chối');
};

beforeEach(() => {
  resetState();
  for (const [t, v] of STARTER) release(t, v);
  writeH0();
});
after(() => fs.rmSync(PATHS.state, { recursive: true, force: true }));

test('H0: manifest shell 2.3.0, catalog 1.4.0, cart 1.3.0; deploy-log có ba dòng khởi tạo', () => {
  const m = readManifest();
  assert.equal(m.shell.version, '2.3.0');
  assert.equal(m.remotes.catalog.version, '1.4.0');
  assert.equal(m.remotes.cart.version, '1.3.0');
  assert.deepEqual(readDeployLog().map((h) => `${h.action} ${h.remote} ${h.to}`), ['init shell 2.3.0', 'init catalog 1.4.0', 'init cart 1.3.0']);
});

test('Cổng: mỗi bản lỗi của starter bị đúng một điều kiện chặn', () => {
  assert.deepEqual(failedOf('catalog', '1.6.0'), ['G6']); // CSS toàn cục
  assert.deepEqual(failedOf('cart', '1.4.0'), ['G4']); // đóng gói bản ds riêng
  assert.deepEqual(failedOf('cart', '2.0.0'), ['G2']); // contract major 2 trên shell 2.3.0
});

test('Cổng không thấy lỗi lúc chạy: catalog 1.5.0, cart 1.5.0, catalog 1.4.0-r5 qua G1–G6', () => {
  assert.deepEqual(failedOf('catalog', '1.5.0'), []);
  assert.deepEqual(failedOf('cart', '1.5.0'), []);
  assert.deepEqual(failedOf('catalog', '1.4.0-r5'), []); // thiếu mount(): chỉ loader bắt được (R5)
});

test('Bản nhóm build (catalog 1.6.1, cart 1.4.1, cart 1.5.1) qua G1–G6', () => {
  for (const [t, v] of [['catalog', '1.6.1'], ['cart', '1.4.1'], ['cart', '1.5.1']]) assert.deepEqual(failedOf(t, v), [], `${t} ${v}`);
});

test('G1: tệp bị sửa sau build thì bị chặn', () => {
  const { dir } = build('catalog', '1.7.0');
  fs.appendFileSync(path.join(dir, 'remote.js'), '\n// sửa tay');
  assert.deepEqual(runGates(dir, { name: 'catalog', version: '1.7.0', shell: currentShell() }).checks.filter((c) => !c.ok).map((c) => c.id), ['G1']);
});

test('G1: sửa remote-meta.json ngay trong artifact store (để lách G2) cũng bị chặn', () => {
  const metaFile = path.join(artifactDir('cart', '2.0.0'), 'remote-meta.json');
  const meta = readJson(metaFile);
  meta.contractMajor = 1; // giả làm major 1 để qua G2
  fs.writeFileSync(metaFile, JSON.stringify(meta, null, 2));
  const r = rejected(() => deploy('cart', '2.0.0'));
  assert.deepEqual(r.failed, ['G1']);
  assert.equal(readManifest().remotes.cart.version, '1.3.0');
});

test('G3: remote cần @shop/ds 4.0 thì bị chặn khi shell còn cung cấp 3.2', () => {
  const { dir } = build('catalog', '1.7.0');
  const metaFile = path.join(dir, 'remote-meta.json');
  const meta = readJson(metaFile);
  meta.requires = { '@shop/ds': '^4.0.0' };
  fs.writeFileSync(metaFile, JSON.stringify(meta));
  assert.deepEqual(runGates(dir, { name: 'catalog', version: '1.7.0', shell: currentShell() }).checks.filter((c) => !c.ok).map((c) => c.id), ['G3']);
});

test('G5: remote khai báo route của đội khác (/wishlist, /cart) thì bị chặn', () => {
  const { dir } = build('catalog', '1.7.0');
  const metaFile = path.join(dir, 'remote-meta.json');
  const meta = readJson(metaFile);
  meta.routes = ['/products', '/cart', '/wishlist'];
  fs.writeFileSync(metaFile, JSON.stringify(meta));
  const g5 = runGates(dir, { name: 'catalog', version: '1.7.0', shell: currentShell() }).checks.find((c) => c.id === 'G5');
  assert.equal(g5.ok, false);
  assert.match(g5.detail, /\/cart thuộc cart; \/wishlist thuộc không ai/);
});

test('Deploy bị từ chối: manifest không đổi, deploy-log có dòng rejected', () => {
  const before = readManifest();
  assert.deepEqual(rejected(() => deploy('cart', '2.0.0')), { code: 'E_GATE', failed: ['G2'] });
  assert.deepEqual(readManifest(), before);
  const last = readDeployLog().at(-1);
  assert.equal(last.result, 'rejected');
  assert.deepEqual(last.failed, ['G2']);
});

test('Deploy lại đúng version đang chạy: không ghi manifest, không tăng revision', () => {
  const before = readManifest();
  const r = deploy('catalog', '1.4.0');
  assert.equal(r.result, 'noop');
  assert.deepEqual(readManifest(), before);
  assert.equal(readDeployLog().at(-1).result, 'noop');
});

test('Deploy rồi rollback: hai dòng ok, artifact cũ còn nguyên, shell không đổi', () => {
  const shell = readManifest().shell;
  deploy('catalog', '1.7.0');
  const r = rollback('catalog');
  assert.equal(r.from, '1.7.0');
  assert.equal(r.to, '1.4.0');
  assert.equal(readManifest().remotes.catalog.version, '1.4.0');
  assert.equal(readManifest().remotes.cart.version, '1.3.0');
  assert.deepEqual(readManifest().shell, shell); // hash shell giữ nguyên
  assert.deepEqual(readDeployLog().filter((h) => h.result === 'ok' && h.action !== 'init').map((h) => `${h.action} ${h.from}→${h.to}`), ['deploy 1.4.0→1.7.0', 'rollback 1.7.0→1.4.0']);
  assert.ok(fs.existsSync(artifactDir('catalog', '1.7.0')));
  assert.equal(rejected(() => rollback('catalog')).code, 'E_NO_PREVIOUS'); // không nhảy qua lại
});

test('Rollback cũng qua cổng: artifact bị sửa trên store thì rollback bị từ chối', () => {
  deploy('catalog', '1.7.0');
  fs.appendFileSync(path.join(artifactDir('catalog', '1.4.0'), 'remote.js'), '\n// ai đó sửa trên store');
  assert.deepEqual(rejected(() => rollback('catalog')).failed, ['G1']);
});

test('Sửa manifest tay không qua cổng, để lại dấu trong log, và rollback được về bản trước', () => {
  editManifest('cart', '2.0.0');
  assert.equal(readManifest().remotes.cart.contractMajor, 2);
  assert.equal(readDeployLog().at(-1).action, 'manual-edit');
  const r = rollback('cart');
  assert.equal(r.to, '1.3.0');
  assert.equal(readManifest().remotes.cart.version, '1.3.0');
});

test('Shell: bỏ major 1 khi remote còn dùng bị S2 chặn (câu hỏi 8); thứ tự expand → migrate → contract qua được', () => {
  for (const [t, v] of [['shell', '2.5.0'], ['shell', '2.6.0'], ['catalog', '2.0.0']]) release(t, v);
  assert.deepEqual(rejected(() => deploy('shell', '2.6.0')).failed, ['S2']);
  deploy('shell', '2.5.0'); // expand: shell hỗ trợ major 1 và 2, deploy trước
  deploy('cart', '2.0.0'); // remote major 2 giờ qua G2
  assert.deepEqual(rejected(() => deploy('shell', '2.6.0')).failed, ['S2']); // catalog còn major 1
  deploy('catalog', '2.0.0'); // migrate
  deploy('shell', '2.6.0'); // contract
  assert.equal(readManifest().shell.version, '2.6.0');
  assert.deepEqual(rejected(() => rollback('cart')).failed, ['G2']); // shell đã bỏ major của bản cũ
  rollback('shell');
  assert.equal(rollback('cart').to, '1.3.0');
});

test('Shell: S3 chặn shell mới không còn thỏa dải thư viện remote cần', () => {
  const { dir } = build('shell', '2.5.0');
  const metaFile = path.join(dir, 'shell-meta.json');
  const meta = readJson(metaFile);
  meta.shared = { '@shop/ds': '4.0.0' };
  fs.writeFileSync(metaFile, JSON.stringify(meta));
  const failed = runShellGates(dir, { version: '2.5.0', remotes: readManifest().remotes }).checks.filter((c) => !c.ok).map((c) => c.id);
  assert.deepEqual(failed, ['S3']);
});

test('Artifact bất biến: publish lại giống hệt là no-op, khác một byte là E_IMMUTABLE', () => {
  assert.equal(release('catalog', '1.4.0').status, 'unchanged');
  const js = path.join(PATHS.dist, 'catalog', '1.4.0', 'remote.js');
  fs.appendFileSync(js, '\n// sửa tay');
  assert.equal(rejected(() => publish('catalog', '1.4.0')).code, 'E_IMMUTABLE');
});

test('remote-meta.json ghi sha256 khớp tệp và bundledPackages đúng', () => {
  const { dir, meta } = build('cart', '1.4.0');
  assert.deepEqual(meta.bundledPackages, ['@shop/ds']);
  for (const [f, h] of Object.entries(meta.sha256)) assert.equal(sha256(fs.readFileSync(path.join(dir, f))), h);
  assert.deepEqual(build('cart', '1.4.1').meta.bundledPackages, []);
});

// Hai lệnh deploy chạy song song, mỗi lệnh dừng 400 ms giữa "đọc manifest" và "ghi manifest".
function deployInParallel(env) {
  const run = (team, version) =>
    new Promise((resolve) => {
      const child = spawn(process.execPath, ['tools/mf.js', 'deploy', team, version], { cwd: ROOT, env: { ...process.env, MF_PAUSE_BEFORE_WRITE_MS: '400', ...env }, stdio: 'ignore' });
      child.on('exit', resolve);
    });
  return Promise.all([run('catalog', '1.7.0'), run('cart', '1.5.0')]);
}

test('Không khóa: hai deploy song song làm mất một cập nhật (lý do cần khóa)', async () => {
  await deployInParallel({ MF_NO_LOCK: '1' });
  const m = readManifest();
  const applied = [m.remotes.catalog.version === '1.7.0', m.remotes.cart.version === '1.5.0'].filter(Boolean).length;
  assert.equal(applied, 1, 'mong đợi đúng một deploy bị mất khi không khóa');
});

test('Có khóa: hai deploy song song đều được ghi, revision tăng đúng 2', async () => {
  const rev = readManifest().revision;
  await deployInParallel({});
  const m = readManifest();
  assert.equal(m.remotes.catalog.version, '1.7.0');
  assert.equal(m.remotes.cart.version, '1.5.0');
  assert.equal(m.revision, rev + 2);
});
