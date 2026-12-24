// The page a profile opens with: the numbers, why it lags, the chart, and right below them the call tree.
import { empty, h, s } from "../dom.js";
import { clock, duration, mb, ms, num, pct, utc } from "../core/format.js";
import { overRange, slowIn, verdict } from "../core/range.js";
import { getTree } from "../core/tree.js";
import { explorer } from "../explorer.js";
import { icon } from "../treeview.js";
import { details } from "./details.js";
import { findingLines } from "./findings.js";
import { graph } from "./graph.js";

const LEVEL = { bad: ["M8 1.500 15 14.500H1Z", "Too high. "], warn: ["M8 1.500 14.500 8 8 14.500 1.500 8Z", "Rather high. "] };
/** From fine to bad. The sign in front says the same as the colour. */
const above = (v, warn, bad) => (v === null || v === undefined ? null : v >= bad ? "bad" : v >= warn ? "warn" : "ok");
const under = (v, warn, bad) => (v === null || v === undefined ? null : v < bad ? "bad" : v < warn ? "warn" : "ok");

const known = (v) => v && v[0] !== "not recorded" && v[0] !== "–";
/** Colour alone doesn't say that a number is too high. */
const sign = (level) => (LEVEL[level] ? h(`span.sign.${level}`, s("svg", { viewBox: "0 0 16 16", "aria-hidden": "true" }, s("path", { d: LEVEL[level][0] })), h("span.sr", LEVEL[level][1])) : null);

/** A box with one number that matters and a few more below it. main: [number as text, what it is, how good it is], rows: [what it is, number, how good] */
function widget(name, main, rows = [], { href, title } = {}) {
  const below = rows.filter((r) => r && known([r[1]]));
  if (!known(main)) return null;
  const [value, label, level] = main;
  return h("section.widget", { title }, h("h3", href ? h("a", { href }, name) : name, h("span", label)),
    h("p.main", { class: `main ${level ?? ""}` }, value, sign(level)),
    below.length ? h("dl", below.map(([what, v, good]) => h("div", h("dt", what), h("dd", { class: good === "ok" ? null : good }, sign(good), v)))) : null);
}

const regionLink = (r) => h("a", { href: `#/regions/${encodeURIComponent(r.id)}` }, `Region ${r.id}`);

function widgets(p, range) {
  const sum = p.summary;
  const now = overRange(p, range);
  const real = p.regions.filter((r) => r.dimension !== "global" && r.mspt.avg !== null);
  const worst = real.reduce((a, r) => (r.mspt.avg > (a?.mspt.avg ?? -1) ? r : a), null);
  const slowest = real.reduce((a, r) => (r.tps !== null && r.tps < (a?.tps ?? Infinity) ? r : a), null);
  const heap = p.memory.heap;
  const pauses = now.pauses || p.memory.gc.length || p.timeline.gcMs.length;
  const gc = pauses ? [["GC pauses", num(now.pauses)], now.pauses ? ["Longest pause", ms(now.pauseMax), above(now.pauseMax, 50, 200)] : null] : [];
  if (range) {
    return [
      widget("MSPT", [ms(now.mspt), "average", above(now.mspt, 35, 50)], [["Slowest second", ms(now.msptMax), above(now.msptMax, 50, 100)]]),
      widget("CPU", [pct(now.cpu, 0), "server", above(now.cpu, 0.75, 0.9)]),
      widget("Memory", [mb(now.heapMb), "highest"], gc),
      widget("Slow ticks", [num(now.slow), "kept"], [], { href: "#/slow" }),
      widget("Players", [num(now.players), "average"]),
    ];
  }
  const ticks = p.regions.reduce((a, r) => a + (r.ticks ?? 0), 0);
  const slow = sum.slowTicks;
  const threads = p.server.regionThreads;
  return [
    widget("TPS", [num(sum.tps.avg, 1), "of 20", under(sum.tps.avg, 19.5, 18)], [
      slowest?.tps < 19.9 && real.length > 1 ? [regionLink(slowest), num(slowest.tps, 1), under(slowest.tps, 19.5, 18)] : ["Lowest", num(sum.tps.min, 1), under(sum.tps.min, 19.5, 18)],
      real.length > 1 ? ["Regions", num(real.length)] : null,
    ], { title: "Ticks per second. 20 is full speed. Every region has its own." }),
    widget("MSPT", [ms(sum.mspt.avg), "average", above(sum.mspt.avg, 35, 50)], [
      worst && real.length > 1 ? [regionLink(worst), ms(worst.mspt.avg), above(worst.mspt.avg, 35, 50)] : ["Median", ms(sum.mspt.p50), above(sum.mspt.p50, 35, 50)],
      ["95% under", ms(sum.mspt.p95), above(sum.mspt.p95, 50, 100)], ["Slowest tick", ms(sum.mspt.max), above(sum.mspt.max, 100, 250)],
    ], { title: `Milliseconds a tick took, over all regions, and the average of the slowest one. Up to 50 is on time. 95% of the ticks were faster than the second number.${sum.mspt.p50 !== null ? ` Median ${ms(sum.mspt.p50)}.` : ""}` }),
    widget("CPU", [pct(sum.cpu.process, 0), "server", above(sum.cpu.process, 0.75, 0.9)], [
      ["Whole machine", pct(sum.cpu.system, 0), above(sum.cpu.system, 0.8, 0.95)], [typeof threads === "number" ? `${threads} tick threads` : "Tick threads", pct(sum.tickThreadUse, 0), above(sum.tickThreadUse, 0.7, 0.9)],
      sum.cpu.throttled > 0.01 ? ["Held back", pct(sum.cpu.throttled, 0), above(sum.cpu.throttled, 0.02, 0.08)] : null,
    ], { title: "Share of all cores the server used, the whole machine, how busy the threads that tick regions were, and how much time a CPU limit held the server back" }),
    widget("Memory", [mb(heap.liveMb ?? heap.usedMb), heap.maxMb ? `of ${mb(heap.maxMb)}` : "heap", heap.maxMb && heap.liveMb !== null ? above(heap.liveMb / heap.maxMb, 0.7, 0.85) : null], gc, { href: "#/memory", title: "What stays on the heap after garbage collection, and how often and how long that stopped the server" }),
    widget("Slow ticks", [num(slow.over50), "over 50 ms", ticks ? above(slow.over50 / ticks, 0.01, 0.05) : null], [["Over 250 ms", num(slow.over250), slow.over250 ? "bad" : null]], { href: "#/slow" }),
    widget("Players", [num(sum.players), "online"], [["Chunks", num(sum.chunks)]]),
  ];
}

