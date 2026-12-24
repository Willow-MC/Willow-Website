// The flame graph: a canvas that only draws what is wide enough to see. Zooming moves a window over the tree, so the
// callers of the zoomed method stay on top as full-width rows.
import { css, h, hideTip, onWidth, showTip, tipRows } from "./dom.js";
import { amount, pct } from "./core/format.js";
import { path } from "./core/tree.js";

const ROW = 20;
const GAP = 1;
const FONT = 12;

function offsets(tree) {
  if (tree.start) return tree.start;
  const start = new Float64Array(tree.size);
  const used = new Float64Array(tree.size);
  for (let i = 1; i < tree.size; i++) {
    const up = tree.parent[i];
    start[i] = start[up] + used[up];
    used[up] += tree.value[i];
  }
  return (tree.start = start);
}

export function flame({ tree, colourOf, title = "All", query = "", find, start: from = 0, onSelect, onState, onMenu, samples, height = 460 }) {
  const start = offsets(tree);
  const total = tree.total || 1;
  const canvas = h("canvas", { tabindex: 0, role: "application", "aria-label": "Flame graph. Arrow keys move, Enter zooms in, Backspace goes back, Escape shows everything. The call tree shows the same data as a table." });
  const spacer = h("div.flame-space");
  const box = h("div.flame", { style: { "max-height": `${height}px` } }, canvas, spacer);
  const ctx = canvas.getContext("2d");
  let width = 0;
  let view = [0, total];
  let shown = view;
  let history = [0];
  let place = 0;
  let selected = 0;
  let hover = -1;
  let found = find(tree, query);
  let colours;
  let frame = 0;
  const widths = new Map();

  function palette() {
    colours = { ink: css("--flame-ink"), dim: css("--flame-dim"), dimInk: css("--ink-3"), hit: css("--flame-hit"), hitInk: css("--flame-hit-ink"), line: css("--ink"), cache: new Map() };
  }
  const colour = (label) => {
    const name = colourOf(label);
    if (!colours.cache.has(name)) colours.cache.set(name, css(name));
    return colours.cache.get(name);
  };

  function textWidth(c) {
    let w = widths.get(c);
    if (w === undefined) widths.set(c, (w = ctx.measureText(c).width));
    return w;
  }
  function clip(label, room) {
    let w = 0;
    for (let i = 0; i < label.length; i++) {
      w += textWidth(label[i]);
      if (w > room) {
        // Losing the class is better than losing the method, so try the method alone first.
        const dot = label.lastIndexOf(".");
        if (dot > 0 && dot < label.length - 1) return clip(label.slice(dot + 1), room);
        return i > 3 ? `${label.slice(0, i - 2)}…` : "";
      }
    }
    return label;
  }

  function draw() {
    frame = 0;
    if (!width) return;
    colours ?? palette();
    const h2 = Math.min(height, (tree.maxDepth + 1) * ROW);
    const dpr = Math.min(devicePixelRatio || 1, 2);
    if (canvas.width !== Math.round(width * dpr) || canvas.height !== Math.round(h2 * dpr)) {
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(h2 * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${h2}px`;
      spacer.style.height = `${(tree.maxDepth + 1) * ROW - h2}px`;
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, h2);
    ctx.font = `${FONT}px Iosevka, monospace`;
    ctx.textBaseline = "middle";
    const scroll = box.scrollTop;
    const [a, b] = shown;
    const scale = width / (b - a);
    const first = Math.floor(scroll / ROW) - 1;
    const last = Math.ceil((scroll + h2) / ROW);
    const searching = query.trim() !== "";
    for (let i = 0; i < tree.size;) {
      const w = tree.value[i] * scale;
      const x = (start[i] - a) * scale;
      const d = tree.depth[i];
      if (w < 0.5 || x > width || x + w < 0 || d > last) {
        i = tree.end[i];
        continue;
      }
      if (d >= first) {
        const left = Math.max(0, x);
        const room = Math.min(width, x + w) - left;
        const y = d * ROW - scroll;
        const label = tree.labels[tree.method[i]];
        const hit = searching && found.hit[i];
        ctx.fillStyle = hit ? colours.hit : searching ? colours.dim : i === 0 ? colours.dim : colour(label);
        // Neighbours of one colour get slightly different shades, so they don't run together.
        if (!hit && !searching && i > 0) ctx.globalAlpha = 1 - (tree.method[i] % 4) * 0.09;
        ctx.fillRect(left, y, Math.max(0.5, room - (w > 3 ? GAP : 0)), ROW - GAP);
        ctx.globalAlpha = 1;
        if (i === hover || i === selected && document.activeElement === canvas) {
          ctx.strokeStyle = colours.line;
          ctx.lineWidth = 1.5;
          ctx.strokeRect(left + 0.75, y + 0.75, Math.max(0, room - GAP - 1.5), ROW - GAP - 1.5);
        }
        if (room > 24) {
          ctx.fillStyle = hit ? colours.hitInk : searching ? colours.dimInk : i === 0 ? colours.dimInk : colours.ink;
          ctx.fillText(clip(i === 0 ? `${title}, ${amount(tree.total, tree.unit)}` : label.short, room - 10), left + 5, y + ROW / 2);
        }
      }
      i++;
    }
  }
  const redraw = () => {
    if (!frame) frame = requestAnimationFrame(draw);
  };

  function show(i, animate = true) {
    const target = [start[i], start[i] + Math.max(tree.value[i], total * 1e-9)];
    view = target;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!animate || reduced) {
      shown = target;
      return redraw();
    }
    const from = shown;
    const began = performance.now();
    const step = (now) => {
      if (view !== target) return;
      const t = Math.min(1, (now - began) / 160);
      const e = 1 - (1 - t) ** 3;
      shown = [from[0] + (target[0] - from[0]) * e, from[1] + (target[1] - from[1]) * e];
      if (t === 1) shown = target;
      draw();
      if (t < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }

  const state = () => onState?.({ back: place > 0, forward: place < history.length - 1, zoom: history[place], found, trail: path(tree, history[place]) });
  function zoom(i) {
    if (i === history[place]) return;
    history = [...history.slice(0, place + 1), i];
    place++;
    show(i);
    select(i);
    state();
  }
  function step(by) {
    if (!history[place + by] && history[place + by] !== 0) return;
    place += by;
    show(history[place]);
    select(history[place]);
    state();
  }
  function select(i, scroll) {
    selected = i;
    if (scroll) {
      const y = tree.depth[i] * ROW;
      if (y < box.scrollTop) box.scrollTop = y;
      else if (y + ROW > box.scrollTop + box.clientHeight) box.scrollTop = y + ROW - box.clientHeight;
    }
    onSelect?.(i);
    redraw();
  }

  function nodeAt(e) {
    const r = canvas.getBoundingClientRect();
    const d = Math.floor((e.clientY - r.top + box.scrollTop) / ROW);
    const v = shown[0] + ((e.clientX - r.left) / width) * (shown[1] - shown[0]);
    let i = 0;
    while (tree.depth[i] < d) {
      let c = i + 1;
      while (c < tree.end[i] && start[c] + tree.value[c] <= v) c = tree.end[c];
      if (c >= tree.end[i]) return -1;
      i = c;
    }
    return i;
  }

  canvas.addEventListener("pointermove", (e) => {
    const i = nodeAt(e);
    if (i !== hover) {
      hover = i;
      redraw();
    }
    canvas.style.cursor = i > 0 ? "pointer" : "default";
    if (i < 0) return hideTip();
    const l = tree.labels[tree.method[i]];
    const up = tree.parent[i];
    const n = samples ? (tree.value[i] / total) * samples : null;
    showTip(e.clientX, e.clientY, h("strong", i === 0 ? "Everything" : l.short), l.pkg ? h("p", l.pkg) : null, tipRows([
      ["Total", `${amount(tree.value[i], tree.unit)}, ${pct(tree.value[i] / total)}`], ["Self", `${amount(tree.self[i], tree.unit)}, ${pct(tree.self[i] / total)}`],
      up > 0 && ["Of its caller", pct(tree.value[i] / tree.value[up])], n !== null && ["Samples", n < 10 ? `about ${Math.max(1, Math.round(n))}, too few to trust` : `about ${Math.round(n).toLocaleString("en-US")}`]]));
  });
  canvas.addEventListener("pointerleave", () => {
    hover = -1;
    hideTip();
    redraw();
  });
  canvas.addEventListener("click", (e) => {
    const i = nodeAt(e);
    if (i >= 0) zoom(i);
  });
  canvas.addEventListener("contextmenu", (e) => {
    const i = e.clientX ? nodeAt(e) : selected;
    if (i < 0 || !onMenu) return;
    e.preventDefault();
    hideTip();
    const r = canvas.getBoundingClientRect();
    onMenu(i, e.clientX || r.left + 20, e.clientY || r.top + 20, canvas);
  });
  canvas.addEventListener("focus", redraw);
  canvas.addEventListener("blur", redraw);
  canvas.addEventListener("keydown", (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const i = selected;
    const up = tree.parent[i];
    let to = -1;
    if (e.key === "ArrowDown") to = i + 1 < tree.end[i] ? i + 1 : -1;
    else if (e.key === "ArrowUp") to = up;
    else if (e.key === "ArrowRight") to = up >= 0 && tree.end[i] < tree.end[up] ? tree.end[i] : -1;
    else if (e.key === "ArrowLeft" && up >= 0) {
      for (let c = up + 1; c < i; c = tree.end[c]) to = c;
    } else if (e.key === "Enter") zoom(i);
    else if (e.key === "Backspace") step(-1);
    else if (e.key === "Escape") zoom(0);
    else return;
    e.preventDefault();
    e.stopPropagation();
    if (to >= 0) {
      if (start[to] < view[0] || start[to] + tree.value[to] > view[1] * 1.000001) zoom(to);
      select(to, true);
    }
  });
  box.addEventListener("scroll", redraw);
  onWidth(box, (w) => {
    width = w;
    draw();
  });
  document.fonts?.ready.then(() => {
    widths.clear();
    redraw();
  });
  const repaint = () => {
    if (!box.isConnected) return document.removeEventListener("willow-theme", repaint);
    palette();
    redraw();
  };
  document.addEventListener("willow-theme", repaint);
  queueMicrotask(state);
  if (from > 0) {
    history = [0, from];
    place = 1;
    view = shown = [start[from], start[from] + tree.value[from]];
    selected = from;
  }

  return {
    element: box, zoom, back: () => step(-1), forward: () => step(1), reset: () => zoom(0), canvas,
    find(q) {
      query = q;
      found = find(tree, q);
      redraw();
      state();
    },
  };
}
