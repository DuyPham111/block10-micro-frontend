// Cổng G6: CSS của remote chỉ áp trong vùng của nó, tức mọi selector bắt đầu bằng
// [data-remote="<tên>"]. Parser tối giản: rule thường, @media/@supports/@container/@layer lồng nhau,
// @keyframes (tên phải bắt đầu bằng "<tên>-"). :root, html, body, .btn… đều bị bắt.

function splitSelectors(head) {
  const out = [];
  let depth = 0;
  let cur = '';
  for (const ch of head) {
    if (ch === '(' || ch === '[') depth++;
    if (ch === ')' || ch === ']') depth--;
    if (ch === ',' && depth === 0) {
      out.push(cur.trim());
      cur = '';
    } else {
      cur += ch;
    }
  }
  out.push(cur.trim());
  return out.filter(Boolean);
}

export function scopeOf(remote) {
  return new RegExp(`^\\[data-remote=(["']?)${remote}\\1\\](?=$|[\\s.:#>+~\\[])`);
}

export function checkCssScope(css, remote) {
  const src = css.replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, ' ')); // giữ nguyên số dòng
  const violations = [];
  let rules = 0;
  const scope = scopeOf(remote);
  const lineOf = (i) => src.slice(0, i).split('\n').length;

  function closing(open) {
    let depth = 0;
    for (let j = open; j < src.length; j++) {
      if (src[j] === '{') depth++;
      else if (src[j] === '}' && --depth === 0) return j;
    }
    return src.length;
  }

  function walk(start, end) {
    let i = start;
    while (i < end) {
      const open = src.indexOf('{', i);
      const semi = src.indexOf(';', i);
      if (semi !== -1 && semi < end && (open === -1 || semi < open)) {
        const stmt = src.slice(i, semi).trim();
        if (stmt.startsWith('@')) violations.push({ selector: stmt, line: lineOf(i + src.slice(i).search(/\S/)), why: 'at-rule toàn cục thuộc về platform' });
        i = semi + 1;
        continue;
      }
      if (open === -1 || open >= end) break;
      const raw = src.slice(i, open);
      const head = raw.trim();
      const line = lineOf(i + raw.search(/\S|$/));
      const close = closing(open);
      if (head.startsWith('@')) {
        if (/^@(media|supports|container|layer)\b/.test(head)) walk(open + 1, close);
        else if (/^@(-webkit-)?keyframes\s/.test(head)) {
          const name = head.split(/\s+/)[1] ?? '';
          if (!name.startsWith(`${remote}-`)) violations.push({ selector: head, line, why: `tên keyframes phải bắt đầu bằng ${remote}-` });
        } else violations.push({ selector: head, line, why: 'at-rule toàn cục (@font-face, @page…) thuộc về platform' });
      } else if (head) {
        rules++;
        for (const sel of splitSelectors(head)) {
          if (!scope.test(sel)) violations.push({ selector: sel, line, why: `phải nằm trong [data-remote="${remote}"]` });
        }
      }
      i = close + 1;
    }
  }

  walk(0, src.length);
  return { rules, violations };
}
