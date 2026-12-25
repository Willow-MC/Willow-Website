# Plugin API

You only need this page if your plugin gives, takes or stores items. For everything else, Willow has the full Paper and Folia API, and the same rule as Folia: only access a block, entity or player on the thread that owns it.

The additions are in `io.willowmc.willow.api`. Declare the support in your plugin first:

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

Use `grant` for rewards and purchases. This tells the anti-dupe that the items are intended, and logs the reason.

```java
boolean done = Willow.grant(player, "shop: diamonds", () -> {
    // take the price first, then give
    player.getInventory().removeItem(price);
    player.getInventory().addItem(goods);
});
```

It returns `false` without running anything if the player is dead, leaving or changing regions. `Willow.canMoveItems(player)` tells you the same in advance.

## Save a player

`Willow.save(player)` writes a player's file in the background. It completes once this state, or a newer one, is on the disk.

## Events

| Event | When |
|---|---|
| `DupeFindingEvent` | The anti-dupe noticed something. It says who, which item, and whether it was stopped. |
| `FreecamFindingEvent` | A player tried something that is only possible with freecam, like opening a chest behind a wall. Only on 26.2. |
| `RefusedPacketsEvent` | The server ignored packets of a player. Called at most once every few seconds for each kind. |

They are called on another thread, after the server has already dealt with it.
