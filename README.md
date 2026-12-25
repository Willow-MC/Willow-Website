<img src="src/img/icon.png" width="72" alt="">

# Willow Website

The website of Willow, a free Minecraft server built for speed and security. It runs on **[willow-mc.github.io/Willow-Website](https://willow-mc.github.io/Willow-Website/)**.

## Run it

You need [Node](https://nodejs.org) 22 or newer. There is nothing to install.

```bash
node build.mjs
npx serve dist
```

The build writes the site to `dist` and stops if a link goes nowhere.

## Where things are

| What | Where |
| --- | --- |
| Pages | `src/pages` |
| Documentation | `src/docs`, one Markdown file per page |
| Links, versions and page order | `site.config.mjs` |
| Colours and type | `src/css/site.css` |
| The tree on the front page | `src/js/tree.js` |
| Options in the config reference | `src/data/config` |
| Benchmark numbers | `src/data/benchmarks.json` |
| Blender scripts for the pictures | `art` |

## Common changes

**New options.** Start a new Willow build once in an empty folder. Copy `config/willow.yml` and `config/willow-worlds.yml` to `src/data/config/<version>`. The pages and the search follow by themselves.

**New profile viewer.** `src/profiler` is a copy from the Willow source, so don't edit it here. Run `node tools/update-profiler.mjs ../Willow` to update it.

**First public release.** Set `released` to `true` in `site.config.mjs`. The downloads page then lists the builds from GitHub.

**Pictures.** They are rendered with [Blender](https://www.blender.org) 4.5 on Windows. The scripts need Minecraft's own textures and models, which aren't in this repo. Unpack them from the game and write the path of the folder that holds `textures` and `models` into `art/assets.txt`. Then render inside `art`, for example the whole tree:

```bash
mkdir -p out draft
./bl.sh tree willow.py full 1408 64 out/tree-full.png
```

`art/export.mjs` turns all finished renders into the files in `src/img`. It needs `npm install --no-save sharp`.

## Publish

Push to `main`. GitHub builds the site and puts it online within a minute.

## Fonts

[Figtree](src/fonts/Figtree-OFL.txt) and [JetBrains Mono](src/fonts/JetBrainsMono-OFL.txt), both under the SIL Open Font License.
