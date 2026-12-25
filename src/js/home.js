const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
const $ = (s, from = document) => from.querySelector(s);

// ---- benchmark
const bench = $(".bench"), tests = JSON.parse($("script", bench).textContent);
const tabs = [...bench.querySelectorAll("[role=tab]")], light = $(".tabs i", bench), say = $(".say", bench);
const rows = [...bench.querySelectorAll("dl > div")].map((row) => ({ bar: $("i", row), number: $("b span", row), unit: $("small", row) }));

function show(i) {
  const test = tests[i], most = Math.max(...test.values);
  tabs.forEach((tab, k) => {
    tab.setAttribute("aria-selected", k === i);
    tab.tabIndex = k === i ? 0 : -1;
  });
  light.style.width = tabs[i].offsetWidth + "px";
  light.style.height = tabs[i].offsetHeight + "px";
  light.style.transform = `translate(${tabs[i].offsetLeft}px, ${tabs[i].offsetTop}px)`;
  say.textContent = test.say;
  rows.forEach((row, k) => {
    row.bar.style.setProperty("--w", test.values[k] / most);
    row.number.textContent = test.values[k].toLocaleString("en-US", { minimumFractionDigits: test.digits, maximumFractionDigits: test.digits });
    row.unit.textContent = test.unit;
  });
}
tabs.forEach((tab, i) => {
  tab.onclick = () => show(i);
  tab.onkeydown = (e) => {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (!step) return;
    e.preventDefault();
    const next = (i + step + tabs.length) % tabs.length;
    tabs[next].focus();
    show(next);
  };
});
new ResizeObserver(() => show(tabs.findIndex((t) => t.getAttribute("aria-selected") === "true"))).observe($(".tabs", bench));

// ---- anti-freecam off and on. The switch works without this script, here the blocks go away one after the other
const freecam = $("#freecam"), scene = $(".scene", freecam), on = $("[value=on]", freecam);
const SECONDS = 1.5;

const VERT = `attribute vec2 p; varying vec2 v; void main() { v = vec2(p.x * .5 + .5, .5 - p.y * .5); gl_Position = vec4(p, 0., 1.); }`;
// the map says when each block goes (red) and which pixels are part of a block that does (green)
const FRAG = `precision highp float; varying vec2 v; uniform sampler2D full, rest, map; uniform float k;
void main() {
  vec4 m = texture2D(map, v);
  float gone = m.g > .5 ? smoothstep(m.r * .92, m.r * .92 + .08, k) : k;
  gl_FragColor = mix(texture2D(full, v), texture2D(rest, v), gone);
}`;

async function blocks() {
  const map = Object.assign(new Image(), { src: "img/base-map.webp" }), pictures = [...scene.querySelectorAll("img")];
  for (const image of pictures) image.loading = "eager";
  await Promise.all([map, ...pictures].map((image) => image.decode()));
  const canvas = document.createElement("canvas"), gl = canvas.getContext("webgl", { antialias: false, powerPreference: "low-power" });
  if (!gl) return;
  canvas.width = pictures[0].currentSrc.includes("-s.") ? 860 : 1700;
  canvas.height = Math.round(canvas.width * 1358 / 1700);
  const program = gl.createProgram();
  for (const [type, text] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, text);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return;
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const p = gl.getAttribLocation(program, "p");
  gl.enableVertexAttribArray(p);
  gl.vertexAttribPointer(p, 2, gl.FLOAT, false, 0, 0);
  [...pictures, map].forEach((image, i) => {
    gl.activeTexture(gl.TEXTURE0 + i);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, i < 2);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, i < 2 ? gl.LINEAR : gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, i < 2 ? gl.LINEAR : gl.NEAREST);
    gl.uniform1i(gl.getUniformLocation(program, ["full", "rest", "map"][i]), i);
  });
  const at = gl.getUniformLocation(program, "k");
  let k = Number(on.checked), last = 0, frame = 0;
  const draw = () => {
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.uniform1f(at, k);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
  const step = (now) => {
    const to = Number(on.checked), by = Math.min((now - last) / 1000, .05) / SECONDS;
    last = now;
    k = to > k ? Math.min(k + by, to) : Math.max(k - by, to);
    draw();
    frame = k === to ? 0 : requestAnimationFrame(step);
  };
  freecam.addEventListener("change", () => {
    if (frame) return;
    last = performance.now();
    frame = requestAnimationFrame(step);
  });
  canvas.addEventListener("webglcontextlost", () => { // back to the two pictures
    canvas.remove();
    scene.classList.remove("drawn");
  });
  canvas.setAttribute("aria-hidden", "true");
  draw();
  scene.append(canvas);
  scene.classList.add("drawn");
}

if (!calm) {
  let touched = false;
  freecam.addEventListener("change", () => { touched = true; });
  const ready = new Promise((ok) => new IntersectionObserver(([seen], observer) => {
    if (!seen.isIntersecting) return;
    observer.disconnect();
    ok(blocks().catch(() => {}));
  }, { rootMargin: "600px" }).observe(scene));
  // it switches itself on once, so that everyone sees what it does
  new IntersectionObserver(async ([seen], observer) => {
    if (!seen.isIntersecting) return;
    observer.disconnect();
    await ready;
    setTimeout(() => {
      if (touched) return;
      on.checked = true;
      on.dispatchEvent(new Event("change", { bubbles: true }));
    }, 1300);
  }, { threshold: .7 }).observe(scene);
}

// ---- the willow in the minecart rolls in once
const ride = $(".ride");
if (!calm) {
  ride.classList.add("away");
  new IntersectionObserver(async ([seen], observer) => {
    if (!seen.isIntersecting) return;
    observer.disconnect();
    await Promise.all([...ride.querySelectorAll("img")].map((image) => image.decode().catch(() => {})));
    ride.classList.remove("away");
  }, { threshold: .6 }).observe(ride);
}
