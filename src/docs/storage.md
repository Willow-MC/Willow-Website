# The .willow format

Minecraft stores worlds in `.mca` files, a format called Anvil. Willow can store them in `.willow` files instead, which are smaller, faster and protected by checksums.

> [!WARNING]
> The format is experimental and off by default. Back up your world before you try it.

## What it brings

| | Anvil | .willow |
|---|---|---|
| Our test world, right after converting | 87.8 MB | 27.8 MB |
| The same world after a lot of saving | 87.8 MB | 42.8 MB |
| Saving a finished chunk | 0.59 ms | 0.31 ms |
| Loading a chunk | 0.078 ms | 0.041 ms |
| Written to disk for each save of the world | 20.3 MB | 19.6 MB |

So you save space and time, but not wear on your disk: about as much is written as before.

After a crash or power cut you lose at most the last few seconds of saves, never older data. Every chunk is unpacked and compared before it is written.

## Turn it on

```yaml config/willow.yml
chunk-storage:
   format: "WILLOW"
```

Restart the server. From then on a chunk moves to the new format when it is saved. Your `.mca` files are read, but never changed.

To convert everything, use one of these:

- `background-migration-chunks-per-second: 50` converts the world little by little while people play.
- `convert-before-start: true` converts it all before the world loads. You can interrupt it, it continues at the next start.

Both keep the old files, so you need free space for a second copy. Delete the `.mca` files yourself once you are sure.

## Going back

Once a world has `.willow` files, the server refuses to start with `ANVIL`, because it would load old chunks. Export the world instead:

1. Stop the server.
2. Start it once with an empty folder for the result:

```bash
java -jar willow.jar --exportAnvil exported
```

3. Replace the `region`, `entities` and `poi` folders of the world with the exported ones. Keep the old ones as a backup.
4. Set `chunk-storage.format` to `ANVIL` and start normally.
