# Commands and permissions

Willow's own commands start with `/willow`. Most need operator rights, or a permission named after the command: `/willow reload` needs `willow.command.reload`.

## Server

| Command | What it does |
|---|---|
| `/willow help` | Lists the commands |
| `/willow reload` | Reads the configuration again |
| `/willow profiler` | Finds out [why the server is slow](profiler.html) |
| `/willow regionbar <tps_bar or ram_bar>` | Shows a bar with the TPS or memory of your region |
| `/willow regiondata` | Shows data about regions |
| `/willow setmaxplayers <count>` | Changes how many players can join |
| `/willow worlddistance <view or simulation> <world> set <distance>` | Changes the distance of one world, `unset` goes back |
| `/willow mobcaps get <category>` | Shows a mob cap, `set` and `reset` change it until the next restart |
| `/willow tick rate <rate>` | Changes the tick rate. `sprint`, `walk`, `pause` and `play` control ticks |
| `/willow analytics status` | Shows what is sent, and `off` turns it off |

## Security

| Command | What it does |
|---|---|
| `/willow security status` | Shows what the anti-dupe found |
| `/willow security restore <id>` | Gives an item back from quarantine |

## PvP

`/kbsync`, `/fastcrystals`, `/windcharges` and `/consistentdurability` take `on`, `off`, `status` and `reset`. The page about [PvP](combat.html) explains them.

## Permissions

| Permission | Who has it | What it allows |
|---|---|---|
| `willow.command.<name>` | Operators | The command with that name |
| `willow.command.combat` | Operators | All PvP commands |
| `willow.security.notify` | Operators | Messages about dupes |
| `willow.security.bypass` | Operators | Not checked by the anti-freecam |
| `willow.pluginhider.bypass` | Operators | Sees every command and plugin |
| `willow.lagmachines.notify` | Operators | Messages about lag machines |
