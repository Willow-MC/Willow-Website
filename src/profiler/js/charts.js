// Charts with real axes, drawn as SVG. All of them take plain numbers and hand back an element that redraws with its width.
import { h, hideTip, onWidth, s, showTip, tipRows } from "./dom.js";
import { clock, ms, num, pct } from "./core/format.js";
import { dimension } from "./core/tree.js";

export function niceTicks(max, count = 4) {
  if (!(max > 0)) return [0, 1];
  const rough = max / count;
  const p = 10 ** Math.floor(Math.log10(rough));
  const step = [1, 2, 2.5, 5, 10].map((x) => x * p).find((x) => x >= rough);
  const out = [];
  for (let v = 0; v < max + step * 0.999; v += step) out.push(Math.round(v * 1e6) / 1e6);
  return out;
}

export function timeTicks(length, room) {
  const steps = [5, 10, 15, 30, 60, 120, 300, 600, 900, 1800, 3600, 7200, 14400].map((x) => x * 1000);
  const step = steps.find((x) => length / x <= Math.max(2, room / 70)) ?? length;
  const out = [];
  for (let t = 0; t <= length; t += step) out.push(t);
  return out;
}

const LEFT = 52;
const RIGHT = 10;

/** Points per pixel column: the highest value wins, so a one-second spike never disappears. */
function thin(values, columns) {
  if (values.length <= columns) return values.map((v, i) => [i, v]);
  const out = [];
  const size = values.length / columns;
  for (let c = 0; c < columns; c++) {
    let best = null;
    let at = Math.floor(c * size);
    for (let i = Math.floor(c * size); i < Math.floor((c + 1) * size); i++) {
      if (values[i] !== null && (best === null || values[i] > best)) {
        best = values[i];
        at = i;
      }
    }
    out.push([at, best]);
  }
  return out;
}

/**
 * Several charts over one time axis. panels: [{title, format, series: [{name, values, colour, bars, area}], limit: {value, name}, height}]
 * range: [from, to] in ms since the start, or null. onRange is called when someone drags over the charts.
 */
