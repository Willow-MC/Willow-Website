# Getting started

This page takes you from an empty folder to a server you can join. If you already run a server, go to [switching to Willow](switching.html) instead.

You need Java 25, a few free CPU cores and at least 4 GB of memory. With real players, plan for 8 GB or more.

## Get it running

Install Java 25, for example from [Adoptium](https://adoptium.net/). Then [download Willow](../downloads.html), put the jar into an empty folder, open a terminal there and start it:

```bash
java -Xms4G -Xmx4G -jar willow.jar --nogui
```

The first start stops by itself, because you have to accept the Minecraft EULA. Open `eula.txt`, change `false` to `true`, and run the same command again.

When the console says `Done`, you can join. On the same PC, the address is `localhost`.

> [!NOTE]
> Can't join on 26.3 or newer? New servers have the whitelist on there. Type `whitelist add <name>` in the console.

## Before you invite players

Two things are easy now and hard later:

- **The seed.** If this will be a survival server, turn on the [hidden seed](security.html#hidden-seed) and start with a fresh world. It can only protect a world completely if it was on from the beginning.
- **The plugins.** They have to support Folia. [Check yours](plugins.html) before you build a server around them.

After that, give the server enough memory with the right [start flags](start-flags.html), and you're ready.
