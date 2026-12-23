// The front page: the map of regions, the config picker and the bars.
const $ = (s, from = document) => from.querySelector(s);
const still = matchMedia("(prefers-reduced-motion: reduce)");

// ---- regions

const map = $("#map");
if (map) {
  const ctx = map.getContext("2d");
  const lanes = [...document.querySelectorAll("#cores li i")];
  const CELL = 14, CORES = lanes.length, VIEW = 2;
  let cols, rows, owner, regions = [], split = true, visible = false, dragging = null, last = 0, load = [];
  const players = [];
  const css = (name) => getComputedStyle(map).getPropertyValue(name).trim();
  const tints = ["--r1", "--r2", "--r3", "--r4", "--r5", "--r6", "--r7", "--r8"];
  let ink = {};
  const theme = () => { ink = { grid: css("--line"), text: css("--text"), back: css("--card"), tints: tints.map(css) }; };

  function size() {
    const box = map.parentElement.getBoundingClientRect(), ratio = Math.min(2, devicePixelRatio || 1);
    cols = Math.floor(box.width / CELL); rows = Math.floor(box.height / CELL);
    map.width = box.width * ratio; map.height = box.height * ratio;
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    for (const p of players) { p.x = Math.min(p.x, cols - 1); p.y = Math.min(p.y, rows - 1); }
  }

  const add = (x, y) => {
    if (players.length >= 40) return;
    const turn = Math.random() * Math.PI * 2;
    players.push({ x, y, dx: Math.cos(turn), dy: Math.sin(turn), cost: 3 + Math.random() * 3, born: performance.now() });
  };
  function spread() {
    players.length = 0;
    const spots = [[.09, .2], [.13, .72], [.3, .42], [.47, .14], [.5, .8], [.67, .45], [.86, .18], [.89, .76]];
    for (const [x, y] of spots) for (let i = 0; i < 1 + (x * 100 % 3 | 0); i++) add(x * cols + Math.random() * 2 - 1, y * rows + Math.random() * 2 - 1);
  }

  /** Chunks around players that touch each other are one region, the way the server groups them. */
  function group() {
    owner = new Int16Array(cols * rows).fill(-1);
    for (const p of players) for (let dy = -VIEW; dy <= VIEW; dy++) for (let dx = -VIEW; dx <= VIEW; dx++) {
      const x = Math.floor(p.x) + dx, y = Math.floor(p.y) + dy;
      if (x >= 0 && y >= 0 && x < cols && y < rows) owner[y * cols + x] = -2;
    }
    const found = [];
    for (let start = 0; start < owner.length; start++) {
      if (owner[start] !== -2) continue;
      const region = { cells: 0, cost: 2.5, sum: [0, 0], players: 0 }, stack = [start];
      owner[start] = found.length;
      while (stack.length) {
        const c = stack.pop(), x = c % cols, y = c / cols | 0;
        region.cells++; region.sum[0] += x; region.sum[1] += y;
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
          const nx = x + dx, ny = y + dy, n = ny * cols + nx;
          if (nx >= 0 && ny >= 0 && nx < cols && ny < rows && owner[n] === -2) { owner[n] = found.length; stack.push(n); }
        }
      }
      found.push(region);
    }
    for (const p of players) {
      const r = found[owner[Math.floor(p.y) * cols + Math.floor(p.x)]];
      if (r) { r.cost += p.cost; r.players++; (r.members ??= []).push(p); }
    }
    // a region keeps its colour as long as most of its players are the same
    const used = new Set();
    for (const r of found.sort((a, b) => b.players - a.players)) {
      const votes = new Map();
      for (const p of r.members ?? []) if (p.tint != null) votes.set(p.tint, (votes.get(p.tint) ?? 0) + 1);
      r.tint = [...votes].sort((a, b) => b[1] - a[1]).map((v) => v[0]).find((c) => !used.has(c)) ?? tints.map((_, i) => i).find((i) => !used.has(i)) ?? 0;
      used.add(r.tint);
      for (const p of r.members ?? []) p.tint = r.tint;
    }
    // sorting moved them, so look the owner up again
    const at = new Map();
    for (const r of found) for (const p of r.members ?? []) at.set(owner[Math.floor(p.y) * cols + Math.floor(p.x)], r);
    regions = found;
    owner = Array.from(owner, (o) => at.get(o));
  }

  function step(dt) {
    for (const p of players) {
      if (p === dragging) continue;
      p.dx += (Math.random() - .5) * dt * 3; p.dy += (Math.random() - .5) * dt * 3;
      if (p.goal) { p.dx += (p.goal[0] - p.x) * dt * .8; p.dy += (p.goal[1] - p.y) * dt * .8; if (Math.hypot(p.goal[0] - p.x, p.goal[1] - p.y) < 2.5) p.goal = null; }
      const v = Math.hypot(p.dx, p.dy) || 1, speed = p.goal ? 7 : .75;
      p.dx /= v; p.dy /= v;
      p.x += p.dx * dt * speed; p.y += p.dy * dt * speed;
      if (p.x < 1 || p.x > cols - 1) p.dx *= -1;
      if (p.y < 1 || p.y > rows - 1) p.dy *= -1;
      p.x = Math.max(0, Math.min(cols - 1, p.x)); p.y = Math.max(0, Math.min(rows - 1, p.y));
    }
  }

  function draw(time) {
    ctx.clearRect(0, 0, map.width, map.height);
    ctx.fillStyle = ink.grid;
    for (let y = 0; y <= rows; y++) for (let x = 0; x <= cols; x++) ctx.fillRect(x * CELL, y * CELL, 1.5, 1.5);
    for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
      const r = owner[y * cols + x];
      if (!r) continue;
      ctx.fillStyle = ink.tints[split ? r.tint : 0];
      ctx.globalAlpha = .34;
      ctx.fillRect(x * CELL + 1, y * CELL + 1, CELL - 1, CELL - 1);
      ctx.globalAlpha = 1;
      const same = (nx, ny) => nx >= 0 && ny >= 0 && nx < cols && ny < rows && owner[ny * cols + nx] === r;
      if (!same(x, y - 1)) ctx.fillRect(x * CELL, y * CELL - 1, CELL, 2);
      if (!same(x, y + 1)) ctx.fillRect(x * CELL, (y + 1) * CELL - 1, CELL, 2);
      if (!same(x - 1, y)) ctx.fillRect(x * CELL - 1, y * CELL, 2, CELL);
      if (!same(x + 1, y)) ctx.fillRect((x + 1) * CELL - 1, y * CELL, 2, CELL);
    }
    for (const p of players) {
      const grow = Math.min(1, (time - p.born) / 220), s = 8 * grow;
      ctx.fillStyle = ink.back; ctx.fillRect((p.x + .5) * CELL - s / 2 - 2, (p.y + .5) * CELL - s / 2 - 2, s + 4, s + 4);
      ctx.fillStyle = ink.text; ctx.fillRect((p.x + .5) * CELL - s / 2, (p.y + .5) * CELL - s / 2, s, s);
    }
  }

  const tps = $("#tps"), mspt = $("#mspt"), say = $("#map-say");
  function cores() {
    // each region goes to the core that has the least to do, or all of them to the only one there is
    load = lanes.map(() => []);
    const order = [...regions].sort((a, b) => b.cost - a.cost);
    for (const r of order) {
      const total = (l) => l.reduce((n, x) => n + x.cost, 0);
      const lane = split ? load.reduce((a, b) => total(b) < total(a) ? b : a) : load[0];
      lane.push(r);
    }
    let worst = 0;
    lanes.forEach((bar, i) => {
      const sum = load[i].reduce((n, r) => n + r.cost, 0);
      worst = Math.max(worst, sum);
      const parts = load[i].map((r) => `<b style="width:${Math.min(100, r.cost)}%;background:var(${tints[split ? r.tint : 0]})"></b>`).join("");
      if (bar.dataset.now !== parts) { bar.innerHTML = parts; bar.dataset.now = parts; }
      bar.parentElement.classList.toggle("late", sum > 50);
    });
    const now = Math.min(20, 1000 / Math.max(50, worst));
    tps.textContent = now.toFixed(1); mspt.textContent = Math.round(worst);
    tps.parentElement.classList.toggle("bad", now < 19.5);
    const n = regions.length;
    say.textContent = !players.length ? "Click the map to add a player." : split
      ? `${players.length} players in ${n} ${n === 1 ? "region" : "regions"}, spread over ${load.filter((l) => l.length).length} cores.`
      : `${players.length} players, and one core has to do all of it.`;
  }

  let slow = 0;
  function tick(time) {
    if (!visible) return;
    const dt = Math.min(.05, (time - last) / 1000);
    last = time;
    if (!still.matches) step(dt);
    if (cols > 0) { group(); draw(time); if (time - slow > 240) { slow = time; cores(); } }
    requestAnimationFrame(tick);
  }

  const cell = (e) => { const b = map.getBoundingClientRect(); return [(e.clientX - b.left) / CELL - .5, (e.clientY - b.top) / CELL - .5]; };
  map.addEventListener("pointerdown", (e) => {
    const [x, y] = cell(e);
    dragging = players.find((p) => Math.hypot(p.x - x, p.y - y) < 1.3) ?? null;
    if (dragging) map.setPointerCapture(e.pointerId); else add(x, y);
  });
  map.addEventListener("pointermove", (e) => { if (dragging) [dragging.x, dragging.y] = cell(e).map((v, i) => Math.max(0, Math.min((i ? rows : cols) - 1, v))); });
  for (const type of ["pointerup", "pointercancel"]) map.addEventListener(type, () => { dragging = null; });
  $("#gather").onclick = () => players.forEach((p) => { p.goal = [cols / 2, rows / 2]; });
  $("#spread").onclick = () => players.forEach((p, i) => { p.goal = [(.08 + (i * .618 % 1) * .84) * cols, (.12 + (i * .371 % 1) * .76) * rows]; });
  $("#more").onclick = () => { for (let i = 0; i < 5; i++) add(Math.random() * cols, Math.random() * rows); };
  for (const input of document.querySelectorAll("[name=threads]")) input.onchange = () => { split = input.value === "all"; cores(); };
  document.addEventListener("willow-theme", theme);
  theme(); size(); spread();
  new ResizeObserver(size).observe(map.parentElement);
  new IntersectionObserver(([e]) => {
    if (e.isIntersecting && !visible) { visible = true; last = performance.now(); requestAnimationFrame(tick); }
    visible = e.isIntersecting;
  }).observe(map);
}