export function timeline({ panels, stepMs, length, range, onRange, marks = [] }) {
  const root = h("div.timeline", { tabindex: onRange ? 0 : null, role: "group", "aria-label": onRange ? "Timeline. Drag over it, or use the arrow keys with Shift, to select a time range." : "Timeline" });
  let cursorLines = [];
  let width = 0;
  let selection;
  const inner = () => width - LEFT - RIGHT;
  const x = (t) => LEFT + (t / length) * inner();
  const at = (px) => Math.max(0, Math.min(length, ((px - LEFT) / inner()) * length));

  function draw(w) {
    width = w;
    cursorLines = [];
    root.replaceChildren();
    const ticks = timeTicks(length, inner());
    panels.forEach((p, n) => {
      const last = n === panels.length - 1;
      const height = p.height ?? 64;
      const top = 6;
      const bottom = last ? 22 : 6;
      const all = p.series.flatMap((x2) => x2.values);
      let max = 0;
      for (const v of all) if (v !== null && v > max) max = v;
      if (p.limit) max = Math.max(max, p.limit.value * 1.1);
      const unit = p.unit ?? 1;
      const yt = niceTicks(max / unit, height > 90 ? 4 : 2).map((v) => v * unit);
      const yMax = yt.at(-1);
      const step = (yt[1] - yt[0]) / unit;
      const decimals = step >= 1 && step % 1 === 0 ? 0 : step >= 0.1 ? 1 : 2;
      const y = (v) => top + (1 - v / yMax) * height;
      const g = s("svg", { width: w, height: height + top + bottom, "aria-hidden": "true" });
      for (const v of yt) {
        g.append(s("line.grid", { x1: LEFT, x2: w - RIGHT, y1: y(v), y2: y(v), class: v === 0 ? "axis" : "grid" }), s("text.tick", { x: LEFT - 7, y: y(v) + 3.5, "text-anchor": "end" }, num(v / unit, decimals)));
      }
      if (last) for (const t of ticks) g.append(s("text.tick", { x: x(t), y: height + top + 16, "text-anchor": t === 0 ? "start" : x(t) > w - 30 ? "end" : "middle" }, clock(t)));
      for (const line of p.series) {
        const points = thin(line.values, Math.max(50, Math.floor(inner())));
        if (line.bars) {
          const bw = Math.max(1.5, Math.min(6, inner() / line.values.length));
          for (const [i, v] of points) if (v) g.append(s("rect", { x: x(i * stepMs), y: y(v), width: bw, height: Math.max(1, y(0) - y(v)), fill: line.colour }));
          continue;
        }
        let d = "";
        let pen = false;
        for (const [i, v] of points) {
          if (v === null) pen = false;
          else {
            d += `${pen ? "L" : "M"}${x((i + 0.5) * stepMs).toFixed(1)} ${y(v).toFixed(1)}`;
            pen = true;
          }
        }
        g.append(s("path", { d, fill: "none", stroke: line.colour, "stroke-width": line.thin ? 1 : 1.75, "stroke-linejoin": "round", "stroke-linecap": "round" }));
      }
      if (p.limit) g.append(s("line.limit", { x1: LEFT, x2: w - RIGHT, y1: y(p.limit.value), y2: y(p.limit.value) }));
      const cursor = s("line.cursor", { y1: top, y2: top + height, visibility: "hidden" });
      cursorLines.push(cursor);
      g.append(cursor);
      root.append(h("div.panel", h("div.panel-head", h("span.panel-title", p.title), p.series.length > 1 || p.limit ? h("span.legend", p.series.length > 1 ? p.series.map((x2) => h("span", h("i.line", { style: { background: x2.colour } }), x2.name)) : null, p.limit ? h("span", h("i.line.dashed"), p.limit.name) : null) : null), g));
    });
    for (const m of marks) if (m.at >= 0 && m.at <= length) root.append(h("i.mark", { style: { left: `${x(m.at)}px` } }));
    selection = h("div.selection");
    root.append(selection);
    paintRange(range);
  }

  function paintRange(r) {
    if (!selection) return;
    selection.hidden = !r;
    if (r) {
      selection.style.left = `${x(r[0])}px`;
      selection.style.width = `${Math.max(1, x(r[1]) - x(r[0]))}px`;
    }
  }

  function point(e) {
    const px = e.clientX - root.getBoundingClientRect().left;
    const t = at(px);
    const i = Math.min(Math.ceil(length / stepMs) - 1, Math.floor(t / stepMs));
    for (const c of cursorLines) {
      c.setAttribute("x1", x((i + 0.5) * stepMs));
      c.setAttribute("x2", x((i + 0.5) * stepMs));
      c.setAttribute("visibility", "visible");
    }
    showTip(e.clientX, e.clientY, h("strong", clock(i * stepMs)), tipRows(panels.flatMap((p) => p.series.map((line) => [line.name, line.values[i] === null || line.values[i] === undefined ? "no data" : p.format(line.values[i]), line.colour]))));
  }

  let start = null;
  root.addEventListener("pointermove", (e) => {
    if (!width) return;
    point(e);
    if (start !== null) {
      const now = at(e.clientX - root.getBoundingClientRect().left);
      paintRange([Math.min(start, now), Math.max(start, now)]);
    }
  });
  root.addEventListener("pointerleave", () => {
    hideTip();
    for (const c of cursorLines) c.setAttribute("visibility", "hidden");
  });
  if (onRange) {
    root.classList.add("can-select");
    root.addEventListener("pointerdown", (e) => {
      if (e.button !== 0 || e.pointerType === "touch") return;
      start = at(e.clientX - root.getBoundingClientRect().left);
      root.setPointerCapture(e.pointerId);
    });
    root.addEventListener("pointerup", (e) => {
      if (start === null) return;
      const end = at(e.clientX - root.getBoundingClientRect().left);
      const from = start;
      start = null;
      if (Math.abs(end - from) < Math.max(stepMs * 2, length / 200)) onRange(null);
      else onRange([Math.min(from, end), Math.max(from, end)]);
    });
    root.addEventListener("keydown", (e) => {
      if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
      e.preventDefault();
      const step = length / 20;
      const move = e.key === "ArrowRight" ? step : -step;
      const [a, b] = range ?? [0, step * 2];
      onRange(!range ? [a, b] : e.shiftKey ? [a, Math.min(length, Math.max(a + step, b + move))] : [Math.max(0, Math.min(length - (b - a), a + move)), Math.max(b - a, Math.min(length, b + move))], true);
    });
  }
  onWidth(root, draw);
  return root;
}

export function load(msValue) {
  return msValue > 50 ? "var(--bad)" : msValue > 35 ? "var(--warn)" : "var(--ok)";
}

/**
 * Every region as a block: as wide as its part of all tick time, as high as its average tick. What sticks out over the
 * 50 ms line runs too slowly, and the area shows where the threads' time goes.
 */
