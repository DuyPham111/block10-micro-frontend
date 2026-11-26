// H0 + F1…F8 theo "Kết quả bắt buộc" của đề (slide 28), cộng hai ca nhóm thêm:
//   E1 — đổi contract major: shell deploy trước (slide 23, câu hỏi kết thúc 1 và 8)
//   E2 — R5 (module sai hình dạng → INVALID_MODULE) và R7 (chờ unmount xong mới mount)
// Mỗi ca bắt đầu bằng POST /__reset: giỏ hàng, session, fault, log và manifest H0
// (shell 2.3.0, catalog 1.4.0, cart 1.3.0). Mỗi phép kiểm ghi "cần thấy" và "thấy".
import fs from 'node:fs';
import path from 'node:path';
import { readJson, readJsonl } from '../../lib/fsx.js';
import { PATHS } from '../../lib/paths.js';
import { STATE, sleep } from './harness.js';

const LOAD_MS = readJson(path.join(PATHS.shell, 'releases.json')).defaults.timeouts.loadMs;
const manifestFile = () => readJson(path.join(STATE, 'manifest.json'));
const deployLogText = () => fs.readFileSync(path.join(STATE, 'deploy-log.jsonl'), 'utf8');
const deployLog = () => readJsonl(path.join(STATE, 'deploy-log.jsonl'));
const metaOf = (team, version) => readJson(path.join(STATE, 'artifacts', team, version, 'remote-meta.json'));
const reqLog = (t) => t.call('GET', '/__log');
const clientLog = (t) => t.call('GET', '/__log/client');
const count = (log, p) => log.filter((r) => r.path === p).length;
const exitIs = (r, code) => r.exit === code;
const lastLine = (r) => r.out.split('\n').filter((l) => /^[✓✗!=]/.test(l.trim())).at(-1) ?? '';
const gateLine = (r, id) => r.out.split('\n').find((l) => l.includes(` ${id} `))?.trim() ?? '(không thấy)';
const slotLine = (s) => (s.slot ? `${s.slot.remote}@${s.slot.version}: ${s.slot.status}${s.slot.code ? ` / ${s.slot.code}` : ''}` : 'trang của shell');
const mounted = (s, remote, version) => s.slot?.status === 'mounted' && s.slot.remote === remote && (!version || s.slot.version === version);

async function waitFor(fn, ms = 15000) {
  const until = Date.now() + ms;
  for (;;) {
    const v = await fn();
    if (v || Date.now() > until) return v;
    await sleep(100);
  }
}

