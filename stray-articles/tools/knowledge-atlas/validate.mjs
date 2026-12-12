// 仅校验本地数据；核实原文和访问情况仍须单独进行。
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
import { neighborhood } from "./graph.mjs";
const load = (k) => JSON.parse(readFileSync(new URL("./data/" + k + ".json", import.meta.url), "utf8"));
const [fields, nodes, edges, sources] = ["fields", "nodes", "edges", "sources"].map(load);
function unique(values, label) {
  const seen = new Set();
  for (const v of values) {
    assert(!seen.has(v), label + " 重复 " + v);
    seen.add(v);
  }
  return seen;
}
function ids(rows) {
  for (const row of rows) assert.match(row.id, /^[a-z0-9-]+$/);
  return unique(
    rows.map((x) => x.id),
    "ID",
  );
}
const F = ids(fields),
  N = ids(nodes),
  S = ids(sources);
const required = (obj, list) => {
  for (const k of list.split(" "))
    assert(typeof obj[k] === "string" && obj[k].trim(), (obj.id || obj.from) + " 缺少 " + k);
};
const norm = (x) => x.normalize("NFKC").toLowerCase().replace(/\s+/g, "");
for (const key of ["zh", "en"])
  unique(
    nodes.map((x) => norm(x[key])),
    key,
  );
unique(
  sources.map((s) => {
    const url = new URL(s.url);
    assert(["https:", "http:"].includes(url.protocol));
    url.hash = "";
    url.searchParams.sort();
    return decodeURI(url.href).replace(/\/$/, "");
  }),
  "URL",
);
unique(
  edges.map((e) => [e.from, e.to].sort().join("/")),
  "关系对",
);
const used = new Set();
for (const f of fields) required(f, "zh en");
for (const s of sources) {
  required(s, "title publisher lang kind access level verified note check");
  assert.match(s.verified, /^\d{4}-\d\d-\d\d$/);
  assert.match(s.date, /^(?:\d{4}(?:-\d\d(?:-\d\d)?)?)?$/);
}
for (const row of [...nodes, ...edges]) {
  assert(row.refs.length > 0, row.id || row.from);
  unique(row.refs, "引用");
  for (const id of row.refs) {
    assert(S.has(id), id);
    used.add(id);
  }
}
assert.deepEqual(used, S);
const adj = new Map(nodes.map((n) => [n.id, []]));
for (const e of edges) {
  required(e, "type why");
  assert(e.from !== e.to && N.has(e.from) && N.has(e.to), e.from + " " + e.to);
  adj.get(e.from).push(e);
  adj.get(e.to).push(e);
}
for (const n of nodes) {
  required(n, "zh en type summary context updated");
  assert(Array.isArray(n.aliases) && typeof n.formula === "string");
  assert(n.fields.length && n.fields.every((f) => F.has(f)), n.id);
  unique(n.fields, "学科");
  assert(adj.get(n.id).length, n.id + " 无关系");
  const g = neighborhood(n.id, 2, adj, () => true);
  for (const edge of g.links) assert(g.distance.has(edge.from) && g.distance.has(edge.to));
  assert(
    n.refs.some((id) => !sources.find((s) => s.id === id).access.startsWith("访问")),
    n.id + " 无直达来源",
  );
}
assert.equal(neighborhood(nodes[0].id, Infinity, adj, () => true).distance.size, N.size);
console.log("通过", F.size, "学科", N.size, "条目", edges.length, "关系", S.size, "网址");
for (const f of fields) {
  const ns = nodes.filter((n) => n.fields[0] === f.id),
    refs = new Set(ns.flatMap((n) => n.refs));
  const ss = sources.filter((s) => refs.has(s.id));
  console.log(
    f.zh,
    ns.length,
    ss.length,
    ss.filter((s) => s.lang === "中文").length,
    ss.filter((s) => s.lang === "英文").length,
    ss.filter((s) => !s.access.startsWith("访问")).length,
  );
}
