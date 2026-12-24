// Opens a .willowprofile. Everything in the file is untrusted: sizes and depth are limited before parsing, and every
// field is checked and copied into a known shape, so the rest of the code never sees a surprise.
export const LIMITS = {
  packed: 32 * 1024 * 1024, text: 192 * 1024 * 1024, depth: 40,
  nodes: 400_000, treeDepth: 1000, frames: 300_000, trees: 2000, regions: 5000, slow: 500, list: 5000, series: 20_000, string: 1000,
};

export class ProfileError extends Error {}

async function gunzip(bytes, max) {
  const reader = new Blob([bytes]).stream().pipeThrough(new DecompressionStream("gzip")).getReader();
  const parts = [];
  let size = 0;
  for (;;) {
    let step;
    try {
      step = await reader.read();
    } catch {
      throw new ProfileError("The file is damaged: it starts like a profile but can't be unpacked. It may have been cut off while downloading.");
    }
    if (step.done) break;
    size += step.value.byteLength;
    if (size > max) {
      reader.cancel().catch(() => {});
      throw new ProfileError(`The file unpacks to more than ${Math.round(max / 1048576)} MB, so it was not opened.`);
    }
    parts.push(step.value);
  }
  const out = new Uint8Array(size);
  let at = 0;
  for (const p of parts) {
    out.set(p, at);
    at += p.byteLength;
  }
  return out;
}

/** Looks at brackets only, so a file with millions of nested arrays is refused before JSON.parse sees it. */
function checkDepth(bytes, max) {
  let depth = 0;
  let inString = false;
  for (let i = 0; i < bytes.length; i++) {
    const b = bytes[i];
    if (inString) {
      if (b === 0x5c) i++;
      else if (b === 0x22) inString = false;
    } else if (b === 0x22) inString = true;
    else if (b === 0x5b || b === 0x7b) {
      if (++depth > max) throw new ProfileError("The file is nested far deeper than a profile can be, so it was not opened.");
    } else if (b === 0x5d || b === 0x7d) depth--;
  }
}

/** Unpacks and parses. Returns the JSON as it is in the file. */
export async function parseProfile(input, limits = LIMITS) {
  let bytes = input instanceof Uint8Array ? input : new Uint8Array(input);
  if (!bytes.length) throw new ProfileError("The file is empty.");
  if (bytes.length > limits.packed) throw new ProfileError(`The file is larger than ${Math.round(limits.packed / 1048576)} MB, so it was not opened.`);
  if (bytes[0] === 0x1f && bytes[1] === 0x8b) bytes = await gunzip(bytes, limits.text);
  checkDepth(bytes, limits.depth);
  let raw;
  try {
    raw = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes));
  } catch {
    throw new ProfileError("This is not a Willow profile. Willow writes them to its profiles folder with the ending .willowprofile.");
  }
  checkFormat(raw);
  return raw;
}

export function checkFormat(raw) {
  if (!isObj(raw) || raw.format === undefined) throw new ProfileError("This is not a Willow profile. Willow writes them to its profiles folder with the ending .willowprofile.");
  if (raw.format !== 1) throw new ProfileError(`This profile uses format ${typeof raw.format === "number" ? raw.format : "unknown"}. This version of the viewer reads format 1.`);
  if (typeof raw.id !== "string" || typeof raw.kind !== "string" || !isNum(raw.from) || !isNum(raw.to) || raw.to < raw.from) {
    throw new ProfileError("The profile is missing its id, kind, start or end, so it can't be shown.");
  }
}

export async function loadProfile(input) {
  return normalise(await parseProfile(input));
}

// ---------------------------------------------------------------- cleaning

export const isObj = (v) => typeof v === "object" && v !== null && !Array.isArray(v);
const isNum = (v) => typeof v === "number" && Number.isFinite(v);
const obj = (v) => (isObj(v) ? v : {});
const arr = (v, max = LIMITS.list) => (Array.isArray(v) ? (v.length > max ? v.slice(0, max) : v) : []);
const number = (v) => (isNum(v) ? v : null);
const count = (v) => (isNum(v) && v >= 0 ? v : null);
// Control characters and text-direction marks can make a name look like something else.
const BAD_CHARS = /[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2060-\u206f\ufeff]+/g;
export function text(v, max = LIMITS.string) {
  if (isNum(v) || typeof v === "boolean") return String(v);
  if (typeof v !== "string") return "";
  const s = v.length > max ? `${v.slice(0, max)}…` : v;
  return s.replace(BAD_CHARS, " ");
}
const numbers = (v, keys) => Object.fromEntries(keys.map((k) => [k, number(obj(v)[k])]));
const MSPT = ["avg", "p50", "p95", "p99", "max"];

