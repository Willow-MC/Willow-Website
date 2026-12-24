import { copy, empty, h, hideTip, toast } from "./dom.js";
import { ProfileError, loadProfile } from "./core/load.js";
import { clock, duration, ms, num, utc } from "./core/format.js";
import { about, glance, profile } from "./views/profile.js";
import { region, regions } from "./views/regions.js";
import { slowTick, slowTicks } from "./views/slow.js";
import { memory } from "./views/memory.js";
import { compare } from "./views/compare.js";
import { dropdown } from "./dropdown.js";

const TABS = [["profile", "Profiler"], ["regions", "Regions"], ["slow", "Slow ticks"], ["memory", "Memory"]];
/** Pages that are part of the first one now. Links to them still work. */
const MOVED = { overview: "profile", cpu: "profile", system: "profile" };
const NOTES = { profile: "Why it lags, and the call tree", regions: "Every region on its own", slow: "What happened in the worst ticks", memory: "Heap, garbage collection and what fills it", compare: "This profile next to another" };
const SIGNS = {
  profile: "M2.500 3.500h11M5 8h8.500M7.500 12.500h6", regions: "M2.500 2.500h4.500v4.500H2.500zM9 2.500h4.500v4.500H9zM2.500 9h4.500v4.500H2.500zM9 9h4.500v4.500H9z", slow: "M8 2.500a5.500 5.500 0 1 0 0 11 5.500 5.500 0 0 0 0-11zM8 5v3.200l2.200 1.500",
  memory: "M4.500 4.500h7v7h-7zM6.500 2v2.500M9.500 2v2.500M6.500 11.500V14M9.500 11.500V14M2 6.500h2.500M2 9.500h2.500M11.500 6.500H14M11.500 9.500H14", compare: "M5 13V6M11 13V3M2.500 13.500h11",
  actions: "M3 5h6M12 5h1M3 11h1M7 11h6M10.500 3.500v3M5.500 9.500v3", open: "M2.500 12.500v-9h4l1.500 2h5.500v7z", save: "M8 2.500v7.500M4.800 7 8 10.200 11.200 7M3 13.500h10", link: "M6.700 9.300l2.600-2.600M7.300 4.700l1-1a2.700 2.700 0 0 1 3.900 3.900l-1.200 1.200M8.700 11.300l-1 1a2.700 2.700 0 0 1-3.900-3.900l1.200-1.200",
  keys: "M2 4.500h12v7H2zM4.500 7h.01M7 7h.01M9.500 7h.01M12 7h.01M5.500 9.500h5", theme: "M8 2.500a5.500 5.500 0 1 0 0 11zM8 2.500a5.500 5.500 0 0 1 0 11",
};
const KIND = { recording: "Recording", background: "Background", memory: "Memory" };
const root = document.getElementById("app");

const app = {
  p: null, other: null, range: null, source: null, details: false, detailsTab: "server",
  toggleDetails() {
    app.details = !app.details;
    redrawGlance();
    document.querySelector(".details-button")?.focus({ preventScroll: true });
  },
  setRange(range, keepFocus) {
    app.range = range;
    render({ keep: true });
    if (keepFocus) document.querySelector(".timeline.can-select")?.focus({ preventScroll: true });
  },
  /** Puts settings of a page into the address. quiet: the page already shows them. */
  setParams(change, quiet) {
    const { path, params } = route();
    for (const [k, v] of Object.entries(change)) v ? params.set(k, v) : params.delete(k);
    const text = params.toString();
    history[quiet ? "replaceState" : "pushState"](null, "", `#/${path.map(encodeURIComponent).join("/")}${text ? `?${text}` : ""}`);
    if (!quiet) render({ keep: true });
  },
  pickOther: () => pickFile(true),
  swap() {
    [app.p, app.other] = [app.other, app.p];
    app.range = null;
    render({ keep: true });
  },
  clearOther() {
    app.other = null;
    location.hash = "#/profile";
  },
};

