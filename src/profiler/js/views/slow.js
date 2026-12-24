import { empty, h } from "../dom.js";
import { split } from "../charts.js";
import { table } from "../table.js";
import { explorer } from "../explorer.js";
import { phaseParts } from "../names.js";
import { clock, mb, ms, num } from "../core/format.js";
import { slowIn } from "../core/range.js";
import { dimension } from "../core/tree.js";
import { fact } from "./findings.js";

const none = (text = "–") => h("span.none", text);
const where = (p, id) => {
  const r = p.regions.find((x) => x.id === id);
  return r ? h("a", { href: `#/regions/${encodeURIComponent(id)}` }, r.dimension === "global" ? "Global tick" : `Region ${id}`) : id === null ? none() : `Region ${id}`;
};
const n = (key, label, get, show = ms) => ({ key, label, num: true, value: get, cell: (r) => (get(r) === null ? none() : show(get(r))) });

export function slowTable(p, rows, oneRegion) {
  return table({
    label: "Slow ticks", rows, sort: "ms",
    columns: [
      { key: "at", label: "At", num: true, value: (r) => r.at, cell: (r) => h("a.strong", { href: `#/slow/${r.n}` }, r.at === null ? `Tick ${r.n}` : clock(r.at - p.from)) },
      n("ms", "Took", (r) => r.ms), n("gc", "Of that GC", (r) => r.gcMs, (v) => (v ? h("span", { class: v > 20 ? "bad" : null }, ms(v)) : none("none"))), n("late", "Started late by", (r) => r.lateMs),
      ...(oneRegion ? [] : [{ key: "region", label: "Region", value: (r) => r.region, cell: (r) => where(p, r.region) }]),
      { key: "reason", label: "Why", cls: "wrap", cell: (r) => r.reason || none("No reason found") },
    ],
  });
}

export function slowTicks(app) {
  const { p, range } = app;
  const list = slowIn(p, range);
  if (!p.slowTicks.length) return empty("No slow ticks", "Every tick in this recording was fast enough that none was kept.");
  return h("div", h("header.lead", h("h1", "Slow ticks"), h("p.lede", `The ${p.slowTicks.length === 1 ? "slowest tick" : `${p.slowTicks.length} slowest ticks`} of the recording, each with what the server was doing at that moment.${range ? ` ${list.length} of them ${list.length === 1 ? "falls" : "fall"} in the selected time.` : ""}`)),
    list.length ? slowTable(p, list) : empty("None in the selected time", "Clear the selection to see all of them."));
}

export function slowTick(app, id) {
  const { p } = app;
  const i = p.slowTicks.findIndex((x) => String(x.n) === id);
  const t = p.slowTicks[i];
  if (!t) return empty("That tick is not in this profile", "Only the slowest ticks of a recording are kept.", h("p", h("a", { href: "#/slow" }, "All slow ticks")));
  const r = p.regions.find((x) => x.id === t.region);
  const gc = t.gcMs ?? 0;
  const parts = phaseParts(t.phases);
  // Phases are measured with the clock, so a pause can already be inside them. It is only shown apart when it fits.
  if (gc && t.phases.reduce((a, x) => a + x.value, 0) + gc <= t.ms * 1.02) parts.push({ name: "stopped by GC", value: gc, colour: "var(--bad)" });
  const waiting = t.cpuMs !== null ? Math.max(0, t.ms - gc - t.cpuMs) : null;
  const at = t.at === null ? null : t.at - p.from;
  const pauses = t.at === null ? [] : p.memory.pauses.filter((x) => x.at < t.at + t.ms && x.at + x.ms > t.at);
  return h("div",
    h("nav.crumbs", { "aria-label": "Breadcrumb" }, h("a", { href: "#/slow" }, "Slow ticks"), i > 0 ? h("a", { href: `#/slow/${p.slowTicks[i - 1].n}`, rel: "prev" }, "Slower one") : null, i < p.slowTicks.length - 1 ? h("a", { href: `#/slow/${p.slowTicks[i + 1].n}`, rel: "next" }, "Next slowest") : null),
    h("header.lead", h("h1", `${ms(t.ms)} tick`, h("span.h1-note", at === null ? "in " : `at ${clock(at)} in `, where(p, t.region), r && r.dimension !== "global" ? `, ${dimension(r.dimension)}` : "")), t.reason ? h("p.lede", t.reason) : null,
      h("dl.facts", fact("Took", ms(t.ms), r?.mspt.avg ? `${num(t.ms / r.mspt.avg, 1)} times its average` : null), t.cpuMs !== null ? fact("Running on a CPU", ms(t.cpuMs)) : null, waiting !== null ? fact("Waiting", ms(waiting), "not running, not stopped by GC", waiting > t.ms * 0.4) : null, fact("Stopped by GC", gc ? ms(gc) : "not at all", null, gc > 20), fact("Started late by", ms(t.lateMs), "before it could run", t.lateMs > 50), fact("Allocated", mb(t.allocMb)))),
    parts.length ? h("section", h("h2", "What filled it"), split(parts, { format: ms, height: 28 })) : null,
    pauses.length ? h("section", h("h2", "Pauses during this tick"), h("ul.plain", pauses.map((x) => h("li", h("b", ms(x.ms)), ` ${[x.kind || "pause", x.cause].filter(Boolean).join(", ")}`)))) : null,
    h("section", h("h2", "What the thread was doing"), explorer(p, t.stacks)));
}
