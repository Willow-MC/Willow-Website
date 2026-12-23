// The list of builds comes straight from GitHub, so a new one shows up here by itself.
const { repo, versions } = JSON.parse(document.querySelector("#info").textContent);
const tabs = document.querySelector("#tabs"), place = document.querySelector("#builds");
const el = (tag, text, cls) => {
  const e = document.createElement(tag);
  if (text != null) e.textContent = text;
  if (cls) e.className = cls;
  return e;
};
const link = (href, text, cls) => Object.assign(el("a", text, cls), { href });
const day = (d) => d.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
let builds;

async function load() {
  const answer = await fetch(repo.replace("https://github.com/", "https://api.github.com/repos/") + "/releases?per_page=60");
  if (!answer.ok) throw new Error(answer.status);
  return (await answer.json()).filter((r) => !r.draft).map((r) => {
    const [, mc, build] = /^(.+)-(\d+)$/.exec(r.tag_name) ?? [];
    const lines = (r.body ?? "").split("\n").map((l) => l.replace(/^[-*#\s]+/, "").trim());
    return { mc, build, jar: r.assets.find((a) => a.name.endsWith(".jar")), date: new Date(r.published_at), what: lines.find((l) => l && !/^willow /i.test(l)) ?? "" };
  }).filter((r) => r.mc && r.jar);
}

async function show(version) {
  for (const b of tabs.children) b.setAttribute("aria-pressed", b.dataset.id === version.id);
  const box = el("div", null, "latest"), words = el("div");
  box.append(words);
  words.append(el("h2", "Willow for " + version.id), el("p", version.note));
  place.replaceChildren(box);
  if (!repo) {
    words.append(el("p", "The first public builds open here soon. Until then you can read what Willow does and plan your switch."));
    box.append(link("docs/getting-started.html", "Read the guide", "button"));
    return;
  }
  let mine;
  try {
    mine = (await (builds ??= load())).filter((b) => b.mc === version.id);
  } catch {
    builds = undefined;
  }
  if (!box.isConnected) return;
  if (!mine?.length) { // no answer from GitHub, or nothing published yet
    words.append(el("p", mine ? "There is no build for this version yet." : "The list of builds could not be loaded. You find all of them on GitHub."));
    box.append(link(repo + "/releases", "Open the builds on GitHub", "button"));
    return;
  }
  const [first, ...older] = mine;
  words.append(el("p", `Build ${first.build} from ${day(first.date)}, ${Math.round(first.jar.size / 1048576)} MB`));
  box.append(link(first.jar.browser_download_url, `Download build ${first.build}`, "button"));
  if (!older.length) return;
  const list = el("ol", null, "builds");
  for (const b of older.slice(0, 12)) {
    const li = el("li"), name = el("b");
    name.append(link(b.jar.browser_download_url, "Build " + b.build));
    li.append(name, el("p", b.what), el("time", day(b.date)));
    list.append(li);
  }
  place.append(list);
}

for (const v of versions) {
  const b = el("button", v.id);
  b.type = "button";
  b.dataset.id = v.id;
  b.append(el("small", v.state));
  b.onclick = () => {
    history.replaceState(null, "", "#" + v.id);
    show(v);
  };
  tabs.append(b);
}
show(versions.find((v) => "#" + v.id === location.hash) ?? versions[0]);
