// The call tree on the page. It scrolls with the page and only the lines on screen exist, however large the tree is.
import { h, hideTip, onWidth, s, showTip } from "./dom.js";
import { amount, ms, num, pct } from "./core/format.js";
import { kidsOf } from "./nodes.js";
import { note } from "./notes.js";

export const ROW = 22;
const EXTRA = 8;
const DEEP = 20;

/** Like amount(), but seconds from one second on: numbers in a column should not change their unit back and forth. */
export const size = (v, unit) => (unit === "ms" && v >= 1000 ? `${num(v / 1000, 1)} s` : amount(v, unit));
const heat = (share) => (share >= 0.5 ? 4 : share >= 0.2 ? 3 : share >= 0.05 ? 2 : share >= 0.01 ? 1 : 0);
export const icon = (d, cls = "icon") => s(`svg.${cls}`, { viewBox: "0 0 16 16", "aria-hidden": "true" }, s("path", { d }));
export const MARK = "M4 2h8v12l-4-3.200L4 14Z";

/**
 * state: {roots, open: Set of rows, selected}. It belongs to the caller, so a tree looks the same when you come back to it.
 * share: what the percentages are of, "thread", "all" or "tick". edges: [height covered at the top, at the bottom].
 */
export function treeView({ p, state, share = "thread", packages = true, marked, onSelect, onMenu, onMark, onKey, edges, label = "Call tree" }) {
  let rows = [];
  let live = new Map();
  let step = 14;
  let letter = 6.1;
  const id = `t${Math.random().toString(36).slice(2, 8)}`;
  const body = h("div.ct-body", { role: "presentation" });
  const box = h("div", { class: `calltree${packages ? "" : " no-packages"}`, role: "tree", tabindex: 0, "aria-label": `${label}. Arrow keys move, open and close.` }, body);

  /** Deep trees get narrower steps, so the names stay on the screen. */
  const indent = (depth) => Math.min(depth, DEEP) * step + Math.max(0, depth - DEEP) * (step / 2);
  const part = (row) => (row.thread && row.share !== undefined && row.share !== null && !state.single ? row.share : row.main / (share === "all" && row.root?.name && row.root.share ? row.base / row.root.share : row.base));
  const perTick = (row) => (row.root ?? row).ticks ?? state.ticks;

  function flatten() {
    const out = [];
    const stack = state.roots.map((r) => [r, 0]).reverse();
    while (stack.length) {
      const [row, depth] = stack.pop();
      row.depth = depth;
      row.at_ = out.length;
      out.push(row);
      if (!state.open.has(row)) continue;
      const kids = kidsOf(row);
      for (let i = kids.length - 1; i >= 0; i--) stack.push([kids[i], depth + 1]);
    }
    rows = out;
  }
  const indexOf = (row) => (rows[row?.at_] === row ? row.at_ : -1);

  function line(row, i) {
    const l = row.label;
    const open = state.open.has(row);
    const x = part(row);
    // A slow tick has its length next to it, a share of itself says nothing.
    const tick = row.thread && !state.single && row.name?.startsWith("slow:");
    const written = tick ? "" : share === "tick" && perTick(row) ? ms(row.main / perTick(row)) : pct(x);
    const dot = l.m && l.short.endsWith(`.${l.m}`) ? l.short.length - l.m.length : 0;
    const about = row.thread ? null : note(l);
    const plugin = row.plugin === null || row.plugin === undefined ? null : p.plugins[row.plugin]?.name;
    return h("div", {
      role: "treeitem", id: `${id}-${i}`, "aria-level": row.depth + 1, "aria-expanded": row.leaf ? null : String(open), "aria-selected": String(row === state.selected),
      class: `ct-row h${row.thread ? "t" : heat(x)}${row.thread ? " thread" : ""}${row.hit ? " hit" : ""}${marked?.(row) ? " marked" : ""}`, style: { top: `${i * ROW}px` },
    }, h("span.ct-indent", { style: { width: `${indent(row.depth)}px` } }), h("i", { class: row.leaf ? "twist none" : "twist" }),
    marked?.(row) ? [icon(MARK, "ct-mark"), h("span.sr", "Bookmarked ")] : null,
    h("span.ct-name", { title: l.full }, l.pkg ? h("span.pkg", `${l.pkg}.`) : null, dot ? [h("span.cls", l.short.slice(0, dot)), h("span.fn", l.short.slice(dot))] : h("span.fn", l.short)),
    h("b.ct-pct", written), row.thread && !state.single && row.share !== null && row.share !== undefined ? h("span.ct-of", "of all") : null,
    about ? h("span.ct-note", { "data-note": about, "aria-label": about }, "i") : null,
    plugin ? h("span.ct-plugin", plugin) : null, row.from ? h("span.ct-of", `called by ${row.from}`) : null,
    row.facts?.map((f) => h("span", { class: `ct-fact ${f.level ?? ""}` }, f.text ?? f)),
    h("span.ct-cols", h("span.ct-short", { "aria-hidden": "true" }, written), h("span.ct-time", size(row.value, row.tree.unit)), h("span.ct-self", row.self === null ? "" : row.self ? size(row.self, row.tree.unit) : "–"), h("span.ct-bar", { "aria-hidden": "true" }, h("i", { style: { width: `${tick ? 0 : Math.min(1, x) * 100}%` } }))));
  }

  let drawn = "";
  let shown = false;
  function paint(force) {
    if (!box.isConnected) return shown && stop();
    shown = true;
    const top = body.getBoundingClientRect().top;
    const from = Math.max(0, Math.floor(-top / ROW) - EXTRA);
    const to = Math.min(rows.length, Math.max(from, Math.ceil((innerHeight - top) / ROW) + EXTRA));
    if (!force && drawn === `${from} ${to}`) return;
    drawn = `${from} ${to}`;
    if (force) {
      live.clear();
      body.replaceChildren();
    }
    for (const [i, el] of live) {
      if (i >= from && i < to) continue;
      el.remove();
      live.delete(i);
    }
    const fresh = document.createDocumentFragment();
    for (let i = from; i < to; i++) {
      if (live.has(i)) continue;
      const el = line(rows[i], i);
      live.set(i, el);
      fresh.append(el);
    }
    body.append(fresh);
    const at = indexOf(state.selected);
    if (live.has(at)) box.setAttribute("aria-activedescendant", `${id}-${at}`);
    else box.removeAttribute("aria-activedescendant");
  }
  const onScroll = () => paint();
  function stop() {
    removeEventListener("scroll", onScroll);
    removeEventListener("resize", onScroll);
  }

  function refresh() {
    flatten();
    body.style.height = `${rows.length * ROW}px`;
    body.style.setProperty("--step", `${step}px`);
    // Names are set in a monospaced font, so the widest line can be worked out without drawing it.
    let widest = 0;
    for (const r of rows) {
      const l = r.label;
      const w = indent(r.depth) + (l.short.length + (packages && l.pkg ? l.pkg.length + 1 : 0)) * letter + (r.plugin != null || r.from || r.thread ? 210 : 90);
      if (w > widest) widest = w;
    }
    body.style.minWidth = `${Math.ceil(widest) + (innerWidth > 760 ? 290 : 0)}px`;
    paint(true);
  }

  function open(row, deep) {
    if (row.leaf) return;
    state.open.add(row);
    // A chain with only one way down opens in one go.
    for (let r = row, kids = kidsOf(r); kids.length === 1 || (deep && kids.length && kids[0].main >= r.main * 0.3); kids = kidsOf(r)) {
      r = kids[0];
      if (r.leaf) break;
      state.open.add(r);
    }
  }
  function openAll(row) {
    const todo = [row];
    while (todo.length) {
      const r = todo.pop();
      if (r.leaf) continue;
      state.open.add(r);
      todo.push(...kidsOf(r));
    }
  }
  function closeAll(row) {
    const todo = [row];
    while (todo.length) {
      const r = todo.pop();
      state.open.delete(r);
      if (r.kids) todo.push(...r.kids);
    }
  }
  function toggle(row, deep) {
    if (row.leaf) return;
    state.open.has(row) ? state.open.delete(row) : open(row, deep);
    refresh();
  }

  function select(row, { show = true, centre = false } = {}) {
    const before = indexOf(state.selected);
    state.selected = row;
    for (const i of [before, indexOf(row)]) {
      const el = live.get(i);
      if (!el) continue;
      const next = line(rows[i], i);
      el.replaceWith(next);
      live.set(i, next);
    }
    if (row) box.setAttribute("aria-activedescendant", `${id}-${indexOf(row)}`);
    onSelect?.(row);
    if (show && row) visible(row, centre);
  }
  function visible(row, centre) {
    const i = indexOf(row);
    if (i < 0) return;
    const y = body.getBoundingClientRect().top + i * ROW;
    const [above, under] = edges?.() ?? [0, 0];
    if (centre && (y < above || y > innerHeight - under - ROW)) scrollBy(0, y - above - (innerHeight - above - under) / 3);
    else if (y < above) scrollBy(0, y - above);
    else if (y + ROW > innerHeight - under) scrollBy(0, y + ROW - innerHeight + under);
    paint();
  }

  const rowOf = (e) => {
    const el = e.target.closest(".ct-row");
    return el ? rows[Math.round(parseFloat(el.style.top) / ROW)] : null;
  };
  body.addEventListener("click", (e) => {
    const row = rowOf(e);
    if (!row || String(getSelection())) return;
    if (e.altKey) onMark?.(row);
    else toggle(row, e.shiftKey);
    // The bar with its numbers opens at the bottom and must not cover the line.
    select(row, { show: true });
    box.focus({ preventScroll: true });
  });
  body.addEventListener("mousedown", (e) => {
    if (e.shiftKey || e.detail > 1) e.preventDefault();
  });
  box.addEventListener("contextmenu", (e) => {
    const row = rowOf(e) ?? state.selected;
    if (!row || !onMenu || indexOf(row) < 0) return;
    e.preventDefault();
    select(row, { show: false });
    const r = live.get(indexOf(row))?.getBoundingClientRect();
    e.clientX || !r ? onMenu(row, e.clientX, e.clientY, box) : onMenu(row, Math.max(20, r.left + indent(row.depth) + 20), r.bottom, box);
  });
  box.addEventListener("pointerover", (e) => {
    const el = e.target.closest?.("[data-note]");
    if (el) showTip(e.clientX, e.clientY, el.dataset.note);
  });
  box.addEventListener("pointerout", (e) => {
    if (e.target.closest?.("[data-note]")) hideTip();
  });
  box.addEventListener("keydown", (e) => {
    const row = indexOf(state.selected) < 0 ? null : state.selected;
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "c" && row && !String(getSelection())) {
      onKey?.("copy", row);
      return e.preventDefault();
    }
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const at = row ? indexOf(row) : -1;
    const page = Math.max(5, Math.floor(innerHeight / ROW) - 14);
    const go = (i) => rows.length && select(rows[Math.max(0, Math.min(rows.length - 1, i))]);
    if (e.key === "ArrowDown") go(at + 1);
    else if (e.key === "ArrowUp") go(at - 1);
    else if (e.key === "PageDown") go(at + page);
    else if (e.key === "PageUp") go(at - page);
    else if (e.key === "Home") go(0);
    else if (e.key === "End") go(rows.length - 1);
    else if (!row) return;
    else if (e.key === "ArrowRight") row.leaf || state.open.has(row) ? go(at + 1) : toggle(row);
    else if (e.key === "ArrowLeft") {
      if (state.open.has(row)) toggle(row);
      else if (row.up) select(row.up);
    } else if (e.key === "Enter" || e.key === " ") toggle(row, e.shiftKey);
    else if (e.key === "*") {
      openAll(row);
      refresh();
    } else if (!onKey?.(e.key.toLowerCase(), row)) return;
    e.preventDefault();
    e.stopPropagation();
  });

  onWidth(box, (w) => {
    step = w < 700 ? 8 : 14;
    const probe = h("span.ct-name.ct-probe", "0".repeat(100));
    box.append(probe);
    letter = probe.getBoundingClientRect().width / 100 || letter;
    probe.remove();
    refresh();
  });
  document.fonts?.ready.then(() => box.isConnected && refresh());
  addEventListener("scroll", onScroll, { passive: true });
  addEventListener("resize", onScroll);

  return {
    element: box, refresh, select, toggle,
    openAll: (row) => (openAll(row), refresh()),
    closeAll: (row) => (closeAll(row), refresh()),
    openHot: (row) => (open(row, true), refresh()),
    reveal(row, options) {
      for (let r = row.up; r; r = r.up) state.open.add(r);
      refresh();
      select(row, options);
    },
  };
}
