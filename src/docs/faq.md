# Questions and answers

## Is Willow faster than Paper?

It can use more of your CPU. On Paper the whole world shares one tick, so one busy place slows down everyone. On Willow each region has a tick of its own, and they run side by side. How much that helps depends on how far your players are apart. A crowd in one place is a single region.

## How many cores does it need?

There is no minimum, but the idea only pays off when there are cores to spread over. A few very fast cores still matter, because each region runs on one core at a time.

## Why does a plugin not load?

It doesn't say that it supports region threading. The page about [plugins](plugins.html) explains it.

## Which options should I change?

Start with none. If something bothers you, ask the [profiler](profiler.html) why the server lags. It often names the option that helps.

## Does it change vanilla mechanics?

Not by default. Options that do are marked with "Changes gameplay" on the [configuration pages](config-server.html), and they are off until you turn them on.

## Does Willow send data anywhere?

No. There is an option called analytics, but it has no address to send to, and nothing leaves your server as long as that is empty. `/willow analytics preview` shows what a report would contain.

## Where do I report a bug?

On [GitHub]({{repo}}/issues). Say which build you use, what you did and what happened, and add the log. Please don't post dupes or security problems there. Message a maintainer privately instead.
