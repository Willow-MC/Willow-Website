// The charts over time: small ones above the call tree, larger ones on the memory page.
import { h } from "../dom.js";
import { timeline } from "../charts.js";
import { mb, ms, num, pct } from "../core/format.js";

const has = (v) => v.some((x) => x !== null);
const line = (name, values, colour, more) => ({ name, values, colour, ...more });

/** Everything the profile has a value for each second of. */
export function panelsOf(p) {
  const t = p.timeline;
  return [
    (has(t.mspt) || has(t.msptMax)) && { key: "tick", name: "Tick time", colour: "var(--s3)", title: "Tick time, ms", format: ms, limit: { value: 50, name: "50 ms budget" }, series: [has(t.msptMax) && line("Slowest region", t.msptMax, "var(--s3)", { thin: true }), has(t.mspt) && line("Average", t.mspt, "var(--s1)")].filter(Boolean) },
    t.gcMs.some((v) => v > 0) && { key: "gc", name: "GC pauses", colour: "var(--s5)", title: "GC pauses, ms", format: ms, series: [line("GC pause", t.gcMs, "var(--s5)", { bars: true })] },
    has(t.cpu) && { key: "cpu", name: "CPU", colour: "var(--s4)", title: "Process CPU, %", format: (v) => pct(v, 0), unit: 0.01, series: [line("Process CPU", t.cpu, "var(--s4)")] },
    has(t.heapMb) && { key: "heap", name: "Heap", colour: "var(--s6)", title: "Heap, GB", format: mb, unit: 1024, series: [line("Heap", t.heapMb, "var(--s6)")] },
    has(t.players) && { key: "players", name: "Players", colour: "var(--s2)", title: "Players", format: (v) => num(v), series: [line("Players", t.players, "var(--s2)")] },
    has(t.allocMbS) && { key: "alloc", name: "Allocation", colour: "var(--s0)", title: "Allocation, MB per second", format: (v) => `${num(v)} MB/s`, series: [line("Allocation", t.allocMbS, "var(--s0)")] },
  ].filter(Boolean);
}
export const lengthOf = (p) => Math.max(Math.max(...[p.timeline.mspt, p.timeline.msptMax, p.timeline.players, p.timeline.heapMb, p.timeline.cpu, p.timeline.gcMs].map((v) => v.length)) * p.timeline.stepMs, p.to - p.from) || 1000;

const chosen = new Set(["tick"]);
/** The chart above the call tree, with a button for each thing it can show. */
export function graph(app) {
  const { p } = app;
  const panels = panelsOf(p);
  if (!panels.length) return null;
  const stage = h("div.graph-stage");
  const chips = h("div.chips", { role: "group", "aria-label": "Show in the chart" });
  const draw = () => {
    let on = panels.filter((x) => chosen.has(x.key));
    if (!on.length) on = [panels[0]];
    const height = on.length === 1 ? 128 : on.length === 2 ? 58 : 44;
    chips.replaceChildren(...panels.map((x) => h("button", { type: "button", "aria-pressed": String(on.includes(x)), onclick: () => {
      chosen.has(x.key) ? chosen.delete(x.key) : chosen.add(x.key);
      draw();
      chips.querySelectorAll("button")[panels.indexOf(x)].focus();
    } }, h("i.swatch", { style: { background: x.colour } }), x.name)));
    stage.replaceChildren(timeline({ panels: on.map((x) => ({ ...x, height })), stepMs: p.timeline.stepMs, length: lengthOf(p), range: app.range, onRange: app.setRange }));
  };
  draw();
  return h("div.graph", stage, chips);
}

export function memoryTimeline(app) {
  const { p, range } = app;
  const heights = { heap: 90, alloc: 48, gc: 44 };
  const panels = panelsOf(p).filter((x) => heights[x.key]).sort((a, b) => Object.keys(heights).indexOf(a.key) - Object.keys(heights).indexOf(b.key)).map((x) => ({ ...x, height: heights[x.key] }));
  if (!panels.length) return null;
  return h("section", h("div.section-head", h("h2", "Heap over time"), h("p.muted.pointer-only", range ? null : "Drag over it to look at a part")), timeline({ panels, stepMs: p.timeline.stepMs, length: lengthOf(p), range, onRange: app.setRange }));
}
