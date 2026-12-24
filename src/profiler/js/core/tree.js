// Call trees. A tree from the file becomes a few flat arrays in pre-order: parents come before their children, and a
// node's whole subtree is the range [i, end[i]). That keeps drawing and adding up fast at 50,000 nodes and more.
import { LIMITS } from "./load.js";

const KIND_LABEL = { minecraft: "Minecraft", willow: "Willow", java: "Java", native: "Native code" };

/** A readable name for a tree in the file. */
export function treeLabel(p, name) {
  const [kind, scope, ...rest] = name.split(":");
  const id = rest.join(":");
  if (scope === "all") return "All threads";
  if (scope === "region") {
    const r = p?.regions.find((x) => x.id === id);
    return r ? `Region ${id}, ${dimension(r.dimension)}` : `Region ${id}`;
  }
  if (scope === "group") return id ? id[0].toUpperCase() + id.slice(1) : name;
  if (kind === "slow") return `Slow tick ${scope}`;
  return name;
}
export const dimension = (d) => d.replace(/^minecraft:/, "").replaceAll("_", " ");

/** Methods with the same class and name are one method, whatever line they were on. */
function methodTable(p) {
  if (p.methods) return p.methods;
  const list = [];
  const index = new Map();
  const of = new Int32Array(p.frames.length);
  p.frames.forEach((f, i) => {
    const key = `${f.c}\u0000${f.m}`;
    let at = index.get(key);
    if (at === undefined) {
      at = list.length;
      index.set(key, at);
      list.push({ c: f.c, m: f.m, k: f.k, p: f.p, lines: [], full: f.m ? `${f.c}.${f.m}` : f.c || "unknown", ...names(f) });
    }
    if (f.l && list[at].lines.length < 20 && !list[at].lines.includes(f.l)) list[at].lines.push(f.l);
    of[i] = at;
  });
  const all = list.push({ c: "", m: "", k: "java", p: null, lines: [], full: "all", short: "all", pkg: "" }) - 1;
  const unknown = list.push({ c: "", m: "", k: "java", p: null, lines: [], full: "unknown method", short: "unknown method", pkg: "" }) - 1;
  return (p.methods = { list, of, all, unknown });
}

function names({ c, m, k }) {
  // Native code has a library instead of a package, and its functions stand on their own.
  if (k === "native" && m && /\.(so|dll|dylib)/.test(c)) return { short: m, pkg: c };
  const dot = c.lastIndexOf(".");
  const cls = c.slice(dot + 1);
  return { short: m ? `${cls}.${m}` : cls || "unknown", pkg: dot > 0 ? c.slice(0, dot) : "" };
}

/**
 * Builds the flat arrays from (parent, key, self) triples that come parents first, adding up siblings with the same key.
 */
function build(labels, unit, n, parentOf, keyOf, selfOf, extra) {
  const place = new Int32Array(n);
  const index = new Map();
  const parent = [-1];
  const key = [keyOf(0)];
  const self = [selfOf(0)];
  const kids = [[]];
  const width = labels.length + 1;
  for (let i = 1; i < n; i++) {
    const up = place[parentOf(i)];
    const k = keyOf(i);
    if (k === key[up] && extra.collapse) {
      place[i] = up;
      self[up] += selfOf(i);
      continue;
    }
    const id = up * width + k;
    let at = index.get(id);
    if (at === undefined) {
      at = parent.length;
      index.set(id, at);
      parent.push(up);
      key.push(k);
      self.push(0);
      kids.push([]);
      kids[up].push(at);
    }
    self[at] += selfOf(i);
    place[i] = at;
  }
  const size = parent.length;
  const value = Float64Array.from(self);
  for (let i = size - 1; i > 0; i--) value[parent[i]] += value[i];

  // Renumber in pre-order, biggest child first.
  const t = { labels, unit, size, method: new Int32Array(size), self: new Float64Array(size), value: new Float64Array(size), parent: new Int32Array(size), depth: new Int32Array(size), end: new Int32Array(size), total: value[0], maxDepth: 0, fileTotal: extra.fileTotal ?? null, skipped: extra.skipped ?? 0 };
  const stack = [[0, -1, 0]];
  let next = 0;
  while (stack.length) {
    const [old, up, depth] = stack.pop();
    const at = next++;
    t.method[at] = key[old];
    t.self[at] = self[old];
    t.value[at] = value[old];
    t.parent[at] = up;
    t.depth[at] = depth;
    if (depth > t.maxDepth) t.maxDepth = depth;
    const list = kids[old].sort((a, b) => value[a] - value[b] || (labels[key[a]].full < labels[key[b]].full ? 1 : -1));
    for (const c of list) stack.push([c, at, depth + 1]);
  }
  for (let i = size - 1; i >= 0; i--) {
    if (!t.end[i]) t.end[i] = i + 1;
    const up = t.parent[i];
    if (up >= 0 && t.end[up] < t.end[i]) t.end[up] = t.end[i];
  }
  return t;
}

