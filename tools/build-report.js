#!/usr/bin/env node
// Dựng REPORT.html từ REPORT.md (npm run report). Bộ chuyển Markdown tối giản, đủ cho tệp này:
// tiêu đề (có id như GitHub để mục lục bấm được), đoạn, danh sách lồng, bảng, khối mã, trích dẫn,
// mã nội dòng, liên kết, ảnh, chữ đậm. Không phụ thuộc thư viện; mở offline được.
import fs from 'node:fs';
import path from 'node:path';
import { ROOT } from '../lib/paths.js';

const src = fs.readFileSync(path.join(ROOT, 'REPORT.md'), 'utf8');
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

function inline(text) {
  const tokens = [];
  const keep = (html) => `\u0000${tokens.push(html) - 1}\u0000`;
  let s = text;
  s = s.replace(/`([^`]+)`/g, (_, c) => keep(`<code>${esc(c)}</code>`));
  s = s.replace(/!\[([^\]]*)\]\(([^)\s]+)\)/g, (_, alt, href) => keep(`<img alt="${esc(alt)}" src="${esc(href)}" loading="lazy">`));
  s = s.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, label, href) => keep(`<a href="${esc(href)}">${emphasis(esc(label))}</a>`));
  s = emphasis(esc(s));
  while (/\u0000\d+\u0000/.test(s)) s = s.replace(/\u0000(\d+)\u0000/g, (_, i) => tokens[Number(i)]);
  return s;
}

function emphasis(s) {
  return s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>').replace(/(^|[\s(])\*([^*\s][^*]*?)\*(?=[\s.,;:)]|$)/g, '$1<em>$2</em>');
}

// Id giống GitHub: chữ thường, bỏ ký tự không phải chữ/số/khoảng trắng/-/_, khoảng trắng → "-".
function slug(text) {
  return text
    .replace(/`/g, '')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s_-]/gu, '')
    .trim()
    .replace(/\s/g, '-');
}

const splitRow = (line) =>
  line
    .trim()
    .replace(/^\|/, '')
    .replace(/\|$/, '')
    .split(/(?<!\\)\|/)
    .map((c) => c.trim().replace(/\\\|/g, '|'));

