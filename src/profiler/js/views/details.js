import { h } from "../dom.js";
import { typeName } from "../names.js";
import { table } from "../table.js";
import { duration, mb, num, pct } from "../core/format.js";

const NAMES = { minecraft: "Minecraft", version: "Willow", regionThreads: "Region threads", uptimeSeconds: "Running for", maxPlayers: "Player limit", os: "System", arch: "Architecture", cpu: "Processor", physicalCores: "Cores", threads: "Hardware threads", container: "In a container", cpuLimit: "CPU limit", memoryMb: "Memory", memoryLimitMb: "Memory limit", vendor: "Java vendor", gc: "Garbage collector" };
const label = (k) => NAMES[k] ?? k.replace(/([a-z])([A-Z])/g, (_, a, b) => `${a} ${b.toLowerCase()}`).replace(/^./, (c) => c.toUpperCase());
function show(k, v) {
  if (k === "uptimeSeconds") return duration(v * 1000);
  if (typeof v === "number") return /Mb$/.test(k) ? mb(v) : k === "cpuLimit" ? `${num(v, v % 1 ? 1 : 0)} cores` : num(v, v % 1 ? 2 : 0);
  return typeof v === "boolean" ? (v ? "yes" : "no") : Array.isArray(v) ? v.join(", ") : v;
}
const props = (rows) => h("dl.props", rows.filter(([, v]) => v !== null && v !== undefined && v !== "").map(([k, v]) => h("div", h("dt", k), h("dd", v))));
const list = (o, skip = []) => Object.entries(o).filter(([k]) => !skip.includes(k)).map(([k, v]) => [label(k), show(k, v)]);

/** What the server ran on, folded out below the numbers at the top. */
export function details(app) {
  const { p } = app;
  const flags = Array.isArray(p.host.flags) ? p.host.flags : [];
  const c = p.summary.cpu;
  const s = p.sampling;
  const count = (v) => (v === null ? null : num(v));
  const share = (v) => (v === null ? null : pct(v, 1));
  const kinds = (field) => {
    const sum = new Map();
    for (const r of p.regions) for (const x of r[field]) sum.set(x.type, (sum.get(x.type) ?? 0) + x.count);
    return [...sum].map(([type, n]) => ({ type, n })).sort((a, b) => b.n - a.n);
  };
  const most = (field) => (type) => p.regions.filter((r) => r.dimension !== "global").map((r) => ({ r, n: r[field].find((x) => x.type === type)?.count ?? 0 })).sort((a, b) => b.n - a.n)[0];
  const counted = (title, field) => {
    const rows = kinds(field);
    const where = most(field);
    return h("div", h("h3", title), rows.length ? table({ label: title, rows, sort: "n", limit: 12, columns: [{ key: "type", label: "Kind", value: (r) => r.type, cell: (r) => typeName(r.type) }, { key: "n", label: "Loaded", num: true, value: (r) => r.n, cell: (r) => num(r.n) },
      { key: "where", label: "Most in", num: true, cell: (r) => { const m = where(r.type); return m?.n ? [h("a", { href: `#/regions/${encodeURIComponent(m.r.id)}` }, `region ${m.r.id}`), ` ${num(m.n)}`] : null; } }] }) : h("p.muted", "None were counted."));
  };
  const TABS = [
    ["server", "Server", Object.keys(p.server).length || Object.keys(p.host).length, () => h("div.columns.two", h("div", h("h3", "Server"), props(list(p.server))), h("div", h("h3", "Machine"), props([...list(p.host, ["flags"]), ["Process CPU", share(c.process)], ["Whole machine CPU", share(c.system)], ["Taken by other machines", share(c.steal)], ["Held back by the CPU limit", share(c.throttled)]])))],
    ["plugins", `Plugins ${num(p.plugins.length)}`, p.plugins.length, () => h("ul.plugin-list", p.plugins.slice().sort((a, b) => a.name.localeCompare(b.name, "en")).map((x) => h("li", x.name, h("span.muted", ` ${x.version}`))))],
    ["config", "Changed options", true, () => (p.changed.length ? h("dl.props.wide", p.changed.map((x) => h("div", h("dt.mono", x.path), h("dd.mono", x.value || h("span.none", "empty"))))) : h("p.muted", "Everything is at its default."))],
    ["flags", "Java flags", true, () => (flags.length ? h("ul.flags.mono", flags.map((f) => h("li", f))) : h("p.muted", "Started without flags, or they were not recorded."))],
    ["world", "World", p.regions.some((r) => r.entityTypes.length || r.blockEntityTypes.length), () => h("div.columns.two", counted("Entities", "entityTypes"), counted("Block entities", "blockEntityTypes"))],
    ["sampling", "How it was measured", !!s.cpu.sampler, () => props([
      ["Sampler", { "cpu-time": "CPU time of every thread", execution: "Running threads, a few at a time. It sees native code and tight loops less often than they run.", none: "None" }[s.cpu.sampler] ?? s.cpu.sampler], ["Period", s.cpu.periodMs === null ? null : `${num(s.cpu.periodMs)} ms`], ["Samples", count(s.cpu.samples)], ["Between ticks", count(s.cpu.betweenTicks)], ["Not matched to a tick", count(s.cpu.unmatched)], ["Lost", count(s.cpu.dropped)], ["Too deep, cut off", count(s.cpu.truncated)],
      ["Allocation samples", count(s.alloc.samples)], ["Lock waits", count(s.locks.samples)], ["Ticks not logged", count(s.ticksLost)], ["Cost of the profiler", s.ownCpu === null ? null : `${pct(s.ownCpu, 1)} of a core`]])],
  ].filter(([, , there]) => there);
  if (!Object.keys(p.server).length && !Object.keys(p.host).length && !p.plugins.length) return h("div.details", { id: "details" }, h("p.muted", "This profile doesn't say what it ran on."));
  const stage = h("div.details-stage");
  const bar = h("div.details-tabs", { role: "tablist", "aria-label": "Details" });
  const show = (key, focus) => {
    const now = TABS.find(([k]) => k === key) ?? TABS[0];
    app.detailsTab = now[0];
    bar.replaceChildren(...TABS.map(([k, name], i) => h("button", { type: "button", role: "tab", "aria-selected": String(k === now[0]), tabindex: k === now[0] ? 0 : -1, onclick: () => show(k, true), onkeydown: (e) => {
      const to = { ArrowRight: i + 1, ArrowLeft: i - 1 }[e.key];
      if (to === undefined) return;
      e.preventDefault();
      show(TABS[(to + TABS.length) % TABS.length][0], true);
    } }, name)));
    stage.replaceChildren(h("div", { role: "tabpanel" }, now[3]()));
    if (focus) bar.querySelector("[aria-selected=true]").focus();
  };
  show(app.detailsTab);
  return h("div.details", { id: "details" }, bar, stage);
}
