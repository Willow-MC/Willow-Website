// Builds the website into dist/. Needs Node 22, nothing to install.
import { createHash } from "node:crypto";
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { parseConfig, countOptions } from "./lib/config.mjs";
import { escape, markdown, plain } from "./lib/markdown.mjs";
import site from "./site.config.mjs";

const root = dirname(fileURLToPath(import.meta.url));
const src = join(root, "src"), out = join(root, "dist");
const read = (path) => readFileSync(join(src, path), "utf8").replaceAll("\r\n", "\n");
rmSync(out, { recursive: true, force: true });

const write = (path, text) => {
  mkdirSync(dirname(join(out, path)), { recursive: true });
  writeFileSync(join(out, path), text);
};

// The files end in .html, the addresses don't: downloads.html is /downloads and index.html is the folder itself
// where the site starts: GitHub Pages puts it into a folder with the name of the repository
const top = new URL(site.url + "/").pathname;
const clean = (path) => path.replace(/(^|\/)index\.html(?=#|$)/, "$1").replace(/\.html(?=#|$)/, "");

// ---- configuration reference

const config = {};
const search = [];
for (const version of site.versions) {
  config[version.id] = {};
  for (const [name, file] of [["server", "willow.yml"], ["worlds", "willow-worlds.yml"]]) {
    config[version.id][name] = parseConfig(read(`data/config/${version.id}/${file}`));
  }
}
const newest = config[site.versions[0].id];
for (const [name, tree] of Object.entries(newest)) {
  const page = name === "server" ? "docs/config-server.html" : "docs/config-worlds.html";
  const walk = (nodes, path) => {
    for (const node of nodes) {
      const full = [...path, node.key].join(".");
      search.push({ t: full, p: page + "#" + full, k: "Option", s: (node.docs ?? []).join(" ").slice(0, 170) });
      if (node.children) walk(node.children, [...path, node.key]);
    }
  };
  walk(tree, []);
}
write("data/config.json", JSON.stringify(config));

// ---- pages

// the address of a script or style changes with its content, so nobody ever sees a new page with an old style
const versioned = (path) => `${path}?v=${createHash("sha256").update(read(path)).digest("hex").slice(0, 10)}`;

const icons = {
  // GitHub's own mark, from their Octicons
  github: `<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M10.226 17.284c-2.965-.36-5.054-2.493-5.054-5.256 0-1.123.404-2.336 1.078-3.144-.292-.741-.247-2.314.09-2.965.898-.112 2.111.36 2.83 1.01.853-.269 1.752-.404 2.853-.404 1.1 0 1.999.135 2.807.382.696-.629 1.932-1.1 2.83-.988.315.606.36 2.179.067 2.942.72.854 1.101 2 1.101 3.167 0 2.763-2.089 4.852-5.098 5.234.763.494 1.28 1.572 1.28 2.807v2.336c0 .674.561 1.056 1.235.786 4.066-1.55 7.255-5.615 7.255-10.646C23.5 6.188 18.334 1 11.978 1 5.62 1 .5 6.188.5 12.545c0 4.986 3.167 9.12 7.435 10.669.606.225 1.19-.18 1.19-.786V20.63a2.9 2.9 0 0 1-1.078.224c-1.483 0-2.359-.808-2.987-2.313-.247-.607-.517-.966-1.034-1.033-.27-.023-.359-.135-.359-.27 0-.27.45-.471.898-.471.652 0 1.213.404 1.797 1.235.45.651.921.943 1.483.943.561 0 .92-.202 1.437-.719.382-.381.674-.718.944-.943"/></svg>`,
  search: `<svg viewBox="0 0 24 24" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="6.500"/><path d="m16 16 4 4"/></g></svg>`,
  menu: `<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" d="M4 8.500h16M4 15.500h16"/></svg>`,
};

const home = site.released ? site.repo : site.org;
// The browser refuses everything that isn't on this list. The site has no scripts inside its pages and loads nothing from anywhere else,
// except for the list of builds, which the downloads page asks GitHub for.
const policy = (more = "") => `default-src 'none'; script-src 'self'; style-src 'self'; style-src-attr 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src 'self'${more}; base-uri 'self'; form-action 'none'`;

function shell({ path, title, description, body, kind, scripts = [], preload = "", connect = "" }) {
  // the 404 page shows up at any address, so its links start at the top
  const up = kind === "lost" ? top : "../".repeat(path.split("/").length - 1);
  const link = (href, text, name) => `<a href="${up}${href}"${name === kind.split(" ")[0] ? ' aria-current="page"' : ""}>${text}</a>`;
  const full = title ? `${title} | Willow` : "Willow, a fast and secure Minecraft server";
  const address = `${site.url}/${clean(path)}`;
  return `<!doctype html>
<html lang="en" data-up="${up}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="${policy(connect)}">
<meta name="referrer" content="strict-origin-when-cross-origin">
<title>${escape(full)}</title>
<meta name="description" content="${escape(description)}">
${kind === "lost" ? '<meta name="robots" content="noindex">' : `<link rel="canonical" href="${address}">
<meta property="og:url" content="${address}">`}
<meta property="og:title" content="${escape(title ? full : "Willow")}">
<meta property="og:description" content="${escape(description)}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Willow">
<meta property="og:image" content="${site.url}/img/card.png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="Grow your server, not the lag. A willow made of Minecraft blocks.">
<meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#0b0f0d">
<link rel="icon" href="${up}img/icon.png" type="image/png">
<link rel="apple-touch-icon" href="${up}img/touch.png">
<link rel="preload" href="${up}fonts/Figtree.woff2" as="font" type="font/woff2" crossorigin>
${preload}<link rel="stylesheet" href="${up}${versioned("css/site.css")}">
</head>
<body class="${kind}">
<a class="skip" href="#main">Skip to the content</a>
<header class="top">
  <div class="wrap">
    <a class="brand" href="${up}index.html"><img src="${up}img/mark.webp" alt="" width="96" height="96">Willow</a>
    <nav id="nav" aria-label="Main">
      ${link("downloads.html", "Download", "downloads")}
      ${link("docs/getting-started.html", "Docs", "docs")}
      ${link("docs/config-server.html", "Config", "config")}
      ${link("docs/benchmarks.html", "Benchmarks", "benchmarks")}
    </nav>
    <div class="tools">
      <button class="round" type="button" data-search aria-label="Search" title="Search, Ctrl K">${icons.search}</button>
      <a class="round" href="${home}" aria-label="Willow on GitHub" title="GitHub">${icons.github}</a>
      <button class="round menu" type="button" data-menu aria-expanded="false" aria-controls="nav" aria-label="Menu">${icons.menu}</button>
    </div>
  </div>
</header>
${body}
<footer class="foot">
  <div class="wrap">
    <a class="brand" href="${up}index.html"><img src="${up}img/mark.webp" alt="" width="96" height="96" loading="lazy">Willow</a>
    <nav aria-label="More">${link("downloads.html", "Download")}${link("docs/getting-started.html", "Docs")}${link("docs/benchmarks.html", "Benchmarks")}${link("profiler/index.html", "Profile viewer")}<a href="${home}">GitHub</a></nav>
    <p>Free under the GPL 3.0. Built on CanvasMC, Folia and Paper. Not affiliated with Mojang or Microsoft.</p>
  </div>
</footer>
<dialog class="finder" id="finder" aria-label="Search"><form method="dialog"><label>${icons.search}<input type="search" placeholder="Search the docs and every option" aria-label="Search the docs and every option" autocomplete="off" spellcheck="false"></label></form><ol></ol><p class="hint" aria-live="polite"></p></dialog>
<script type="module" src="${up}${versioned("js/site.js")}"></script>
${scripts.map((s) => `<script type="module" src="${up}${versioned("js/" + s)}"></script>`).join("\n")}
</body>
</html>
`;
}

// ---- the benchmark on the first page, from the numbers tools/benchmarks.mjs collected

const measured = JSON.parse(read("data/benchmarks.json"));
const names = { willow: "Willow", petal: "Petal", canvas: "CanvasMC" };
const tests = [
  { tab: "1,000 players", id: "crowd1000", unit: "ms", digits: 1, say: "How long one tick takes. Above 50 ms, players notice the lag." },
  { tab: "World generation", id: "chunky", unit: "chunks/s", digits: 0, say: "Chunks per second while Chunky generates a new world. Higher is better." },
  { tab: "Chunk loading", id: "fly", unit: "chunks", digits: 0, say: "New chunks that reached four fast flying players. Higher is better." },
  { tab: "Memory", id: "crowd1000memory", unit: "MB", digits: 0, say: "Memory in use with 1,000 players. Lower is better." },
].map((t) => ({ ...t, values: Object.keys(names).map((s) => Number(measured.shipped[t.id][s].value.toFixed(t.digits))) }));
const show = (n, digits) => n.toLocaleString("en-US", { minimumFractionDigits: digits, maximumFractionDigits: digits });
const bench = `<div class="tabs" role="tablist" aria-label="Test"><i aria-hidden="true"></i>${tests.map((t, i) => `<button type="button" role="tab" aria-selected="${!i}" aria-controls="result">${t.tab}</button>`).join("")}</div>
<div id="result" role="tabpanel"><p class="say">${tests[0].say}</p>
<dl>${Object.values(names).map((name, i) => `<div${i ? "" : ' class="ours"'}><dt>${name}</dt><dd><i style="--w:${(tests[0].values[i] / Math.max(...tests[0].values)).toFixed(4)}"></i><b><span>${show(tests[0].values[i], tests[0].digits)}</span> <small>${tests[0].unit}</small></b></dd></div>`).join("")}</dl>
<p class="setup">Default settings on the same machine. Willow on 26.2, Petal and CanvasMC on 26.3. <a href="docs/benchmarks.html">How we tested</a></p></div>
<script type="application/json">${JSON.stringify(tests.map(({ unit, digits, say, values }) => ({ unit, digits, say, values })))}</script>`;
const card = (picture, href, title) => `<li><a href="${href}"><picture><source srcset="img/t-${picture}.avif" type="image/avif"><img src="img/t-${picture}.webp" alt="" width="360" height="360" loading="lazy" draggable="false"></picture><h3>${title}</h3></a></li>`;

const soon = site.released ? "" : "> [!NOTE]\n> The source code and the builds aren't public yet. This page describes how it works once they are.\n";
const fill = (text) => text
  .replaceAll("{{soon}}", soon)
  .replace(/\{\{repo\}\}(\/[\w\/.-]+)?/g, (_, path = "") => site.released ? site.repo + path : site.org)
  .replaceAll("{{clone}}", site.repo + ".git")
  .replaceAll("{{github}}", home)
  .replaceAll("{{top}}", top)
  .replaceAll("{{version}}", site.versions[0].id)
  .replaceAll("{{versions}}", site.versions.map((v) => v.id).join(", ").replace(/, ([^,]+)$/, " and $1"))
  .replaceAll("{{bench}}", bench)
  .replace(/\{\{icon:(\w+)\}\}/g, (_, name) => icons[name])
  .replace(/\{\{card:([^|]+)\|([^|]+)\|([^}]+)\}\}/g, (_, ...c) => card(...c))
  .replace(/\{\{n:(\w+)\.(\w+)\.(\w+)(?::(\d))?\}\}/g, (_, set, test, server, digits = 0) => show(measured[set][test][server].value, Number(digits)))
  .replaceAll("{{options}}", String(countOptions(newest.server) + countOptions(newest.worlds)));

write("index.html", shell({ path: "index.html", kind: "home", description: site.description, body: fill(read("pages/home.html")), preload: `<link rel="modulepreload" href="${versioned("js/tree.js")}">\n`, scripts: ["tree.js", "home.js"] }));
write("downloads.html", shell({ path: "downloads.html", kind: "downloads", title: "Downloads", description: "Download Willow for Minecraft " + site.versions.map((v) => v.id).join(", "), body: fill(read("pages/downloads.html")).replace("{{data}}", JSON.stringify({ repo: site.released ? site.repo : null, versions: site.versions })), connect: site.released ? " https://api.github.com" : "", scripts: ["downloads.js"] }));
write("404.html", shell({ path: "404.html", kind: "lost", title: "Page not found", description: "This page doesn't exist", body: fill(read("pages/404.html")) }));

// ---- documentation

const pages = site.docs.flatMap((group) => group.pages.map((id) => ({ id, group: group.title })));
const docs = new Map();
for (const { id } of pages) {
  const text = fill(read(`docs/${id}.md`));
  const title = /^# (.+)$/m.exec(text)[1];
  docs.set(id, { title, ...markdown(text.replace(/^# .+\n/m, "")), text });
}
for (const [i, { id }] of pages.entries()) {
  const doc = docs.get(id);
  const isConfig = /^config-(server|worlds)$/.test(id);
  const near = (other, word) => other ? `<a href="${other.id}.html"><small>${word}</small>${escape(docs.get(other.id).title)}</a>` : "<span></span>";
  const side = site.docs.map((group) => `<h2>${group.title}</h2>` + group.pages.map((other) =>
    `<a href="${other}.html"${other === id ? ' aria-current="page"' : ""}>${escape(docs.get(other).title)}</a>`).join("")).join("");
  const toc = doc.headings.length > 1 && !isConfig
    ? `<nav class="toc" aria-label="On this page"><h2>On this page</h2>${doc.headings.map((h) => `<a class="l${h.level}" href="#${h.id}">${h.html}</a>`).join("")}</nav>` : `<span class="toc"></span>`;
  const body = `<div class="wrap docs-grid${isConfig ? " wide" : ""}">
<nav class="side" aria-label="Documentation"><button type="button" class="side-open" aria-expanded="false">All pages</button><div>${side}</div></nav>
<main id="main" class="doc"><h1>${escape(doc.title)}</h1>${doc.html}
<nav class="nearby" aria-label="Next pages">${near(pages[i - 1], "Previous")}${near(pages[i + 1], "Next")}</nav></main>${toc}</div>`;
  const description = plain(doc.text.replace(/^# .+\n/m, "").trim().split("\n\n")[0]).slice(0, 155);
  write(`docs/${id}.html`, shell({ path: `docs/${id}.html`, kind: isConfig ? "config" : id === "benchmarks" ? "benchmarks docs" : "docs", title: doc.title, description, body, scripts: isConfig ? ["config.js"] : [] }));
  search.unshift({ t: doc.title, p: `docs/${id}.html`, k: "Page", s: description }, ...doc.headings.map((h) => ({ t: plain(h.text), p: `docs/${id}.html#${h.id}`, k: doc.title, s: "" })));
}

// ---- everything else

for (const folder of ["css", "js", "fonts", "img"]) if (existsSync(join(src, folder))) cpSync(join(src, folder), join(out, folder), { recursive: true });
// ---- the profile viewer, see tools/update-profiler.mjs

cpSync(join(src, "profiler"), join(out, "profiler"), { recursive: true });
{ // in the colours of the site, with its logo and a way back
  const add = (html, what, more) => {
    if (html.split(what).length !== 2) throw new Error(`The page of the viewer changed, "${what}" isn't in there once`);
    return html.replace(what, what + more);
  };
  let html = read("profiler/index.html");
  html = add(html, '<link rel="stylesheet" href="css/viewer.css">', '\n<link rel="stylesheet" href="css/site.css">');
  html = add(html, '<div id="app"><p class="booting">Opening the viewer…</p></div>', '\n<p class="home"><a href="../index.html">Back to Willow</a></p>');
  write("profiler/index.html", html);
  write("profiler/css/site.css", read("css/viewer.css"));
  rmSync(join(out, "css/viewer.css"));
  const logo = readFileSync(join(src, "img/icon.png")).toString("base64");
  write("profiler/icon.svg", `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 192 192"><image width="192" height="192" href="data:image/png;base64,${logo}"/></svg>\n`);
}
if (site.collector && !/^https:\/\/[a-z0-9.-]+$/.test(site.collector)) throw new Error("collector has to look like https://profiler.example.com");
// game servers read this to find out where analytics and shared profiles go
write("profiler/service.json", JSON.stringify({ collector: site.collector }) + "\n");
search.push({ t: "Profile viewer", p: "profiler/index.html", k: "Tool", s: "Opens a .willowprofile file in your browser" });
write("data/search.json", JSON.stringify(search.map((e) => ({ ...e, p: clean(e.p) }))));

write(".nojekyll", "");
if (site.domain) write("CNAME", site.domain + "\n");
write("robots.txt", `User-agent: *\nAllow: /\nSitemap: ${site.url}/sitemap.xml\n`);
const all = ["", "downloads.html", "profiler/", ...pages.map((p) => `docs/${p.id}.html`)];
write("sitemap.xml", `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${all.map((p) => `<url><loc>${site.url}/${clean(p)}</loc></url>`).join("")}</urlset>\n`);

// a link that goes nowhere should stop the build, not a visitor
const files = new Set(readdirSync(out, { recursive: true }).map((f) => String(f).replaceAll("\\", "/")));
const broken = [];
for (const file of files) {
  if (!file.endsWith(".html")) continue;
  const html = readFileSync(join(out, file), "utf8");
  for (const [, target] of html.matchAll(/(?:href|src)="([^"]+)"/g)) {
    if (/^(https?:|data:|mailto:)/.test(target) || file === "404.html") continue;
    const [path, hash] = target.split("#");
    const full = path ? new URL(path, `http://x/${file}`).pathname.slice(1) : file;
    if (!files.has(full)) broken.push(`${file}: ${target}`);
    else if (hash && full.endsWith(".html") && !/config-(server|worlds)/.test(full) && !readFileSync(join(out, full), "utf8").includes(`id="${hash}"`)) broken.push(`${file}: ${target}`);
  }
}
if (broken.length) throw new Error("Broken links:\n" + broken.join("\n"));
for (const file of files) {
  if (!file.endsWith(".html")) continue;
  const html = readFileSync(join(out, file), "utf8");
  writeFileSync(join(out, file), html.replace(/(<a [^>]*?href=")(?!https?:|#)([^"]+)"/g, (_, before, target) => `${before}${clean(target) || "./"}"`));
}
console.log(`${files.size} files, ${pages.length} documentation pages, ${countOptions(newest.server) + countOptions(newest.worlds)} options`);
