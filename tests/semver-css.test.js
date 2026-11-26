import assert from 'node:assert/strict';
import { test } from 'node:test';
import { checkCssScope } from '../lib/css-scope.js';
import { compare, satisfies } from '../shell/semver.js';

test('semver: dải version thư viện chia sẻ (G3)', () => {
  assert.equal(satisfies('3.2.0', '^3.0.0'), true); // remote cần ds 3.x, shell có 3.2
  assert.equal(satisfies('3.3.0', '^3.0.0'), true); // nâng ds 3.2 → 3.3: remote không đổi
  assert.equal(satisfies('3.2.0', '^4.0.0'), false); // remote cần ds 4.0: shell phải cung cấp trước
  assert.equal(satisfies('4.0.0', '^3.0.0'), false);
  assert.equal(satisfies('0.3.1', '^0.3.0'), true);
  assert.equal(satisfies('1.2.9', '~1.2.0'), true);
  assert.equal(satisfies('1.3.0', '~1.2.0'), false);
  assert.equal(satisfies('3.5.0', '>=3.2.0 <4.0.0'), true);
  assert.equal(compare('1.2.0', '1.10.0'), -1);
});

test('G6: selector trong [data-remote="catalog"] thì qua, kể cả trong @media', () => {
  const css = `[data-remote="catalog"] .ct-a, [data-remote="catalog"] > h2 { color: red }
@media (max-width: 600px) { [data-remote="catalog"] .ct-a { color: blue } }
[data-remote=catalog] { --ds-color-primary: #c00 }
@keyframes catalog-spin { to { transform: rotate(1turn) } }`;
  const r = checkCssScope(css, 'catalog');
  assert.deepEqual(r.violations, []);
  assert.equal(r.rules, 3);
});

test('G6: CSS toàn cục của catalog 1.6.0 bị bắt, kèm số dòng', () => {
  const css = `:root { --ds-color-primary: #c00 }\n/* chú thích */\n.btn { font-size: 2rem }\n[data-remote="catalog"] .x, a:hover {}`;
  assert.deepEqual(
    checkCssScope(css, 'catalog').violations.map((v) => [v.selector, v.line]),
    [
      [':root', 1],
      ['.btn', 3],
      ['a:hover', 4],
    ],
  );
});

test('G6: phạm vi của remote khác, tiền tố giả, at-rule toàn cục đều bị bắt', () => {
  const css = `[data-remote="cart"] .x {}\n[data-remote="catalogue"] .x {}\n@font-face { font-family: X }\n@keyframes spin {}`;
  assert.equal(checkCssScope(css, 'catalog').violations.length, 4);
});
