// Builds the website into dist/. Needs Node 22, nothing to install.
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

const icons = {
  github: `<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 1.8a10.2 10.2 0 0 0-3.2 19.9c.5.1.7-.2.7-.5v-1.9c-2.8.6-3.4-1.2-3.4-1.2-.5-1.2-1.1-1.5-1.1-1.5-.9-.6.1-.6.1-.6 1 .1 1.6 1 1.6 1 .9 1.6 2.4 1.1 3 .9.1-.7.4-1.1.6-1.4-2.2-.2-4.6-1.1-4.6-5 0-1.1.4-2 1-2.7-.1-.3-.4-1.3.1-2.7 0 0 .9-.3 2.8 1a9.700 9.700 0 0 1 5.100 0c1.900-1.300 2.800-1 2.800-1 .5 1.400.2 2.400.1 2.700.6.7 1 1.600 1 2.700 0 3.900-2.400 4.800-4.600 5 .4.300.7.900.7 1.900v2.800c0 .3.200.6.7.5A10.200 10.200 0 0 0 12 1.800z"/></svg>`,
  search: `<svg viewBox="0 0 24 24" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="2.200" stroke-linecap="round"><circle cx="10.500" cy="10.500" r="6.500"/><path d="m15.500 15.500 5 5"/></g></svg>`,
  theme: `<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8.500" fill="none" stroke="currentColor" stroke-width="2"/><path fill="currentColor" d="M12 3.500a8.500 8.500 0 0 1 0 17z"/></svg>`,
  menu: `<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="2.200" stroke-linecap="round" d="M4 7h16M4 12h16M4 17h16"/></svg>`,
};

const home = site.released ? site.repo : site.org;

function shell({ path, title, description, body, kind, scripts = [] }) {
  const up = "../".repeat(path.split("/").length - 1);
  const link = (href, text, name) => `<a href="${up}${href}"${name === kind ? ' aria-current="page"' : ""}>${text}</a>`;
  const full = title ? `${title} | Willow` : "Willow, a multithreaded Minecraft server";
  return `<!doctype html>
<html lang="en" data-up="${up}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escape(full)}</title>
<meta name="description" content="${escape(description)}">
<meta property="og:title" content="${escape(full)}">
<meta property="og:description" content="${escape(description)}">
<meta property="og:type" content="website">
<meta property="og:image" content="${site.url}/img/card.png">
<meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#101f24">
<link rel="icon" href="${up}img/icon.png" type="image/png">
<link rel="preload" href="${up}fonts/Gabarito.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="${up}css/site.css">
<script>try{var t=localStorage.getItem("willow-theme");if(t)document.documentElement.dataset.theme=t}catch(e){}</script>
</head>
<body class="${kind}">
<a class="skip" href="#main">Skip to the content</a>
<header class="top">
  <div class="wrap">
    <a class="brand" href="${up}index.html"><img src="${up}img/icon.png" alt="" width="34" height="34">Willow</a>
    <nav id="nav" aria-label="Main">
      ${link("downloads.html", "Downloads", "downloads")}
      ${link("docs/getting-started.html", "Documentation", "docs")}
      ${link("docs/config-server.html", "Configuration", "config")}
      ${link("profiler/index.html", "Profile viewer", "viewer")}
      <a href="${home}">GitHub</a>
    </nav>
    <div class="tools">
      <button class="find" type="button" data-search>${icons.search}<span>Search</span><kbd>Ctrl K</kbd></button>
      <button class="round" type="button" data-theme-switch aria-label="Switch between light and dark">${icons.theme}</button>
      <button class="round menu" type="button" data-menu aria-expanded="false" aria-controls="nav" aria-label="Menu">${icons.menu}</button>
    </div>
  </div>
</header>
${body}
<footer class="foot">
  <div class="wrap">
    <div class="about"><a class="brand" href="${up}index.html"><img src="${up}img/icon.png" alt="" width="34" height="34">Willow</a>
      <p>Free software under the GPL 3.0. Built on Canvas, Folia and Paper.</p></div>
    <div><h2>Use it</h2>${link("downloads.html", "Downloads")}${link("docs/getting-started.html", "Getting started")}${link("docs/switching.html", "Switching to Willow")}</div>
    <div><h2>Look it up</h2>${link("docs/config-server.html", "Server options")}${link("docs/config-worlds.html", "World options")}${link("docs/commands.html", "Commands")}</div>
    <div><h2>Take part</h2><a href="${home}">${site.released ? "Source code" : "Willow on GitHub"}</a>${site.released ? `<a href="${site.repo}/issues">Report a bug</a>` : ""}${link("docs/building.html", "Build it yourself")}</div>
  </div>
  <p class="wrap legal">Willow isn't an official Minecraft product and isn't approved by or associated with Mojang or Microsoft.</p>
</footer>
<dialog class="finder" id="finder" aria-label="Search"><form method="dialog"><label>${icons.search}<input type="search" placeholder="Search the docs and every option" autocomplete="off" spellcheck="false"></label></form><ol></ol><p class="hint"></p></dialog>
<script type="module" src="${up}js/site.js"></script>
${scripts.map((s) => `<script type="module" src="${up}js/${s}"></script>`).join("\n")}
</body>
</html>
`;
}

