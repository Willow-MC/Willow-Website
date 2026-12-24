import { empty, h } from "../dom.js";
import { table } from "../table.js";
import { methodName } from "../names.js";
import { amount, bytes, duration, mb, ms, num, pct, signed, utc } from "../core/format.js";
import { diffFindings, diffFootprint, diffMethods, diffRegions, diffSetup, diffSummary } from "../core/diff.js";
import { dimension, treeLabel } from "../core/tree.js";
import { severity } from "./findings.js";

const FORMAT = { ms, share: (v) => pct(v, 0), mb, bytes, count: (v) => num(v), count1: (v) => num(v, 1) };
const none = () => h("span.none", "–");
/** Colour only what is clearly better or worse; small wobbles stay grey. */
const verdict = (change, better, limit = 0.05) => (!better || change === null || Math.abs(change) < limit ? null : Math.sign(change) === better ? "better" : "worse");
const change = (v, better, format = (x) => pct(x, 0)) => (v === null ? none() : h("span", { class: verdict(v, better) }, signed(v, format)));
const pair = (key, label, get, format) => [0, 1].map((side) => ({ key: `${key}${side}`, label: label ? `${label} ${side ? "after" : "before"}` : side ? "After" : "Before", num: true, value: (r) => get(r, side), cell: (r) => (get(r, side) === null || get(r, side) === undefined ? none() : format(get(r, side))) }));

