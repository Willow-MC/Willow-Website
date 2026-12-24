import { empty, h, lazy } from "../dom.js";
import { OTHER, SERIES, bars, split } from "../charts.js";
import { meter, table } from "../table.js";
import { explorer } from "../explorer.js";
import { bytes, clock, mb, ms, num, pct } from "../core/format.js";
import { footprintOf, pausesIn } from "../core/range.js";
import { dimension } from "../core/tree.js";
import { fact } from "./findings.js";
import { memoryTimeline } from "./graph.js";

const none = (text = "–") => h("span.none", text);
const text = (key, label, cls) => ({ key, label, cls, value: (r) => r[key], cell: (r) => r[key] || none() });
const amount = (key, label, f) => ({ key, label, num: true, value: (r) => r[key], cell: (r) => (r[key] === null ? none() : f(r[key])) });

export function memory(app) {
  const { p, range } = app;
  const m = p.memory;
  const heap = m.heap;
  const known = [heap.usedMb, m.rssMb, m.metaspace].some((v) => v !== null) || m.histogram.length || m.footprint.length || p.trees.has("alloc:all") || p.timeline.heapMb.length;
  if (!known) return empty("No memory data", ["Run ", h("code", "/willow profiler memory"), " on the server to write a profile with the footprint and a list of classes."]);
  const pauses = pausesIn(p, range);
  const foot = footprintOf(p);
  const longest = pauses.reduce((a, x) => Math.max(a, x.ms), 0);
  const outside = [["Heap, committed", heap.committedMb], ["Direct buffers", m.direct], ["Metaspace", m.metaspace], ["Code cache", m.codeCache], ["Thread stacks", m.threads.stackMb], ["Mapped files", m.mapped]].filter(([, v]) => v !== null);
  const rest = m.rssMb !== null && heap.committedMb !== null ? m.rssMb - outside.reduce((a, [, v]) => a + v, 0) : 0;
  const limit = typeof p.host.memoryLimitMb === "number" && p.host.memoryLimitMb > 0 ? p.host.memoryLimitMb : null;
  const facts = [
    heap.liveMb !== null ? fact("Heap after GC", mb(heap.liveMb), heap.maxMb ? `${pct(heap.liveMb / heap.maxMb, 0)} of ${mb(heap.maxMb)}` : null, heap.maxMb && heap.liveMb / heap.maxMb > 0.8) : null,
    m.allocMbS !== null ? fact("Allocates", `${num(m.allocMbS)} MB/s`) : null,
    m.rssMb !== null ? fact("Whole process", mb(m.rssMb), limit ? `container limit ${mb(limit)}` : null, limit && m.rssMb / limit > 0.92) : null,
    fact("GC pauses", num(pauses.length), pauses.length ? `longest ${ms(longest)}` : null, longest > 50),
    foot.chunks ? fact("One loaded chunk", bytes(foot.bytes / foot.chunks), `${num(foot.chunks)} loaded`) : null,
    m.swapMb ? fact("Swapped out", mb(m.swapMb), null, m.swapMb > 100) : null, m.stalls.count ? fact("Allocation stalls", num(m.stalls.count), ms(m.stalls.totalMs), true) : null];
  return h("div", h("header.lead", h("h1", "Memory"), h("dl.facts", facts)),
    memoryTimeline(app),
    foot.parts.length ? footprintSection(p, foot) : null,
    p.trees.has("alloc:all") ? h("section", h("h2", "What allocates"), lazy(() => explorer(p, "alloc:all", { view: "flat" }))) : null,
    pauses.length || m.gc.length ? h("section", h("h2", "Garbage collection"), h("div.columns.two",
      pauses.length ? table({ label: "Pauses", rows: pauses, sort: "ms", limit: 8, columns: [{ key: "ms", label: "Pause", num: true, value: (r) => r.ms, cell: (r) => h("span", { class: r.ms > 50 ? "bad" : null }, ms(r.ms)) }, { key: "at", label: "At", num: true, value: (r) => r.at, cell: (r) => clock(r.at - p.from) }, text("kind", "Kind"), text("cause", "Cause", "wrap")] }) : null,
      m.gc.length ? table({ label: "Collectors", rows: m.gc, columns: [text("name", "Collector"), amount("count", "Runs", num), amount("totalMs", "Total", ms), amount("maxMs", "Longest", ms)] }) : null)) : null,
    outside.length || m.pools.length ? h("section", h("div.columns.two",
      outside.length ? h("div", h("h2", "The whole process"), bars([...outside.map(([name, v]) => ({ name, value: v, text: mb(v) })), ...(rest > 0 ? [{ name: "Everything else", value: rest, text: mb(rest), colour: "var(--s0)" }] : [])])) : null,
      m.pools.length ? h("div", h("h2", "Pools"), table({ label: "Pools", rows: m.pools, columns: [text("name", "Pool"), amount("usedMb", "Used", mb), { key: "max", label: "Of its limit", num: true, value: (r) => (r.maxMb ? r.usedMb / r.maxMb : null), cell: (r) => (r.maxMb ? meter(r.usedMb / r.maxMb, pct(r.usedMb / r.maxMb, 0)) : none("no limit")) }] })) : null)) : null,
    m.histogram.length ? histogram(m.histogram) : null);
}

