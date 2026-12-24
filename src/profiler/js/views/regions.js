import { empty, h, lazy } from "../dom.js";
import { bars, load, skyline, split, timeline } from "../charts.js";
import { meter, table } from "../table.js";
import { explorer } from "../explorer.js";
import { phase, phaseColour, phaseParts, typeName } from "../names.js";
import { ms, num, pct } from "../core/format.js";
import { regionOver, regionState, slowIn } from "../core/range.js";
import { dimension } from "../core/tree.js";
import { fact, findingList } from "./findings.js";
import { slowTable } from "./slow.js";

export const place = (r) => (r.center ? `${num(r.center[0])}, ${num(r.center[1])}` : null);
const STATE = { over: "Can't keep up", peaks: "Slow moments", fine: "Fine", unknown: "" };
const href = (r) => `#/regions/${encodeURIComponent(r.id)}`;
const none = () => h("span.none", "–");

export function regions(app) {
  const { p, range } = app;
  if (!p.regions.length) return empty("No regions in this profile", "Regions are recorded while the server ticks. A memory profile doesn't have them.");
  const places = p.regions.some((r) => r.center);
  const n = (key, label, get, show, extra = {}) => ({ key, label, num: true, value: get, cell: (r) => (get(r) === null ? none() : show(get(r), r)), ...extra });
  const now = new Map(p.regions.map((r) => [r, range ? regionOver(p, r, range) : r.mspt]));
  const level = (v, bad, warn, text) => h("span", { class: v > bad ? "bad" : v > warn ? "warn" : null }, text);
  return h("div",
    h("header.lead", h("h1", "Regions"), h("p.lede", `${num(p.regions.filter((r) => r.dimension !== "global").length)} regions ticked in this recording. They run side by side, so players feel the average tick of the region they are in and not the server's.`)),
    skyline(p.regions, { height: 170, href }),
    table({
      label: "Regions", rows: p.regions, sort: "share", limit: 200,
      columns: [
        { key: "id", label: "Region", value: (r) => r.id, cell: (r) => h("a.strong", { href: href(r) }, r.dimension === "global" ? "Global tick" : `Region ${r.id}`) },
        { key: "dimension", label: "Dimension", value: (r) => r.dimension, cell: (r) => (r.dimension === "global" ? h("span.none", "whole server") : dimension(r.dimension)) },
        ...(places ? [{ key: "place", label: "Centre (x, z)", num: true, cls: "wide-only", cell: (r) => place(r) ?? none() }] : []),
        n("share", "Tick time", (r) => r.share, (v, r) => meter(v, pct(v, 1), load(r.mspt.avg)), { title: "Share of the time all regions spent ticking" }),
        n("avg", range ? "Average, selected" : "Average", (r) => now.get(r).avg, (v) => level(v, 50, 35, ms(v))),
        ...(range ? [] : [n("p95", "95%", (r) => r.mspt.p95, (v) => level(v, Infinity, 50, ms(v)), { title: "95 of 100 ticks were faster than this" })]),
        n("max", "Slowest", (r) => now.get(r).max, (v) => ms(v)),
        n("late", "Late", (r) => r.lateMs.avg, (v) => ms(v), { title: "How long its ticks waited for a free thread, on average" }),
        n("tps", "TPS", (r) => r.tps, (v) => level(-v, -18, -19.5, num(v, 1))),
        n("players", "Players", (r) => r.players, (v) => num(v)), n("entities", "Entities", (r) => r.entities, (v) => num(v)), n("blocks", "Block entities", (r) => r.blockEntities, (v) => num(v)), n("chunks", "Chunks", (r) => r.chunks, (v) => num(v)),
      ],
    }));
}

