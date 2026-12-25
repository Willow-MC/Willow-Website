# Plugins

Your plugins decide whether you can use Willow. It runs different parts of the world at the same time, and a plugin has to be written for that. Plugins that are ready for it say that they support Folia.

## Check your plugins

Go through your plugins and look for "Folia" on each download page. If you aren't sure about one, put it on a test server. The console lists every plugin that didn't load.

If a plugin isn't supported, look for a newer version or an alternative, or ask the author.

> [!WARNING]
> Don't mark a plugin as supported yourself. It will load, but it can corrupt your world.

## If a plugin causes errors

Some plugins say they support Folia and still make mistakes. Willow stops them when they change something from the wrong thread, and prints an error. Your world is safe, but the author needs to fix it, so send them the error.

`region-scheduler.guard-severity` in `config/willow.yml` sets how strict this check is.

## If you write plugins

Declare the support in your `plugin.yml` or `paper-plugin.yml`. One of these lines is enough:

```yaml plugin.yml
folia-supported: true
canvas-supported: true
willow-supported: true
```

The [API page](api.html) covers what Willow adds.
