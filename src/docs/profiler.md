# Profiler

When the server lags, the first question is why. The profiler is always running and keeps the last 10 minutes, so you can ask even after it's over.

## Find the cause

```text
/willow profiler why
```

You get the reasons and a fix for each one. Most of the time, this is all you need.

## Look closer

If the answer isn't enough, record the lag in more detail. Go to the place where it happens and type:

```text
/willow profiler start 60 region here
```

This records your region for 60 seconds. Leave out `region here` to record the whole server. The result appears in chat. To go through all of it, open it in your browser:

```text
/willow profiler open
```

> [!NOTE]
> The link only works on the machine the server runs on. To open it from another PC, use an SSH tunnel or change [`profiler.web`](config-server.html#profiler.web). Everyone with the link can read the profile.

## Ask somebody for help

`/willow profiler export` saves the profile as a `.willowprofile` file that you can send to a developer. They open it in the [viewer](../profiler/index.html), and the file stays in their browser.

It contains your hardware, plugins, worlds and changed options. Coordinates are left out by default.

`/willow profiler share` will upload it and give you a link instead, but that isn't available yet. Shared profiles will be deleted after 60 days.

## More commands

| Command | Shows |
|---|---|
| `/willow profiler regions` | The tick time of each region |
| `/willow profiler slow` | The last slow ticks |
| `/willow profiler memory` | What fills the memory |
| `/willow profiler stop` | The result of a recording, before it's over |

## Analytics

Servers send a summary of the profiler every 30 minutes, starting 15 minutes after the start. We use it to find out what to optimize. Nothing is sent yet, because the server that receives it isn't online.

- **Sent:** hardware, Java flags, names and versions of plugins, changed switches and numbers of `willow.yml`, tick times, and which code is slow.
- **Never sent:** names or addresses of players, chat, commands, seeds, world names, coordinates and file paths.

| Command | What it does |
|---|---|
| `/willow analytics preview` | Writes a file with exactly what would be sent |
| `/willow analytics off` | Turns it off. So does `profiler.analytics: false`, or `-Dwillow.analytics=false` in the start script |
| `/willow analytics forget` | Deletes everything this server sent and turns analytics off |

Servers are identified by a random number. Reports are deleted after 90 days.

## Overhead

The background profiler lowers its own rate if it ever takes more than 1% of one CPU core. You can turn it off with `profiler.background`.
