# Getting started

Willow is a single jar, like Paper. You need Java 25, a machine with a few free cores, and some memory: 4 GB is enough to try it, 8 GB or more is better for real players.

> [!WARNING]
> Willow is an experimental fork. Make a backup before you start it with a world you care about.

## Start a new server

1. Install Java 25, for example from [Adoptium](https://adoptium.net/). Check it with `java -version`.
2. Download the jar from the [downloads](../downloads.html) and put it into an empty folder.
3. Start it once:

```bash
java -Xms4G -Xmx4G -jar willow.jar --nogui
```

4. It stops and asks you to accept the Minecraft EULA. Open `eula.txt`, change `false` to `true`, and start it again.
5. Wait for the line with `Done`. Your server is running.

From Minecraft 26.3 on, new servers have the whitelist turned on. Add yourself with `whitelist add <name>` in the console, or set `white-list=false` in `server.properties`.

## Where things are

| File | What it is for |
|---|---|
| `server.properties` | Minecraft's own settings, like the view distance |
| `config/willow.yml` | Willow's options for the whole server |
| `config/willow-worlds.yml` | Willow's options for each world |
| `config/paper-global.yml` | Paper's options |
| `plugins/` | Your plugins |

## What to do next

- Read [which plugins work](plugins.html) before you copy yours over.
- Look at the [start flags](start-flags.html).
- Skim [every option](config-server.html). Most servers need to change only a few.
