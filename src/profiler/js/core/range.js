// What a selected part of the timeline looked like. from and to are ms since the start of the recording.
const clean = (list, a, b) => list.slice(a, b).filter((v) => v !== null);
const mean = (v) => (v.length ? v.reduce((a, b) => a + b, 0) / v.length : null);
const top = (v) => (v.length ? v.reduce((a, b) => Math.max(a, b)) : null);

export function overRange(p, range) {
  const t = p.timeline;
  const a = range ? Math.floor(range[0] / t.stepMs) : 0;
  const b = range ? Math.ceil(range[1] / t.stepMs) : Infinity;
  const pauses = pausesIn(p, range);
  return {
    mspt: mean(clean(t.mspt, a, b)), msptMax: top(clean(t.msptMax, a, b)), players: mean(clean(t.players, a, b)), heapMb: top(clean(t.heapMb, a, b)), allocMbS: mean(clean(t.allocMbS, a, b)), cpu: mean(clean(t.cpu, a, b)),
    pauses: pauses.length, pauseMs: pauses.reduce((x, y) => x + y.ms, 0), pauseMax: top(pauses.map((x) => x.ms)), slow: slowIn(p, range).length,
  };
}
export const inRange = (p, at, range) => !range || (at !== null && at - p.from >= range[0] && at - p.from <= range[1]);
export const pausesIn = (p, range) => p.memory.pauses.filter((x) => inRange(p, x.at, range));
export const slowIn = (p, range) => p.slowTicks.filter((x) => inRange(p, x.at, range));
export function regionOver(p, r, range) {
  const t = r.timeline;
  const v = clean(t.mspt, range ? Math.floor(range[0] / t.stepMs) : 0, range ? Math.ceil(range[1] / t.stepMs) : Infinity);
  return { avg: mean(v), max: top(v) };
}

/** Region state in one word, from its own numbers. */
export function regionState(r) {
  if (r.mspt.avg === null) return "unknown";
  return r.mspt.avg > 50 ? "over" : (r.mspt.p95 ?? 0) > 50 ? "peaks" : "fine";
}

/** One sentence about the whole server, worked out from the regions themselves. */
export function verdict(p) {
  const real = p.regions.filter((r) => r.mspt.avg !== null && r.dimension !== "global");
  const over = real.filter((r) => regionState(r) === "over");
  const peaks = real.filter((r) => regionState(r) === "peaks");
  const bad = p.findings.filter((f) => f.severity === "critical" || f.severity === "warning");
  const others = (n) => (n > 0 ? ` The other ${n === 1 ? "one is" : `${n} are`} fine.` : "");
  const which = (list) => (list.length === 1 ? `region ${list[0].id}` : `${list.length} regions`);
  if (over.length && peaks.length) return `${over.length === 1 ? `Region ${over[0].id}` : `${over.length} regions`} can't keep up, and ${which(peaks)} ${peaks.length === 1 ? "has" : "have"} slow moments.`;
  if (over.length) return `${over.length === 1 ? `Region ${over[0].id} can't` : `${over.length} regions can't`} keep up.${others(real.length - over.length)}`;
  if (peaks.length) return `Every region keeps up on average, but ${which(peaks)} ${peaks.length === 1 ? "has" : "have"} slow moments.`;
  if (bad.length) return "Ticks are on time, with a few things to look at.";
  if (real.length) return "Nothing is slowing this server down.";
  return p.findings.length ? "The profile has no tick times per region." : "This profile has little in it.";
}

/** The footprint per part and dimension, as bytes per loaded chunk. */
export function footprintOf(p) {
  const parts = new Map();
  const dims = new Map();
  for (const f of p.memory.footprint) {
    if (f.perChunk === null && f.bytes === null) continue;
    const part = parts.get(f.part) ?? { part: f.part, bytes: 0, objects: 0, chunks: 0, per: new Map() };
    const chunks = f.perChunk ? (f.bytes ?? 0) / f.perChunk : 0;
    part.bytes += f.bytes ?? 0;
    part.objects += f.objects ?? 0;
    part.chunks += chunks;
    part.per.set(f.dimension, f.perChunk);
    parts.set(f.part, part);
    const d = dims.get(f.dimension) ?? { dimension: f.dimension, chunks: 0, bytes: 0, best: 0 };
    // Rounding hits small parts hardest, so the largest part says best how many chunks there were.
    if ((f.bytes ?? 0) > d.best && chunks) {
      d.best = f.bytes;
      d.chunks = Math.round(chunks);
    }
    d.bytes += f.bytes ?? 0;
    dims.set(f.dimension, d);
  }
  const chunks = [...dims.values()].reduce((a, d) => a + d.chunks, 0);
  const list = [...parts.values()].map((x) => ({ ...x, perChunk: x.chunks ? x.bytes / x.chunks : null })).sort((a, b) => b.bytes - a.bytes || (a.part < b.part ? -1 : 1));
  return { parts: list, dims: [...dims.values()].sort((a, b) => b.bytes - a.bytes), chunks, bytes: list.reduce((a, x) => a + x.bytes, 0) };
}
