// Turns the raw results of a benchmark into the numbers the site shows: node tools/benchmarks.mjs <folder with the results>
// Every number is the middle one of all runs, with the lowest and the highest next to it.
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const from = process.argv[2], to = join(dirname(fileURLToPath(import.meta.url)), "../src/data/benchmarks.json");
const at = (o, path) => path.split(".").reduce((v, k) => v[k], o);
const middle = (list) => { const s = [...list].sort((a, b) => a - b), n = s.length >> 1; return s.length % 2 ? s[n] : (s[n - 1] + s[n]) / 2; };
const files = readdirSync(from).filter((f) => /_\d+\.json$/.test(f));
const runs = (test, server, setup, path, scale = 1) => {
  const list = files.filter((f) => f.replace(/_\d+\.json$/, "") === `${test}_${server}_${setup}`).map((f) => at(JSON.parse(readFileSync(join(from, f), "utf8")), path) * scale);
  if (!list.length) throw new Error(`No results for ${test} ${server} ${setup}`);
  const r = (n) => Number(n.toPrecision(5));
  return { value: r(middle(list)), low: r(Math.min(...list)), high: r(Math.max(...list)), runs: list.length };
};
const NEW = { willow: ["willow", "shipped"], petal: ["petal263", "shipped"], canvas: ["canvas263", "shipped"] };
const OLD = { petal: ["petal", "v262"], canvas: ["canvas", "v262"] };
const SAME = { willow: ["willow", "same"], petal: ["petal263", "same"] };
const all = (servers, test, path, scale) => Object.fromEntries(Object.entries(servers).map(([name, [server, setup]]) => [name, runs(test, server, setup, path, scale)]));
const out = {
  shipped: {
    crowd1000: all(NEW, "hub1000", "region_mspt_avg"), crowd1000tps: all(NEW, "hub1000", "region_tps_avg"), crowd1000cpu: all(NEW, "hub1000", "server_cores_avg"), crowd1000memory: all(NEW, "hub1000", "live_after_gc_mb"),
    crowd600: all(NEW, "hub600", "region_mspt_avg"), crowd600tps: all(NEW, "hub600", "region_tps_avg"),
    chunky: all(NEW, "chunky", "chunks_per_second"), chunkycpu: all(NEW, "chunky", "cpu_seconds"), generate: all(NEW, "gen", "chunks_per_second"),
    fly: all(NEW, "fly32", "bot.distinct_chunks"), view: all(NEW, "vd32", "bot.vd_90_ms.p50", 0.001),
  },
  same: { crowd1000: all(SAME, "hub1000", "region_mspt_avg"), crowd1000cpu: all(SAME, "hub1000", "server_cores_avg"), crowd600: all(SAME, "hub600", "region_mspt_avg"), crowd600cpu: all(SAME, "hub600", "server_cores_avg") },
  old: { chunky: all(OLD, "chunky", "chunks_per_second"), generate: all(OLD, "gen", "chunks_per_second"), crowd1000: all(OLD, "hub1000", "region_mspt_avg") },
};
writeFileSync(to, JSON.stringify(out, null, 1) + "\n");
for (const [set, tests] of Object.entries(out)) for (const [test, v] of Object.entries(tests)) console.log(set, test, Object.entries(v).map(([k, r]) => `${k} ${r.value} (${r.low}-${r.high}, ${r.runs})`).join("  "));