/** Named numbers such as phases, largest first. */
function amounts(v) {
  return Object.entries(obj(v)).slice(0, 200).filter(([, x]) => isNum(x)).map(([k, x]) => ({ name: text(k), value: x }))
    .sort((a, b) => b.value - a.value || (a.name < b.name ? -1 : 1));
}
const types = (v) => arr(v).filter(isObj).map((x) => ({ type: text(x.type), count: count(x.count) ?? 0 })).sort((a, b) => b.count - a.count || (a.type < b.type ? -1 : 1));
const series = (v) => arr(v, LIMITS.series).map((x) => (isNum(x) ? x : null));

/** Plain values of an object, unknown ones included, so new fields show up without a viewer update. */
function plain(v) {
  const out = {};
  for (const [k, x] of Object.entries(obj(v)).slice(0, 200)) {
    if (k === "__proto__") continue;
    if (isNum(x) || typeof x === "boolean") out[k] = x;
    else if (typeof x === "string") out[k] = text(x);
    else if (Array.isArray(x)) out[k] = arr(x, 500).filter((y) => typeof y === "string" || isNum(y)).map((y) => text(y));
  }
  return out;
}

const SEVERITY = ["critical", "warning", "info", "good"];
const KINDS = new Set(["minecraft", "willow", "plugin", "java", "native"]);

