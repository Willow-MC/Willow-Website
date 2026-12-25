// The willow on the first screen. It grows leaf by leaf when the page opens, and then moves in the wind.
// Three pictures lie on top of each other: the leaves behind the trunk, the island, the leaves in front. A fourth one, the map, says when
// each leaf appears (red for the back, green for the front).
const box = document.querySelector("#tree"), canvas = box.querySelector("canvas");
const calm = matchMedia("(prefers-reduced-motion: reduce)");
const PAD_X = .12, PAD_Y = .04; // the canvas is a little larger than the tree, so that leaves can leave it
const GROW = 3.4; // seconds

const VERT = `attribute vec2 p; varying vec2 v; void main() { v = vec2(p.x * .5 + .5, .5 - p.y * .5); gl_Position = vec4(p, 0., 1.); }`;
const FRAG = `precision highp float;
varying vec2 v;
uniform sampler2D back, base, front, map;
uniform float t, grow, rise;
uniform vec3 hand; // where the pointer is, and how fast it moves
const vec2 pad = vec2(${PAD_X}, ${PAD_Y});

vec4 pick(sampler2D s, vec2 p) {
  vec2 in_ = step(vec2(0.), p) * step(p, vec2(1.));
  return texture2D(s, p) * in_.x * in_.y;
}
// how far the air pushes a leaf aside: not at all at the top, most at the ends that hang down
vec2 wind(vec2 p, float far) {
  float hang = smoothstep(.2, .68, p.y); hang *= hang;
  float gust = .6 + .4 * sin(t * .31 + p.x * 2.1);
  float x = sin(t * .92 - p.x * 5.2 + far) * .0085 + sin(t * 1.73 - p.x * 11. + p.y * 5. + far * 2.) * .0034;
  float near = exp(-dot((p - hand.xy) * vec2(1., .9), (p - hand.xy) * vec2(1., .9)) * 26.);
  return vec2(x * gust * hang + hand.z * near * hang * .035 + sin(t * .6 + p.y * 3.) * .0009, sin(t * 1.21 - p.x * 7. + far) * .0016 * hang);
}
vec4 leaves(sampler2D s, vec2 p, float far, bool ahead) {
  p -= wind(p, far);
  vec4 c = pick(s, p);
  vec4 m = texture2D(map, clamp(p, 0., 1.));
  float born = ahead ? m.g : m.r, age = grow - born;
  c *= smoothstep(0., .012, age);
  c.rgb += c.a * vec3(.42, .5, .2) * exp(-max(age, 0.) * 16.) * (1. - smoothstep(1.05, 1.25, grow)); // new leaves catch the light
  return c;
}
void main() {
  vec2 p = v * (1. + 2. * pad) - pad;
  vec4 c = leaves(back, p, 1.7, false);
  vec4 b = pick(base, p + vec2(0., (rise - 1.) * .05)) * rise;
  c = c * (1. - b.a) + b;
  vec4 f = leaves(front, p, 0., true);
  gl_FragColor = c * (1. - f.a) + f;
}`;
// a few loose leaves on their way down
const LEAF_VERT = `attribute vec4 a; uniform float t, size, on; varying float turn, shade; varying float alpha;
void main() {
  float life = fract(a.z + t * (.035 + a.w * .02));
  vec2 p = vec2(.1 + a.x * .8, .34 + a.y * .16) + vec2(sin(t * .7 + a.w * 20.) * .028 + life * .09, life * (.86 - .34 - a.y * .16) * 1.);
  gl_Position = vec4(((p + vec2(${PAD_X}, ${PAD_Y})) / vec2(1. + 2. * ${PAD_X}, 1. + 2. * ${PAD_Y}) * 2. - 1.) * vec2(1., -1.), 0., 1.);
  gl_PointSize = size * (.7 + a.w * .6);
  turn = t * (.8 + a.w) + a.w * 9.; shade = a.w; alpha = on * smoothstep(0., .08, life) * smoothstep(1., .9, life);
}`;
const LEAF_FRAG = `precision mediump float; varying float turn, shade, alpha;
void main() {
  vec2 q = gl_PointCoord - .5; float c = cos(turn), s = sin(turn);
  q = vec2(c * q.x + s * q.y, (c * q.y - s * q.x) * 1.7);
  if (max(abs(q.x), abs(q.y)) > .34) discard;
  gl_FragColor = vec4(mix(vec3(.36, .55, .2), vec3(.68, .87, .42), shade), 1.) * alpha;
}`;

const load = (name) => new Promise((ok, no) => {
  const image = new Image();
  image.onload = () => image.decode().then(() => ok(image), no);
  image.onerror = no;
  image.src = "img/" + name;
});

function still() { // no WebGL, or no AVIF: one picture
  canvas.remove();
  const image = Object.assign(new Image(1000, 1278), { alt: "", src: "img/tree.webp" });
  box.append(image);
}