/** The top of the first page, without touching the call tree below it. */
function redrawGlance() {
  document.querySelector(".glance")?.replaceWith(glance(app));
}

function route() {
  const [path, query = ""] = location.hash.replace(/^#\/?/, "").split("?");
  let parts = [];
  try {
    parts = path.split("/").filter(Boolean).map(decodeURIComponent);
  } catch { /* a mangled link opens the first page */ }
  if (parts[0] === "system") app.details = true;
  if (!parts.length || MOVED[parts[0]]) parts = ["profile"];
  return { path: parts, params: new URLSearchParams(query) };
}

// ---------------------------------------------------------------- opening

const picker = h("input", { type: "file", accept: ".willowprofile,.gz,.json", multiple: true, hidden: true });
document.body.append(picker);
let forOther = false;
picker.addEventListener("change", () => {
  const files = [...picker.files];
  picker.value = "";
  if (files.length) openFiles(files, forOther);
});
function pickFile(other = false) {
  forOther = other;
  picker.multiple = !other;
  picker.click();
}

async function openFiles(files, asOther = false) {
  if (!asOther && !app.p) waiting(`Opening ${files[0].name}…`);
  try {
    const loaded = [];
    for (const f of files.slice(0, 2)) loaded.push(await read(await f.arrayBuffer(), f.name));
    // Two files at once are a comparison, the older one first.
    loaded.sort((a, b) => a.from - b.from);
    if (asOther) app.other = loaded[0];
    else {
      app.p = loaded[0];
      app.other = loaded[1] ?? null;
      app.source = { file: files[0].name };
      app.range = null;
    }
    const to = app.other ? "#/compare" : "#/profile";
    if (location.hash === to) render();
    else location.hash = to;
  } catch (e) {
    const known = e instanceof ProfileError;
    if (!known) console.error(e);
    const message = known ? e.message : "Something in this file broke the viewer. Please report it together with the file.";
    if (app.p) toast(`${files[0].name}: ${message}`);
    else welcome({ title: `Can't open ${files[0].name}`, message });
  }
}

/** Keeps the file itself as well, for saving it again. */
async function read(data, name) {
  const p = await loadProfile(data);
  p.file = { data, name };
  return p;
}

const PLACE = new URL(".", location.href);

class Refused extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}
async function get(path) {
  const res = await fetch(new URL(path, PLACE), { credentials: "same-origin" });
  if (res.ok) return res;
  const why = await res.json().then((x) => (typeof x.error === "string" ? x.error.slice(0, 300) : ""), () => "");
  throw new Refused(res.status, why);
}
const REFUSED = {
  401: ["This link has expired", "The key in it is only good until the server restarts. Run /willow profiler open on the server and use the new link."],
  403: ["You can't see this profile", "The server refused the request. Open the link from /willow profiler open again."],
  404: ["This profile is gone", "It was deleted, or it is older than the time profiles are kept."],
  429: ["Too many requests", "Wait a minute, then load the page again."],
};

async function openRemote(source) {
  waiting(source.live ? "Reading the last minutes…" : "Loading the profile…");
  const path = source.live ? "v1/live" : source.report ? `api/profile/${encodeURIComponent(source.report)}` : `v1/profile/${encodeURIComponent(source.id)}`;
  try {
    app.p = await read(await (await get(path)).arrayBuffer(), `${source.id ?? source.report ?? "live"}.willowprofile`);
    app.source = source;
    render();
    if (source.live) keepFresh();
  } catch (e) {
    if (e instanceof Refused && e.status === 503 && source.live) welcome({ title: "No live data", message: "The background profiler is off on this server, or it has only just started. You can still record with /willow profiler start 120." });
    else if (e instanceof Refused) {
      const [title, message] = REFUSED[e.status] ?? ["The server couldn't send this profile", e.message || `It answered with error ${e.status}. Try again in a moment.`];
      welcome({ title, message });
    } else if (e instanceof ProfileError) welcome({ title: "Can't show this profile", message: e.message });
    else {
      console.error(e);
      welcome({ title: "The server doesn't answer", message: "Check that it is running and that you can reach it, then load the page again." });
    }
  }
}