export function normalise(raw) {
  checkFormat(raw);
  const s = obj(raw.summary);
  const t = obj(raw.timeline);
  const m = obj(raw.memory);
  const sampling = { ...obj(raw.sampling) };
  for (const k of ["cpu", "alloc", "locks"]) sampling[k] = obj(sampling[k]);
  const from = raw.from;
  const to = raw.to;
  const plugins = arr(raw.plugins, 2000).map((x) => ({ name: text(obj(x).name) || "unnamed plugin", version: text(obj(x).version) }));

  const regionIds = new Set();
  const regions = arr(raw.regions, LIMITS.regions).filter(isObj).filter((r) => {
    const id = text(r.id);
    if (!id || regionIds.has(id)) return false;
    regionIds.add(id);
    return true;
  }).map((r) => ({
    id: text(r.id), parents: arr(r.parents, 50).map((x) => text(x)), dimension: text(r.dimension) || "unknown dimension",
    center: Array.isArray(r.center) && isNum(r.center[0]) && isNum(r.center[1]) ? [r.center[0], r.center[1]] : null,
    chunks: count(r.chunks), entities: count(r.entities), blockEntities: count(r.blockEntities), players: count(r.players), ticks: count(r.ticks),
    share: count(r.share), mspt: numbers(r.mspt, MSPT), lateMs: numbers(r.lateMs, ["avg", "max"]), tps: number(r.tps), phases: amounts(r.phases), phaseCpu: Object.fromEntries(amounts(r.phaseCpu).map((x) => [x.name, x.value])), cpuMs: count(r.cpuMs),
    allocMbS: number(r.allocMbS), samples: count(r.samples), entityTypes: types(r.entityTypes), blockEntityTypes: types(r.blockEntityTypes),
    timeline: { stepMs: count(obj(r.timeline).stepMs) || 1000, mspt: series(obj(r.timeline).mspt) },
  })).sort((a, b) => (b.share ?? 0) - (a.share ?? 0) || (a.id < b.id ? -1 : 1));

  const findings = arr(raw.findings, 200).filter(isObj).map((f) => ({
    id: text(f.id), severity: SEVERITY.includes(f.severity) ? f.severity : "info", title: text(f.title) || "Untitled finding", detail: text(f.detail, 4000),
    evidence: arr(f.evidence, 50).filter(isObj).map((e) => ({ label: text(e.label), value: text(e.value) })), fix: text(f.fix, 4000), option: text(f.option),
    region: f.region === null || f.region === undefined ? null : text(f.region),
  })).sort((a, b) => SEVERITY.indexOf(a.severity) - SEVERITY.indexOf(b.severity));

  // The number a slow tick is known by is its place in the file, so links and text reports agree on it.
  const slowTicks = arr(raw.slowTicks, LIMITS.slow).filter(isObj).map((x, i) => ({
    n: count(x.index) ?? i, at: number(x.at), region: x.region === null || x.region === undefined ? null : text(x.region), ms: count(x.ms) ?? 0, lateMs: count(x.lateMs), gcMs: count(x.gcMs), cpuMs: count(x.cpuMs),
    phases: amounts(x.phases), allocMb: number(x.allocMb), reason: text(x.reason, 2000), stacks: typeof x.stacks === "string" ? x.stacks : null,
  })).sort((a, b) => b.ms - a.ms || a.n - b.n);

  const frames = arr(raw.frames, LIMITS.frames).map((f) => {
    const o = obj(f);
    const p = Number.isInteger(o.p) && o.p >= 0 && o.p < plugins.length ? o.p : null;
    return { c: text(o.c), m: text(o.m), l: count(o.l) ?? 0, p, k: KINDS.has(o.k) ? o.k : p !== null ? "plugin" : "java" };
  });

  const trees = new Map();
  for (const [name, tree] of Object.entries(obj(raw.trees)).slice(0, LIMITS.trees)) {
    if (isObj(tree) && Array.isArray(tree.nodes) && tree.nodes.length) trees.set(text(name), tree);
  }

  const heap = numbers(m.heap, ["usedMb", "liveMb", "committedMb", "maxMb"]);
  return {
    raw, id: text(raw.id), kind: text(raw.kind), from, to, seconds: (to - from) / 1000,
    server: plain(raw.server), host: plain(raw.host), plugins,
    sampling: {
      cpu: { sampler: text(sampling.cpu.sampler), ...numbers(sampling.cpu, ["periodMs", "samples", "betweenTicks", "unmatched", "dropped", "truncated"]) },
      alloc: numbers(sampling.alloc, ["samples"]), locks: numbers(sampling.locks, ["samples", "thresholdMs"]), ...numbers(sampling, ["ticksLost", "stackDepth", "ownCpu"]),
    },
    groups: arr(raw.groups, 100).filter(isObj).map((x) => ({ name: text(x.name), ...numbers(x, ["threads", "cpuMs"]) })),
    changed: Object.entries(obj(obj(raw.config).changed)).slice(0, 2000).map(([k, v]) => ({ path: text(k), value: typeof v === "object" ? text(JSON.stringify(v)) : text(v) })).sort((a, b) => (a.path < b.path ? -1 : 1)),
    summary: {
      players: number(s.players), regions: number(s.regions), chunks: number(s.chunks), entities: number(s.entities), tps: numbers(s.tps, ["avg", "min"]), mspt: numbers(s.mspt, MSPT),
      lateMs: numbers(s.lateMs, ["avg", "max"]), tickThreadUse: number(s.tickThreadUse), cpu: numbers(s.cpu, ["process", "system", "steal", "throttled"]), slowTicks: numbers(s.slowTicks, ["over50", "over100", "over250"]),
    },
    timeline: { stepMs: count(t.stepMs) || 1000, mspt: series(t.mspt), msptMax: series(t.msptMax), players: series(t.players), heapMb: series(t.heapMb), allocMbS: series(t.allocMbS), cpu: series(t.cpu), gcMs: series(t.gcMs) },
    findings, regions, slowTicks, frames, trees, compiled: new Map(),
    memory: {
      heap, pools: arr(m.pools).filter(isObj).map((x) => ({ name: text(x.name), usedMb: number(x.usedMb), maxMb: count(x.maxMb) || null })),
      direct: number(m.direct), mapped: number(m.mapped), metaspace: number(m.metaspace), codeCache: number(m.codeCache), threads: numbers(m.threads, ["count", "stackMb"]), rssMb: number(m.rssMb), swapMb: number(m.swapMb), stalls: numbers(m.allocationStalls, ["count", "totalMs"]), footprintNote: text(m.footprintNote, 4000), allocMbS: number(m.allocMbS),
      gc: arr(m.gc).filter(isObj).map((x) => ({ name: text(x.name), ...numbers(x, ["count", "totalMs", "maxMs"]) })),
      pauses: arr(m.pauses, LIMITS.series).filter((x) => isObj(x) && isNum(x.at) && isNum(x.ms)).map((x) => ({ at: x.at, ms: x.ms, cause: text(x.cause), kind: text(x.kind) })).sort((a, b) => a.at - b.at),
      footprint: arr(m.footprint).filter(isObj).map((x) => ({ dimension: text(x.dimension), part: text(x.part), ...numbers(x, ["objects", "bytes", "perChunk"]) })),
      histogram: arr(m.histogram, 20_000).filter(isObj).map((x) => ({ class: text(x.class), ...numbers(x, ["count", "bytes"]) })).sort((a, b) => (b.bytes ?? 0) - (a.bytes ?? 0)),
    },
  };
}