const soon = site.released ? "" : "> [!NOTE]\n> The source code and the builds aren't public yet. This page describes how it works once they are.\n";
const fill = (text) => text
  .replaceAll("{{soon}}", soon)
  .replace(/\{\{repo\}\}(\/[\w\/.-]+)?/g, (_, path = "") => site.released ? site.repo + path : site.org)
  .replaceAll("{{clone}}", site.repo + ".git")
  .replaceAll("{{version}}", site.versions[0].id)
  .replaceAll("{{options}}", String(countOptions(newest.server) + countOptions(newest.worlds)));

write("index.html", shell({ path: "index.html", kind: "home", description: site.description, body: fill(read("pages/home.html")), scripts: ["willow.js", "home.js"] }));
write("downloads.html", shell({ path: "downloads.html", kind: "downloads", title: "Downloads", description: "Download Willow for Minecraft " + site.versions.map((v) => v.id).join(", "), body: fill(read("pages/downloads.html")).replace("{{data}}", JSON.stringify({ repo: site.released ? site.repo : null, versions: site.versions })), scripts: ["downloads.js"] }));
write("404.html", shell({ path: "404.html", kind: "lost", title: "Page not found", description: "This page doesn't exist", body: fill(read("pages/404.html")) }).replace('data-up=""', 'data-up=""').replace("<head>", `<head>\n<base href="${new URL(site.url).pathname.replace(/\/?$/, "/")}">`));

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
  write(`docs/${id}.html`, shell({ path: `docs/${id}.html`, kind: isConfig ? "config" : "docs", title: doc.title, description, body, scripts: isConfig ? ["config.js"] : [] }));
  search.unshift({ t: doc.title, p: `docs/${id}.html`, k: "Page", s: description }, ...doc.headings.map((h) => ({ t: plain(h.text), p: `docs/${id}.html#${h.id}`, k: doc.title, s: "" })));
}

// ---- everything else

for (const folder of ["css", "js", "fonts", "img"]) if (existsSync(join(src, folder))) cpSync(join(src, folder), join(out, folder), { recursive: true });
// ---- the profile viewer, see tools/update-profiler.mjs

cpSync(join(src, "profiler"), join(out, "profiler"), { recursive: true });
if (site.collector && !/^https:\/\/[a-z0-9.-]+$/.test(site.collector)) throw new Error("collector has to look like https://profiler.example.com");
// game servers read this to find out where analytics and shared profiles go
write("profiler/service.json", JSON.stringify({ collector: site.collector }) + "\n");
search.push({ t: "Profile viewer", p: "profiler/index.html", k: "Tool", s: "Opens a .willowprofile file in your browser" });
write("data/search.json", JSON.stringify(search));

write(".nojekyll", "");
if (site.domain) write("CNAME", site.domain + "\n");
write("robots.txt", `User-agent: *\nAllow: /\nSitemap: ${site.url}/sitemap.xml\n`);
const all = ["", "downloads.html", "profiler/", ...pages.map((p) => `docs/${p.id}.html`)];
write("sitemap.xml", `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${all.map((p) => `<url><loc>${site.url}/${p}</loc></url>`).join("")}</urlset>\n`);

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
console.log(`${files.size} files, ${pages.length} documentation pages, ${countOptions(newest.server) + countOptions(newest.worlds)} options`);