/** The tree called `name`, or null. Nodes that are broken, repeated or loop back are left out and counted. */
export function getTree(p, name) {
  if (!name) return null;
  if (p.compiled.has(name)) return p.compiled.get(name);
  const raw = p.trees.get(name);
  if (!raw) return null;
  const table = methodTable(p);
  const nodes = raw.nodes;
  const n = Math.min(nodes.length, LIMITS.nodes);
  const seen = new Uint8Array(n);
  const order = [0];
  const parentAt = [0];
  const depthAt = [0];
  const good = (i) => Array.isArray(nodes[i]);
  seen[0] = 1;
  for (let q = 0; q < order.length; q++) {
    const node = nodes[order[q]];
    if (!good(order[q]) || !Array.isArray(node[2]) || depthAt[q] >= LIMITS.treeDepth) continue;
    for (const c of node[2]) {
      if (!Number.isInteger(c) || c <= 0 || c >= n || seen[c] || !good(c)) continue;
      seen[c] = 1;
      order.push(c);
      parentAt.push(q);
      depthAt.push(depthAt[q] + 1);
    }
  }
  const unit = ["ms", "bytes", "samples"].includes(raw.unit) ? raw.unit : "samples";
  const t = build(table.list, unit, order.length, (i) => parentAt[i],
    (i) => (i === 0 ? table.all : table.of[nodes[order[i]][0]] ?? table.unknown),
    (i) => { const v = good(order[i]) ? nodes[order[i]][1] : 0; return Number.isFinite(v) && v > 0 ? v : 0; },
    { fileTotal: Number.isFinite(raw.total) && raw.total > 0 ? raw.total : null, skipped: nodes.length - order.length });
  t.name = name;
  p.compiled.set(name, t);
  return t;
}

export function packageOf(c) {
  const cls = c.startsWith("[") || !c.includes(".") ? "" : c.slice(0, c.lastIndexOf("."));
  return cls ? cls.split(".").slice(0, 4).join(".") : c || "unknown";
}

/** The same tree with neighbouring frames of one plugin or one package folded together. */
export function regroup(p, tree, by) {
  if (by !== "plugin" && by !== "package") return tree;
  const cacheKey = `${by}\u0000${tree.name}`;
  if (p.compiled.has(cacheKey)) return p.compiled.get(cacheKey);
  const labels = [];
  const index = new Map();
  const map = tree.labels.map((l) => {
    const name = l.full === "all" ? "all" : by === "plugin" ? (l.p !== null ? p.plugins[l.p].name : KIND_LABEL[l.k] ?? "Unknown plugin") : packageOf(l.c);
    let at = index.get(name);
    if (at === undefined) {
      at = labels.length;
      index.set(name, at);
      labels.push({ c: "", m: "", k: l.k, p: l.p, lines: [], full: name, short: name, pkg: "" });
    }
    return at;
  });
  const t = build(labels, tree.unit, tree.size, (i) => tree.parent[i], (i) => map[tree.method[i]], (i) => tree.self[i], { collapse: true, fileTotal: tree.fileTotal });
  t.name = tree.name;
  p.compiled.set(cacheKey, t);
  return t;
}

