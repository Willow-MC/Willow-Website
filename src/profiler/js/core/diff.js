// Before and after. Recordings differ in length and in how busy the server was, so methods are compared by what they
// used per second of recording, and a change only counts when it is larger than what chance alone does to a sample.
// Shares are given too, but a share also moves when something else got faster.
import { flat, getTree, treeLabel } from "./tree.js";
import { margin, samplesOf } from "./noise.js";
import { footprintOf } from "./range.js";

export function diffMethods(a, b, name = "cpu:all") {
  const ta = getTree(a, name);
  const tb = getTree(b, name);
  if (!ta?.total || !tb?.total) return null;
  const na = samplesOf(a, ta);
  const nb = samplesOf(b, tb);
  const seconds = [a.seconds || 1, b.seconds || 1];
  const speed = [ta.total / seconds[0], tb.total / seconds[1]];
  const rows = new Map();
  const add = (t, side) => {
    for (const r of flat(t)) {
      const row = rows.get(r.label.full) ?? { label: r.label, self: [0, 0], total: [0, 0], rate: [0, 0] };
      row.self[side] += r.self / t.total;
      row.total[side] += r.total / t.total;
      row.rate[side] += r.self / seconds[side];
      rows.set(r.label.full, row);
    }
  };
  add(ta, 0);
  add(tb, 1);
  const list = [...rows.values()].map((r) => {
    const m = [margin(r.self[0], na), margin(r.self[1], nb)];
    const noise = m[0] === null || m[1] === null ? null : Math.hypot(m[0] * speed[0], m[1] * speed[1]);
    const change = r.rate[1] - r.rate[0];
    return { ...r, change, noise, real: noise === null ? null : Math.abs(change) > noise };
  });
  list.sort((x, y) => Math.abs(y.change) - Math.abs(x.change) || (x.label.full < y.label.full ? -1 : 1));
  return { name, label: treeLabel(a, name), unit: ta.unit, samples: [na, nb], perSecond: speed, rows: list };
}

/** Pairs regions: the same id in the same dimension first, then the nearest centre. What is left has no partner. */
export function diffRegions(a, b) {
  const left = new Set(a.regions);
  const pairs = [];
  const alone = [];
  const sameServer = b.from - a.to < (b.server.uptimeSeconds ?? 0) * 1000 && a.server.version === b.server.version;
  for (const r of b.regions) {
    let best = null;
    for (const x of left) {
      if (x.dimension !== r.dimension) continue;
      if ((x.id === r.id && sameServer) || r.dimension === "global") {
        best = x;
        break;
      }
      if (!x.center || !r.center) continue;
      const d = Math.hypot(x.center[0] - r.center[0], x.center[1] - r.center[1]);
      if (d < 512 && (!best?.d || d < best.d)) best = { ref: x, d };
    }
    const match = best?.ref ?? best;
    if (match) {
      left.delete(match);
      pairs.push({ a: match, b: r });
    } else alone.push({ a: null, b: r });
  }
  const size = (x) => Math.max(x.a?.share ?? 0, x.b?.share ?? 0);
  return [...pairs, ...alone, ...[...left].map((x) => ({ a: x, b: null }))].sort((x, y) => size(y) - size(x));
}

/** Summary numbers side by side. better: which way is an improvement, or 0 when it is just a fact. */
export function diffSummary(a, b) {
  const rows = [
    ["Average tick", "ms", (p) => p.summary.mspt.avg, -1], ["95% of ticks under", "ms", (p) => p.summary.mspt.p95, -1], ["99% of ticks under", "ms", (p) => p.summary.mspt.p99, -1], ["Slowest tick", "ms", (p) => p.summary.mspt.max, -1],
    ["Lowest TPS", "count1", (p) => p.summary.tps.min, 1], ["Started late by, average", "ms", (p) => p.summary.lateMs.avg, -1], ["Ticks over 50 ms per minute", "count1", (p) => (p.summary.slowTicks.over50 === null || !p.seconds ? null : (p.summary.slowTicks.over50 / p.seconds) * 60), -1],
    ["Tick threads busy", "share", (p) => p.summary.tickThreadUse, -1], ["Process CPU", "share", (p) => p.summary.cpu.process, -1], ["Allocation per second", "mb", (p) => p.memory.allocMbS, -1], ["Heap after GC", "mb", (p) => p.memory.heap.liveMb, -1], ["Whole process", "mb", (p) => p.memory.rssMb, -1],
    ["GC pause time per minute", "ms", (p) => (p.memory.pauses.length && p.seconds ? (p.memory.pauses.reduce((x, y) => x + y.ms, 0) / p.seconds) * 60 : null), -1], ["Bytes per loaded chunk", "bytes", (p) => { const f = footprintOf(p); return f.chunks ? f.bytes / f.chunks : null; }, -1],
    ["Players", "count", (p) => p.summary.players, 0], ["Regions", "count", (p) => p.summary.regions, 0], ["Loaded chunks", "count", (p) => p.summary.chunks, 0], ["Entities", "count", (p) => p.summary.entities, 0],
  ];
  return rows.map(([label, unit, get, better]) => {
    const x = get(a), y = get(b);
    return { label, unit, a: x, b: y, change: x !== null && y !== null && x !== 0 ? (y - x) / Math.abs(x) : null, better };
  }).filter((r) => r.a !== null || r.b !== null);
}

export function diffFindings(a, b) {
  // One rule can fire for several regions, and region ids mean nothing across two recordings, so numbers in titles don't count.
  const key = (f) => `${f.id} ${f.title.replace(/\d+/g, "")}`;
  const has = (p, f) => p.findings.some((x) => key(x) === key(f));
  const real = (p) => p.findings.filter((f) => f.severity !== "good");
  return { gone: real(a).filter((f) => !has(b, f)), fresh: real(b).filter((f) => !has(a, f)), still: real(b).filter((f) => has(a, f)) };
}

export function diffFootprint(a, b) {
  const fa = footprintOf(a), fb = footprintOf(b);
  if (!fa.chunks || !fb.chunks) return [];
  const names = new Set([...fa.parts, ...fb.parts].map((x) => x.part));
  return [...names].map((part) => {
    const x = fa.parts.find((y) => y.part === part)?.perChunk ?? 0, y = fb.parts.find((z) => z.part === part)?.perChunk ?? 0;
    return { part, a: x, b: y, change: y - x };
  }).sort((x, y) => Math.abs(y.change) - Math.abs(x.change));
}

/** Things that differ between the two servers, so a comparison isn't read as more than it is. */
export function diffSetup(a, b) {
  const out = [];
  for (const [part, keys] of [["server", ["version", "minecraft", "scheduler", "regionThreads", "viewDistance", "simulationDistance"]], ["host", ["cpu", "threads", "cpuLimit", "java", "gc", "memoryLimitMb"]]]) {
    for (const k of keys) if (a[part][k] !== undefined && b[part][k] !== undefined && a[part][k] !== b[part][k]) out.push({ key: k, a: String(a[part][k]), b: String(b[part][k]) });
  }
  const ca = new Map(a.changed.map((x) => [x.path, x.value]));
  const cb = new Map(b.changed.map((x) => [x.path, x.value]));
  for (const k of new Set([...ca.keys(), ...cb.keys()])) if (ca.get(k) !== cb.get(k)) out.push({ key: k, a: ca.get(k) ?? "default", b: cb.get(k) ?? "default" });
  return out;
}