function footprintSection(p, foot) {
  const colours = new Map(foot.parts.map((x, i) => [x.part, i < 6 ? SERIES[i] : OTHER]));
  const size = (x) => x.perChunk ?? x.bytes;
  const small = foot.parts.slice(6).reduce((a, x) => a + size(x), 0);
  return h("section", h("div.section-head", h("h2", "What a loaded chunk costs"), h("p.muted", foot.chunks ? `${bytes(foot.bytes)} for ${num(foot.chunks)} chunks` : bytes(foot.bytes))),
    split([...foot.parts.slice(0, 6).map((x) => ({ name: x.part, value: size(x), colour: colours.get(x.part) })), { name: "everything else", value: small, colour: OTHER }], { format: bytes, height: 28 }),
    table({ label: "Footprint", rows: foot.parts, sort: "bytes", columns: [
      { key: "part", label: "Part", value: (r) => r.part, cell: (r) => h("span.with-swatch", h("i.swatch", { style: { background: colours.get(r.part) } }), r.part) },
      { key: "per", label: "Per chunk", num: true, value: (r) => r.perChunk, cell: (r) => h("b", bytes(r.perChunk)) },
      { key: "share", label: "Share", num: true, value: (r) => r.bytes, cell: (r) => meter(r.bytes / foot.bytes, pct(r.bytes / foot.bytes, 1)) }, amount("bytes", "Total", bytes), amount("objects", "Objects", num),
      ...foot.dims.map((d) => ({ key: `d ${d.dimension}`, label: dimension(d.dimension), num: true, cls: "soft", title: `Per chunk, over ${num(d.chunks)} chunks`, value: (r) => r.per.get(d.dimension) ?? null, cell: (r) => (r.per.get(d.dimension) ?? null) === null ? none() : bytes(r.per.get(d.dimension)) })),
    ] }), h("p.caption", p.memory.footprintNote || "These sizes are estimates."));
}

function histogram(rows) {
  const most = rows.reduce((a, r) => Math.max(a, r.bytes ?? 0), 0) || 1;
  const stage = h("div");
  const input = h("input", { type: "search", placeholder: "Find a class", "aria-label": "Find a class", spellcheck: "false" });
  const draw = () => {
    const q = input.value.trim().toLowerCase();
    const list = rows.filter((r) => r.class.toLowerCase().includes(q));
    stage.replaceChildren(list.length ? table({ label: "Classes", rows: list, sort: "bytes", limit: 25, columns: [
      { key: "bytes", label: "Size", num: true, value: (r) => r.bytes, cell: (r) => meter((r.bytes ?? 0) / most, bytes(r.bytes)) }, amount("count", "Objects", num),
      { key: "each", label: "Each", num: true, value: (r) => (r.count ? r.bytes / r.count : null), cell: (r) => (r.count ? bytes(r.bytes / r.count) : none()) }, { key: "class", label: "Class", value: (r) => r.class, cell: (r) => className(r.class) }] }) : empty("No such class", `No class contains “${input.value.trim()}”.`));
  };
  input.addEventListener("input", draw);
  draw();
  return h("section", h("div.section-head", h("h2", "What is on the heap"), h("div.find", input)), stage);
}

const PRIMITIVE = { B: "byte", C: "char", D: "double", F: "float", I: "int", J: "long", S: "short", Z: "boolean" };
/** [J is how Java writes long[]; nobody should have to know that. */
function className(c) {
  const array = /^\[+/.exec(c)?.[0].length ?? 0;
  const inner = c.slice(array);
  return h("span.method", { title: c }, array ? `${PRIMITIVE[inner] ?? inner.replace(/^L(.*);$/, "$1")}${"[]".repeat(array)}` : c);
}
