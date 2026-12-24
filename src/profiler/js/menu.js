// The menu behind a right click.
import { h } from "./dom.js";

let close = null;
/** items: [name, what it does, key to show] or null for a line between them. */
export function menu(x, y, items, back) {
  close?.();
  const box = h("div.menu", { role: "menu" }, items.filter((it, i, a) => it || (i && a[i - 1])).map((it) => (it ? h("button", { type: "button", role: "menuitem", tabindex: -1, onclick: () => {
    close();
    it[1]();
  } }, h("span", it[0]), it[2] ? h("kbd", it[2]) : null) : h("hr"))));
  document.body.append(box);
  const r = box.getBoundingClientRect();
  box.style.left = `${Math.max(6, Math.min(x, innerWidth - r.width - 6))}px`;
  box.style.top = `${Math.max(6, y + r.height > innerHeight - 6 ? y - r.height : y)}px`;
  const buttons = [...box.querySelectorAll("button")];
  const outside = (e) => {
    if (!box.contains(e.target)) close();
  };
  const away = () => close();
  close = () => {
    box.remove();
    removeEventListener("pointerdown", outside, true);
    removeEventListener("scroll", away, true);
    removeEventListener("resize", away);
    close = null;
    back?.focus({ preventScroll: true });
  };
  box.addEventListener("keydown", (e) => {
    const at = buttons.indexOf(document.activeElement);
    const to = { ArrowDown: at + 1, ArrowUp: at - 1, Home: 0, End: buttons.length - 1 }[e.key];
    if (e.key === "Escape" || e.key === "Tab") close();
    else if (to === undefined) return;
    else buttons[(to + buttons.length) % buttons.length].focus();
    e.preventDefault();
    e.stopPropagation();
  });
  box.addEventListener("contextmenu", (e) => e.preventDefault());
  addEventListener("pointerdown", outside, true);
  addEventListener("scroll", away, true);
  addEventListener("resize", away);
  buttons[0]?.focus({ preventScroll: true });
}