function render(md) {
  const lines = md.split(/\r?\n/);
  const out = [];
  const toc = [];
  let para = [];
  const lists = []; // [{ indent, tag }]
  let liOpen = false;

  const flushPara = () => {
    if (para.length) out.push(`<p>${inline(para.join(' '))}</p>`);
    para = [];
  };
  const closeLists = (toIndent = -1) => {
    while (lists.length && lists.at(-1).indent > toIndent) {
      out.push(`</li></${lists.pop().tag}>`);
    }
    liOpen = lists.length > 0;
  };

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const trimmed = line.trim();

    if (trimmed.startsWith('```')) {
      flushPara();
      const code = [];
      for (i++; i < lines.length && !lines[i].trim().startsWith('```'); i++) code.push(lines[i]);
      out.push(`<pre><code>${esc(code.join('\n'))}</code></pre>`);
      continue;
    }

    const heading = /^(#{1,4})\s+(.*)$/.exec(line);
    if (heading) {
      flushPara();
      closeLists();
      const level = heading[1].length;
      const id = slug(heading[2]);
      if (level === 2 || level === 3) toc.push({ level, id, text: heading[2] });
      out.push(`<h${level} id="${esc(id)}">${inline(heading[2])}</h${level}>`);
      continue;
    }

    if (trimmed.startsWith('|')) {
      flushPara();
      const rows = [];
      for (; i < lines.length && lines[i].trim().startsWith('|'); i++) rows.push(splitRow(lines[i]));
      i--;
      const [head, , ...body] = rows;
      out.push(
        `<div class="table"><table><thead><tr>${head.map((c) => `<th>${inline(c)}</th>`).join('')}</tr></thead><tbody>${body
          .map((r) => `<tr>${r.map((c) => `<td>${inline(c)}</td>`).join('')}</tr>`)
          .join('')}</tbody></table></div>`,
      );
      continue;
    }

    if (trimmed.startsWith('>')) {
      flushPara();
      closeLists();
      const quote = [];
      for (; i < lines.length && lines[i].trim().startsWith('>'); i++) quote.push(lines[i].trim().replace(/^>\s?/, ''));
      i--;
      out.push(`<blockquote>${inline(quote.join(' '))}</blockquote>`);
      continue;
    }

    const item = /^(\s*)([-*]|\d+\.)\s+(.*)$/.exec(line);
    if (item) {
      flushPara();
      const indent = item[1].length;
      const tag = /\d/.test(item[2]) ? 'ol' : 'ul';
      // Gom các dòng tiếp của mục này trước khi chuyển, để chữ đậm/liên kết vắt dòng không bị vỡ.
      let text = item[3];
      while (i + 1 < lines.length && /^\s+\S/.test(lines[i + 1]) && !/^(\s*)([-*]|\d+\.)\s+/.test(lines[i + 1]) && !/^\s*(\||```)/.test(lines[i + 1])) {
        text += ` ${lines[++i].trim()}`;
      }
      if (!lists.length || indent > lists.at(-1).indent) {
        lists.push({ indent, tag });
        out.push(`<${tag}><li>${inline(text)}`);
      } else {
        closeLists(indent);
        if (!lists.length || lists.at(-1).indent < indent) {
          lists.push({ indent, tag });
          out.push(`<${tag}><li>${inline(text)}`);
        } else {
          out.push(`</li><li>${inline(text)}`);
        }
      }
      liOpen = true;
      continue;
    }

    if (!trimmed) {
      flushPara();
      const next = lines.slice(i + 1).find((l) => l.trim());
      if (liOpen && !(next && (/^\s+\S/.test(next) || /^(\s*)([-*]|\d+\.)\s+/.test(next)))) closeLists();
      continue;
    }

    if (liOpen && /^\s+\S/.test(line)) {
      out.push(` ${inline(trimmed)}`); // dòng tiếp của một mục danh sách
      continue;
    }

    closeLists();
    para.push(trimmed);
  }
  flushPara();
  closeLists();
  return { body: out.join('\n'), toc };
}

const { body, toc } = render(src);
const title = (/^#\s+(.*)$/m.exec(src)?.[1] ?? 'REPORT').replace(/`/g, '');
const nav = toc.map((t) => `<a class="l${t.level}" href="#${esc(t.id)}">${inline(t.text)}</a>`).join('\n');

const html = `<!doctype html>
<html lang="vi">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<style>
  :root { --ink:#1f2328; --muted:#59636e; --line:#d8dee4; --bg:#ffffff; --soft:#f6f8fa; --brand:#765343; --accent:#0969da; }
  * { box-sizing: border-box; }
  body { margin: 0; font: 16px/1.6 "Segoe UI", system-ui, -apple-system, Roboto, Arial, sans-serif; color: var(--ink); background: var(--bg); }
  .layout { display: grid; grid-template-columns: 300px minmax(0, 1fr); max-width: 1400px; margin: 0 auto; }
  nav { position: sticky; top: 0; height: 100vh; overflow: auto; padding: 24px 16px; border-right: 1px solid var(--line); font-size: 13.5px; }
  nav b { display: block; margin-bottom: 8px; color: var(--brand); }
  nav a { display: block; padding: 3px 6px; border-radius: 6px; color: var(--muted); text-decoration: none; }
  nav a.l3 { padding-left: 18px; font-size: 13px; }
  nav a:hover { background: var(--soft); color: var(--ink); }
  main { padding: 32px 40px 80px; min-width: 0; }
  h1 { font-size: 30px; line-height: 1.25; margin: 0 0 8px; }
  h2 { font-size: 23px; margin: 40px 0 12px; padding-bottom: 6px; border-bottom: 1px solid var(--line); }
  h3 { font-size: 18px; margin: 28px 0 8px; color: var(--brand); }
  h4 { font-size: 16px; margin: 20px 0 6px; }
  p, ul, ol { margin: 8px 0 12px; }
  li { margin: 3px 0; }
  a { color: var(--accent); }
  code { font: 13.5px/1.4 "Cascadia Code", Consolas, "Courier New", monospace; background: var(--soft); padding: 1px 5px; border-radius: 4px; }
  pre { background: #1f2430; color: #e6edf3; padding: 14px 16px; border-radius: 8px; overflow: auto; }
  pre code { background: none; padding: 0; color: inherit; }
  .table { overflow-x: auto; margin: 10px 0 16px; }
  table { border-collapse: collapse; width: 100%; font-size: 14.5px; }
  th, td { border: 1px solid var(--line); padding: 6px 10px; text-align: left; vertical-align: top; }
  th { background: var(--soft); }
  td img { max-width: 100%; border: 1px solid var(--line); border-radius: 6px; }
  blockquote { margin: 12px 0; padding: 8px 14px; border-left: 4px solid var(--brand); background: var(--soft); }
  .note { color: var(--muted); font-size: 13px; }
  @media (max-width: 900px) { .layout { grid-template-columns: 1fr; } nav { position: static; height: auto; border-right: 0; border-bottom: 1px solid var(--line); } main { padding: 20px 16px 60px; } }
  @media print { nav { display: none; } .layout { grid-template-columns: 1fr; } }
</style>
</head>
<body>
<div class="layout">
<nav><b>Mục lục</b>
${nav}
</nav>
<main>
<p class="note">Dựng từ REPORT.md bằng <code>npm run report</code>. Số liệu và đường dẫn bằng chứng trỏ vào thư mục <code>evidence/</code> cạnh tệp này.</p>
${body}
</main>
</div>
</body>
</html>
`;
fs.writeFileSync(path.join(ROOT, 'REPORT.html'), html);
console.log(`✓ REPORT.html (${(Buffer.byteLength(html) / 1024).toFixed(1)} KB, ${toc.length} mục)`);