// ---- config picker

const goals = {
  bases: { file: "willow-worlds.yml", what: "Beds are only sent to players within 16 blocks. Everyone else gets air, in every packet.", lines: ["hidden-blocks:", "+   enabled: true", "    distance: 16.0", "    blocks:", '    - "#minecraft:beds"'] },
  pvp: { file: "willow.yml", what: "Knockback and end crystals react to what a player with a high ping really sees on their screen.", lines: ["combat:", '+   kb-sync-mode: "ARRIVAL"', "+   fast-crystals-enabled: true", "+   consistent-unbreaking: true", "    immediate-combat-flush: true"] },
  lag: { file: "willow.yml", what: "Willow finds the few chunks that slow a region down, warns your staff and pauses only that spot.", lines: ["lag-machines:", "+   enabled: true", "    stop: true", "    overloaded-tick-millis: 50.0", "    machine-tick-millis: 10.0"] },
  disk: { file: "willow.yml", what: "Worlds move to the smaller .willow files while the server runs. Your old files are kept.", lines: ["chunk-storage:", '+   format: "WILLOW"', "    verify-writes: true", "+   background-migration-chunks-per-second: 50", "    compression-level: 6"] },
  crowd: { file: "willow.yml", what: "While a region is overloaded, idle mobs think less often. Mobs that fight, or are ridden, never do.", lines: ["dynamic-activation:", "    enabled: true", "+   slow-down-when-overloaded: true", "    overloaded-tick-millis: 40.0"] },
};
const picker = $("#picker");
if (picker) {
  const screen = $("#lines"), name = $("#file"), what = $("#what");
  const show = (key) => {
    const goal = goals[key];
    name.textContent = "config/" + goal.file; what.textContent = goal.what;
    screen.replaceChildren(...goal.lines.map((text, i) => {
      const row = document.createElement("div"), on = text[0] === "+";
      const [, space, key2, rest] = /^(\s*)(-|[\w-]+:)\s?(.*)$/.exec(on ? " " + text.slice(1) : text);
      row.className = on ? "row on" : "row";
      row.style.setProperty("--i", i);
      row.append(space, Object.assign(document.createElement("b"), { textContent: key2 }), " ", Object.assign(document.createElement("span"), { textContent: rest }));
      return row;
    }));
  };
  picker.addEventListener("change", (e) => show(e.target.value));
  show($("input:checked", picker).value);
}

// ---- bars grow once, when they come into view

const bars = $("#bars");
if (bars) new IntersectionObserver(([e], me) => { if (e.isIntersecting) { bars.classList.add("in"); me.disconnect(); } }, { threshold: .35 }).observe(bars);
