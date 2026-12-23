// The willow at the top of the page. Everything is drawn in the pixels of the logo, then scaled up as a whole.
const canvas = document.querySelector("#willow");
const hero = canvas?.closest(".hero");
const still = matchMedia("(prefers-reduced-motion: reduce)");
const WATER = 137; // the row of the logo where the bank ends

if (canvas) start().catch(() => hero.classList.add("no-tree"));

async function start() {
  const image = new Image();
  image.src = canvas.dataset.src;
  await image.decode();
  const TW = image.width, TH = image.height;
  const sketch = document.createElement("canvas");
  sketch.width = TW; sketch.height = TH;
  const pen = sketch.getContext("2d", { willReadFrequently: true });
  pen.drawImage(image, 0, 0);
  const tree = pen.getImageData(0, 0, TW, TH).data;

  // what hangs from the crown moves, more the further down it hangs. Wood and grass stand still
  const hang = new Float32Array(TW * TH);
  const leaf = (x, y) => {
    if (x < 0 || y < 0 || x >= TW || y >= 126) return false;
    const i = (y * TW + x) * 4;
    return tree[i + 3] > 0 && tree[i + 1] > tree[i] + 4;
  };
  for (let x = 0; x < TW; x++) {
    let top = -1;
    for (let y = 0; y < 126; y++) {
      if (!leaf(x, y)) continue;
      if (top < 0) top = y;
      hang[y * TW + x] = Math.min(1, Math.max(0, (y - Math.max(top, 26)) / 82)) ** 1.35;
    }
  }

  const ctx = canvas.getContext("2d");
  const loose = [];
  let W, H, S, left, line, frame, sky, light, streaks = [];
  let wind = 0, push = 0, mouse = null, last = 0, running = false, visible = true;

  const color = (name) => {
    const c = document.createElement("canvas").getContext("2d");
    c.fillStyle = getComputedStyle(hero).getPropertyValue(name).trim();
    c.fillRect(0, 0, 1, 1);
    return [...c.getImageData(0, 0, 1, 1).data];
  };

  function layout() {
    const box = hero.getBoundingClientRect();
    const narrow = box.width < 900;
    const room = narrow ? Math.min(box.width * 0.86, 420) : Math.min(box.width * 0.44, 640, (box.height - 60) * 0.98);
    S = Math.max(2, Math.round(room / TW));
    W = Math.ceil(box.width / S);
    H = Math.ceil(box.height / S);
    canvas.width = W; canvas.height = H;
    canvas.style.width = W * S + "px"; canvas.style.height = H * S + "px";
    const wrap = Math.min(1180, box.width - 48);
    left = narrow ? Math.round((W - TW) / 2) : Math.round(((box.width + wrap) / 2) / S - TW + 6);
    line = H - Math.round((narrow ? 70 : 104) / S);
    frame = ctx.createImageData(W, H);
    streaks = [];
    for (let row = 1; row < H - line; row++) for (let n = 0; n < W / 46; n++) {
      const near = row / (H - line); // longer and faster towards the viewer
      streaks.push({ row, x: Math.random() * (W + 60), long: 4 + Math.random() * (6 + near * 16), speed: (row % 2 ? 1 : -1) * (0.8 + near * 2.4 + Math.random()), lit: Math.random() < 0.55 });
    }
    hero.style.setProperty("--waterline", line * S + "px");
    sky = { deep: color("--water"), glint: color("--glint"), shade: color("--water-shade") };
    light = getComputedStyle(document.documentElement).colorScheme.includes("light");
  }

  function draw(time) {
    const t = time / 1000, out = frame.data;
    out.fill(0);
    const put = (x, y, r, g, b) => {
      if (x < 0 || y < 0 || x >= W || y >= H) return;
      const i = (y * W + x) * 4;
      out[i] = r; out[i + 1] = g; out[i + 2] = b; out[i + 3] = 255;
    };

    // water over the whole width, with streaks of light and shade that drift past each other
    for (let y = line; y < H; y++) for (let x = 0; x < W; x++) put(x, y, ...sky.deep);
    for (const s of streaks) {
      const span = W + 60, from = Math.floor((((s.x + t * s.speed) % span) + span) % span) - 30;
      const long = Math.round(s.long * (0.72 + 0.28 * Math.sin(t * 0.6 + s.x)));
      for (let x = from; x < from + long; x++) put(x, line + s.row, ...(s.lit ? sky.glint : sky.shade));
    }

    const y0 = line - WATER, gust = wind + push;
    for (let y = 0; y < TH; y++) {
      const wet = y >= WATER;
      const ripple = wet ? Math.round(Math.sin(t * 1.7 + y * 0.9) * (0.4 + (y - WATER) * 0.05)) : 0;
      for (let x = -8; x < TW + 8; x++) {
        let from = x, near = x >= 0 && x < TW ? y * TW + x : -1;
        if (wet) from = x - ripple;
        else if (y < 126) {
          // look up which pixel swings to this place
          const h = near >= 0 && hang[near] ? hang[near] : hang[y * TW + Math.min(TW - 1, Math.max(0, x - Math.sign(gust || 1) * 3))];
          if (h) from = x - Math.round(h * (Math.sin(t * 1.1 + x * 0.045 - y * 0.03) * (2.1 + Math.abs(gust) * 0.5) + Math.sin(t * 2.3 + x * 0.17) * 0.7 + gust * 5));
        }
        let i = from >= 0 && from < TW ? (y * TW + from) * 4 : -4;
        const swung = !wet && from !== x;
        if (swung && !(i >= 0 && leaf(from, y))) i = near * 4; // nothing swung here, so what was drawn stays
        if (i < 0 || !tree[i + 3]) continue;
        if (swung && i === near * 4 && leaf(x, y) && !(leaf(x - 1, y) && leaf(x + 1, y) && leaf(x, y - 1) && leaf(x, y + 1))) continue;
        let r = tree[i], g = tree[i + 1], b = tree[i + 2];
        if (wet) {
          const k = light ? 0.35 : 0.62;
          r += (sky.deep[0] - r) * k; g += (sky.deep[1] - g) * k; b += (sky.deep[2] - b) * k;
        } else if (!light) { r *= 0.93; g *= 0.97; }
        put(left + x, y0 + y, r, g, b);
      }
    }

    for (const l of loose) {
      const c = l.color;
      put(Math.round(l.x), Math.round(l.y), c[0], c[1], c[2]);
      if (Math.sin(l.turn) > -0.3) put(Math.round(l.x) + 1, Math.round(l.y) - (Math.sin(l.turn) > 0.5 ? 1 : 0), c[0] * 0.86, c[1] * 0.86, c[2] * 0.86);
    }
    ctx.putImageData(frame, 0, 0);
  }

  function dropLeaf(speed = 0) {
    for (let tries = 0; tries < 20; tries++) {
      const x = Math.floor(Math.random() * TW), y = 40 + Math.floor(Math.random() * 78);
      if (!leaf(x, y)) continue;
      const i = (y * TW + x) * 4;
      loose.push({ x: left + x, y: line - WATER + y, speed, turn: Math.random() * 6, color: [tree[i], tree[i + 1], tree[i + 2]], rest: 0 });
      return;
    }
  }

  function move(dt, t) {
    wind = Math.sin(t * 0.21) * 0.45 + Math.sin(t * 0.47 + 2) * 0.25;
    push *= Math.exp(-dt * 1.5);
    if (loose.length < 14 && Math.random() < dt * (0.55 + Math.abs(push) * 4)) dropLeaf();
    for (let i = loose.length - 1; i >= 0; i--) {
      const l = loose[i];
      if (l.y >= line + 2 + (i % 5) * 2) { // it landed on the water and floats off
        l.rest += dt; l.x -= dt * 2.4; l.turn = 1;
        if (l.rest > 9 || l.x < -3) loose.splice(i, 1);
        continue;
      }
      l.turn += dt * 3.4;
      l.speed += (wind + push * 2.6 - l.speed * 0.5) * dt * 6;
      l.x += (l.speed + Math.sin(l.turn) * 4) * dt;
      l.y += (6.5 + Math.cos(l.turn) * 2.5) * dt;
    }
  }

  function tick(time) {
    if (!running) return;
    if (time - last >= 40) { // the drawing is coarse, 25 pictures a second are plenty
      move(Math.min(0.1, (time - last) / 1000), time / 1000);
      last = time;
      draw(time);
    }
    requestAnimationFrame(tick);
  }

  const update = () => {
    const should = visible && !document.hidden && !still.matches;
    if (should && !running) { running = true; last = performance.now(); requestAnimationFrame(tick); }
    else if (!should) { running = false; draw(2400); }
  };

  hero.addEventListener("pointermove", (e) => {
    const now = e.timeStamp;
    if (mouse && now > mouse.time) push = Math.max(-2.2, Math.min(2.2, push + (e.clientX - mouse.x) / Math.max(8, now - mouse.time) * 0.09));
    mouse = { x: e.clientX, time: now };
  }, { passive: true });
  hero.addEventListener("pointerdown", (e) => {
    if (e.target.closest("a, button")) return;
    push = e.clientX < innerWidth / 2 ? 2.2 : -2.2;
    for (let i = 0; i < 10 && loose.length < 40; i++) dropLeaf(push * 4);
  });
  new ResizeObserver(() => { layout(); draw(performance.now()); }).observe(hero);
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; update(); }).observe(hero);
  document.addEventListener("visibilitychange", update);
  document.addEventListener("willow-theme", () => { layout(); draw(performance.now()); });
  still.addEventListener("change", update);
  layout();
  update();
  hero.classList.add("has-tree");
}