export function skyline(regions, { height = 220, href, current } = {}) {
  const root = h("div.skyline");
  const list = regions.filter((r) => r.share > 0 && r.mspt.avg !== null);
  if (!list.length) return h("p.muted", "The profile has no tick times per region.");
  const total = list.reduce((a, r) => a + r.share, 0);
  onWidth(root, (w) => {
    const left = 34, bottom = 20, top = 10;
    const maxY = Math.max(58, ...list.map((r) => Math.max(r.mspt.avg, Math.min(r.mspt.p95 ?? 0, r.mspt.avg * 2)))) * 1.04;
    const ticks = niceTicks(maxY, 4).filter((v) => v <= maxY);
    const y = (v) => top + (1 - v / maxY) * height;
    const g = s("svg", { width: w, height: height + top + bottom, role: "img", "aria-label": `Regions by tick time. ${list.slice(0, 3).map((r) => `Region ${r.id}: ${ms(r.mspt.avg)} average, ${pct(r.share)} of tick time`).join(". ")}` });
    for (const v of ticks) g.append(s("line", { class: v === 0 ? "axis" : "grid", x1: left, x2: w, y1: y(v), y2: y(v) }), s("text.tick", { x: left - 7, y: y(v) + 3.5, "text-anchor": "end" }, num(v)));
    let x = left;
    const room = w - left;
    for (const r of list) {
      const full = (r.share / total) * room;
      const bw = Math.max(1, full - 2);
      const p95 = r.mspt.p95 === null ? null : Math.min(r.mspt.p95, maxY);
      const block = s("a", { href: href?.(r), class: `block${current === r.id ? " current" : ""}`, "aria-label": `Region ${r.id}` },
        s("rect.hit", { x, y: top, width: bw, height, fill: "transparent" }),
        p95 ? s("rect.p95", { x, y: y(p95), width: bw, height: y(0) - y(p95), fill: load(r.mspt.avg) }) : null,
        s("rect.avg", { x, y: y(r.mspt.avg), width: bw, height: Math.max(1, y(0) - y(r.mspt.avg)), fill: load(r.mspt.avg) }));
      if (bw > 20) block.append(s("text.name", { x: x + bw / 2, y: height + top + 14, "text-anchor": "middle" }, r.id));
      block.addEventListener("pointermove", (e) => showTip(e.clientX, e.clientY, h("strong", `Region ${r.id}, ${dimension(r.dimension)}`), tipRows([["Average tick", ms(r.mspt.avg)], ["95th percentile", ms(r.mspt.p95)], ["Share of tick time", pct(r.share)], ["Players", num(r.players)], ["Entities", num(r.entities)]])));
      block.addEventListener("pointerleave", hideTip);
      g.append(block);
      x += full;
    }
    g.append(s("line.limit", { x1: left, x2: w, y1: y(50), y2: y(50) }), s("text.limit-name", { x: w, y: y(50) - 5, "text-anchor": "end" }, "50 ms budget"));
    root.replaceChildren(g);
  });
  return root;
}

/** Horizontal bars with a name and a number. rows: [{name, value, text, note, colour, href}] */
export function bars(rows, { max, label } = {}) {
  const top = max ?? Math.max(...rows.map((r) => r.value), 0);
  return h("ul.bars", { "aria-label": label }, rows.map((r) => h("li", { title: r.title }, h("span.bar-name", r.href ? h("a", { href: r.href }, r.name) : r.name), h("span.bar-track", h("i", { style: { width: `${top ? (r.value / top) * 100 : 0}%`, ...(r.colour ? { background: r.colour } : {}) } }), r.inner ? h("i.inner", { style: { width: `${top ? (r.inner / top) * 100 : 0}%` } }) : null), h("span.bar-value", r.text))));
}

export const SERIES = ["var(--s1)", "var(--s2)", "var(--s3)", "var(--s4)", "var(--s5)", "var(--s6)"];
export const OTHER = "var(--s0)";

/** One bar split into parts, with a legend that carries the numbers. */
export function split(parts, { total, format, height = 22 } = {}) {
  const sum = total ?? parts.reduce((a, p) => a + p.value, 0);
  const shown = parts.filter((p) => p.value > 0);
  return h("div.split", h("div.split-bar", { style: { height: `${height}px` }, "aria-hidden": "true" }, shown.map((p) => {
    const el = h("i", { style: { "flex-grow": String(p.value), background: p.colour } });
    el.addEventListener("pointermove", (e) => showTip(e.clientX, e.clientY, tipRows([[p.name, `${format(p.value)}, ${pct(sum ? p.value / sum : 0)}`, p.colour]])));
    el.addEventListener("pointerleave", hideTip);
    return el;
  })), h("ul.split-legend", shown.map((p) => h("li", h("i.swatch", { style: { background: p.colour } }), h("span", p.name), h("b", format(p.value))))));
}
