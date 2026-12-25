# The .willow format

If your world takes up too much disk space, Willow can store it in its own format. Our test world went from 87.8 MB to 42.8 MB, even after many saves. If space isn't a problem for you, stay with Minecraft's format.

> [!WARNING]
> This format is experimental. Back up your world first.

## Is it worth it?

Besides the space, chunks save and load about twice as fast. Your disk doesn't get less work, because about the same amount is written.

| | Minecraft | .willow |
|---|---|---|
| Test world after converting | 87.8 MB | 27.8 MB |
| The same world after many saves | 87.8 MB | 42.8 MB |
| Saving a finished chunk | 0.59 ms | 0.31 ms |
| Loading a chunk | 0.078 ms | 0.041 ms |
| Written to disk per world save | 20.3 MB | 19.6 MB |

After a crash you lose at most the last few seconds of saves.

## Convert your world

First turn the format on and restart:

```yaml config/willow.yml
chunk-storage:
   format: "WILLOW"
```

From now on, chunks move to the new format when they are saved. The parts nobody visits stay in the old one, so convert them too if you want the space back:

- `background-migration-chunks-per-second: 50` does it while people play.
- `convert-before-start: true` does it all before the world loads. If you stop it, it continues at the next start.

Your `.mca` files aren't changed, so you need room for both at first. The space is only free once you delete them. Do that when you're sure that everything works.

## Going back

Don't just set the format back to `ANVIL`. The server refuses to start then, because it would load old chunks. Export the world instead:

1. Stop the server.
2. Start it once with an empty folder for the result:

```bash
java -jar willow.jar --exportAnvil exported
```

3. Replace the `region`, `entities` and `poi` folders of the world with the exported ones. Keep the old ones as a backup.
4. Set `chunk-storage.format` to `ANVIL` and start normally.
