# Plugin API

Willow has the whole API of Paper and Folia, and a few things of its own for plugins that move items around. They are in the package `io.willowmc.willow.api`.

Everything from Folia about schedulers and regions applies here too. Its rule is short: only touch a block, entity or player on the thread that owns it.

```yaml plugin.yml
willow-supported: true
```

## Vaults

`Player#getVault` gives a player an extra inventory that works like their ender chest. It is saved in the player's own file together with their inventory, so items moved between the two can't be lost or doubled by a crash.

```java
// vault number 0 with 6 rows, on the thread that owns the player
player.openInventory(player.getVault(0, 6));
```

There are 256 for each player. If you ask for fewer rows than before, the items in the missing rows are kept. To read the vaults of somebody who may be offline, use `Willow.readVaults(uuid)`. It gives you copies.

## Give items safely

Use `grant` for rewards and purchases. The anti-dupe knows then that these items are meant to appear, and the log says why.

```java
boolean done = Willow.grant(player, "shop: diamonds", () -> {
    // take the price first, then give
    player.getInventory().removeItem(price);
    player.getInventory().addItem(goods);
});
```

It returns `false` without running anything if the player is dead, leaving or changing regions. `Willow.canMoveItems(player)` tells you the same in advance.

## Save right now

`Willow.save(player)` writes a player's file in the background. It completes once this state, or a newer one, is on the disk.

## Events

| Event | When |
|---|---|
| `DupeFindingEvent` | The anti-dupe noticed something. It says who, which item, and whether it was stopped. |
| `RefusedPacketsEvent` | The server ignored packets of a player. Called at most once every few seconds for each kind. |

Both are called on another thread, after the server has already dealt with it.
