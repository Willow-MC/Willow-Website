# Plugins

Willow runs plugins that are made for region threading. A plugin says so in its `plugin.yml` or `paper-plugin.yml`, with at least one of these lines:

```yaml plugin.yml
folia-supported: true
canvas-supported: true
willow-supported: true
```

Without one of them the plugin doesn't load, the same as on Folia. That protects your world: a plugin that expects one main thread would change blocks and items from the wrong one.

> [!WARNING]
> Don't add the line to somebody else's plugin to make it load. It will start, and then break things at a moment you don't expect.

## Find out if a plugin is ready

- Look for "Folia" on its download page. Many well known plugins have supported it for years.
- Start a test server with it and read the console. Willow names every plugin it refuses.

## When a plugin does something from the wrong thread

Willow checks this and stops the plugin with an error by default, before it can damage anything. The option `region-scheduler.guard-severity` in `config/willow.yml` decides how strict it is. Send the error to the author of the plugin.

## For developers

Start with the page about the [API](api.html).
