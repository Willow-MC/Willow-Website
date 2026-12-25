# Switching to Willow

The safest way to switch is to get a copy of your server running on Willow first. Your players stay on the old one until you're happy with it.

## Make a copy

Stop the server and copy the whole folder. If your server is on an older Minecraft version, keep an untouched backup too. Minecraft upgrades the world when it loads, and that can't be undone.

## Sort out the plugins

This decides whether you can switch at all, so do it before anything else.

- **From Folia or Canvas:** your plugins keep working.
- **From Paper, Purpur or Spigot:** each plugin needs a version that supports Folia. The others won't load. [How to check them](plugins.html)

Replace or remove what doesn't work, and see if you can live with the result.

## Start the copy

Put the Willow jar in place of the old one and start it with Java 25. Your worlds load as they are. If you come from Canvas, your options move to `config/willow.yml` and `config/willow-worlds.yml`, and permissions that start with `canvas` still work.

Now join and try what your players do every day: shops, claims, teleports, farms. If something feels slow, `/willow profiler why` tells you the reason.

## Move your players over

Once the copy works, stop the real server, make a fresh backup, and change it the same way.

## Going back

If you change your mind, put the old jar back. That works as long as it's for the same Minecraft version, because Willow keeps your worlds in the normal format. Only if you turned on `.willow` files do you have to [export the world](storage.html#going-back) first.
