# PvP options

On a normal server the player with the better connection has an advantage. These options take most of it away. They are off by default, and most have a command that changes them until the next restart, so you can try it in the middle of a fight.

| Option | Command | What it does |
|---|---|---|
| `kb-sync-mode` | `/kbsync on` | Knockback fits what the victim's client is doing when it arrives |
| `fast-crystals-enabled` | `/fastcrystals on` | End crystals are as fast with a high ping as without |
| `precise-wind-charges` | `/windcharges on` | Wind charges fly exactly where they are aimed |
| `consistent-unbreaking` | `/consistentdurability unbreaking on` | Unbreaking without luck, so equal armor lasts equally long |
| `consistent-elytra-durability` | `/consistentdurability elytra on` | Gliding costs one point a second, also in short hops |
| `track-players-every-tick` | | Opponents move smoother and are shown closer to where they are |

They are in the `combat` part of `config/willow.yml`. The commands need the permission `willow.command.combat`, and `reset` goes back to what the file says.

## Knockback modes

- `ARRIVAL` works like the knockback sync plugins. `/kbsync on` picks this one.
- `MINEMEN`, `EQUALIZED` and `MCPVP` follow the rules of those servers.
- `OFF` is vanilla.

## Fast crystals in numbers

Our test client places and breaks crystals for five seconds, once without a ping and once with 200 ms:

| | No ping | 200 ms |
|---|---|---|
| Off | 17 | 8 |
| On | 49 | 50 |

## Older combat

`config/willow-worlds.yml` can bring back parts of 1.8, like the attack delay and sword blocking, and change maces, crits and sweeping. Look under [combat](config-worlds.html#combat) in the world options.
