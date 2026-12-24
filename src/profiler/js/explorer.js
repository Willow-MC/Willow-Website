// Where the time goes: the call tree, flat, by plugin or as a flame graph, with one bar of controls above it. The profile
// page, regions, slow ticks and memory all use this, so they work the same.
import { choice, copy, empty, h } from "./dom.js";
import { flame } from "./flame.js";
import { menu } from "./menu.js";
import { MARK, icon, size, treeView } from "./treeview.js";
import { find, kidsOf, methods, openForMatches, plugins, threads, trail } from "./nodes.js";
import { note } from "./notes.js";
import { ms, num, pct } from "./core/format.js";
import { byPlugin, getTree, path, regroup, treeLabel } from "./core/tree.js";
import { margin, samplesOf } from "./core/noise.js";

const KIND_VAR = { minecraft: "--f-minecraft", willow: "--f-willow", plugin: "--f-plugin", java: "--f-java", native: "--f-native" };
const KIND_NAME = { minecraft: "Minecraft and Paper", willow: "Willow", plugin: "Plugins", java: "Java and libraries", native: "Native code" };
const VIEWS = [["tree", "All"], ["flat", "Flat"], ["plugins", "Plugins"], ["flame", "Flame graph"]];
/** Names used in older links. */
const OLD = { hot: "flat", all: "tree" };

/** The six plugins with the most time get a colour each; it stays theirs on every page of this profile. */
function pluginColours(p) {
  if (p.pluginColours) return p.pluginColours;
  const main = getTree(p, "cpu:all") ?? getTree(p, p.trees.keys().next().value);
  const map = new Map();
  if (main) byPlugin(p, main).slice(0, 6).forEach((x, i) => map.set(x.plugin, `--p${i + 1}`));
  return (p.pluginColours = map);
}

const small = () => innerWidth <= 760;
const settings = { colour: "kind", share: "thread", packages: null, down: true, bySelf: true, together: true };
const packages = () => settings.packages ?? !small();

/** The scope in the address: nothing for all threads side by side, or the name of one tree. */
function scopes(p, name, pick) {
  const KINDS = [["cpu:all", ""], ["cpu:region:", "Regions"], ["cpu:group:", "Threads"], ["lock:", "Other"], ["slow:", "Slow ticks"]];
  const names = [...p.trees.keys()].filter((x) => !x.startsWith("alloc:"));
  const order = new Map(p.regions.map((r, i) => [`cpu:region:${r.id}`, i]));
  const title = (x) => (x.startsWith("lock:") ? "Waiting for locks" : x === "cpu:all" ? "All threads together" : treeLabel(p, x));
  const option = (x) => h("option", { value: x, selected: x === name }, title(x));
  const rest = names.filter((x) => !KINDS.some(([k]) => x.startsWith(k)));
  return h("select.scope", { "aria-label": "Which threads", onchange: (e) => pick(e.target.value) }, h("option", { value: "", selected: !name }, "Every thread"), KINDS.map(([k, label]) => {
    const list = names.filter((x) => x.startsWith(k)).sort((a, b) => (order.get(a) ?? 0) - (order.get(b) ?? 0));
    return !list.length ? null : label ? h("optgroup", { label }, list.map(option)) : list.map(option);
  }), rest.length ? h("optgroup", { label: "More" }, rest.map(option)) : null);
}

