# PvP options

In vanilla, ping decides a lot of fights. These options make it matter less. They change how PvP feels, so they are off by default, and you should try them with your players first.

## Try it in a fight

Knockback and crystals make the biggest difference:

```text
/kbsync on
/fastcrystals on
```

The commands work right away and last until the next restart. `off` turns an option off again, and `reset` goes back to your config.

For crystals, you can measure it. Our test client placed and broke this many in five seconds:

| | No ping | 200 ms |
|---|---|---|
| Off | 17 | 8 |
| On | 49 | 50 |

## Keep what you like

Put it into the `combat` part of `config/willow.yml`, so it stays after a restart.

| Option | Command | For |
|---|---|---|
| `kb-sync-mode` | `/kbsync` | Knockback that fits the moment it reaches the victim |
| `fast-crystals-enabled` | `/fastcrystals` | The same crystal speed for every ping |
| `precise-wind-charges` | `/windcharges` | Wind charges that fly where they are aimed |
| `consistent-unbreaking` | `/consistentdurability unbreaking` | Armor that lasts equally long for everyone |
| `consistent-elytra-durability` | `/consistentdurability elytra` | Elytra that lose one durability per second |
| `track-players-every-tick` | | Smoother movement of other players |

For `kb-sync-mode`, `ARRIVAL` works like the known knockback sync plugins, and `/kbsync on` uses it. `MINEMEN`, `EQUALIZED` and `MCPVP` follow the rules of those servers. `OFF` is vanilla.

To let staff use the commands, give them `willow.command.combat`.

## If you want older combat

`config/willow-worlds.yml` can bring back parts of 1.8, like the attack delay and sword blocking, and change maces, crits and sweeping. They are under [combat](config-worlds.html#combat) in the world options.
