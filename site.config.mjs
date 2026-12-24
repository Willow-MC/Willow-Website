// Everything that depends on where the site lives is in this file.
export default {
  url: "https://willow-mc.github.io",
  domain: "", // a domain of your own, like "willowmc.org", ends up in the CNAME file
  repo: "https://github.com/FlxmeMC/Willow",
  org: "https://github.com/willow-mc",
  // Whether everyone can open the repo above. While it is private, the site says that downloads open soon and doesn't link to it.
  released: false,
  // Where every Willow server sends analytics and shared profiles, like "https://profiler.example.com". Servers look it up twice a
  // day in profiler/service.json. While it is empty nobody sends anything. Whoever changes it decides where that data goes.
  collector: "",
  description: "Willow is a Minecraft server for big worlds, a lot of players and long view distances. Every region ticks on its own, spread over all cores of your CPU.",
  // the first one is what the site recommends
  versions: [
    { id: "26.2", state: "Recommended", note: "The most tested version. Use this one if you aren't sure." },
    { id: "26.3", state: "New", note: "The same features on Minecraft 26.3." },
    { id: "26.4.1", state: "Preview", note: "For trying out. Expect changes, and don't use it for worlds you care about yet." },
  ],
  docs: [
    { title: "Start", pages: ["getting-started", "switching", "plugins", "faq"] },
    { title: "Configuration", pages: ["config-guide", "config-server", "config-worlds", "start-flags"] },
    { title: "Features", pages: ["profiler", "security", "combat", "storage", "commands"] },
    { title: "Development", pages: ["api", "building"] },
  ],
};
