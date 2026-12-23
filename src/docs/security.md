# Security

Willow protects a server in four ways. They are independent, and most can be tuned or turned off.

| Part | Default | Where |
|---|---|---|
| Anti-dupe | on | `security.anti-dupe` |
| Plugin hider | on | `plugin-hider` |
| Hidden blocks | off | `hidden-blocks` in `willow-worlds.yml` |
| Anti-freecam | off | `security.anti-freecam` |

## Anti-dupe

Every click, drop and transfer is checked before it counts. Items can't be moved while a player is dead, leaving, or on the way to another region, which is when most dupes happen. Valuable items carry a serial number, so a copy is noticed.

What the server does with a duplicated item depends on `security.anti-dupe.mode`:

- `AUDIT` only writes it down.
- `CANCEL` stops it.
- `QUARANTINE`, the default, stops it and keeps the item, so staff can give it back if it was a mistake.

`/willow security status` shows what was found, and `/willow security restore <id>` gives an item back. Everyone with `willow.security.notify` gets a message in chat.

## Plugin hider

Players can't find out which plugins you run. Commands they don't know about get the same answer as commands that don't exist, also in tab completion.

> [!WARNING]
> Players only see and use the commands in `plugin-hider.visible-commands`. If players tell you that a command is missing, add it there. The console tells you once when somebody tries one that isn't on the list.

To allow everything from a plugin at once, add its name to `plugin-hider.trusted-plugins`. Operators see everything.

## Hidden blocks

Beds, and any other block you list, are only sent to players who are close to them. Everyone else gets air in their place, in every packet that could tell where they are. Turn it on in `config/willow-worlds.yml`.

## Anti-freecam

Hides caves, geodes and buried containers a player can't see, and rejects actions through walls. It is off by default: chunks have to be sent again when more of them comes into view, which costs tick time and bandwidth.

## Lag machines

`lag-machines` finds the five by five chunks that take a large part of every tick while their region can't keep up. It warns staff, and can pause redstone and block entities there for a while. Nothing is removed.
