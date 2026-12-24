// How far a sampled share can be off. Every number in a call tree comes from looking at threads now and then, so a small
// share is a guess and two recordings of the same server never agree exactly.

/** Samples behind a tree, or null when the file doesn't say. */
export function samplesOf(p, tree) {
  const [kind, scope, id] = tree.name.split(":");
  const all = p.sampling.cpu.samples;
  if (kind === "alloc") return scope === "all" ? p.sampling.alloc.samples : null;
  if (kind === "lock") return p.sampling.locks.samples;
  if (tree.unit === "samples") return Math.round(tree.total);
  if (scope === "all") return all;
  if (kind === "cpu" && scope === "region") {
    const r = p.regions.find((x) => x.id === id);
    if (r?.samples) return r.samples;
  }
  if (tree.unit !== "ms") return null;
  const whole = p.trees.get("cpu:all")?.total;
  if (all && whole > 0) return Math.max(1, Math.round((tree.total / whole) * all));
  return p.sampling.cpu.periodMs ? Math.max(1, Math.round(tree.total / p.sampling.cpu.periodMs)) : null;
}

/** 95% margin of a share measured with n samples. */
export function margin(share, n) {
  if (!n) return null;
  const s = Math.max(0, Math.min(1, share));
  return Math.max(1.96 * Math.sqrt((s * (1 - s)) / n), s === 0 ? 3 / n : 0);
}