export const CASES = [
  {
    id: 'H0',
    title: 'Luồng bình thường',
    async run(t) {
      const tab = await t.tab();
      await tab.goto('/');
      await tab.login('u1');
      await tab.goto('/products?category=tea&page=2');
      let s = await tab.snap();
      t.check('Đăng nhập u1, mở /products?category=tea&page=2', 'catalog 1.4.0 đang chạy, “Trà · trang 2/2”', `${slotLine(s)}, user ${s.user?.id}, “${await tab.text('[data-testid="ct-state"]')}”`, mounted(s, 'catalog', '1.4.0') && s.user?.id === 'u1');

      await tab.click('[data-testid="add-T-01"]');
      await tab.waitText('[data-testid="badge"]', '1');
      await tab.clickAndRender('[data-testid="nav-cart"]');
      s = await tab.snap();
      const rows = await tab.eval(() => [...document.querySelectorAll('[data-testid="cart-row"]')].map((r) => r.dataset.sku));
      t.check('Thêm T-01 rồi sang /cart', 'badge 1; giỏ có T-01', `URL ${s.url}, badge ${s.badge}, giỏ [${rows.join(', ')}], ${slotLine(s)}`, s.badge === '1' && rows.includes('T-01') && mounted(s, 'cart', '1.3.0'));
      await t.shot(tab, 'cart');

      await tab.back();
      s = await tab.snap();
      const state = await tab.text('[data-testid="ct-state"]');
      t.check(
        'Back: URL và bộ lọc giữ nguyên',
        'URL /products?category=tea&page=2, catalog hiện “Trà · trang 2/2” có T-01',
        `URL ${s.url}, “${state}”, thẻ T-01: ${(await tab.exists('[data-testid="ct-card-T-01"]')) ? 'có' : 'không'}`,
        s.url === '/products?category=tea&page=2' && state === 'Trà · trang 2/2' && (await tab.exists('[data-testid="ct-card-T-01"]')),
      );
      await t.shot(tab, 'back');

      t.check('Không lỗi console', '0 lỗi', `${tab.errors().length} lỗi${tab.errors().length ? `: ${tab.errors()[0].text}` : ''}`, tab.errors().length === 0);
      const log = await reqLog(t);
      const entries = { catalog: count(log, '/artifacts/catalog/1.4.0/remote.js'), cart: count(log, '/artifacts/cart/1.3.0/remote.js'), ds: count(log, '/shared/ds/3.2.0/ds.js') };
      t.check('Mỗi entry một request (request log)', 'catalog 1, cart 1, @shop/ds 1 — kể cả sau khi Back gắn lại catalog', JSON.stringify(entries), entries.catalog === 1 && entries.cart === 1 && entries.ds === 1);
      t.attach('request-log.json', log);
    },
  },

  {
    id: 'F1',
    title: 'Entry của catalog trả 404',
    async run(t) {
      await t.call('POST', '/__faults', { remote: 'catalog', status: 404 });
      t.note('POST /__faults {"remote":"catalog","status":404}');
      const ctx = await t.context();
      const tab = await t.tab(ctx);
      await tab.goto('/');
      await tab.login('u1');
      await tab.clickAndRender('[data-testid="nav-products"]');
      let s = await tab.snap();
      t.check(`Fallback LOAD_FAILED trong ${LOAD_MS} ms cộng sai số`, `fallback LOAD_FAILED, ≤ ${LOAD_MS + 500} ms`, `${slotLine(s)}, ${s.slot.ms} ms`, s.slot.code === 'LOAD_FAILED' && s.slot.ms <= LOAD_MS + 500);
      const logs = (await waitFor(async () => (await clientLog(t)).filter((e) => e.remote === 'catalog').length && clientLog(t))) || [];
      const errs = logs.filter((e) => e.remote === 'catalog');
      t.check('Một bản ghi /__log/client', '1 bản ghi LOAD_FAILED, cùng mã lượt với fallback', errs.map((e) => `${e.code} ${e.attemptId}`).join('; ') || 'không có', errs.length === 1 && errs[0].code === 'LOAD_FAILED' && errs[0].attemptId === s.slot.attemptId);
      t.attach('client-log.json', errs);
      await t.shot(tab, 'fallback');

      const other = await t.tab(ctx);
      await other.goto('/cart');
      const so = await other.snap();
      t.check('Header, badge, /cart dùng được trong lúc catalog lỗi', 'header hiện u1 và badge; /cart: cart 1.3.0 đang chạy', `user ${s.user?.id}, badge ${s.badge}; tab /cart: ${slotLine(so)}`, s.user?.id === 'u1' && s.badge === '0' && mounted(so, 'cart', '1.3.0'));

      await t.call('DELETE', '/__faults');
      t.note('DELETE /__faults, rồi bấm “Thử lại” trên fallback.');
      const manifestBefore = count(await reqLog(t), '/manifest.json');
      await tab.click('[data-testid="retry"]');
      await tab.waitFn(() => window.__shoplite.slot?.status === 'mounted');
      s = await tab.snap();
      const log = await reqLog(t);
      const entry = log.filter((r) => r.path === '/artifacts/catalog/1.4.0/remote.js');
      t.check('Tắt fault, bấm Thử lại: catalog hiển thị', 'catalog 1.4.0 đang chạy, mã lượt mới', `${slotLine(s)}, mã lượt ${s.slot.attemptId}`, mounted(s, 'catalog', '1.4.0'));
      t.check(
        'Trình duyệt có gửi request mới khi thử lại không',
        'ghi lại từ request log (cùng URL, không thêm query)',
        `${entry.length} request tới cùng URL: ${entry.map((r) => r.status).join(' → ')} ⇒ ${entry.length > 1 ? 'CÓ gửi request mới' : 'KHÔNG gửi lại'}`,
        entry.length === 2 && entry[0].status === 404 && entry[1].status === 200,
      );
      t.check('R1: bấm Thử lại thì đọc lại manifest (no-store)', '/manifest.json tăng thêm 1 request', `${manifestBefore} → ${count(log, '/manifest.json')}`, count(log, '/manifest.json') === manifestBefore + 1);
      t.attach('request-log-retry.json', entry);
    },
  },

  {
    id: 'F2',
    title: 'catalog trễ 10 giây, sang /cart ở giây 4',
    async run(t) {
      await t.call('POST', '/__faults', { remote: 'catalog', delayMs: 10000 });
      t.note('POST /__faults {"remote":"catalog","delayMs":10000}');
      const tab = await t.tab();
      await tab.goto('/');
      await tab.login('u1');
      const t0 = Date.now();
      await tab.click('[data-testid="nav-products"]');
      await tab.waitFn(() => window.__shoplite.slot?.status === 'fallback');
      const atTimeout = Date.now() - t0;
      let s = await tab.snap();
      const timeoutState = s.slot;
      t.check('Giây 3: TIMEOUT', `fallback TIMEOUT ở ~${LOAD_MS} ms`, `${slotLine(s)} ở ${s.slot.ms} ms (đo từ test: ${atTimeout} ms)`, s.slot.code === 'TIMEOUT' && s.slot.ms >= LOAD_MS - 50 && s.slot.ms < LOAD_MS + 600);
      await t.shot(tab, 'timeout');

      await sleep(Math.max(0, 4000 - (Date.now() - t0)));
      await tab.clickAndRender('[data-testid="nav-cart"]');
      const atCart = Date.now() - t0;
      s = await tab.snap();
      t.check('Giây 4: cart hiển thị', 'cart 1.3.0 đang chạy ngay sau khi bấm', `${slotLine(s)} lúc ${atCart} ms`, mounted(s, 'cart', '1.3.0') && atCart < 5000);

      const late = await waitFor(async () => (await clientLog(t)).find((e) => e.code === 'LATE_IGNORED'), 12000);
      const after = Date.now() - t0;
      s = await tab.snap();
      const dom = await tab.eval(() => ({ catalogHost: document.querySelectorAll('[data-remote="catalog"]').length, catalogContent: document.querySelectorAll('.ct-root').length, cart: !!document.querySelector('[data-testid="cart-page"]'), outlet: document.getElementById('sh-outlet').innerHTML }));
      t.check(
        'Sau giây 10: không có nội dung catalog, cart vẫn hiển thị',
        '0 [data-remote="catalog"], 0 .ct-root, cart vẫn đang chạy',
        `lúc ${after} ms: [data-remote=catalog]=${dom.catalogHost}, .ct-root=${dom.catalogContent}, cart: ${dom.cart ? 'có' : 'không'}, ${slotLine(s)}`,
        after >= 10000 && dom.catalogHost === 0 && dom.catalogContent === 0 && dom.cart && mounted(s, 'cart'),
      );
      t.check('Có bản ghi LATE_IGNORED', 'LATE_IGNORED cho catalog, route cũ /products, route hiện tại /cart', late ? `${late.code} ${late.remote}@${late.version} lượt ${late.attemptId}, route ${late.route} → đang ở ${late.currentRoute}, nhận lúc ${late.receivedMs} ms` : 'không có', late?.remote === 'catalog' && late.route === '/products' && late.currentRoute === '/cart');
      const log = await reqLog(t);
      const entry = log.find((r) => r.path === '/artifacts/catalog/1.4.0/remote.js');
      t.check('Request log có response lúc 10 giây', 'response của entry catalog kết thúc sau ≥ 10000 ms', entry ? `bắt đầu ${entry.startMs} ms, xong ${entry.endMs} ms (${entry.endMs - entry.startMs} ms), ${entry.fault}` : 'không có', entry && entry.endMs - entry.startMs >= 9900);
      await t.shot(tab, 'after-10s');
      t.attach('timeline.json', { clickAt: 0, timeoutFallback: { measuredByTestMs: atTimeout, slot: timeoutState }, cartMountedAtMs: atCart, domCheckedAtMs: after, lateIgnored: late, catalogEntryRequest: entry });
      t.attach('request-log.json', log);
      t.attach('client-log.json', await clientLog(t));
      t.attach('dom-after-10s.html', `${dom.outlet}\n`);
    },
  },

  {
    id: 'F3',
    title: 'catalog 1.5.0 phát sinh lỗi trong mount',
    async run(t) {
      const dep = t.mf('deploy', 'catalog', '1.5.0');
      t.check('Cổng không thấy lỗi lúc chạy: catalog 1.5.0 qua G1–G6', 'exit 0', `exit ${dep.exit}: ${lastLine(dep)}`, exitIs(dep, 0));
      const tab = await t.tab();
      await tab.goto('/');
      await tab.login('u1');
      await tab.clickAndRender('[data-testid="nav-products"]');
      const s = await tab.snap();
      t.check('Fallback MOUNT_ERROR', 'fallback MOUNT_ERROR, lý do từ mount()', `${slotLine(s)} — ${s.slot.message}`, s.slot.code === 'MOUNT_ERROR');
      const root = await tab.eval(() => {
        const el = document.querySelector('[data-remote="catalog"]');
        return { children: el.children.length, first: el.firstElementChild?.dataset.testid, partial: !!el.querySelector('[data-testid="ct-partial"], .ct-root'), html: el.outerHTML };
      });
      t.check('Phần tử gốc của catalog chỉ chứa fallback', '1 phần tử con là fallback; không còn phần DOM vẽ dở', `${root.children} phần tử con (${root.first}); phần vẽ dở: ${root.partial ? 'CÒN' : 'không'}`, root.children === 1 && root.first === 'fallback' && !root.partial);
      const errs = (await waitFor(async () => (await clientLog(t)).length && clientLog(t))) || [];
      t.check('/__log/client', '1 bản ghi MOUNT_ERROR', errs.map((e) => `${e.code} ${e.remote}@${e.version}: ${e.message}`).join('; ') || 'không có', errs.length === 1 && errs[0].code === 'MOUNT_ERROR');
      await t.shot(tab, 'mount-error');
      await tab.clickAndRender('[data-testid="nav-cart"]');
      const sc = await tab.snap();
      t.check('Phần còn lại dùng được', 'header hiện u1; sang /cart được', `user ${sc.user?.id}, ${slotLine(sc)}`, sc.user?.id === 'u1' && mounted(sc, 'cart'));
      t.attach('root-innerHTML.html', `${root.html}\n`);
      t.attach('client-log.json', errs);
    },
  },

  {
    id: 'F4',
    title: 'cart 2.0.0 cần contract major 2',
    async run(t) {
      const before = manifestFile();
      const dep = t.mf('deploy', 'cart', '2.0.0');
      const after = manifestFile();
      const rejected = deployLog().at(-1);
      t.check('Cổng từ chối G2', 'exit 2, G2 ✗', `exit ${dep.exit} · ${gateLine(dep, 'G2')}`, exitIs(dep, 2) && gateLine(dep, 'G2').startsWith('✗'));
      t.check('Manifest không đổi', `rev ${before.revision}, cart ${before.remotes.cart.version}`, `rev ${after.revision}, cart ${after.remotes.cart.version}`, JSON.stringify(before) === JSON.stringify(after));
      t.check('deploy-log có dòng từ chối', 'result=rejected, failed=[G2]', JSON.stringify({ action: rejected.action, to: rejected.to, result: rejected.result, failed: rejected.failed }), rejected.result === 'rejected' && rejected.failed.join() === 'G2');

      const edit = t.mf('edit-manifest', 'cart', '2.0.0');
      t.note('Ghi manifest thủ công (không qua cổng) để kiểm tra lớp phòng thủ thứ hai: loader.');
      const tab = await t.tab();
      await tab.goto('/');
      await tab.login('u1');
      await tab.clickAndRender('[data-testid="nav-cart"]');
      const s = await tab.snap();
      const log = await reqLog(t);
      const hits = count(log, '/artifacts/cart/2.0.0/remote.js');
      t.check('Ghi manifest thủ công: fallback INCOMPATIBLE', 'fallback INCOMPATIBLE', `${slotLine(s)} — ${s.slot.message}`, exitIs(edit, 0) && s.slot.code === 'INCOMPATIBLE');
      t.check('Không có request đến entry 2.0.0 (R2: kiểm trước import)', '0 request /artifacts/cart/2.0.0/remote.js', `${hits} request`, hits === 0);
      await t.shot(tab, 'incompatible');
      await tab.clickAndRender('[data-testid="nav-products"]');
      t.check('Catalog dùng được', 'catalog 1.4.0 đang chạy', slotLine(await tab.snap()), mounted(await tab.snap(), 'catalog', '1.4.0'));
      t.attach('manifest-before.json', before);
      t.attach('manifest-after-rejected.json', after);
      t.attach('manifest-after-manual-edit.json', manifestFile());
      t.attach('deploy-log.jsonl', deployLogText());
      t.attach('request-log.json', log);
    },
  },

  {
    id: 'F5',
    title: 'cart 1.4.0 đóng gói bản ds riêng',
    async run(t) {
      const dep = t.mf('deploy', 'cart', '1.4.0');
      const bundled = metaOf('cart', '1.4.0').bundledPackages;
      t.check('Cổng từ chối G4', 'exit 2, G4 ✗; bundledPackages chứa @shop/ds', `exit ${dep.exit} · bundledPackages ${JSON.stringify(bundled)} · ${gateLine(dep, 'G4')}`, exitIs(dep, 2) && bundled.includes('@shop/ds'));

      t.mf('edit-manifest', 'cart', '1.4.0');
      t.note('Ghi manifest thủ công cart 1.4.0 để xem chuyện gì xảy ra nếu không có cổng.');
      const tab = await t.tab();
      await tab.goto('/');
      await tab.login('u1');
      await tab.clickAndRender('[data-testid="nav-cart"]');
      const s = await tab.snap();
      const inCart = await tab.exists('[data-remote="cart"] [data-testid="fallback"]');
      t.check('Fallback trong vùng cart', 'fallback nằm trong [data-remote="cart"]', `${slotLine(s)}; trong vùng cart: ${inCart ? 'có' : 'không'}`, s.slot.status === 'fallback' && inCart);
      const nse = tab.console.find((c) => c.text.includes('NotSupportedError'));
      t.check('Console có NotSupportedError', 'dòng console chứa NotSupportedError', nse ? `${nse.type}: ${nse.text.slice(0, 160)}` : 'không có', Boolean(nse));
      await t.shot(tab, 'dup-ds');
      await tab.clickAndRender('[data-testid="logout"]');
      const afterLogout = await tab.snap();
      t.check('ds-button trên header vẫn bấm được', 'bấm “Đăng xuất” (ds-button) → đã đăng xuất', `user sau khi bấm: ${afterLogout.user?.id ?? 'không ai'}`, afterLogout.user === null);

      const rel = t.mf('release', 'cart', '1.4.1');
      const fix = t.mf('deploy', 'cart', '1.4.1');
      t.check('Bản 1.4.1 (nhóm build, ds external) qua cổng', 'release exit 0, deploy exit 0, G4 ✓', `release exit ${rel.exit}; deploy exit ${fix.exit} · ${gateLine(fix, 'G4')}`, exitIs(rel, 0) && exitIs(fix, 0) && gateLine(fix, 'G4').startsWith('✓'));
      const mark = (await reqLog(t)).length;
      const fresh = await t.tab();
      await fresh.goto('/');
      await fresh.login('u1');
      await fresh.clickAndRender('[data-testid="nav-cart"]');
      const sf = await fresh.snap();
      const fixedLog = (await reqLog(t)).slice(mark);
      const dsReqs = fixedLog.filter((r) => r.path.endsWith('/ds.js'));
      t.check('Request log của bản sửa chỉ có một request đến tệp của ds', 'cart 1.4.1 đang chạy; đúng 1 request ds.js', `${slotLine(sf)}; ${dsReqs.map((r) => r.path).join(', ')}`, mounted(sf, 'cart', '1.4.1') && dsReqs.length === 1 && dsReqs[0].path === '/shared/ds/3.2.0/ds.js');
      t.attach('bundledPackages.json', { 'cart 1.4.0': bundled, 'cart 1.4.1': metaOf('cart', '1.4.1').bundledPackages });
      t.attach('request-log-fixed.json', fixedLog);
    },
  },

  {
    id: 'F6',
    title: 'catalog 1.6.0 có CSS toàn cục',
    async run(t) {
      const measure = (tab) =>
        tab.eval(() => {
          const cs = getComputedStyle(document.querySelector('[data-testid="nav-cart"]'));
          return {
            fontSize: cs.fontSize,
            background: cs.backgroundColor,
            primary: getComputedStyle(document.documentElement).getPropertyValue('--ds-color-primary').trim(),
            catalogStyles: document.querySelectorAll('style[data-remote-style="catalog"]').length,
          };
        });
      const fmt = (m) => `${m.fontSize}, ${m.background}, --ds-color-primary ${m.primary}, <style> catalog: ${m.catalogStyles}`;
      const same = (a, b) => a.fontSize === b.fontSize && a.background === b.background && a.primary === b.primary;

      async function threeMeasures(name) {
        const tab = await t.tab();
        await tab.goto('/');
        await tab.login('u1');
        const before = await measure(tab);
        await tab.clickAndRender('[data-testid="nav-products"]');
        const on = await measure(tab);
        await t.shot(tab, `${name}-products`);
        await tab.clickAndRender('[data-testid="nav-cart"]');
        const after = await measure(tab);
        return { before, on, after };
      }

      const dep = t.mf('deploy', 'catalog', '1.6.0');
      t.check('Bản 1.6.0: G6 từ chối', 'exit 2, G6 ✗ nêu :root và .btn', `exit ${dep.exit} · ${gateLine(dep, 'G6')}`, exitIs(dep, 2) && /":root".*"\.btn"/.test(gateLine(dep, 'G6')));
      t.mf('edit-manifest', 'catalog', '1.6.0');
      t.note('Ghi manifest thủ công catalog 1.6.0 để đo hậu quả.');
      const bad = await threeMeasures('1.6.0');
      t.check(
        'Bản 1.6.0: đo nút giỏ hàng của shell ở ba thời điểm',
        'ghi lại giá trị thay đổi khi vào /products',
        `trước: ${fmt(bad.before)} | ở /products: ${fmt(bad.on)} | sau khi sang /cart: ${fmt(bad.after)}`,
        !same(bad.before, bad.on),
      );

      const rel = t.mf('release', 'catalog', '1.6.1');
      const fix = t.mf('deploy', 'catalog', '1.6.1');
      t.check('Bản 1.6.1 (nhóm build) qua G6', 'release exit 0, deploy exit 0, G6 ✓', `release exit ${rel.exit}; deploy exit ${fix.exit} · ${gateLine(fix, 'G6')}`, exitIs(rel, 0) && exitIs(fix, 0) && gateLine(fix, 'G6').startsWith('✓'));
      const good = await threeMeasures('1.6.1');
      t.check('Bản 1.6.1: ba lần đo giống nhau', 'trước = ở /products = sau', `trước: ${fmt(good.before)} | ở /products: ${fmt(good.on)} | sau: ${fmt(good.after)}`, same(good.before, good.on) && same(good.on, good.after));
      t.check('Bản 1.6.1: không còn <style> của catalog sau unmount', '0 thẻ style[data-remote-style="catalog"] ở /cart', `ở /products: ${good.on.catalogStyles}, sau khi sang /cart: ${good.after.catalogStyles}`, good.on.catalogStyles === 1 && good.after.catalogStyles === 0);
      t.attach('computed-style.json', { '1.6.0 (sửa manifest tay)': bad, '1.6.1 (nhóm build)': good });
      t.attach('gate-1.6.0.txt', `${dep.out}\n`);
    },
  },

  {
    id: 'F7',
    title: 'Listener không được hủy, back và forward, đăng xuất',
    async run(t) {
      async function fiveRounds(version) {
        const tab = await t.tab();
        await tab.goto('/');
        await tab.login('u1');
        await tab.clickAndRender('[data-testid="nav-products"]');
        const badge = Number((await tab.snap()).badge); // giỏ của u1 nằm ở server, có thể còn hàng từ lượt trước
        await tab.click('[data-testid="add-T-06"]');
        await tab.waitText('[data-testid="badge"]', String(badge + 1));
        for (let i = 1; i <= 5; i++) {
          await tab.clickAndRender('[data-testid="nav-cart"]');
          if (i < 5) await tab.clickAndRender('[data-testid="nav-products"]');
        }
        const before = await tab.eval(() => ({ ...window.__cartDebug }));
        const listeners = (await tab.snap()).listeners;
        const qty = Number(await tab.text('[data-testid="qty-T-06"]'));
        await tab.click('[data-testid="inc-T-06"]');
        await tab.waitText('[data-testid="qty-T-06"]', String(qty + 1));
        await sleep(400); // chờ mọi handler còn treo chạy xong
        const after = await tab.eval(() => ({ ...window.__cartDebug }));
        return { tab, version, mounts: after.mounts, listeners, before: before.handlerCalls, after: after.handlerCalls, delta: after.handlerCalls - before.handlerCalls };
      }

      const dep = t.mf('deploy', 'cart', '1.5.0');
      t.check('Cổng không thấy listener bị rò: cart 1.5.0 qua G1–G6', 'exit 0', `exit ${dep.exit}: ${lastLine(dep)}`, exitIs(dep, 0));
      const leak = await fiveRounds('1.5.0');
      t.check('Bản 1.5.0: 5 vòng /products ↔ /cart rồi thêm một sản phẩm', 'ghi lại handlerCalls tăng lớn hơn 1', `${leak.mounts} lần mount cart, ${leak.listeners} listener cart:changed (kể cả của shell), handlerCalls tăng ${leak.delta}`, leak.delta > 1);

      t.mf('release', 'cart', '1.5.1');
      const fix = t.mf('deploy', 'cart', '1.5.1');
      const ok = await fiveRounds('1.5.1');
      t.check('Bản 1.5.1: handlerCalls tăng đúng 1', 'deploy exit 0; tăng đúng 1', `deploy exit ${fix.exit}; ${ok.mounts} lần mount, ${ok.listeners} listener, handlerCalls tăng ${ok.delta}`, exitIs(fix, 0) && ok.delta === 1);

      const tab = ok.tab;
      const trail = [];
      for (const [step, want, remote] of [
        ['back', '/products', 'catalog'],
        ['back', '/cart', 'cart'],
        ['forward', '/products', 'catalog'],
        ['forward', '/cart', 'cart'],
      ]) {
        await tab[step]();
        const s = await tab.snap();
        trail.push({ step, expected: want, url: s.url, remote: s.slot?.remote, ok: s.url === want && mounted(s, remote) });
      }
      t.check('Back, forward đúng URL và nội dung', 'back → /products (catalog), back → /cart (cart), forward → /products, forward → /cart', trail.map((x) => `${x.step}: ${x.url} ${x.remote}`).join(' | '), trail.every((x) => x.ok));

      await tab.clickAndRender('[data-testid="logout"]');
      const out = await tab.eval(() => ({ text: document.body.innerText, rows: document.querySelectorAll('[data-testid="cart-row"]').length }));
      const leaked = ['T-06', 'Trà ô long'].filter((x) => out.text.includes(x));
      t.check('Đăng xuất ở /cart: không còn sản phẩm của u1 trong DOM', '0 dòng giỏ; không còn T-06 trong trang', `${out.rows} dòng giỏ; còn: [${leaked.join(', ')}]; badge ${(await tab.snap()).badge}`, out.rows === 0 && leaked.length === 0);
      await tab.login('u2');
      const u2 = await tab.eval(() => ({ owner: document.querySelector('[data-testid="cart-owner"]')?.textContent, rows: [...document.querySelectorAll('[data-testid="cart-row"]')].map((r) => r.dataset.sku) }));
      t.check('u2 nhìn thấy giỏ của u2', 'Giỏ của u2: C-02; không có T-06', `${u2.owner}: [${u2.rows.join(', ')}]`, u2.owner === 'Giỏ của u2' && u2.rows.join() === 'C-02');
      await t.shot(tab, 'u2');
      t.attach('handler-calls.json', { '1.5.0': { mounts: leak.mounts, listeners: leak.listeners, before: leak.before, after: leak.after, delta: leak.delta }, '1.5.1': { mounts: ok.mounts, listeners: ok.listeners, before: ok.before, after: ok.after, delta: ok.delta } });
      t.attach('back-forward.json', trail);
      t.attach('dom-after-logout.txt', `${out.text}\n`);
    },
  },

  {
    id: 'F8',
    title: 'Deploy catalog 1.7.0, rồi rollback',
    async run(t) {
      const versionOf = async (tab) => {
        const s = await tab.snap();
        return { shell: s.shell.version, build: s.shell.build, catalog: s.slot?.version, cart: s.manifest?.cart, label: await tab.text('[data-testid="ct-version"]') };
      };
      const fmt = (v) => `shell ${v.build}, catalog ${v.catalog}${v.label ? ` (“${v.label}”)` : ''}, cart ${v.cart}`;

      const A = await t.tab();
      await A.goto('/products');
      const a0 = await versionOf(A);

      const dep = t.mf('deploy', 'catalog', '1.7.0');
      const B = await t.tab();
      await B.goto('/products');
      const b = await versionOf(B);
      await A.clickAndRender('[data-testid="nav-cart"]');
      await A.clickAndRender('[data-testid="nav-products"]');
      const aAfterDeploy = await versionOf(A);

      const rb = t.mf('rollback', 'catalog');
      const C = await t.tab();
      await C.goto('/products');
      const c = await versionOf(C);
      const bAfterRollback = await versionOf(B);
      const aBeforeReload = await versionOf(A);
      await A.goto('/products');
      const aAfterReload = await versionOf(A);
      await t.shot(B, 'tab-B');
      await t.shot(C, 'tab-C');

      const health = await t.call('GET', '/__health');
      t.check('Deploy rồi rollback chỉ bằng manifest', 'deploy exit 0 (1.4.0 → 1.7.0); rollback exit 0 (1.7.0 → 1.4.0)', `${lastLine(dep)} | ${lastLine(rb)}`, exitIs(dep, 0) && exitIs(rb, 0) && /1\.7\.0 → 1\.4\.0/.test(rb.out));
      t.check('Hash shell giống nhau ở cả ba tab', `${health.shellBuild} ở A, B, C`, `A ${a0.build}, B ${b.build}, C ${c.build}`, [a0, b, c, aAfterReload].every((v) => v.build === health.shellBuild));
      t.check('cart vẫn 1.3.0', 'cart 1.3.0 ở A, B, C', `A ${a0.cart}, B ${b.cart}, C ${c.cart}`, [a0, b, c].every((v) => v.cart === '1.3.0'));
      t.check('Tab B (mở sau deploy) hiển thị 1.7.0', 'catalog 1.7.0, chân vùng ghi “catalog 1.7.0”', fmt(b), b.catalog === '1.7.0' && b.label === 'catalog 1.7.0');
      t.check('Tab C (mở sau rollback) hiển thị 1.4.0', 'catalog 1.4.0, không có dòng version', fmt(c), c.catalog === '1.4.0' && c.label === null);
      t.check(
        'Tab A (mở trước deploy): ghi lại bản trước và sau khi tải lại',
        'ghi lại',
        `mở đầu: ${a0.catalog}; sau deploy, chuyển trang không tải lại: ${aAfterDeploy.catalog}; sau rollback, trước khi tải lại: ${aBeforeReload.catalog}; sau khi tải lại: ${aAfterReload.catalog}`,
        a0.catalog === '1.4.0' && aAfterReload.catalog === '1.4.0',
      );
      t.check('Tab đã mở giữ bản đã tải tới khi tải lại', 'tab B sau rollback (chưa tải lại) vẫn 1.7.0', fmt(bAfterRollback), bAfterRollback.catalog === '1.7.0');
      const ok = deployLog().filter((h) => h.result === 'ok' && (h.action === 'deploy' || h.action === 'rollback'));
      t.check('Deploy log có hai dòng thành công', '2 dòng: deploy 1.4.0 → 1.7.0, rollback 1.7.0 → 1.4.0', ok.map((h) => `${h.action} ${h.from} → ${h.to} (rev ${h.revision})`).join(' | '), ok.length === 2);
      t.attach('tabs.json', { A: { open: a0, afterDeployNoReload: aAfterDeploy, afterRollbackBeforeReload: aBeforeReload, afterReload: aAfterReload }, B: { open: b, afterRollbackNoReload: bAfterRollback }, C: c, shellBuildFromServer: health.shellBuild });
      t.attach('deploy-log.jsonl', deployLogText());
      t.attach('manifest-after.json', manifestFile());
    },
  },

  {
    id: 'E1',
    title: 'Mở rộng: đổi contract major — shell deploy trước, expand → migrate → contract',
    async run(t) {
      const before = manifestFile();
      const A = await t.tab();
      await A.goto('/products');
      const a0 = (await A.snap()).shell;

      const r1 = t.mf('deploy', 'cart', '2.0.0');
      t.check('Remote major 2 lên trước shell thì bị chặn', 'exit 2, G2 ✗ (shell 2.3.0 chỉ hỗ trợ major 1)', `exit ${r1.exit} · ${gateLine(r1, 'G2')}`, exitIs(r1, 2));
      t.mf('release', 'shell', '2.5.0');
      t.mf('release', 'shell', '2.6.0');
      t.mf('release', 'catalog', '2.0.0');
      const r2 = t.mf('deploy', 'shell', '2.6.0');
      t.check('Shell bỏ major 1 khi catalog, cart còn dùng thì bị chặn (câu hỏi 8)', 'exit 2, S2 ✗ nêu catalog 1.4.0 và cart 1.3.0', `exit ${r2.exit} · ${gateLine(r2, 'S2')}`, exitIs(r2, 2) && /catalog 1\.4\.0.*cart 1\.3\.0/.test(gateLine(r2, 'S2')));

      const r3 = t.mf('deploy', 'shell', '2.5.0');
      const B = await t.tab();
      await B.goto('/products');
      const sB = await B.snap();
      t.check('EXPAND: shell 2.5.0 (major 1 và 2) deploy trước; remote cũ vẫn chạy', 'exit 0; tab mới chạy shell 2.5.0, mã bản build khác, catalog 1.4.0 vẫn chạy', `exit ${r3.exit}; shell ${sB.shell.version} bản ${sB.shell.build} (trước ${a0.build}), ${slotLine(sB)}`, exitIs(r3, 0) && sB.shell.version === '2.5.0' && sB.shell.build !== a0.build && mounted(sB, 'catalog', '1.4.0'));

      const r4 = t.mf('deploy', 'cart', '2.0.0');
      const C = await t.tab();
      await C.goto('/');
      await C.login('u1');
      await C.clickAndRender('[data-testid="nav-cart"]');
      const sC = await C.snap();
      await C.clickAndRender('[data-testid="cart-empty"] a');
      const sC2 = await C.snap();
      t.check(
        'Sau đó cart 2.0.0 qua cổng và chạy với ctx.router.push',
        'deploy exit 0; cart 2.0.0 đang chạy; bấm link trong cart → shell đổi sang /products',
        `exit ${r4.exit}; ${slotLine(sC)}; sau khi bấm: ${sC2.url}, ${slotLine(sC2)}`,
        exitIs(r4, 0) && mounted(sC, 'cart', '2.0.0') && sC2.url === '/products' && mounted(sC2, 'catalog'),
      );

      const r5 = t.mf('deploy', 'shell', '2.6.0');
      t.check('Vẫn chưa bỏ được major 1 khi catalog còn dùng', 'exit 2, S2 ✗ chỉ còn catalog 1.4.0', `exit ${r5.exit} · ${gateLine(r5, 'S2')}`, exitIs(r5, 2) && /catalog 1\.4\.0/.test(gateLine(r5, 'S2')) && !/cart/.test(gateLine(r5, 'S2')));
      const r6 = t.mf('deploy', 'catalog', '2.0.0');
      const r7 = t.mf('deploy', 'shell', '2.6.0');
      const D = await t.tab();
      await D.goto('/products');
      const sD = await D.snap();
      await D.clickAndRender('[data-testid="ct-cat-tea"]');
      const sD2 = await D.snap();
      t.check(
        'MIGRATE rồi CONTRACT: catalog 2.0.0, rồi shell 2.6.0 chỉ còn major 2',
        'cả hai exit 0; tab mới chạy shell 2.6.0, catalog 2.0.0; lọc theo loại vẫn đổi URL qua router.push',
        `exit ${r6.exit}, ${r7.exit}; shell ${sD.shell.version} (major ${sD.shell.majors.join(', ')}), ${slotLine(sD)}; sau khi lọc: ${sD2.url}`,
        exitIs(r6, 0) && exitIs(r7, 0) && sD.shell.version === '2.6.0' && mounted(sD, 'catalog', '2.0.0') && sD2.url === '/products?category=tea&page=1',
      );

      const r8 = t.mf('rollback', 'cart');
      t.check('Rollback cart về 1.3.0 bị chặn khi shell đã bỏ major 1', 'exit 2, G2 ✗', `exit ${r8.exit} · ${gateLine(r8, 'G2')}`, exitIs(r8, 2) && gateLine(r8, 'G2').startsWith('✗'));
      const r9 = t.mf('rollback', 'shell');
      const r10 = t.mf('rollback', 'cart');
      t.check('Muốn lui: rollback shell trước (2.6.0 → 2.5.0), rồi mới rollback cart', 'cả hai exit 0', `${lastLine(r9)} | ${lastLine(r10)}`, exitIs(r9, 0) && exitIs(r10, 0));

      const aNow = (await A.snap()).shell;
      await A.clickAndRender('[data-testid="nav-cart"]');
      const sA = await A.snap();
      t.check('Tab A mở từ đầu (shell 2.3.0, chưa tải lại) vẫn chạy bản đã tải', 'shell 2.3.0, mã bản build không đổi; vẫn chuyển trang được', `shell ${aNow.version} bản ${aNow.build}; ${sA.url}: ${slotLine(sA)}`, aNow.version === '2.3.0' && aNow.build === a0.build && mounted(sA, 'cart'));
      await t.shot(D, 'shell-2.6.0');
      t.attach('deploy-log.jsonl', deployLogText());
      t.attach('manifest-before.json', before);
      t.attach('manifest-after.json', manifestFile());
      t.attach('shell-builds.json', { 'tab A (2.3.0, không tải lại)': aNow, 'tab B (sau deploy 2.5.0)': sB.shell, 'tab D (sau deploy 2.6.0)': sD.shell });
    },
  },

  {
    id: 'E2',
    title: 'Mở rộng: R5 module sai hình dạng, R7 chờ unmount xong mới mount',
    async run(t) {
      t.mf('release', 'catalog', '1.4.0-r5');
      const d1 = t.mf('deploy', 'catalog', '1.4.0-r5');
      const tab = await t.tab();
      await tab.goto('/');
      await tab.login('u1');
      await tab.clickAndRender('[data-testid="nav-products"]');
      const s = await tab.snap();
      t.check('R5: module tải được nhưng không có mount() → INVALID_MODULE', 'deploy exit 0 (cổng không đọc export); fallback INVALID_MODULE', `exit ${d1.exit}; ${slotLine(s)} — ${s.slot.message}`, exitIs(d1, 0) && s.slot.code === 'INVALID_MODULE');
      const errs = (await waitFor(async () => (await clientLog(t)).find((e) => e.code === 'INVALID_MODULE') && clientLog(t))) || [];
      t.check('R5: có bản ghi /__log/client', '1 bản ghi INVALID_MODULE', errs.map((e) => `${e.code} ${e.remote}@${e.version}`).join('; ') || 'không có', errs.filter((e) => e.code === 'INVALID_MODULE').length === 1);

      t.mf('release', 'catalog', '1.4.0-r7');
      const d2 = t.mf('deploy', 'catalog', '1.4.0-r7');
      const tab2 = await t.tab();
      await tab2.goto('/');
      await tab2.login('u1');
      await tab2.clickAndRender('[data-testid="nav-products"]');
      const mark = await tab2.eval(() => window.__shoplite.lifecycle.length);
      await tab2.clickAndRender('[data-testid="nav-cart"]');
      const trace = await tab2.eval((m) => window.__shoplite.lifecycle.slice(m), mark);
      const find = (remote, phase) => trace.find((x) => x.remote === remote && x.phase === phase);
      const us = find('catalog', 'unmount:start');
      const ue = find('catalog', 'unmount:end');
      const ms = find('cart', 'mount:start');
      t.check(
        'R7: unmount bất đồng bộ của catalog (600 ms) xong rồi cart mới bắt đầu mount',
        'unmount kéo dài ≥ 550 ms; mount:start của cart ≥ unmount:end của catalog',
        us && ue && ms ? `deploy exit ${d2.exit}; unmount ${us.t} → ${ue.t} (${ue.t - us.t} ms); cart mount:start ${ms.t}` : `thiếu vết: ${JSON.stringify(trace)}`,
        exitIs(d2, 0) && us && ue && ms && ue.t - us.t >= 550 && ms.t >= ue.t,
      );
      t.check('R7: cart vẫn hiển thị đúng', 'cart 1.3.0 đang chạy', slotLine(await tab2.snap()), mounted(await tab2.snap(), 'cart', '1.3.0'));
      t.attach('lifecycle.json', trace);
      t.attach('client-log.json', errs);
    },
  },
];
