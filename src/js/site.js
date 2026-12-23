// What every page has: light and dark, the menu, copy buttons and the search.
const root = document.documentElement, up = root.dataset.up;
const $ = (s, from = document) => from.querySelector(s);

$("[data-theme-switch]").onclick = () => {
  const next = root.dataset.theme === "light" ? "dark" : "light";
  root.dataset.theme = next;
  try { localStorage.setItem("willow-theme", next); } catch { /* private windows */ }
  document.dispatchEvent(new Event("willow-theme"));
};

const nav = $("#nav"), menu = $("[data-menu]");
menu.onclick = () => menu.setAttribute("aria-expanded", nav.classList.toggle("open"));
document.addEventListener("click", (e) => {
  if (e.target.closest(".top")) return;
  nav.classList.remove("open");
  menu.setAttribute("aria-expanded", false);
});
const side = $(".side-open");
if (side) side.onclick = () => side.setAttribute("aria-expanded", side.parentElement.classList.toggle("open"));

document.addEventListener("click", async (e) => {
  const button = e.target.closest(".copy, [data-copy]");
  if (!button || button.classList.contains("done")) return;
  const text = button.dataset.copy ?? $("code", button.parentElement).textContent, before = button.textContent;
  const ok = await navigator.clipboard.writeText(text).then(() => true, () => false);
  button.textContent = ok ? "Copied" : "Press Ctrl C";
  button.classList.add("done");
  setTimeout(() => { button.textContent = before; button.classList.remove("done"); }, 1400);
});

// ---- search

const finder = $("#finder"), input = $("input", finder), list = $("ol", finder), hint = $(".hint", finder);
let entries, at = 0;

function openFinder() {
  finder.showModal();
  input.select();
  entries ??= fetch(up + "data/search.json").then((r) => r.json())
    .then((all) => all.map((e) => ({ ...e, low: e.t.toLowerCase(), all: `${e.t} ${e.k} ${e.s}`.toLowerCase() })));
  find();
}

async function find() {
  const all = await entries.catch(() => null);
  const text = input.value.trim().toLowerCase(), words = text.split(/[\s.-]+/).filter(Boolean);
  list.replaceChildren();
  at = 0;
  if (!all) {
    entries = undefined;
    hint.textContent = "The search could not be loaded. Check your connection and try again.";
    return;
  }
  if (!words.length) {
    hint.textContent = "Try knockback, view distance or plugins.";
    return;
  }
  const hits = all.map((e) => {
    if (!words.every((w) => e.all.includes(w))) return null;
    const name = e.low.split(".").at(-1);
    const score = (name.startsWith(text) ? 8 : 0)
      + words.reduce((n, w) => n + (name.includes(w) ? 4 : e.low.includes(w) ? 2 : 0), 0)
      + (e.k === "Page" ? 3 : e.k !== "Option" ? 1 : 0) - e.t.length / 200;
    return { e, score };
  }).filter(Boolean).sort((a, b) => b.score - a.score).slice(0, 30);
  hint.textContent = hits.length ? "" : `Nothing found for “${input.value.trim()}”. Try a shorter word.`;
  for (const { e } of hits) {
    const li = document.createElement("li"), a = document.createElement("a");
    a.href = up + e.p;
    a.append(Object.assign(document.createElement("b"), { textContent: e.t }), Object.assign(document.createElement("small"), { textContent: e.k }));
    if (e.s) a.append(Object.assign(document.createElement("p"), { textContent: e.s }));
    li.append(a);
    list.append(li);
  }
  mark();
}

const mark = () => [...list.children].forEach((li, i) => {
  li.classList.toggle("at", i === at);
  if (i === at) li.scrollIntoView({ block: "nearest" });
});
input.addEventListener("input", find);
finder.addEventListener("keydown", (e) => {
  const n = list.children.length;
  if ((e.key === "ArrowDown" || e.key === "ArrowUp") && n) {
    e.preventDefault();
    at = (at + (e.key === "ArrowDown" ? 1 : -1) + n) % n;
    mark();
  }
  if (e.key === "Enter") {
    e.preventDefault();
    $("li.at a", list)?.click();
  }
});
finder.addEventListener("click", (e) => { if (e.target === finder || e.target.closest("a")) finder.close(); });
$("[data-search]").onclick = openFinder;
document.addEventListener("keydown", (e) => {
  const wanted = (e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k" || e.key === "/" && !/INPUT|TEXTAREA/.test(document.activeElement.tagName);
  if (!wanted) return;
  e.preventDefault();
  if (!finder.open) openFinder();
});
