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
| `/willow profiler share` | Uploads the last saved profile and prints a link to it |
| `/willow profiler open` | Opens the viewer |

## Share a profile

`/willow profiler export` writes a `.willowprofile` file. Whoever helps you can drop it onto the [viewer](../profiler/index.html) on this website. The file is read in the browser and isn't uploaded.

`/willow profiler share` uploads it and prints a link instead. Everyone who has the link can see the profile, and it's deleted after 60 days. Nothing is uploaded unless you run this command. Until our collector opens, it says that it's closed.

A profile names your hardware, plugins, worlds and changed options. The coordinates of regions are left out unless you turn them on.

## Analytics

Servers send us a summary of the background profiler every 30 minutes, for the first time 15 minutes after the start. That's how we find out what is slow on real servers and what to make faster next. They only send while our collector is open, which it isn't yet.

- **In it:** hardware, Java flags, names and versions of plugins, changed switches and numbers of `willow.yml`, tick times, and which code is slow.
- **Never in it:** names or addresses of players, chat, commands, seeds, world names, coordinates and file paths.

| Command | What it does |
|---|---|
| `/willow analytics preview` | Writes a file with exactly what would be sent |
| `/willow analytics off` | Turns it off. So does `profiler.analytics: false`, or `-Dwillow.analytics=false` in the start script |
| `/willow analytics forget` | Deletes everything this server ever sent, and turns it off |

A server is only known by a random number. We delete reports after 90 days.

## What it costs

The background profiler lowers its own rate if it ever takes more than 1% of one CPU core. You can turn it off with `profiler.background`.
