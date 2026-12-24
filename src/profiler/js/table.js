// A sortable table. Columns: {key, label, num, value(row), cell(row), width, title}
import { h } from "./dom.js";

const less = (a, b) => (a === null || a === undefined ? 1 : b === null || b === undefined ? -1 : typeof a === "string" ? a.localeCompare(b, "en", { numeric: true }) : a - b);

export function table({ columns, rows, sort, desc = true, limit = 100, label, detail, onSort, rowClass }) {
  let key = sort ?? null;
  let down = desc;
  let shown = limit;
  const open = new Set();
  const root = h("div.table-wrap");

  function draw(focus) {
    const col = columns.find((c) => c.key === key);
    const sorted = col ? rows.slice().sort((a, b) => {
      const x = col.value(a), y = col.value(b);
      const gone = (v) => v === null || v === undefined;
      return gone(x) || gone(y) ? less(x, y) : less(x, y) * (down ? -1 : 1);
    }) : rows;
    const head = h("tr", detail ? h("th.open", h("span.sr", "Details")) : null, columns.map((c) => h("th", {
      scope: "col", class: `${c.num ? "num" : ""}${c.cls ? ` ${c.cls}` : ""}`, "aria-sort": c.key === key ? (down ? "descending" : "ascending") : null, title: c.title,
    }, c.value ? h("button", {
      type: "button", "data-key": c.key, onclick: () => {
        if (key === c.key) down = !down;
        else {
          key = c.key;
          down = !!c.num;
        }
        onSort?.(key, down);
        draw(key);
      },
    }, c.label, h("span.arrow", { "aria-hidden": "true" }, c.key === key ? (down ? "↓" : "↑") : "")) : c.label)));
    const body = h("tbody", sorted.slice(0, shown).flatMap((row) => {
      const isOpen = open.has(row);
      const line = h("tr", { class: rowClass?.(row) ?? null }, detail ? h("td.open", h("button.twist", {
        type: "button", "aria-expanded": String(isOpen), "aria-label": "Show details", onclick: () => {
          if (isOpen) open.delete(row);
          else open.add(row);
          draw();
        },
      })) : null, columns.map((c) => h("td", { class: `${c.num ? "num" : ""}${c.cls ? ` ${c.cls}` : ""}` }, c.cell(row))));
      return isOpen ? [line, h("tr.detail", h("td", { colspan: columns.length + 1 }, detail(row)))] : [line];
    }));
    root.replaceChildren(h("div.table-scroll", { tabindex: 0, role: "region", "aria-label": label }, h("table", h("thead", head), body)));
    if (sorted.length > shown) {
      root.append(h("p.more", `${shown} of ${sorted.length.toLocaleString("en-US")} shown. `, h("button.text", { type: "button", onclick: () => {
        shown += 400;
        draw();
      } }, "Show more")));
    }
    if (focus) root.querySelector(`th button[data-key="${focus}"]`)?.focus();
  }
  draw();
  return root;
}

/** A share as a number with a thin bar beside it. */
export function meter(fraction, textValue, colour) {
  return h("span.meter", h("span.meter-value", textValue), h("span.meter-track", { "aria-hidden": "true" }, h("i", { style: { width: `${Math.max(0, Math.min(1, fraction || 0)) * 100}%`, ...(colour ? { background: colour } : {}) } })));
}