export function explorer(p, name, { main = false, query = "", view, group, node, range, onState, onScope, more } = {}) {
  const base = getTree(p, name || "cpu:all") ?? getTree(p, [...p.trees.keys()].find((x) => x.startsWith("cpu:")));
  if (!base?.total) return empty("No samples here", "The profile has no call tree for this part. It was idle, or the recording was too short to catch it running.");
  const wanted = OLD[view] ?? view;
  const state = { view: VIEWS.some(([v]) => v === wanted) ? wanted : "tree", group: ["package", "plugin"].includes(group) ? group : "none", query };
  if (state.group === "plugin" && query && !view) Object.assign(state, { view: "plugins", group: "none" });
  const memory = (p.treeStates ??= new Map());
  const marks = (p.marks ??= new Set());
  const colours = pluginColours(p);
  const colourOf = (l) => (settings.colour === "plugin" ? (l.p !== null ? colours.get(l.p) ?? "--f-plugin" : "--f-plain") : KIND_VAR[l.k] ?? "--f-java");
  const tooFew = samplesOf(p, base);

  let current;
  let views;
  let start = null;
  const [startTree, startAt] = (node ?? "").split("~");
  if (startTree && getTree(p, startTree)) start = { name: startTree, i: Number(startAt) || 0 };

  // ---------------------------------------------------------------- the bar

  const input = h("input", { type: "search", placeholder: "Search methods, classes, plugins", "aria-label": "Search methods, classes and plugins", value: query, spellcheck: "false", "data-find": main ? "main" : "" });
  const count = h("span.found", { "aria-live": "polite" });
  const options = h("div.tree-options");
  const bar = h("div.tree-bar");
  const heads = h("div.ct-heads");
  const stage = h("div.stage");
  const foot = h("div.inspect", { hidden: true });
  const root = h("section.explorer", { "aria-label": "Where the time goes", class: `explorer${main ? " main" : ""}` });
  let timer;
  input.addEventListener("input", () => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      state.query = input.value;
      if (state.view === "flame") current.find(state.query);
      else draw();
      report();
      if (stage.getBoundingClientRect().top < 0) root.scrollIntoView();
      onState?.({ query: state.query });
    }, 90);
  });
  input.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && input.value) {
      input.value = "";
      input.dispatchEvent(new Event("input"));
      e.stopPropagation();
    } else if (e.key === "Enter" || e.key === "ArrowDown") {
      e.preventDefault();
      e.key === "Enter" ? nextMatch(e.shiftKey ? -1 : 1) : current?.element?.focus({ preventScroll: true });
    }
  });

  /** Enter walks through the matches from the largest thread down. */
  function nextMatch(by) {
    if (!views || !state.query.trim()) return;
    const hits = [];
    const collect = (row) => {
      if (row.hit) hits.push(row);
      if (views.open.has(row)) kidsOf(row).forEach(collect);
    };
    views.roots.forEach(collect);
    const list = hits.length ? hits : views.roots;
    if (!list.length) return;
    const at = list.indexOf(views.selected);
    current.select(list[at < 0 ? 0 : (at + by + list.length) % list.length], { centre: true });
  }

  function report() {
    if (!state.query.trim()) return count.replaceChildren();
    if (state.view === "flat") return (count.textContent = `${num(views.roots.length)} ${views.roots.length === 1 ? "method" : "methods"}`);
    const found = find(p, currentTree(), state.query);
    count.textContent = found.count ? `${pct(found.share)} in ${num(found.count)} ${found.count === 1 ? "place" : "places"}` : "No match";
  }

  const pickView = (v, refocus) => {
    if (v === state.view) return;
    state.view = v;
    if (v !== "flame") start = null;
    onState?.({ view: v === "tree" ? "" : v, node: start && v === "flame" ? `${start.name}~${start.i}` : "" });
    draw();
    controls();
    report();
    if (refocus) bar.querySelector(".views [aria-checked='true']")?.focus();
  };
  const pickSetting = (key, value, refocus) => {
    settings[key] = value;
    draw();
    controls();
    report();
    if (refocus) options.querySelector(`[data-set="${key}"] [aria-checked="true"]`)?.focus();
  };
  const option = (key, label, list) => {
    const el = choice(label, list, settings[key], (v, refocus) => pickSetting(key, v, refocus));
    el.dataset.set = key;
    return el;
  };
  const select = (label, value, list, pick) => h("label.pick", h("span", label), h("select", { onchange: (e) => pick(e.target.value) }, list.map(([v, t]) => h("option", { value: v, selected: value === v }, t))));

  let zoomed = null;
  function controls() {
    const v = choice("View", VIEWS.filter(([k]) => k !== "plugins" || p.plugins.length), state.view, pickView);
    v.classList.add("views");
    const flameNow = state.view === "flame";
    options.replaceChildren(...[
      state.view === "flat" ? [option("down", "Open a method to see", [[true, "Top down"], [false, "Bottom up"]]), option("bySelf", "Sort by", [[false, "Total"], [true, "Self"]])] : null,
      state.view === "plugins" ? option("together", "The same method called from different places", [[true, "Merge"], [false, "Separate"]]) : null,
      flameNow ? [h("button.icon-button", { type: "button", disabled: !zoomed?.back, title: "Back (Backspace)", "aria-label": "Back", onclick: () => current.back() }, icon("M10 3 5 8l5 5", "icon line")),
        h("button.icon-button", { type: "button", disabled: !zoomed?.forward, title: "Forward", "aria-label": "Forward", onclick: () => current.forward() }, icon("m6 3 5 5-5 5", "icon line")),
        h("button.text", { type: "button", disabled: !zoomed?.zoom, onclick: () => current.reset() }, "Show all"), h("button.quiet", { type: "button", onclick: () => pickView("tree") }, "Exit flame graph")] : null,
      marks.size && state.view === "tree" ? h("button.quiet", { type: "button", title: "Go to the next bookmark", onclick: nextMark }, icon(MARK, "ct-mark"), `${marks.size}`, h("span.sr", marks.size === 1 ? "bookmark" : "bookmarks")) : null, display,
      more,
    ].flat().filter(Boolean));
    bar.replaceChildren(...[v, main ? scopes(p, name, onScope) : null, h("div.find", input, count), h("div.grow"), options].filter(Boolean));
    panel.replaceChildren(...[
      state.view === "tree" || views?.ticks ? select("Show", state.view !== "tree" && settings.share === "all" ? "thread" : settings.share, [["thread", state.view === "tree" ? "percent of the thread" : "percent"], state.view === "tree" ? ["all", "percent of everything"] : null, ["tick", "milliseconds per tick"]].filter(Boolean), (x) => pickSetting("share", x)) : null,
      state.view === "flame" ? select("Colours show", settings.colour, [["kind", "where code comes from"], ["plugin", "which plugin it is"]], (x) => pickSetting("colour", x)) : null,
      state.view === "tree" || state.view === "flame" ? select("Fold together", state.group, [["none", "nothing"], ["package", "calls inside a package"], ["plugin", "calls inside a plugin"]], (x) => {
        state.group = x;
        start = null;
        onState?.({ group: x === "none" ? "" : x, node: "" });
        draw();
        controls();
        report();
      }) : null,
      state.view !== "flame" ? h("label.check", h("input", { type: "checkbox", checked: packages(), onchange: (e) => pickSetting("packages", e.target.checked) }), "Show packages") : null,
    ].filter(Boolean));
    heads.hidden = flameNow;
    const sorted = (self) => (state.view === "flat" && settings.bySelf === self ? " ↓" : null);
    heads.replaceChildren(h("span.grow", state.view === "flat" ? (settings.down ? "Method, open it to see what it calls" : "Method, open it to see who calls it") : state.view === "plugins" ? "Plugin, with everything it calls" : main && !name ? base.name === "cpu:all" && p.regions.length ? "Regions, slowest first, then the other threads" : "Threads" : treeLabel(p, base.name)),
      h("span.ct-cols", h("span.ct-short", "Share"), h("span.ct-time", base.unit === "bytes" ? "Size" : "Time", sorted(false)), h("span.ct-self", { title: "Spent in the method itself, without what it calls" }, "Self", sorted(true)), h("span.ct-bar", "Share")));
  }
  const panel = h("div.pop");
  const display = h("details.display", h("summary.quiet", "Display"), panel);
  display.addEventListener("keydown", (e) => {
    if (e.key !== "Escape" || !display.open) return;
    display.open = false;
    display.firstChild.focus();
    e.stopPropagation();
  });
  display.addEventListener("focusout", (e) => {
    if (e.relatedTarget && !display.contains(e.relatedTarget)) display.open = false;
  });
  const outside = (e) => {
    if (!root.isConnected) return document.removeEventListener("pointerdown", outside);
    if (!display.contains(e.target)) display.open = false;
  };
  document.addEventListener("pointerdown", outside);

  // ---------------------------------------------------------------- what is shown

  const flameTree = () => regroup(p, start ? getTree(p, start.name) : base, state.group);
  const currentTree = () => (state.view === "flame" ? flameTree() : regroup(p, base, state.view === "tree" ? state.group : "none"));

  /** Opens what most people would open first: the slowest region, down to where its time splits up. */
  function openFirst(rows, open) {
    const walk = (row, left) => {
      if (row.leaf || !left) return;
      open.add(row);
      const kids = kidsOf(row);
      for (const k of kids) if (kids.length === 1 || k.main / k.base > 0.3) walk(k, left - 1);
    };
    if (rows[0]) walk(rows[0], 40);
  }

  function rowsNow() {
    const { query: q } = state;
    const key = [name, state.view, state.group, q.trim().toLowerCase(), state.view === "flat" ? `${settings.down}${settings.bySelf}` : state.view === "plugins" ? settings.together : ""].join("\u0000");
    const had = memory.get(key);
    const roots = state.view === "flat" ? had?.roots ?? methods(base, { down: settings.down, bySelf: settings.bySelf, query: q, p })
      : state.view === "plugins" ? had?.roots ?? plugins(p, base, { together: settings.together, query: q })
        : threads(p, { name, group: state.group, query: q, range });
    if (had) return Object.assign(had, { roots });
    const next = { roots, open: new Set(), selected: null, single: !!name && state.view === "tree", ticks: /^cpu:region:/.test(base.name) ? p.regions.find((r) => base.name === `cpu:region:${r.id}`)?.ticks : null };
    if (state.view === "tree") q.trim() ? openForMatches(roots, next.open) : openFirst(roots, next.open);
    if (memory.size > 40) memory.delete(memory.keys().next().value);
    memory.set(key, next);
    return next;
  }

  function draw() {
    current = null;
    foot.hidden = true;
    zoomed = null;
    stage.replaceChildren();
    if (state.view === "flame") {
      views = null;
      const tree = flameTree();
      current = flame({
        tree, colourOf, title: treeLabel(p, tree.name), query: state.query, find: (t, q) => find(p, t, q), start: start && state.group === "none" ? start.i : 0, samples: samplesOf(p, tree), height: Math.max(380, innerHeight - (small() ? 260 : 170)),
        onSelect: (i) => inspect(i > 0 ? { tree, i, label: tree.labels[tree.method[i]], value: tree.value[i], self: tree.self[i], base: tree.total } : null),
        onMenu: (i, x, y, back) => menu(x, y, [["Zoom in", () => current.zoom(i), "Enter"], i > 0 && state.group === "none" ? ["Show in the call tree", () => showInTree(tree.name, i)] : null, null, ...copies(tree, i)], back),
        onState: (st) => {
          zoomed = st;
          controls();
        },
      });
      stage.replaceChildren(current.element, legend(tree));
      return;
    }
    views = rowsNow();
    if (!views.roots.length) {
      stage.replaceChildren(state.query.trim() ? empty("No match", `Nothing here contains “${state.query.trim()}”.`) : empty(state.view === "plugins" ? "No plugin showed up" : "No samples here", state.view === "plugins" ? "None of the samples was in the code of a plugin, so plugins are not what slows this down." : null));
      return;
    }
    current = treeView({
      p, state: views, share: settings.share, packages: packages(), marked: (r) => marks.has(keyOf(r)), onSelect: inspect, onMenu: rowMenu, onMark: mark, onKey: rowKey,
      edges: () => [heads.getBoundingClientRect().bottom > 0 ? bar.offsetHeight + heads.offsetHeight : 0, foot.hidden ? 0 : foot.offsetHeight], label: VIEWS.find(([v]) => v === state.view)[1] === "All" ? "Call tree" : VIEWS.find(([v]) => v === state.view)[1],
    });
    stage.replaceChildren(current.element, ...(state.view === "plugins" ? [quietPlugins()] : []));
    if (views.selected) inspect(views.selected);
  }

  /** Plugins without a single sample are worth a line: people look for them. */
  function quietPlugins() {
    const seen = new Set(views.roots.map((r) => r.label.p));
    const rest = p.plugins.filter((_, i) => !seen.has(i));
    return state.query.trim() || !rest.length ? "" : h("p.caption", `${num(rest.length)} ${rest.length === 1 ? "plugin has" : "plugins have"} no samples here: ${rest.slice(0, 40).map((x) => x.name).join(", ")}${rest.length > 40 ? " and more" : ""}.`);
  }

  function legend(tree) {
    const used = new Set(tree.method);
    const list = settings.colour === "plugin" ? [...colours].map(([i, c]) => [c, p.plugins[i].name]).concat([["--f-plain", "Not a plugin"]])
      : Object.keys(KIND_VAR).filter((k) => tree.labels.some((l, m) => l.k === k && l.full !== "all" && used.has(m))).map((k) => [KIND_VAR[k], KIND_NAME[k]]);
    return h("div.key", list.map(([c, t]) => h("span", h("i.swatch", { style: { background: `var(${c})` } }), t)));
  }

  // ---------------------------------------------------------------- one call

  const real = (row) => row.i >= 0 && !row.thread && state.group === "none";
  const keyOf = (row) => (real(row) ? `${row.tree.name}~${row.i}` : null);
  const pathOf = (tree, i) => path(tree, i).slice(1).map((n) => tree.labels[tree.method[n]].full);
  const copies = (tree, i) => (i > 0 ? [["Copy name", () => copy(tree.labels[tree.method[i]].full, "Copied the name"), "Ctrl C"], ["Copy call path", () => copy(pathOf(tree, i).join("\n"), "Copied the call path")]] : []);

  function mark(row) {
    const k = keyOf(row);
    if (!k) return;
    marks.has(k) ? marks.delete(k) : marks.add(k);
    onState?.({ marks: [...marks].join(",") });
    current.refresh();
    controls();
    inspect(row);
  }

  function showFlame(tree, i) {
    start = { name: tree, i };
    pickView("flame");
  }
  /** Finds the row of a call, however deep it is, and opens everything above it. */
  function showInTree(tree, i, centre = true) {
    if (!(i > 0 && i < getTree(p, tree)?.size)) return false;
    state.query = input.value = "";
    start = null;
    if (state.view !== "tree" || state.group !== "none") {
      Object.assign(state, { view: "tree", group: "none" });
      onState?.({ view: "", group: "", query: "", node: "" });
    }
    draw();
    controls();
    report();
    let row = views.roots.find((r) => r.name === tree);
    if (!row) return false;
    for (const n of path(getTree(p, tree), i).slice(1)) row = kidsOf(row).find((r) => r.i === n) ?? row;
    current.reveal(row, { centre, show: centre });
    if (centre) current.element.focus({ preventScroll: true });
    return true;
  }
  let markAt = -1;
  function nextMark() {
    const list = [...marks];
    for (let n = 0; n < list.length; n++) {
      markAt = (markAt + 1) % list.length;
      const [tree, i] = list[markAt].split("~");
      if (views?.roots.some((r) => r.name === tree)) return showInTree(tree, Number(i));
    }
  }

  function rowMenu(row, x, y, back) {
    const flameable = row.i >= 0 && row.tree && state.group === "none";
    menu(x, y, [
      flameable ? ["View as flame graph", () => showFlame(row.tree.name, row.i), "F"] : null,
      keyOf(row) ? [marks.has(keyOf(row)) ? "Remove bookmark" : "Bookmark", () => mark(row), "B"] : null,
      state.view !== "tree" && row.i > 0 ? ["Show in the call tree", () => showInTree(row.tree.name, row.i)] : null, null,
      row.leaf ? null : ["Open the busiest path", () => current.openHot(row), "Shift Enter"], row.leaf ? null : ["Open everything below", () => current.openAll(row), "*"], row.leaf ? null : ["Close everything below", () => current.closeAll(row)], null,
      row.thread ? null : ["Find every place it is called", () => {
        input.value = row.label.full;
        input.dispatchEvent(new Event("input"));
      }],
      ...(row.i > 0 ? copies(row.tree, row.i) : [["Copy name", () => copy(row.label.full, "Copied the name"), "Ctrl C"]]),
    ], back);
  }
  function rowKey(key, row) {
    if (key === "copy") copy(row.label.full, "Copied the name");
    else if (key === "b" && keyOf(row)) mark(row);
    else if (key === "f" && row.i >= 0 && state.group === "none") showFlame(row.tree.name, row.i);
    else return false;
    return true;
  }

  function inspect(row) {
    foot.hidden = !row;
    if (!row) return;
    const { tree, i, label } = row;
    const x = row.value / row.base;
    const samples = samplesOf(p, tree);
    const about = row.thread ? null : note(label);
    const ups = i > 0 ? path(tree, i).slice(1, -1) : row.up ? trail(row).slice(0, -1) : [];
    const upName = (u) => (typeof u === "number" ? tree.labels[tree.method[u]].short : u.label.short);
    const parent = typeof ups.at(-1) === "number" ? tree.value[ups.at(-1)] : row.up?.main;
    const ticks = (row.root ?? row).ticks;
    foot.replaceChildren(h("div.inspect-main", h("div.inspect-name", h("b.mono", { title: label.full }, label.short), label.pkg ? h("span.pkg.mono", label.pkg) : null),
      about ? h("p.inspect-note", about) : ups.length ? h("p.inspect-note.trail", { title: ups.map(upName).join("\n") }, "in ", ups.slice(-3).reverse().map(upName).join(" ← ")) : null),
    h("dl.inspect-facts", [
      ["Total", `${pct(x)}`, size(row.value, tree.unit)], row.self === null || row.self === undefined ? null : ["Self", pct(row.self / row.base), size(row.self, tree.unit)],
      parent && ups.length ? ["Of its caller", pct(row.main / parent, 0)] : null, ticks ? ["Per tick", ms(row.value / ticks)] : null,
      samples && x < 0.995 && x > 0 ? ["Can be off by", `± ${pct(margin(x, samples))}`] : null, label.lines?.length === 1 ? ["Line", label.lines[0]] : null,
    ].filter(Boolean).map(([k, v, extra]) => h("div", { class: k === "Can be off by" || k === "Line" ? "wide-only" : null }, h("dt", k), h("dd", v, extra ? h("span", ` ${extra}`) : null)))),
    h("div.inspect-tools", state.view !== "flame" && i >= 0 && state.group === "none" ? h("button.quiet", { type: "button", onclick: () => showFlame(tree.name, i) }, "Flame graph") : null,
      state.view === "flame" && i > 0 && state.group === "none" ? h("button.quiet", { type: "button", onclick: () => showInTree(tree.name, i) }, "Show in the tree") : null,
      state.view !== "flame" && keyOf(row) ? h("button.quiet", { type: "button", "aria-pressed": String(marks.has(keyOf(row))), onclick: () => mark(row) }, marks.has(keyOf(row)) ? "Bookmarked" : "Bookmark") : null,
      h("button.icon-button", { type: "button", title: "Close", "aria-label": "Close", onclick: () => {
        foot.hidden = true;
      } }, icon("m4 4 8 8M12 4l-8 8", "icon line"))));
  }

  const notes = [];
  if (tooFew !== null && tooFew < 200) notes.push(`Only about ${num(tooFew)} samples. Small shares here are chance, so trust the big ones only.`);
  if (base.skipped > 0) notes.push(`${num(base.skipped)} entries of this tree were damaged or over the limit and are left out.`);
  const missing = base.fileTotal ? 1 - base.total / base.fileTotal : 0;
  if (missing > 0.02) notes.push(`${pct(missing)} of the time is in calls too small to be in the file.`);
  root.append(h("div.tree-top", bar, heads), notes.length ? h("p.caution", notes.join(" ")) : "", stage, foot);
  draw();
  controls();
  report();
  if (marks.size && main && !p.marksShown && state.view === "tree" && !state.query) {
    p.marksShown = true;
    // Someone sent a link with bookmarks: open all of them and go to the first.
    queueMicrotask(() => {
      for (const m of [...marks].reverse()) {
        const [tree, i] = m.split("~");
        showInTree(tree, Number(i), m === [...marks][0]);
      }
    });
  }
  return root;
}