export function compare(app, params) {
  const { p: a, other: b } = app;
  if (!b) {
    return empty("Compare with another profile", "Pick a second recording of the same server, for example from after an update or a changed option. The open one counts as before.", h("p", h("button.button", { type: "button", onclick: () => app.pickOther() }, "Choose the second profile")));
  }
  const tree = params.get("t") ?? "cpu:all";
  const methods = diffMethods(a, b, tree);
  const findings = diffFindings(a, b);
  const foot = diffFootprint(a, b);
  const setup = diffSetup(a, b);
  const when = (p) => h("dd", `${p.server.version ? `Willow ${p.server.version}` : p.id}`, h("span.note", `${utc(p.from)}, ${duration(p.to - p.from)}`));
  const shared = [...a.trees.keys()].filter((x) => b.trees.has(x) && !x.startsWith("slow:") && !x.startsWith("cpu:region:") && !x.startsWith("alloc:region:"));
  const title = (x) => (x.startsWith("alloc:") ? "Allocation" : x.startsWith("lock:") ? "Waiting for locks" : `CPU, ${treeLabel(a, x).toLowerCase()}`);
  const list = (items, text) => (items.length ? h("div", h("h3", text), h("ul.short-findings", items.map((f) => h("li", severity(f.severity), f.title)))) : null);
  const rate = (v) => `${amount(v, methods.unit)}/s`;
  const real = methods?.rows.filter((r) => r.real !== false) ?? [];
  return h("div",
    h("header.lead", h("h1", "Before and after"), h("dl.versus", h("div", h("dt", "Before"), when(a)), h("div", h("dt", "After"), when(b)), h("div.versus-tools", h("button.text", { type: "button", onclick: () => app.swap() }, "Swap"), h("button.text", { type: "button", onclick: () => app.pickOther() }, "Choose another"), h("button.text", { type: "button", onclick: () => app.clearOther() }, "Stop comparing")))),
    h("div.columns.two",
      h("section", h("h2", "Summary"), table({ label: "Summary", rows: diffSummary(a, b), columns: [{ key: "label", label: "", cell: (r) => r.label }, { key: "a", label: "Before", num: true, cell: (r) => (r.a === null ? none() : FORMAT[r.unit](r.a)) }, { key: "b", label: "After", num: true, cell: (r) => (r.b === null ? none() : h("b", FORMAT[r.unit](r.b))) }, { key: "c", label: "Change", num: true, cell: (r) => change(r.change, r.better) }] })),
      h("section", h("h2", "Findings"), findings.gone.length + findings.fresh.length + findings.still.length ? [list(findings.gone, "Gone"), list(findings.fresh, "New"), list(findings.still, "Still there")] : h("p.muted", "Neither profile has one."),
        setup.length ? [h("h2", "What else changed"), h("p.muted", "These can explain a difference too."), h("dl.props", setup.slice(0, 40).map((x) => h("div", h("dt", x.key), h("dd", x.a, " → ", x.b))))] : null)),
    h("section", h("div.section-head", h("h2", "Methods"), h("label.pick", h("span", "Compare"), h("select", { onchange: (e) => app.setParams({ t: e.target.value }) }, shared.map((x) => h("option", { value: x, selected: x === tree }, title(x)))))),
      methods ? [h("p.muted", `${methods.unit === "bytes" ? "What each method allocated itself" : "CPU time each method used itself"}, per second of recording. ${methods.samples[0] ? `Based on ${num(methods.samples[0])} and ${num(methods.samples[1])} samples; ` : ""}${num(methods.rows.length - real.length)} methods changed less than chance would do and are left out.`),
        real.length ? table({ label: "Methods", rows: real, sort: "change", limit: 40, columns: [
          { key: "change", label: "Change", num: true, value: (r) => Math.abs(r.change), cell: (r) => h("span", { class: r.change > 0 ? "worse" : "better" }, signed(r.change, rate)) }, ...pair("rate", "", (r, i) => r.rate[i], rate), ...pair("self", "Share", (r, i) => r.self[i], (v) => pct(v)).map((c) => ({ ...c, cls: "soft wide-only" })),
          { key: "noise", label: "Chance alone", num: true, cls: "soft wide-only", title: "A change up to this size can be luck", value: (r) => r.noise, cell: (r) => (r.noise === null ? none() : `± ${rate(r.noise)}`) }, { key: "name", label: "Method", value: (r) => r.label.short, cell: (r) => methodName(r.label) }] }) : h("p", "No method changed by more than chance.")] : h("p.muted", "One of the profiles has no samples here.")),
    h("section", h("h2", "Regions"), h("p.muted", "Matched by dimension and centre. A region without a partner merged, split or unloaded in between."), table({ label: "Regions", rows: diffRegions(a, b), limit: 30, columns: [
      { key: "id", label: "Region", value: (r) => (r.b ?? r.a).id, cell: (r) => { const x = r.b ?? r.a; return x.dimension === "global" ? "Global tick" : r.a && r.b && r.a.id !== r.b.id ? `${r.a.id} → ${r.b.id}` : `Region ${x.id}`; } }, { key: "dim", label: "Dimension", value: (r) => (r.b ?? r.a).dimension, cell: (r) => dimension((r.b ?? r.a).dimension) },
      ...pair("avg", "Average", (r, i) => (i ? r.b : r.a)?.mspt.avg ?? null, ms), { key: "c", label: "Change", num: true, value: (r) => (r.a?.mspt.avg && r.b ? r.b.mspt.avg / r.a.mspt.avg - 1 : null), cell: (r) => change(r.a?.mspt.avg && r.b?.mspt.avg ? r.b.mspt.avg / r.a.mspt.avg - 1 : null, -1) }, ...pair("pl", "Players", (r, i) => (i ? r.b : r.a)?.players ?? null, num), ...pair("en", "Entities", (r, i) => (i ? r.b : r.a)?.entities ?? null, num)] })),
    foot.length ? h("section", h("h2", "What a loaded chunk costs"), table({ label: "Footprint", rows: foot, columns: [{ key: "part", label: "Part", cell: (r) => r.part }, { key: "a", label: "Before", num: true, cell: (r) => bytes(r.a) }, { key: "b", label: "After", num: true, cell: (r) => bytes(r.b) }, { key: "c", label: "Change", num: true, cell: (r) => h("span", { class: verdict(r.a ? r.change / r.a : null, -1) }, signed(r.change, bytes)) }] })) : null);
}
