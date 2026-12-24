// What the rows of the call tree stand for: threads and their calls, methods with everyone who calls them, or plugins.
// A row only looks up what is below it when it is opened, so a tree with 60,000 calls opens as fast as a small one.
import { clock, ms, num } from "./core/format.js";
import { dimension, getTree, children, regroup, treeLabel } from "./core/tree.js";
import { slowIn } from "./core/range.js";

export const kidsOf = (row) => (row.kids ??= row.load());
const biggest = (a, b) => b.main - a.main || (a.label.full < b.label.full ? -1 : 1);

/** Like search() of the core, but the name of a plugin finds all of its methods too. */
export function find(p, tree, query) {
  const q = query.trim().toLowerCase();
  if (tree.found?.q === q) return tree.found;
  const hit = new Uint8Array(tree.size);
  const before = new Uint32Array(tree.size + 1);
  let value = 0, count = 0, until = 0, first = -1;
  if (q) {
    const plugins = p.plugins.map((x) => x.name.toLowerCase().includes(q));
    const labels = tree.labels.map((l) => l.full.toLowerCase().includes(q) || (l.p !== null && plugins[l.p]));
    for (let i = 1; i < tree.size; i++) {
      before[i] = count;
      if (!labels[tree.method[i]]) continue;
      hit[i] = 1;
      count++;
      if (first < 0) first = i;
      if (i >= until) {
        value += tree.value[i];
        until = tree.end[i];
      }
    }
    before[tree.size] = count;
  }
  return (tree.found = { q, hit, before, value, count, first, share: tree.total ? value / tree.total : 0 });
}

// ---------------------------------------------------------------- calls

function call(root, up, i, found) {
  const { tree } = root;
  const label = tree.labels[tree.method[i]];
  const row = {
    label, tree, i, root, up, value: tree.value[i], main: tree.value[i], self: tree.self[i], base: root.base, leaf: tree.end[i] === i + 1,
    hit: !!found?.hit[i], inside: !!found && (up.inside || up.hit),
    // The plugin is written where its code starts, not again on every line below.
    plugin: label.p !== null && label.p !== up.label?.p ? label.p : null,
  };
  row.load = () => callsBelow(row, found);
  return row;
}

function callsBelow(row, found) {
  const { tree, i } = row;
  const root = row.root ?? row;
  const all = children(tree, i);
  const shown = !found || row.hit || row.inside ? all : all.filter((c) => found.before[tree.end[c]] > found.before[c]);
  return shown.map((c) => call(root, row, c, found));
}

/** Rows that have to be open so every match can be seen. */
export function openForMatches(rows, open) {
  const todo = [...rows];
  while (todo.length) {
    const row = todo.pop();
    if (row.hit || row.inside || row.leaf) continue;
    open.add(row);
    todo.push(...kidsOf(row));
  }
}

const treesOf = (p, start) => [...p.trees.keys()].filter((x) => x.startsWith(start));

/** One row per region, the slowest first, then the other threads, and one for all of them together. */
export function threads(p, { name, group, query = "", range }) {
  const cache = (p.threadRows ??= new Map());
  const all = getTree(p, "cpu:all")?.total ?? 0;
  const make = (key) => {
    const id = `${key}\u0000${group}\u0000${query.trim().toLowerCase()}`;
    if (!cache.has(id)) cache.set(id, thread(p, key, { group, query, all }));
    return cache.get(id);
  };
  if (name) return [make(name)].filter(Boolean);
  // Lag is a region that ticks slowly, so those come first. Chunk or network threads can be busier without anyone feeling it.
  const regions = treesOf(p, "cpu:region:").map(make).filter(Boolean).sort((a, b) => (b.mspt ?? -1) - (a.mspt ?? -1) || b.value - a.value);
  const others = treesOf(p, "cpu:group:").map(make).filter(Boolean).sort((a, b) => b.value - a.value);
  const ticks = range ? slowIn(p, range).filter((x) => x.stacks).slice(0, 12).map((x) => make(x.stacks)).filter(Boolean) : [];
  return [...ticks, ...regions, ...others, make("cpu:all")].filter(Boolean);
}

function thread(p, name, { group, query, all }) {
  const base = getTree(p, name);
  if (!base?.total) return null;
  const tree = regroup(p, base, group);
  const found = query.trim() ? find(p, tree, query) : null;
  if (found && !found.count) return null;
  const [kind, scope, id] = name.split(":");
  const region = kind === "cpu" && scope === "region" ? p.regions.find((r) => r.id === id) : null;
  const row = { thread: true, name, tree, i: 0, value: tree.total, main: tree.total, self: tree.self[0], base: tree.total, leaf: tree.size < 2, hit: false, inside: false, ticks: region?.ticks || null, mspt: region?.mspt.avg ?? null, facts: [] };
  row.label = { full: treeLabel(p, name), short: treeLabel(p, name), pkg: "", p: null, k: "java", c: "", m: "", lines: [] };
  if (kind === "cpu") row.share = all ? tree.total / all : null;
  if (region) {
    if (region.dimension === "global") row.label.short = "Global tick";
    else {
      row.label.short = `Region ${id}`;
      row.facts.push(dimension(region.dimension));
    }
    if (region.mspt.avg !== null) row.facts.push({ text: `${ms(region.mspt.avg)} a tick`, level: region.mspt.avg > 50 ? "bad" : region.mspt.avg > 35 ? "warn" : null });
    if (region.players) row.facts.push(`${num(region.players)} players`);
  } else if (name === "cpu:all") row.label.short = "All threads together";
  else if (kind === "lock") row.label.short = "Waiting for locks";
  else if (kind === "slow") {
    const t = p.slowTicks.find((x) => x.stacks === name);
    row.label.short = t?.at != null ? `Tick at ${clock(t.at - p.from)}` : `Tick ${scope}`;
    if (t) row.facts.push({ text: ms(t.ms), level: "bad" }, t.region !== null ? `region ${t.region}` : null, t.reason || null);
  } else if (scope === "group") {
    if (id === "gc") row.label.short = "GC";
    const g = p.groups.find((x) => x.name === id);
    if (g?.threads) row.facts.push(`${num(g.threads)} ${g.threads === 1 ? "thread" : "threads"}`);
  } else if (scope === "all" || kind === "alloc") row.label.short = "Everything";
  row.facts = row.facts.filter(Boolean);
  row.load = () => callsBelow(row, found);
  return row;
}

