// The page with every option. Each one opens to what the file itself says about it.
const box = document.querySelector("#options"), which = box.dataset.file, bar = document.querySelector(".cfg-bar");
const filter = bar.querySelector("input"), versions = bar.querySelector(".pills"), count = document.querySelector(".cfg-count"), fold = document.querySelector("#fold");
const el = (tag, cls, text) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  return e;
};
let data;

const shown = (node) => {
  if (node.type === "switch") return [String(node.value), node.value ? "" : "off"];
  if (node.type === "number") return [node.value, ""];
  if (node.type === "list") return [node.value.length ? node.value.length > 3 ? `${node.value.length} entries` : node.value.join(", ") : "empty", "str"];
  if (node.value.length > 60) return [node.value.slice(0, 56) + "…", "str"];
  return [node.value === "" ? "empty" : node.value, "str"];
};

const rich = (text) => { // links and quoted names
  const p = el("p");
  for (const part of text.split(/(https?:\/\/[^\s)]+|"[^"\n]{2,90}")/)) {
    if (/^https?:/.test(part)) p.append(Object.assign(el("a", "", part.replace(/^https?:\/\//, "")), { href: part }));
    else if (/^"./.test(part)) p.append(el("code", "", part.slice(1, -1)));
    else p.append(part);
  }
  return p;
};

function explain(node, path) {
  const why = el("div", "why");
  let items;
  for (const line of node.docs ?? ["The file has no description for this one."]) {
    if (line.startsWith("- ")) {
      if (!items) why.append(items = el("ul"));
      const li = el("li");
      li.append(...rich(line.slice(2)).childNodes);
      items.append(li);
    } else {
      items = null;
      why.append(rich(line));
    }
  }
  if (node.type === "list" && node.value.length > 3) why.append(el("p", "", node.value.join(", ")));
  if (node.type === "text" && node.value.length > 60) why.append(el("p", "", "Default: " + node.value));
  const foot = el("div", "path"), copy = el("button", "", "Copy link");
  copy.type = "button";
  copy.dataset.copy = location.href.split("#")[0] + "#" + path;
  foot.append(el("span", "", path), copy);
  why.append(foot);
  return why;
}

function option(node, path) {
  const full = path ? `${path}.${node.key}` : node.key, wrap = el("div", node.children ? "opt group" : "opt"), button = el("button");
  wrap.id = full;
  button.type = "button";
  button.append(el("span", "key", node.key + ":"));
  if (!node.children) {
    const [text, cls] = shown(node);
    button.append(el("span", "val " + cls, text));
  }
  if (node.gameplay) button.append(el("span", "tag", "Changes gameplay"));
  if (node.experimental) button.append(el("span", "tag", "Experimental"));
  wrap.append(button);
  if (node.docs || !node.children) {
    button.setAttribute("aria-expanded", false);
    button.onclick = () => toggle(wrap);
  } else {
    button.className = "bare";
    button.tabIndex = -1;
  }
  wrap.willow = { node, full, text: `${full} ${(node.docs ?? []).join(" ")}`.toLowerCase() };
  for (const child of node.children ?? []) wrap.append(option(child, full));
  return wrap;
}

function toggle(wrap, open = !wrap.querySelector(":scope > .why")) {
  const old = wrap.querySelector(":scope > .why"), button = wrap.firstChild;
  if (button.classList.contains("bare") || open === !!old) return;
  button.setAttribute("aria-expanded", open);
  if (open) button.after(explain(wrap.willow.node, wrap.willow.full));
  else old.remove();
}

function search() {
  const words = filter.value.toLowerCase().split(/\s+/).filter(Boolean);
  let hits = 0;
  const visit = (wrap) => {
    const me = words.every((w) => wrap.willow.text.includes(w));
    let inside = false;
    for (const child of wrap.querySelectorAll(":scope > .opt")) inside = visit(child) || inside;
    if (me && !wrap.willow.node.children) hits++;
    wrap.hidden = !(me || inside);
    return me || inside;
  };
  for (const wrap of box.children) visit(wrap);
  if (!words.length) count.textContent = `${hits} options with their default values. Click one to read what it does.`;
  else if (hits) count.textContent = `${hits} ${hits === 1 ? "option matches" : "options match"}`;
  else count.textContent = `No option matches “${filter.value}”. Try a shorter word, or another version.`;
}

function show(id) {
  for (const b of versions.children) b.setAttribute("aria-pressed", b.textContent === id);
  box.replaceChildren(...data[id][which].map((node) => option(node, "")));
  fold.textContent = "Open all";
  search();
}

function jump() {
  const target = document.getElementById(decodeURIComponent(location.hash.slice(1)));
  if (!target?.willow) return;
  document.querySelector(".opt.found")?.classList.remove("found");
  filter.value = "";
  search();
  toggle(target, true);
  target.classList.add("found");
  target.scrollIntoView({ block: "start" });
}

try {
  data = await fetch(document.documentElement.dataset.up + "data/config.json").then((r) => r.json());
  for (const id of Object.keys(data)) {
    const b = el("button", "", id);
    b.type = "button";
    b.onclick = () => show(id);
    versions.append(b);
  }
  show(Object.keys(data)[0]);
  filter.oninput = search;
  fold.onclick = () => {
    const open = fold.textContent === "Open all";
    for (const w of box.querySelectorAll(".opt")) if (!w.hidden) toggle(w, open);
    fold.textContent = open ? "Close all" : "Open all";
  };
  jump();
  addEventListener("hashchange", jump);
} catch {
  count.textContent = "The options could not be loaded. Reload the page to try again.";
}
