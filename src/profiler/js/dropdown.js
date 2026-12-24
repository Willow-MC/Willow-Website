// The two menus in the top bar.
import { h } from "./dom.js";
import { icon } from "./treeview.js";

const still = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
let opened = null;

/**
 * items: {name, icon, note, key, count, current, href or run, cls} or null for a line between them.
 * Links stay links, so a page can be opened in a new tab.
 */
export function dropdown(key, { label, sign, title, items }) {
  const button = h("button.dd-button", { type: "button", id: `dd-${key}`, title, "aria-haspopup": "menu", "aria-expanded": "false" }, icon(sign, "icon line dd-sign"), h("span", label), icon("m4.500 6.500 3.500 3.500 3.500-3.500", "icon line dd-arrow"));
  const root = h("div.dd", { "data-dd": key }, button);
  let panel = null;

  function open(focus) {
    if (panel) return;
    opened?.close({ quick: true });
    const glide = h("i.dd-glide");
    const rows = items.filter((it, i, a) => it || (i && a[i - 1])).map((it, i) => {
      if (!it) return h("hr");
      const inside = [icon(it.icon, "icon line"), h("span.dd-text", h("b", it.name), it.note ? h("small", it.note) : null), it.count ? h("span.dd-count", it.count) : null, it.key ? h("kbd", it.key) : null];
      const attrs = { role: "menuitem", tabindex: -1, class: it.cls, style: { "--i": String(i) }, "aria-current": it.current ? "page" : null };
      return it.href ? h("a", { ...attrs, href: it.href, onclick: () => close({ back: true }) }, inside) : h("button", { ...attrs, type: "button", onclick: () => {
        close({ back: true });
        it.run();
      } }, inside);
    });
    panel = h("div.dd-panel", { role: "menu", "aria-labelledby": button.id }, glide, rows);
    const entries = rows.filter((x) => x.tagName !== "HR" && x.getAttribute("role"));
    const over = (el) => {
      if (!el) return;
      // The highlight appears where it is needed first and only glides from then on.
      if (!glide.classList.contains("on")) glide.style.transition = "none";
      glide.style.transform = `translateY(${el.offsetTop}px)`;
      glide.style.height = `${el.offsetHeight}px`;
      void glide.offsetHeight;
      glide.style.transition = "";
      glide.classList.add("on");
    };
    panel.addEventListener("pointerover", (e) => over(e.target.closest("[role=menuitem]")));
    panel.addEventListener("focusin", (e) => over(e.target.closest("[role=menuitem]")));
    panel.addEventListener("pointerleave", () => (panel?.contains(document.activeElement) ? over(document.activeElement) : glide.classList.remove("on")));
    panel.addEventListener("keydown", (e) => {
      const seen = entries.filter((x) => x.offsetParent);
      const at = seen.indexOf(document.activeElement);
      const to = { ArrowDown: at + 1, ArrowUp: at < 0 ? -1 : at - 1, Home: 0, End: -1 }[e.key];
      if (to !== undefined) seen.at(to % seen.length).focus();
      else if (e.key === "Escape") close({ back: true });
      else if (e.key === "ArrowLeft" || e.key === "ArrowRight") neighbour()?.dispatchEvent(new CustomEvent("dd-open", { detail: true }));
      else if (e.key === "Tab") return void close();
      else return;
      e.preventDefault();
      e.stopPropagation();
    });
    root.append(panel);
    root.classList.add("open");
    button.setAttribute("aria-expanded", "true");
    opened = { root, close };
    addEventListener("pointerdown", outside, true);
    if (focus) (entries.find((x) => x.getAttribute("aria-current")) ?? entries.find((x) => x.offsetParent))?.focus({ preventScroll: true });
  }

  function close({ back = false, quick = false } = {}) {
    if (!panel) return;
    const gone = panel;
    panel = null;
    opened = null;
    root.classList.remove("open");
    button.setAttribute("aria-expanded", "false");
    removeEventListener("pointerdown", outside, true);
    if (back) button.focus({ preventScroll: true });
    if (quick || still()) return gone.remove();
    gone.classList.add("closing");
    gone.setAttribute("aria-hidden", "true");
    setTimeout(() => gone.remove(), 120);
  }

  const outside = (e) => {
    if (!root.contains(e.target)) close();
  };
  const neighbour = () => [...document.querySelectorAll(".dd")].find((x) => x !== root);
  button.addEventListener("click", (e) => (panel ? close() : open(e.detail === 0)));
  button.addEventListener("keydown", (e) => {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      open(true);
    } else if (e.key === "Escape" && panel) {
      e.stopPropagation();
      close({ back: true });
    }
  });
  // With one menu open, the other only needs the mouse over it.
  button.addEventListener("pointerenter", (e) => {
    if (e.pointerType === "mouse" && opened && opened.root !== root) open();
  });
  root.addEventListener("dd-open", (e) => open(e.detail));
  return root;
}
