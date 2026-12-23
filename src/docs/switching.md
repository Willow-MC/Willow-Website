# Switching to Willow

You can move a world to Willow from any server for the same or an older Minecraft version. Your plugins are the part to check first.

## Before you start

1. Stop the server.
2. Copy the whole folder somewhere safe. Minecraft upgrades worlds to its own version, and there is no way back without that copy.
3. Check that your plugins [support region threading](plugins.html).

## From Canvas

Put in the jar and start it. Your Canvas options are moved to `config/willow.yml` and `config/willow-worlds.yml` on the first start. Plugins with `canvas-supported: true` keep working, and so do commands and permissions that start with `canvas`.

## From Folia

Put in the jar and start it. Plugins that run on Folia run on Willow.

## From Paper, Purpur or Spigot

The world itself is no problem. Plugins are: the ones that were only made for Paper or Spigot don't load. Look for a Folia version of each, and test everything on a copy of your server before your players see it.

## Going back

Willow uses the normal `.mca` files unless you turn on its own format, so you can go back to another server of the same Minecraft version by swapping the jar. If you turned on `.willow` files, [export the world](storage.html#going-back) first.
