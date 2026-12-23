# How the configuration works

Willow has two files of its own, next to the ones from Minecraft and Paper. Both are written on the first start, with an explanation above almost every option.

| File | Applies to |
|---|---|
| `config/willow.yml` | the whole server |
| `config/willow-worlds.yml` | your worlds |

New options are added to your files when you update, and your own values stay.

## Change something

1. Find the option, here or in the file. The search on the [server options](config-server.html) page looks through the names and the explanations.
2. Change it and save the file.
3. Restart the server, or run `/willow reload`.

> [!NOTE]
> Reloading is handy while you try things out. Some options are only read at the start, and a reload on a busy server can cause trouble, so restart it when you can.

## Good first changes

Everything here is off by default because it changes something somebody could notice.

### Keep bases hidden

Beds are only sent to players who are close, so a modified client can't find bases by them.

```yaml config/willow-worlds.yml
hidden-blocks:
   enabled: true
```

### Find lag machines

Warns staff about the small area that slows a region down, and pauses only that area.

```yaml config/willow.yml
lag-machines:
   enabled: true
```

### Survive a full evening

Mobs far from players already think less often. This also slows down idle mobs that are close, but only while their region is overloaded.

```yaml config/willow.yml
dynamic-activation:
   slow-down-when-overloaded: true
```

### Load chunks more politely

Search for structures away from the tick. Cartographers, eyes of ender and dolphins can otherwise stop everything around a player for seconds.

```yaml config/willow.yml
chunk-system:
   search-structures-in-background: true
```
