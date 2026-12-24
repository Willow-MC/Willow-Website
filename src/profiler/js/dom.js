// Small helpers for building the page. Text from a profile only ever goes in through text nodes and attributes.
const SVG = "http://www.w3.org/2000/svg";

function fill(el, args) {
  for (const a of args) {
    if (a === null || a === undefined || a === false) continue;
    if (Array.isArray(a)) fill(el, a);
    else if (a instanceof Node) el.append(a);
    else if (typeof a === "object") attrs(el, a);
    else el.append(document.createTextNode(String(a)));
  }
  return el;
}

function attrs(el, a) {
  for (const [k, v] of Object.entries(a)) {
    if (v === null || v === undefined || v === false) continue;
    if (k.startsWith("on")) el.addEventListener(k.slice(2), v);
    else if (k === "style") for (const [p, x] of Object.entries(v)) el.style.setProperty(p, x);
    else if (k === "value" || k === "checked") el[k] = v;
    else el.setAttribute(k, v === true ? "" : String(v));
  }
}

function make(el, spec, args) {
  const [tag, ...classes] = spec.split(".");
  const node = el(tag);
  if (classes.length) node.setAttribute("class", classes.join(" "));
  return fill(node, args);
}
export const h = (spec, ...args) => make((t) => document.createElement(t), spec, args);
export const s = (spec, ...args) => make((t) => document.createElementNS(SVG, t), spec, args);

export function link(href, ...children) {
  return h("a", { href }, children);
}

let live;
export function announce(message) {
  live ??= document.body.appendChild(h("div.sr", { "aria-live": "polite" }));
  live.textContent = message;
}

let toastTimer;
export function toast(message) {
  document.querySelector(".toast")?.remove();
  document.body.append(h("div.toast", { role: "status" }, message));
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => document.querySelector(".toast")?.remove(), 2600);
}

export async function copy(textValue, done) {
  try {
    await navigator.clipboard.writeText(textValue);
    toast(done);
  } catch {
    const area = h("textarea.sr", { value: textValue });
    document.body.append(area);
    area.select();
    const ok = document.execCommand("copy");
    area.remove();
    toast(ok ? done : "Your browser blocked copying");
  }
}

// ---------------------------------------------------------------- tooltip
let tip;
export function showTip(x, y, ...content) {
  tip ??= document.body.appendChild(h("div.tip", { role: "tooltip" }));
  tip.replaceChildren();
  fill(tip, content);
  tip.hidden = false;
  const box = tip.getBoundingClientRect();
  const left = x + 14 + box.width > innerWidth - 8 ? Math.max(8, x - 14 - box.width) : x + 14;
  const top = y + 16 + box.height > innerHeight - 8 ? Math.max(8, y - 12 - box.height) : y + 16;
  tip.style.left = `${left}px`;
  tip.style.top = `${top}px`;
}
export function hideTip() {
  if (tip) tip.hidden = true;
}
/** Rows of label and value for a tooltip. */
export const tipRows = (rows) => h("dl", rows.filter(Boolean).map(([k, v, colour]) => [h("dt", colour ? h("i.swatch", { style: { background: colour } }) : null, k), h("dd", v)]));

export function css(name) {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
}

/** Calls fn with the element's width now and whenever it changes. */
export function onWidth(el, fn) {
  let last = 0;
  const watch = new ResizeObserver(() => {
    if (!el.isConnected) return watch.disconnect();
    const w = Math.floor(el.clientWidth);
    if (w && w !== last) {
      last = w;
      fn(w);
    }
  });
  watch.observe(el);
  return () => last && fn(last);
}

/** One of several choices. */
export function choice(label, options, value, onpick) {
  const box = h("div.choice", { role: "radiogroup", "aria-label": label });
  options.forEach(([v, name]) => box.append(h("button", {
    type: "button", role: "radio", "aria-checked": String(v === value), tabindex: v === value ? 0 : -1, onclick: () => onpick(v),
    onkeydown: (e) => {
      const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
      if (!step) return;
      e.preventDefault();
      const i = options.findIndex(([x]) => x === v);
      onpick(options[(i + step + options.length) % options.length][0], true);
    },
  }, name)));
  return box;
}

export function empty(title, detail, ...more) {
  return h("div.empty", h("p.empty-title", title), detail ? h("p", detail) : null, more);
}

/** Builds a heavy part of the page only when it is about to come into view. */
export function lazy(build) {
  const box = h("div.lazy");
  const watch = new IntersectionObserver((e) => {
    if (!e.some((x) => x.isIntersecting)) return;
    watch.disconnect();
    box.replaceChildren(build());
    box.classList.remove("lazy");
  }, { rootMargin: "400px" });
  watch.observe(box);
  return box;
}
