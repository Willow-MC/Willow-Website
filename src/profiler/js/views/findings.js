// What the server found out about its own lag, in words, and the way from there to the numbers.
import { h, s } from "../dom.js";
import { getTree, search } from "../core/tree.js";

const SEVERITY = { critical: ["Critical", "M8 1.5 15 14.5H1Z"], warning: ["Warning", "M8 1.5 14.5 8 8 14.5 1.5 8Z"], info: ["Worth knowing", "M8 2.500a5.500 5.500 0 1 0 0 11 5.500 5.500 0 0 0 0-11Z"], good: ["Good", "M2 8.500 6 12.500 14 4"] };
export function severity(level) {
  const [name, d] = SEVERITY[level];
  return h(`span.severity.${level}`, s("svg", { viewBox: "0 0 16 16", "aria-hidden": "true" }, s("path", { d })), name);
}

const cpuLink = (o) => `#/profile?${new URLSearchParams(o)}`;

/** Links from a finding to where its numbers come from. */
function proof(p, f, here) {
  const out = [];
  const region = f.region !== null && p.regions.find((r) => r.id === f.region);
  if (region && region.id !== here) out.push(h("a", { href: `#/regions/${encodeURIComponent(region.id)}` }, `Open region ${region.id}`));
  const chunks = /chunk/i.test(f.id) && p.trees.has("cpu:group:chunk workers");
  const tree = region && getTree(p, `cpu:region:${region.id}`) ? `cpu:region:${region.id}` : chunks ? "cpu:group:chunk workers" : "cpu:all";
  const t = getTree(p, tree);
  // Method names are written as Class.method somewhere in the evidence or the text.
  const names = [...f.evidence.map((e) => e.value), f.detail].flatMap((x) => x.match(/[A-Z][\w$]*\.[\w$<>]+/g) ?? []);
  const method = t && names.find((x) => search(t, x).count);
  const plugin = t && p.plugins.find((x) => x.name.length > 2 && (f.title.includes(x.name) || f.evidence.some((e) => e.value.includes(x.name))));
  if (method) out.push(h("a", { href: cpuLink({ t: tree, q: method }) }, `Show ${method}`));
  else if (plugin) out.push(h("a", { href: cpuLink({ t: tree, v: "plugins", q: plugin.name }) }, `Show ${plugin.name} in the call tree`));
  if (/gc|collect|pause/i.test(f.id)) {
    const hit = p.slowTicks.find((x) => x.gcMs > 5);
    out.push(h("a", { href: "#/memory" }, "Show the pauses"));
    if (hit) out.push(h("a", { href: `#/slow/${hit.n}` }, "Open a tick that was hit"));
  } else if (region && f.severity !== "good" && !method) {
    const near = p.slowTicks.find((x) => x.region === region.id);
    if (near) out.push(h("a", { href: `#/slow/${near.n}` }, "Open its slowest tick"));
  }
  if (/heap|memory|swap|footprint/i.test(f.id)) out.push(h("a", { href: "#/memory" }, "Show memory"));
  if (/flag|cpu|steal|throttl|thread|network|config|vector/i.test(f.id)) out.push(h("a", { href: "#/system" }, "Show the setup"));
  if (chunks) out.push(h("a", { href: cpuLink({ t: tree }) }, "Show what the chunk threads do"));
  return out;
}

function body(p, f, here) {
  const links = proof(p, f, here);
  return [f.detail ? h("p", f.detail) : null,
    f.evidence.length ? h("dl.evidence", f.evidence.map((e) => h("div", h("dt", e.label), h("dd", e.value)))) : null,
    f.fix && f.severity !== "good" ? h("p.fix", h("b", "What to do: "), f.fix, f.option ? [" ", h("code", f.option)] : null) : f.option ? h("p.fix", h("b", "Setting: "), h("code", f.option)) : null,
    links.length ? h("p.proof", links) : null];
}

/** Everything about each finding, one below the other. */
export const findingList = (p, list, here) => h("ol.findings", list.map((f) => h("li.finding", severity(f.severity), h("div.finding-body", h("h3", f.title), body(p, f, here)))));

/** One line for the problem and one for what helps. A click opens the rest. */
export const findingLines = (p, list) => h("ol.finding-lines", list.map((f) => h("li", h("details", h("summary", severity(f.severity), h("span.finding-title", f.title), f.severity === "good" ? (f.detail ? h("span.finding-hint", f.detail) : null) : f.fix || f.detail ? h("span.finding-hint", f.fix || f.detail) : null), h("div.finding-body", body(p, f))))));

export const fact = (label, value, note, bad) => h("div", { class: `fact${bad ? " bad" : ""}` }, h("dt", label), h("dd", value), note ? h("dd.note", note) : null);