const KIND = { recording: "Recording", background: "Background", memory: "Memory" };
export const about = (app) => [app.source?.live ? "Live" : KIND[app.p.kind] ?? "Profile", duration(app.p.to - app.p.from), utc(app.p.from).slice(0, 16)].join(", ");

/** Everything above the call tree. The live view renews only this part. */
export function glance(app) {
  const { p, range } = app;
  const list = p.findings;
  const chart = graph(app);
  const strip = widgets(p, range).filter(Boolean);
  const more = h("button.details-button", { type: "button", "aria-expanded": String(!!app.details), "aria-controls": "details", title: "Server, plugins, options, Java flags and world (I)", onclick: () => app.toggleDetails() }, h("span", "Server, plugins, options and world"), icon("m4 6 4 4 4-4", "icon line"));
  const facts = Object.keys(p.server).length || Object.keys(p.host).length || p.plugins.length;
  const said = verdict(p);
  // One good finding would only repeat the headline.
  const same = list.length === 1 && list[0].severity === "good" && said.startsWith(list[0].title);
  const lagging = list.some((f) => f.severity === "critical" || f.severity === "warning");
  const calm = list.length > 4 ? list.slice(3) : [];
  return h("div.glance",
    strip.length ? h("div.strip", strip) : null,
    facts ? more : null,
    app.details ? details(app) : null,
    range ? null : h("div.why", { class: `why${chart ? "" : " alone"}` },
      h("section", { "aria-labelledby": "why" }, h("h1", { id: "why" }, said),
        same ? h("p.lede", list[0].detail) : list.length ? [findingLines(p, list.filter((f) => !calm.includes(f))), calm.length ? h("details.calm", h("summary", `${calm.length} more`), findingLines(p, calm)) : null]
          : h("p.muted", p.regions.length ? ["The server found no problem in this recording. If it did feel slow, record again while it happens: ", h("code", "/willow profiler start 120")] : "No findings, but there are no tick times in this file either, so that says nothing about lag."),
        lagging || !list.length ? null : h("p.caption", "If it did feel slow, record again while it happens: ", h("code", "/willow profiler start 120"))),
      chart),
    range && chart ? h("div.why.alone", chart) : null);
}

export function profile(app, params) {
  const { p, range } = app;
  const has = [...p.trees.keys()].some((x) => !x.startsWith("alloc:"));
  const t = params.get("t");
  const name = t && t !== "all" && p.trees.has(t) ? t : "";
  p.marks ??= new Set((params.get("b") ?? "").split(",").slice(0, 200).filter((x) => {
    const [tree, i] = x.split("~");
    return Number.isInteger(Number(i)) && i > 0 && i < (getTree(p, tree)?.size ?? 0);
  }));
  const change = { query: "q", view: "v", group: "g", node: "n", marks: "b" };
  const ticks = range ? slowIn(p, range).filter((x) => x.stacks).length : 0;
  return h("div.profile", glance(app),
    range && has ? h("p.range-note", `Call trees are added up over the whole recording. ${ticks ? `The slow ticks between ${clock(range[0])} and ${clock(range[1])} have their own, they come first below.` : "No slow tick was kept in the selected time."}`) : null,
    has ? explorer(p, name, {
      main: true, query: params.get("q") ?? "", view: params.get("v"), group: params.get("g"), node: params.get("n"), range, more: app.renew,
      onScope: (x) => app.setParams({ t: x, n: "" }), onState: (st) => app.setParams(Object.fromEntries(Object.entries(st).map(([k, v]) => [change[k], v])), true),
    }) : empty("No CPU samples", "The sampler was off, or could not start on this Java version. Tick and phase times still work without it."));
}
