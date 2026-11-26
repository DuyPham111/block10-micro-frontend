#!/usr/bin/env node
// Điều khiển máy chủ thực hành đang chạy (route /__faults, /__reset, /__log) — dùng khi demo.
//   npm run fault -- catalog 404          entry của catalog trả 404
//   npm run fault -- catalog delay 10000  entry của catalog trả chậm 10 giây
//   npm run fault -- off                  tắt mọi fault
//   npm run fault -- reset                POST /__reset: giỏ, session, fault, log, manifest H0
//   npm run fault -- client               in /__log/client (lỗi loader gửi về)
//   npm run fault -- requests catalog     in request log, lọc theo chuỗi
const base = process.env.SHOP_URL ?? `http://127.0.0.1:${process.env.PORT ?? 4310}`;
const [a, b, c] = process.argv.slice(2);

async function call(method, path, body) {
  const res = await fetch(base + path, { method, headers: body ? { 'content-type': 'application/json' } : {}, body: body ? JSON.stringify(body) : undefined });
  return res.status === 204 ? null : res.json();
}

try {
  if (a === 'off') console.log('fault:', await call('DELETE', '/__faults'));
  else if (a === 'reset') {
    const r = await call('POST', '/__reset');
    console.log(`reset: manifest H0 rev ${r.manifest.revision} (${Object.entries(r.manifest.remotes).map(([k, v]) => `${k} ${v.version}`).join(', ')}), shell ${r.shellBuild}`);
  } else if (a === 'client') {
    for (const e of await call('GET', '/__log/client')) console.log(`${String(e.receivedMs).padStart(6)} ms  ${e.code.padEnd(14)} ${e.remote}@${e.version} lượt ${e.attemptId}  ${e.route}${e.currentRoute ? ` → ${e.currentRoute}` : ''}  ${e.message}`);
  } else if (a === 'requests') {
    for (const r of await call('GET', `/__log${b ? `?path=${encodeURIComponent(b)}` : ''}`)) console.log(`#${r.id}  ${String(r.startMs).padStart(6)} → ${String(r.endMs ?? '…').padStart(6)} ms  ${r.status ?? '…'}  ${r.method} ${r.path}${r.fault ? `  [${r.fault}]` : ''}`);
  } else if (a && b === 'delay') console.log('fault:', await call('POST', '/__faults', { remote: a, delayMs: Number(c ?? 10000) }));
  else if (a && /^\d{3}$/.test(b ?? '')) console.log('fault:', await call('POST', '/__faults', { remote: a, status: Number(b) }));
  else {
    console.log('cách dùng: npm run fault -- <remote> 404 | <remote> delay <ms> | off | reset | client | requests [lọc]');
    process.exit(1);
  }
} catch (err) {
  console.log(`✗ không gọi được ${base} (${err.cause?.code ?? err.message}). Server đã chạy chưa? npm start`);
  process.exit(1);
}
