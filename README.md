# Willow website

The source of [willow-mc.github.io](https://willow-mc.github.io). Every push to `main` publishes it, it takes about a minute.

## Change something

You need [Node](https://nodejs.org) 22. There is nothing to install.

```bash
node build.mjs
```

This writes the site to `dist` and stops if a link goes nowhere. To look at it, run `npx serve dist` and open the address it prints.

| What | Where |
| --- | --- |
| The front page | `src/pages/home.html` |
| Documentation | `src/docs`, one Markdown file per page. The order is in `site.config.mjs` |
| Links, versions, own domain | `site.config.mjs` |
| Options | `src/data/config`, see below |
| Colours and type | the top of `src/css/site.css` |

## When Willow becomes public or moves

Set `repo` to its address and `released` to `true` in `site.config.mjs`. The downloads page then lists the builds from its GitHub releases by itself.

## Update the options

Start a server once with a new build in an empty folder, and copy `config/willow.yml` and `config/willow-worlds.yml` to `src/data/config/<version>`. The pages, the search and the number of options follow from that.

## The profile viewer

`src/profiler` is a copy of `tools/profiler/viewer` from Willow. Don't change it here. To take over a newer one, run `node tools/update-profiler.mjs ../Willow`.

`collector` in `site.config.mjs` is where all Willow servers send analytics and shared profiles. Keep the number of people who can push here small.

## Fonts

Gabarito, Atkinson Hyperlegible Next and JetBrains Mono, all under the SIL Open Font License. The licenses are next to them in `src/fonts`.
