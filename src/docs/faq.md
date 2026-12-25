# FAQ

## Is Willow faster than Paper?

With many players, yes. Paper runs the whole world on one thread. Willow splits it into regions that run at the same time. The [benchmarks](benchmarks.html) compare it to other servers that do this.

## How many cores does it need?

There is no minimum, but it only helps if you have several. Each region runs on one core at a time, so fast cores still matter.

## Why does a plugin not load?

It doesn't support Folia. See [plugins](plugins.html).

## Which options should I change?

None at first. If the server lags, `/willow profiler why` often names the option that helps.

## Does it change vanilla gameplay?

Not by default. Options that do are marked with "Changes gameplay" on the [configuration pages](config-server.html).

## Does Willow send data anywhere?

Not right now. Analytics are on by default, but there is no server to send them to yet. Once there is, `/willow analytics preview` shows what would be sent, and `/willow analytics off` turns it off. See [analytics](profiler.html#analytics).

## Where do I report a bug?

On [GitHub]({{repo}}/issues). Include your build number, the steps and the log. Report dupes and security problems to a maintainer in private.