export function region(app, id) {
  const { p, range } = app;
  const r = p.regions.find((x) => x.id === id);
  if (!r) return empty(`Region ${id} is not in this profile`, "It may have merged into another region before the recording started.", h("p", h("a", { href: "#/regions" }, "All regions")));
  const global = r.dimension === "global";
  const lineage = r.parents.length ? h("p.lede", "Merged with or split from region ", r.parents.map((x, i) => [i ? ", " : "", p.regions.some((y) => y.id === x) ? h("a", { href: `#/regions/${encodeURIComponent(x)}` }, x) : x]), ".") : null;
  const findings = p.findings.filter((f) => f.region === r.id);
  const slow = slowIn(p, range).filter((x) => x.region === r.id);
  const parts = phaseParts(r.phases);
  const cpu = Object.keys(r.phaseCpu).length > 0;
  const waits = r.phases.filter((x) => r.phaseCpu[x.name] !== undefined && x.value > 1 && r.phaseCpu[x.name] < x.value * 0.6).map((x) => phase(x.name));
  const counts = (list, otherwise) => (list.length ? bars(list.slice(0, 10).map((x) => ({ name: typeName(x.type), title: x.type, value: x.count, text: num(x.count) }))) : h("p.muted", otherwise));
  const length = Math.max(r.timeline.mspt.length * r.timeline.stepMs, p.to - p.from) || 1000;
  const peers = p.regions.filter((x) => x.dimension !== "global");
  const at = peers.indexOf(r);
  return h("div",
    h("nav.crumbs", { "aria-label": "Breadcrumb" }, h("a", { href: "#/regions" }, "Regions"), at > 0 ? h("a", { href: href(peers[at - 1]), rel: "prev" }, "Previous") : null, at >= 0 && at < peers.length - 1 ? h("a", { href: href(peers[at + 1]), rel: "next" }, "Next") : null),
    h("header.lead", h("h1", global ? "Global tick" : `Region ${r.id}`, h("span.h1-note", global ? "work that belongs to no region" : `${dimension(r.dimension)}${place(r) ? ` around ${place(r)}` : ""}`), STATE[regionState(r)] ? h("span", { class: `state ${regionState(r)}` }, STATE[regionState(r)]) : null), lineage,
      h("dl.facts", fact("Average tick", ms(r.mspt.avg), r.mspt.p95 !== null ? `95% under ${ms(r.mspt.p95)}` : null, r.mspt.avg > 50), fact("Slowest tick", ms(r.mspt.max)), fact("TPS", num(r.tps, 1), `${num(r.ticks)} ticks`, r.tps !== null && r.tps < 18), fact("Share of tick time", pct(r.share, 1)),
        fact("Started late by", ms(r.lateMs.avg), r.lateMs.max !== null ? `at most ${ms(r.lateMs.max)}` : null), fact("Players", num(r.players)), fact("Chunks", num(r.chunks)), r.allocMbS !== null ? fact("Allocates", `${num(r.allocMbS)} MB/s`) : null)),
    findings.length ? h("section", h("h2", "Findings about this region"), findingList(p, findings, r.id)) : null,
    parts.length ? h("section", h("h2", "An average tick"), split(parts, { format: ms }),
      h("div.columns.three",
        h("div", h("h3", "Phases"), bars(r.phases.filter((x) => x.value > 0).map((x) => ({ name: phase(x.name), value: x.value, inner: r.phaseCpu[x.name], text: ms(x.value), colour: phaseColour(x.name) }))),
          cpu ? h("p.caption", waits.length ? `The thin line is CPU time. It is much shorter for ${waits.join(" and ")}: the thread was waiting there, not working.` : "The thin line is CPU time. It nearly fills the bars, so the thread was working and not waiting.") : null),
        h("div", h("h3", `Entities, ${num(r.entities)}`), counts(r.entityTypes, "No entities were counted.")),
        h("div", h("h3", `Block entities, ${num(r.blockEntities)}`), counts(r.blockEntityTypes, "No block entities were counted.")))) : null,
    r.timeline.mspt.some((v) => v !== null) ? h("section", h("h2", "Tick time"), timeline({ panels: [{ title: "Average tick per second, ms", format: ms, height: 110, limit: { value: 50, name: "50 ms budget" }, series: [{ name: `Region ${r.id}`, values: r.timeline.mspt, colour: "var(--s1)" }] }, p.timeline.gcMs.some((v) => v > 0) && { title: "GC pauses, ms", format: ms, height: 36, series: [{ name: "GC pause", values: p.timeline.gcMs, colour: "var(--s5)", bars: true }] }].filter(Boolean), stepMs: r.timeline.stepMs, length, range, onRange: app.setRange })) : null,
    h("section", h("div.section-head", h("h2", "Where its time goes"), range ? h("p.muted", "Covers the whole recording, not only the selected time") : null), explorer(p, `cpu:region:${r.id}`)),
    p.trees.has(`alloc:region:${r.id}`) ? h("section", h("h2", "What it allocates"), lazy(() => explorer(p, `alloc:region:${r.id}`, { view: "flat" }))) : null,
    slow.length ? h("section", h("h2", "Its slowest ticks"), slowTable(p, slow, true)) : null);
}
