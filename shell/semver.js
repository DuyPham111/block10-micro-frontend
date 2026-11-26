// Semver tối thiểu cho cổng kiểm tra và cho shell lúc chạy (cùng một file, chạy được ở cả
// Node lẫn trình duyệt). Hỗ trợ: x.y.z[-pre], ^, ~, >=, <=, >, <, =, khoảng trắng (AND), ||.

export function parse(version) {
  const m = /^(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z.-]+))?$/.exec(String(version ?? '').trim());
  if (!m) return null;
  return { major: Number(m[1]), minor: Number(m[2]), patch: Number(m[3]), pre: m[4] ?? null };
}

export function compare(a, b) {
  const x = parse(a);
  const y = parse(b);
  if (!x || !y) throw new Error(`semver không hợp lệ: ${x ? b : a}`);
  for (const k of ['major', 'minor', 'patch']) {
    if (x[k] !== y[k]) return x[k] < y[k] ? -1 : 1;
  }
  if (x.pre === y.pre) return 0;
  if (x.pre === null) return 1;
  if (y.pre === null) return -1;
  return x.pre < y.pre ? -1 : 1;
}

function satisfiesPart(version, v, part) {
  let m = /^\^(.+)$/.exec(part);
  if (m) {
    const base = parse(m[1]);
    if (!base || compare(version, m[1]) < 0) return false;
    if (base.major > 0) return v.major === base.major;
    if (base.minor > 0) return v.major === 0 && v.minor === base.minor;
    return v.major === 0 && v.minor === 0 && v.patch === base.patch;
  }
  m = /^~(.+)$/.exec(part);
  if (m) {
    const base = parse(m[1]);
    if (!base) return false;
    return compare(version, m[1]) >= 0 && v.major === base.major && v.minor === base.minor;
  }
  m = /^(>=|<=|>|<|=)?(.+)$/.exec(part);
  if (!m || !parse(m[2])) return false;
  const c = compare(version, m[2]);
  switch (m[1] ?? '=') {
    case '>=': return c >= 0;
    case '<=': return c <= 0;
    case '>': return c > 0;
    case '<': return c < 0;
    default: return c === 0;
  }
}

export function satisfies(version, range) {
  const v = parse(version);
  if (!v) return false;
  return String(range)
    .split('||')
    .map((r) => r.trim())
    .filter(Boolean)
    .some((r) => r.split(/\s+/).every((part) => satisfiesPart(version, v, part)));
}
