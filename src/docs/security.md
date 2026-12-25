# Security

On a survival server, two things do the most damage: cheaters who find bases, and items that get duplicated. This page helps you protect your server against both.

## Recommended setup

Anti-dupe and plugin hiding are already on. The rest is off, because it costs some performance or because players could notice it. For a survival server like DonutSMP, it's worth it:

```yaml config/willow.yml
security:
   hidden-seed:
      enabled: true
   anti-freecam:
      enabled: true
lag-machines:
   enabled: true
```

```yaml config/willow-worlds.yml
hidden-blocks:
   enabled: true
   blocks:
   - "#minecraft:beds"
   - "minecraft:chest"
   - "minecraft:trapped_chest"
   - "minecraft:barrel"
   - "minecraft:spawner"
```

Restart the server afterwards. The rest of this page explains what you just turned on and where its limits are. You still need staff and an anticheat.

## Keep bases hidden

There are three ways to find a base without exploring: looking through the ground, searching for its blocks, and cracking the seed. Each one needs its own protection.

### Anti-freecam

With freecam, a player moves the camera underground and looks for bases there. A normal server has already sent them everything. With anti-freecam, caves and underground bases are only sent once the player could see them, and opening chests or breaking blocks through walls is blocked.

Chunks have to be sent again when a player sees more of them, which costs some tick time and bandwidth.

**Limits:** whatever the sky shines on is still sent, and so is everything close to the player. Caves in the Nether and the End aren't hidden.

### Hidden blocks

Bases on the surface can't be hidden like that, but the blocks that give them away can. Beds are only sent to players within 16 blocks, and the setup above adds chests and spawners. You can change the list and the distance.

### Hidden seed

With your seed, a cheater knows where every structure, ore and slime chunk is. They can calculate it from what they find in the world. The hidden seed uses a long random key for these instead, so the calculated seed is worthless.

- In a **new world**, everything uses the key.
- In an **existing world**, only structures, ores and decorations in new chunks do. The terrain keeps the old seed, so there are no chunk borders.

> [!WARNING]
> The key is in `willow-hidden-seed.properties` in the folder of each dimension. Back it up with your world and never share it.

This is only available on 26.2.

## Keep the economy fair

### Anti-dupe

Willow checks every inventory click. If items appear that weren't there before, it undoes the click, keeps a copy of the items and tells staff with the permission `willow.security.notify`.

If that ever hits an honest player, look up the case with `/willow security status` and return the item with `/willow security restore <id>`. This works until the next restart.

To only log dupes, set `security.anti-dupe.mode` to `AUDIT`. `CANCEL` undoes them without keeping a copy.

**Limits:** if Willow can't explain where items came from, it only logs the first time. Items that don't stack, like tools and shulker boxes, get a serial number. Duplicates of them are reported, but not removed.

## Give attackers less to work with

### Plugin hiding

Someone who knows your plugins can look for their exploits. For players, commands they can't use look like commands that don't exist.

> [!WARNING]
> Players can only use the commands in `plugin-hider.visible-commands`. If players miss a command, add it there. To allow all commands of a plugin, add it to `plugin-hider.trusted-plugins`.

### Hidden player data

A normal server also sends details that only help cheaters. Willow leaves them out, even if anti-freecam is off:

- the health and exact gear of other players
- the contents of shulker boxes and bundles on the ground
- where a wither spawned, a dragon died or an end portal opened
- entity IDs that show which area was loaded first

### Lag machines

Some players build machines just to slow the server down. If an area of 5x5 chunks takes 10 ms or more per tick and its region can't keep up, Willow warns staff and pauses the redstone, block entities and minecarts there for a while. Nothing is removed.

If you'd rather decide yourself, set `lag-machines.stop` to `false` and you only get the warnings.
