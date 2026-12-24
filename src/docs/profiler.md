# Profiler

Willow has its own profiler, because on a server with many ticks the usual question isn't "what is slow" but "what is slow, and where". It watches all regions the whole time and remembers the last ten minutes.

## Ask why it lags

```text
/willow profiler why
```

The answer is a short list in plain words, with what to do about each point. It works after the lag is over, because the profiler was already watching.

## See everything

```text
/willow profiler open
```

This prints a link to the full profile in your browser: the numbers on top, why it lags, a chart of the recording, and a call tree for each region.

> [!NOTE]
> The page is only reachable from the machine the server runs on. To open it from your own PC, use an SSH tunnel, or read about `profiler.web` in the [server options](config-server.html#profiler.web) first. Everyone who has the link can read the profile.

## Commands

| Command | What it does |
|---|---|
| `/willow profiler why` | Says what slows the server down |
| `/willow profiler regions` | Lists the regions with their tick times |
| `/willow profiler slow` | Shows the last slow ticks |
| `/willow profiler start 60` | Records 60 seconds in detail |
| `/willow profiler start 60 region here` | Records only the region you stand in |
| `/willow profiler stop` | Ends a recording early |
| `/willow profiler memory` | Shows what fills the memory |
| `/willow profiler export` | Saves a profile as a file |
| `/willow profiler open` | Opens the viewer |

## Share a profile

`/willow profiler export` writes a `.willowprofile` file. Whoever helps you can drop it onto the [viewer](../profiler/index.html) on this website. The file is read in the browser and isn't uploaded. The coordinates of regions are left out unless you turn them on, but it does name your plugins, worlds and changed options, so only share it with people you trust with that.

## What it costs

The background profiler lowers its own rate if it ever takes more than 1% of one CPU core. You can turn it off with `profiler.background`.
