// Everything that depends on where the site lives is in this file.
export default {
  url: "https://willow-mc.github.io/Willow-Website",
  domain: "", // only for GitHub Pages: a domain of your own ends up in the CNAME file
  repo: "https://github.com/FlxmeMC/Willow",
  org: "https://github.com/willow-mc",
  // Whether everyone can open the repo above. While it is private, the site says that downloads open soon and doesn't link to it.
  released: false,
  // Where every Willow server sends analytics and shared profiles, like "https://profiler.example.com". Servers look it up twice a
  // day in profiler/service.json. While it is empty nobody sends anything. Whoever changes it decides where that data goes.
  collector: "",
  description: "A free fork of CanvasMC, built for performance and security.",
  // the first one is what the site recommends
  versions: [
    { id: "26.2", state: "Recommended", note: "The most tested version." },
    { id: "26.3", state: "New", note: "Doesn't have the hidden seed yet." },
    { id: "26.4.1", state: "Preview", note: "Early preview. Don't use it in production." },
  ],
  docs: [
    { title: "Start", pages: ["getting-started", "switching", "plugins", "faq"] },
    { title: "Configuration", pages: ["config-guide", "config-server", "config-worlds", "start-flags"] },
    { title: "Features", pages: ["profiler", "security", "combat", "storage", "commands"] },
    { title: "More", pages: ["benchmarks", "api", "building"] },
  ],
};
