// Takes the profile viewer over from a copy of Willow: node tools/update-profiler.mjs ../Willow
import { cpSync, existsSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const from = join(process.argv[2] ?? "../Willow", "tools/profiler/viewer");
const to = join(dirname(fileURLToPath(import.meta.url)), "../src/profiler");
if (!existsSync(join(from, "index.html"))) throw new Error(`There is no viewer in ${from}`);
rmSync(to, { recursive: true, force: true });
// The dashboard is only for maintainers and belongs to the collector.
cpSync(from, to, { recursive: true, filter: (path) => !path.replaceAll("\\", "/").endsWith("/viewer/dashboard") });

const page = join(to, "index.html");
let html = readFileSync(page, "utf8");
const change = (what, into) => {
  if (html.split(what).length !== 2) throw new Error(`The page of the viewer changed, "${what}" isn't in there once`);
  html = html.replace(what, into);
};
// This copy only opens files. The browser won't let it connect to anything, so a profile can't leave the page.
change('<html lang="en">', '<html lang="en" data-files>');
change("connect-src 'self'", "connect-src 'none'");
change('<meta name="robots" content="noindex">\n', '<meta name="description" content="Open a profile of a Willow server in your browser. The file isn\'t sent anywhere.">\n<meta name="referrer" content="no-referrer">\n');
writeFileSync(page, html);
console.log("Took over the viewer");