/** Self and total per method. A method that calls itself is counted once in its total. */
export function flat(tree) {
  if (tree.flat) return tree.flat;
  const n = tree.labels.length;
  const self = new Float64Array(n);
  const total = new Float64Array(n);
  const until = new Int32Array(n);
  // until is only ever set for methods that are in the tree.
  for (let i = 1; i < tree.size; i++) {
    const m = tree.method[i];
    self[m] += tree.self[i];
    if (i >= until[m]) {
      total[m] += tree.value[i];
      until[m] = tree.end[i];
    }
  }
  const out = [];
  for (let m = 0; m < n; m++) if (until[m]) out.push({ method: m, label: tree.labels[m], self: self[m], total: total[m] });
  out.sort((a, b) => b.self - a.self || b.total - a.total || (a.label.full < b.label.full ? -1 : 1));
  return (tree.flat = out);
}

/** Time in each plugin, including everything the plugin called until another plugin's code runs. */
export function byPlugin(p, tree) {
  const out = p.plugins.map((x, i) => ({ plugin: i, name: x.name, version: x.version, value: 0 }));
  const owner = new Int32Array(tree.size).fill(-1);
  for (let i = 1; i < tree.size; i++) {
    owner[i] = tree.labels[tree.method[i]].p ?? owner[tree.parent[i]];
    if (owner[i] >= 0) out[owner[i]].value += tree.self[i];
  }
  return out.filter((x) => x.value > 0).sort((a, b) => b.value - a.value || (a.name < b.name ? -1 : 1));
}

export function children(tree, i) {
  const out = [];
  for (let c = i + 1; c < tree.end[i]; c = tree.end[c]) out.push(c);
  return out;
}

export function path(tree, i) {
  const out = [];
  for (let n = i; n >= 0; n = tree.parent[n]) out.push(n);
  return out.reverse();
}

/** The single most expensive way down from a node, until nothing below holds at least `keep` of its parent. */
export function hotPath(tree, from = 0, keep = 0.5) {
  const out = [from];
  for (let i = from; ;) {
    const c = i + 1 < tree.end[i] ? i + 1 : -1;
    if (c < 0 || tree.value[c] < tree.value[i] * keep) return out;
    out.push(c);
    i = c;
  }
}

/** The `n` stacks with the most time in their last method. */
export function hotStacks(tree, n) {
  return Array.from({ length: tree.size - 1 }, (_, i) => i + 1).filter((i) => tree.self[i] > 0)
    .sort((a, b) => tree.self[b] - tree.self[a] || a - b).slice(0, n);
}

/** Matching nodes, and how much of the tree they cover without counting nested matches twice. */
export function search(tree, query) {
  const q = query.trim().toLowerCase();
  const hit = new Uint8Array(tree.size);
  if (!q) return { hit, share: 0, value: 0, count: 0, first: -1 };
  const labels = tree.labels.map((l) => l.full.toLowerCase().includes(q));
  let value = 0, count = 0, until = 0, first = -1;
  for (let i = 1; i < tree.size; i++) {
    if (!labels[tree.method[i]]) continue;
    hit[i] = 1;
    count++;
    if (first < 0) first = i;
    if (i >= until) {
      value += tree.value[i];
      until = tree.end[i];
    }
  }
  return { hit, value, share: tree.total ? value / tree.total : 0, count, first };
}

/** Who calls a method and what it calls, each with the time that passes through. */
export function neighbours(tree, methods) {
  const wanted = new Set(methods);
  const callers = new Map();
  const callees = new Map();
  let self = 0, total = 0, until = 0;
  const add = (map, k, v) => map.set(k, (map.get(k) ?? 0) + v);
  for (let i = 1; i < tree.size; i++) {
    if (!wanted.has(tree.method[i])) continue;
    self += tree.self[i];
    if (i >= until) {
      total += tree.value[i];
      until = tree.end[i];
      add(callers, tree.method[tree.parent[i]], tree.value[i]);
    }
    for (const c of children(tree, i)) if (!wanted.has(tree.method[c])) add(callees, tree.method[c], tree.value[c]);
  }
  const list = (map) => [...map].map(([m, value]) => ({ label: tree.labels[m], value })).sort((a, b) => b.value - a.value || (a.label.full < b.label.full ? -1 : 1));
  return { self, total, callers: list(callers), callees: list(callees) };
}
