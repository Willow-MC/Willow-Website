# Which options to change

You don't have to change anything. Willow starts with vanilla gameplay and works without setup. Start here when you want something specific from your server.

## Survival server

Players put weeks into their bases and items, so those are what you need to protect. The [security page](security.html) has a setup you can copy.

## Lag with many players

Find out why before you change options. Type `/willow profiler why` while it lags, or shortly after. It often names the option that helps.

If too many mobs are the reason, this slows down idle mobs near players, but only while their region can't keep up:

```yaml config/willow.yml
dynamic-activation:
   slow-down-when-overloaded: true
```

If the server freezes for seconds when somebody uses a cartographer, an eye of ender or a dolphin, move the structure search to the background:

```yaml config/willow.yml
chunk-system:
   search-structures-in-background: true
```

## PvP server

Here, players mostly complain about ping. The [PvP options](combat.html) make fights less dependent on it, and you can try them during a fight.

## Everything else

If you know what you're looking for, both files have a page with a search:

| File | Applies to |
|---|---|
| [`config/willow.yml`](config-server.html) | the whole server |
| [`config/willow-worlds.yml`](config-worlds.html) | your worlds |

After a change, restart the server. `/willow reload` is fine for a test server, but some options need the restart, and a busy server shouldn't be reloaded. Updates add new options to your files and keep your values.
