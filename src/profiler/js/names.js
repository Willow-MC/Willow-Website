// How methods, dimensions and phases are written on the page.
import { h } from "./dom.js";

/** The class and method in normal ink, the package quieter behind it. */
export function methodName(label) {
  return h("span.method", { title: label.full }, h("span", label.short), label.pkg ? h("span.pkg", ` ${label.pkg}`) : null);
}

const PHASES = { blockTicks: "block and fluid ticks", blockEntities: "block entities", blockEvents: "block events", schedulers: "plugin tasks", chunks: "chunks and spawning", connections: "player connections" };
export const phase = (name) => PHASES[name] ?? name.replace(/([a-z])([A-Z])/g, "$1 $2").toLowerCase();
export const typeName = (t) => t.replace(/^minecraft:/, "").replaceAll("_", " ");

/** Phases keep their colour on every page. */
const ORDER = ["entities", "chunks", "blockEntities", "packets", "blockTicks", "connections"];
export const phaseColour = (name) => (ORDER.includes(name) ? `var(--s${ORDER.indexOf(name) + 1})` : "var(--s0)");
/** Known phases in a fixed order, the rest added up at the end. */
export function phaseParts(phases) {
  const parts = ORDER.map((n) => phases.find((p) => p.name === n)).filter(Boolean).map((p) => ({ name: phase(p.name), value: p.value, colour: phaseColour(p.name) }));
  const rest = phases.filter((p) => !ORDER.includes(p.name)).reduce((a, p) => a + p.value, 0);
  if (rest > 0) parts.push({ name: "everything else", value: rest, colour: "var(--s0)" });
  return parts;
}