// ---------------------------------------------------------------- merged calls

/** Calls of the same method in different places, added up. at: where they are, for: the time that counts there. */
function merged(tree, up, method, at, time, self, down) {
  const label = tree.labels[method];
  let value = 0;
  for (const v of time) value += v;
  const row = { label, tree, i: -1, method, at, time, up, value, main: value, self, base: tree.total, plugin: label.p !== null && label.p !== up?.label.p ? label.p : null };
  row.leaf = at.every((i) => (down ? tree.end[i] === i + 1 : tree.parent[i] <= 0));
  row.load = () => below(row, down);
  return row;
}

function below(row, down) {
  const { tree } = row;
  const groups = new Map();
  const add = (i, v, self) => {
    const m = tree.method[i];
    let g = groups.get(m);
    if (!g) groups.set(m, (g = { at: [], time: [], self: 0 }));
    g.at.push(i);
    g.time.push(v);
    g.self += self;
  };
  row.at.forEach((i, n) => {
    if (down) for (const c of children(tree, i)) add(c, tree.value[c], tree.self[c]);
    else if (tree.parent[i] > 0) add(tree.parent[i], row.time[n], 0);
  });
  return [...groups].map(([m, g]) => merged(tree, row, m, g.at, g.time, down ? g.self : null, down)).sort(biggest);
}

/** Every method once. down: opening one shows what it calls, otherwise who calls it. */
export function methods(tree, { down, bySelf, query = "", p }) {
  const n = tree.labels.length;
  const every = Array.from({ length: n }, () => null);
  const until = new Int32Array(n);
  const self = new Float64Array(n);
  const total = new Float64Array(n);
  for (let i = 1; i < tree.size; i++) {
    const m = tree.method[i];
    const g = (every[m] ??= { at: [], time: [] });
    self[m] += tree.self[i];
    const outer = i >= until[m];
    if (outer) {
      total[m] += tree.value[i];
      until[m] = tree.end[i];
    }
    if (bySelf && !down ? tree.self[i] > 0 : outer) {
      g.at.push(i);
      g.time.push(bySelf && !down ? tree.self[i] : tree.value[i]);
    }
  }
  const found = query.trim() ? find(p, tree, query) : null;
  const wanted = found && new Set(Array.from(tree.method).filter((_, i) => found.hit[i]));
  const out = [];
  every.forEach((g, m) => {
    if (!g || (wanted && !wanted.has(m)) || (bySelf && !self[m])) return;
    const row = merged(tree, null, m, g.at, g.time, self[m], down);
    row.value = total[m];
    row.main = bySelf ? self[m] : total[m];
    row.plugin = row.label.p;
    out.push(row);
  });
  return out.sort(biggest);
}

/** One row per plugin with the calls that lead into it. together: the same method called from different places is one row. */
export function plugins(p, tree, { together, query = "" }) {
  const owner = new Int32Array(tree.size).fill(-1);
  const until = new Int32Array(p.plugins.length);
  const starts = p.plugins.map(() => []);
  for (let i = 1; i < tree.size; i++) {
    const own = tree.labels[tree.method[i]].p;
    const up = owner[tree.parent[i]];
    owner[i] = own ?? up;
    if (own === null || own === up || i < until[own]) continue;
    starts[own].push(i);
    until[own] = tree.end[i];
  }
  const q = query.trim().toLowerCase();
  const rows = p.plugins.map((x, n) => {
    const list = q && !x.name.toLowerCase().includes(q) ? starts[n].filter((i) => tree.labels[tree.method[i]].full.toLowerCase().includes(q)) : starts[n];
    if (!list.length) return null;
    const value = list.reduce((a, i) => a + tree.value[i], 0);
    const root = { thread: true, source: true, tree, i: -1, at: list, base: tree.total, value, main: value, self: null, leaf: false, share: value / tree.total, facts: [x.version].filter(Boolean), label: { full: x.name, short: x.name, pkg: "", p: n, k: "plugin", c: "", m: "", lines: [] } };
    root.load = () => {
      if (!together) return list.map((i) => {
        const row = call(root, root, i, null);
        const from = tree.labels[tree.method[tree.parent[i]]];
        if (tree.parent[i] > 0) row.from = from.short;
        return row;
      }).sort(biggest);
      const groups = new Map();
      for (const i of list) groups.set(tree.method[i], [...(groups.get(tree.method[i]) ?? []), i]);
      return [...groups].map(([m, at]) => merged(tree, root, m, at, at.map((i) => tree.value[i]), at.reduce((a, i) => a + tree.self[i], 0), true)).sort(biggest);
    };
    return root;
  });
  return rows.filter(Boolean).sort(biggest);
}

/** From the thread down to the row itself. */
export function trail(row) {
  const out = [];
  for (let r = row; r; r = r.up) out.unshift(r);
  return out;
}