async function start() {
  const gl = canvas.getContext("webgl", { alpha: true, premultipliedAlpha: true, antialias: false, powerPreference: "low-power" });
  if (!gl) return still();
  const wide = box.clientWidth * Math.min(devicePixelRatio, 2) > 800 ? "" : "-s";
  const [back, base, front, map] = await Promise.all([load(`tree-back${wide}.avif`), load(`tree-base${wide}.avif`), load(`tree-front${wide}.avif`), load("tree-map.webp")]);

  const program = (vert, frag, input) => {
    const p = gl.createProgram();
    for (const [type, text] of [[gl.VERTEX_SHADER, vert], [gl.FRAGMENT_SHADER, frag]]) {
      const s = gl.createShader(type);
      gl.shaderSource(s, text);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(s));
      gl.attachShader(p, s);
    }
    gl.bindAttribLocation(p, 0, input);
    gl.linkProgram(p);
    return { p, at: (name) => gl.getUniformLocation(p, name) };
  };
  const buffer = (data) => {
    const b = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, b);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW);
    return b;
  };
  const tree = program(VERT, FRAG, "p"), loose = program(LEAF_VERT, LEAF_FRAG, "a");
  const quad = buffer([-1, -1, 3, -1, -1, 3]), count = 16;
  let seed = 7;
  const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const drops = buffer(Array.from({ length: count * 4 }, random));
  [back, base, front, map].forEach((image, i) => {
    gl.activeTexture(gl.TEXTURE0 + i);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, i < 3);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, i < 3 ? gl.LINEAR : gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, i < 3 ? gl.LINEAR : gl.NEAREST);
  });
  gl.useProgram(tree.p);
  ["back", "base", "front", "map"].forEach((name, i) => gl.uniform1i(tree.at(name), i));
  const u = Object.fromEntries(["t", "grow", "rise", "hand"].map((n) => [n, tree.at(n)]));
  const w = Object.fromEntries(["t", "size", "on"].map((n) => [n, loose.at(n)]));
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

  const hand = { x: .5, y: .5, push: 0 };
  let time = 0, last = 0, frame = 0, seen = true;
  const size = () => {
    const scale = Math.min(devicePixelRatio, 2), W = Math.round(canvas.clientWidth * scale), H = Math.round(canvas.clientHeight * scale);
    if (canvas.width === W && canvas.height === H) return;
    canvas.width = W;
    canvas.height = H;
    gl.viewport(0, 0, W, H);
  };
  const ease = (x) => 1 - (1 - Math.min(Math.max(x, 0), 1)) ** 3;
  function draw() {
    size();
    const grown = calm.matches, age = grown ? 99 : time;
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.useProgram(tree.p);
    gl.bindBuffer(gl.ARRAY_BUFFER, quad);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.uniform1f(u.t, grown ? 0 : time);
    // slow out of the trunk, quick through the crown, slow again for the last hanging leaves
    const g = Math.min(Math.max((age - .35) / GROW, 0), 1);
    gl.uniform1f(u.grow, g < 1 ? 1.06 * (g < .5 ? 2 * g * g : 1 - (2 - 2 * g) ** 2 / 2) : 1.06 + Math.min((age - .35 - GROW) * .4, 1));
    gl.uniform1f(u.rise, ease(age / .9));
    gl.uniform3f(u.hand, hand.x, hand.y, hand.push);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    if (grown) return;
    gl.useProgram(loose.p);
    gl.bindBuffer(gl.ARRAY_BUFFER, drops);
    gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 0, 0);
    gl.uniform1f(w.t, time);
    gl.uniform1f(w.size, canvas.width / 62);
    gl.uniform1f(w.on, Math.min(Math.max((time - GROW) / 2, 0), 1));
    gl.drawArrays(gl.POINTS, 0, count);
  }
  function tick(now) {
    frame = requestAnimationFrame(tick);
    const step = Math.min((now - last) / 1000, .05);
    last = now;
    time += step;
    hand.push *= Math.exp(-step * 2.2);
    draw();
  }
  function run() {
    const go = seen && !document.hidden && !calm.matches;
    if (go && !frame) {
      last = performance.now();
      frame = requestAnimationFrame(tick);
    } else if (!go) {
      cancelAnimationFrame(frame);
      frame = 0;
      if (calm.matches) draw();
    }
  }
  new IntersectionObserver(([e]) => { seen = e.isIntersecting; run(); }).observe(canvas);
  new ResizeObserver(() => frame || draw()).observe(canvas);
  document.addEventListener("visibilitychange", run);
  calm.addEventListener("change", run);
  addEventListener("pointermove", (e) => {
    if (!frame || e.pointerType === "touch") return;
    const r = box.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
    hand.push = Math.max(-1, Math.min(1, hand.push + (x - hand.x) * 1.6));
    hand.x = x;
    hand.y = y;
  }, { passive: true });
  canvas.addEventListener("webglcontextlost", () => { cancelAnimationFrame(frame); frame = 1; still(); });
  if (new URLSearchParams(location.search).has("at") && /^(localhost|127\.)/.test(location.hostname)) { // for looking at one moment
    time = Number(new URLSearchParams(location.search).get("at"));
    window.treeAt = (t) => { cancelAnimationFrame(frame); time = t; draw(); };
  }
  run();
}
start().catch((e) => { console.warn("The tree stands still:", e); still(); });