/** The live view renews itself on pages that only show numbers. Call trees stay put so they don't jump while you read. */
function keepFresh() {
  setInterval(async () => {
    const { path } = route();
    if (document.hidden || !app.source?.live || app.range || path.length > 1 || !["profile", "regions", "slow"].includes(path[0])) return;
    try {
      const next = await read(await (await get("v1/live")).arrayBuffer(), "live.willowprofile");
      if (!app.source?.live) return;
      app.p = next;
      if (path[0] !== "profile") return render({ keep: true });
      redrawGlance();
      app.renew.hidden = false;
    } catch { /* the next round tries again */ }
  }, 10_000);
}

// ---------------------------------------------------------------- pages

function flipTheme() {
  const now = document.documentElement.dataset.theme ?? "dark";
  const next = now === "dark" ? "light" : "dark";
  document.documentElement.dataset.theme = next;
  try {
    localStorage.setItem("willow-theme", next);
  } catch { /* then it lasts until the page is closed */ }
  document.dispatchEvent(new Event("willow-theme"));
}

/** Saves the open profile, packed like the server writes it. */
async function save() {
  const { data, name } = app.p.file;
  const bytes = new Uint8Array(data);
  const packed = bytes[0] === 0x1f && bytes[1] === 0x8b ? new Blob([bytes]) : await new Response(new Blob([bytes]).stream().pipeThrough(new CompressionStream("gzip"))).blob();
  const url = URL.createObjectURL(packed);
  const a = h("a", { href: url, download: /\.willowprofile$/.test(name) ? name : `${app.p.id}.willowprofile`, hidden: true });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

const tool = (name, onclick, title, cls = "") => h(`button.text${cls}`, { type: "button", onclick, title }, name);
function top(menus) {
  const { p } = app;
  return h("header.top.centred", h("div.menus", menus), h("a.brand", { href: "./", title: "All profiles" }, h("img", { src: "icon.svg", alt: "", width: 22, height: 22 }), p ? h("span", h("b", p.server.version ? `Willow ${p.server.version}` : "Willow profile"), h("small", about(app))) : h("b", "Willow profiler")),
    menus ? null : h("div.top-tools", tool("Theme", flipTheme, "Switch between light and dark (T)")));
}

function waiting(message) {
  root.replaceChildren(top(), h("main.page", h("div.waiting", { role: "status" }, h("p", message), h("div.waiting-bar", h("i")))));
}

function welcome(error) {
  app.p = null;
  document.title = "Willow profiler";
  const list = h("div");
  root.replaceChildren(top(), h("main.page.welcome", error ? h("div.problem", { role: "alert" }, h("h1", error.title), h("p", error.message)) : h("h1", "Open a profile"),
    h("button.drop", { type: "button", onclick: () => pickFile() }, h("b", "Drop a .willowprofile file here, or choose one"), h("span", "Drop two to compare them. Files are read in your browser and are not sent anywhere.")),
    list,
    h("section.howto", h("h2", "Where do I get one?"), h("ol", h("li", "While the server lags, run ", h("code", "/willow profiler start 120"), " in the console or in the game."), h("li", "After two minutes, run ", h("code", "/willow profiler export"), "."), h("li", "Take the file from the ", h("code", "profiles"), " folder of the server.")))));
  savedProfiles(list);
}

/** On the website there is nothing to ask, that page isn't even allowed to connect to anything. */
const filesOnly = location.protocol === "file:" || "files" in document.documentElement.dataset;

/** A game server lists its recordings. Anywhere else this quietly finds nothing. */
async function savedProfiles(into) {
  if (filesOnly) return;
  let data;
  try {
    data = await (await get("v1/profiles")).json();
  } catch {
    return;
  }
  if (!Array.isArray(data?.profiles)) return;
  const rows = data.profiles.filter((x) => x && typeof x.id === "string").slice(0, 500);
  const n = (v) => (typeof v === "number" ? v : null);
  into.replaceChildren(h("section", h("div.section-head", h("h2", "On this server"), data.live === true ? h("a", { href: "?profile=live" }, "Show the last minutes") : null),
    rows.length ? h("ul.saved", rows.map((x) => {
      const s = x.summary ?? {};
      const issues = [n(s.critical) && `${s.critical} critical`, n(s.warnings) && `${s.warnings} ${s.warnings === 1 ? "warning" : "warnings"}`].filter(Boolean).join(", ");
      return h("li", h("a", { href: `?profile=${encodeURIComponent(x.id)}` }, h("b", utc(n(x.from))), h("span", `${KIND[x.kind] ?? "Profile"}, ${duration(x.to - x.from)}`), h("span", n(s.players) === null ? "" : `${num(s.players)} players`), h("span", n(s.msptP95) === null ? "" : `95% under ${ms(s.msptP95)}`), h("span", { class: n(s.critical) ? "bad" : n(s.warnings) ? "warn" : "none" }, issues || "nothing found")));
    })) : h("p.muted", "No recordings yet. They show up here after /willow profiler start.")));
}

function help() {
  const list = (rows) => h("dl.keys", rows.map(([k, v]) => h("div", h("dt", h("kbd", k)), h("dd", v))));
  const box = h("dialog.help", h("h2", "Keyboard"), list([["/", "Search, Enter goes to the next match"], ["1 to 4", "Go to a page"], ["I", "Server details"], ["O", "Open a profile"], ["C", "Compare with another"], ["T", "Switch between light and dark"], ["Esc", "Clear the search or the selected time"]]),
    h("h3", "In the call tree"), list([["Arrow keys", "Move, open and close"], ["Enter", "Open or close, with Shift the whole busiest path"], ["*", "Open everything below"], ["F", "Flame graph of this call"], ["B", "Bookmark, also Alt and click"], ["Ctrl C", "Copy the name"], ["Right click", "Everything else"]]),
    h("h3", "In the flame graph"), list([["Arrow keys", "Move between frames"], ["Enter", "Zoom in"], ["Backspace", "Go back"], ["Esc", "Show everything"]]),
    h("p.help-close", h("button.button", { type: "button", onclick: () => box.close() }, "Close")));
  box.addEventListener("close", () => box.remove());
  document.body.append(box);
  box.showModal();
}

function page({ path, params }) {
  const [name, id] = path;
  if (name === "regions") return id === undefined ? regions(app) : region(app, id);
  if (name === "slow") return id === undefined ? slowTicks(app) : slowTick(app, id);
  if (name === "memory") return memory(app);
  if (name === "compare") return compare(app, params);
  return profile(app, params);
}

function render({ keep = false } = {}) {
  if (!app.p) return;
  hideTip();
  const { p } = app;
  const at = route();
  const scroll = scrollY;
  const count = { regions: p.regions.filter((r) => r.dimension !== "global").length, slow: p.slowTicks.length };
  const here = at.path[0];
  const pages = [...TABS, ...(app.other || here === "compare" ? [["compare", "Compare"]] : [])];
  const openCompare = () => (app.other ? (location.hash = "#/compare") : pickFile(true));
  const menus = h("nav", { "aria-label": "Pages and actions" },
    dropdown("pages", { label: pages.find(([key]) => key === here)?.[1] ?? "Pages", sign: SIGNS[here] ?? SIGNS.profile, title: "Go to another page (1 to 4)", items: pages.map(([key, name], i) => ({ name, note: NOTES[key], icon: SIGNS[key], href: `#/${key}`, count: count[key], key: i < TABS.length ? String(i + 1) : null, current: key === here })) }),
    dropdown("actions", { label: "Actions", sign: SIGNS.actions, title: "Open, compare, save and share", items: [
      { name: "Open", note: "Another profile", icon: SIGNS.open, key: "O", run: () => pickFile() }, { name: "Compare", note: app.other ? "Back to the comparison" : "With another profile", icon: SIGNS.compare, key: "C", run: openCompare }, null,
      p.file ? { name: "Save", note: "As a file", icon: SIGNS.save, run: save } : false, app.source?.id ? { name: "Copy link", note: "To what you see now", icon: SIGNS.link, run: () => copy(location.href, "Copied the link to what you see now") } : false, p.file || app.source?.id ? null : false,
      { name: "Light or dark", icon: SIGNS.theme, key: "T", run: flipTheme }, { name: "Keyboard", icon: SIGNS.keys, key: "?", cls: "pointer-only", run: help },
    ].filter((x) => x !== false) }));
  const chosen = app.range && at.path[0] !== "compare" ? h("div.range", h("span", h("b", `${clock(app.range[0])} to ${clock(app.range[1])}`), " selected. The numbers, charts, slow ticks and pauses follow it."), h("button.text", { type: "button", onclick: () => app.setRange(null) }, "Show the whole recording")) : null;
  app.renew = app.source?.live ? h("button.quiet", { type: "button", hidden: true, title: "The call tree stays as it is until you ask for a new one", onclick: () => render({ keep: true }) }, "Show newer samples") : null;
  let body;
  try {
    body = page(at);
  } catch (e) {
    console.error(e);
    body = empty("This page can't be shown", "Something in the profile is not as expected. The other pages may still work.");
  }
  const first = here === "profile";
  const focused = document.activeElement?.closest?.("[data-dd]")?.dataset.dd;
  root.replaceChildren(...[top(menus), chosen, h("main.page", { id: "main", class: `page${first ? " wide" : ""}` }, body)].filter(Boolean));
  if (focused) document.getElementById(`dd-${focused}`)?.focus({ preventScroll: true });
  scrollTo(0, keep ? scroll : 0);
  document.title = `${TABS.find(([k]) => k === at.path[0])?.[1] ?? "Compare"}, Willow profiler`;
}

// ---------------------------------------------------------------- events

let drops = 0;
const dropping = (on) => document.documentElement.classList.toggle("dropping", on);
addEventListener("dragenter", (e) => {
  if (!e.dataTransfer?.types.includes("Files")) return;
  drops++;
  dropping(true);
});
addEventListener("dragleave", () => {
  drops = Math.max(0, drops - 1);
  if (!drops) dropping(false);
});
addEventListener("dragover", (e) => e.preventDefault());
addEventListener("drop", (e) => {
  e.preventDefault();
  drops = 0;
  dropping(false);
  const files = [...(e.dataTransfer?.files ?? [])];
  if (files.length) openFiles(files, !!app.p && route().path[0] === "compare");
});
addEventListener("popstate", () => render());
addEventListener("keydown", (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey || document.querySelector("dialog[open]") || e.target.closest?.("input, select, textarea")) return;
  const key = e.key.toLowerCase();
  if (key === "?") help();
  else if (key === "t") flipTheme();
  else if (key === "o") pickFile();
  else if (!app.p) return;
  else if (key === "i" && route().path[0] === "profile") app.toggleDetails();
  else if (key === "c") app.other ? (location.hash = "#/compare") : pickFile(true);
  else if (key === "escape" && app.range) app.setRange(null);
  else if (key === "/") {
    e.preventDefault();
    if (!document.querySelector("[data-find]")) {
      history.pushState(null, "", "#/profile");
      render();
    }
    document.querySelector("[data-find]")?.focus();
    document.querySelector("[data-find]")?.select();
  } else if (TABS[Number(key) - 1]) location.hash = `#/${TABS[Number(key) - 1][0]}`;
});

const q = new URLSearchParams(location.search);
const last = location.pathname.split("/").pop();
const id = q.get("profile") ?? (/^[A-Za-z0-9_-]{16,64}$/.test(last) ? last : null);
if (filesOnly) welcome();
else if (q.get("report")) openRemote({ report: q.get("report") });
else if (id === "live") openRemote({ live: true });
else if (id) openRemote({ id });
else welcome();
