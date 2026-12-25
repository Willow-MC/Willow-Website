# Benchmarks

A big server has two hard moments: when everyone is in one place, and when players spread out into new land. We tested Willow, Petal and CanvasMC on the same machine for both, with default settings. Each number is the median of five runs.

## 1,000 players in one place

1,000 test players walk around the same small area. The server lags if a tick takes longer than 50 ms.

| | Willow | Petal | CanvasMC |
|---|---|---|---|
| Tick time | {{n:shipped.crowd1000.willow:1}} ms | {{n:shipped.crowd1000.petal:1}} ms | {{n:shipped.crowd1000.canvas}} ms |
| TPS | {{n:shipped.crowd1000tps.willow}} | {{n:shipped.crowd1000tps.petal}} | {{n:shipped.crowd1000tps.canvas:1}} |
| CPU cores in use | {{n:shipped.crowd1000cpu.willow:1}} | {{n:shipped.crowd1000cpu.petal:1}} | {{n:shipped.crowd1000cpu.canvas:1}} |
| Memory in use | {{n:shipped.crowd1000memory.willow}} MB | {{n:shipped.crowd1000memory.petal}} MB | {{n:shipped.crowd1000memory.canvas}} MB |

With 600 players, a tick took {{n:shipped.crowd600.willow:1}} ms on Willow, {{n:shipped.crowd600.petal:1}} ms on Petal and {{n:shipped.crowd600.canvas}} ms on CanvasMC.

## World generation

Pregenerating the same 35,721 chunks with Chunky.

| | Willow | Petal | CanvasMC |
|---|---|---|---|
| Chunks per second | {{n:shipped.chunky.willow}} | {{n:shipped.chunky.petal}} | {{n:shipped.chunky.canvas}} |
| CPU time for all of them | {{n:shipped.chunkycpu.willow}} s | {{n:shipped.chunkycpu.petal}} s | {{n:shipped.chunkycpu.canvas}} s |
| Chunks per second without Chunky | {{n:shipped.generate.willow}} | {{n:shipped.generate.petal}} | {{n:shipped.generate.canvas}} |

## Chunk loading

Four players fly fast through a new world.

| | Willow | Petal | CanvasMC |
|---|---|---|---|
| Chunks sent | {{n:shipped.fly.willow}} | {{n:shipped.fly.petal}} | {{n:shipped.fly.canvas}} |
| Time to load 90% of a 32 chunk view | {{n:shipped.view.willow:1}} s | {{n:shipped.view.petal:1}} s | {{n:shipped.view.canvas:1}} s |

## Notes

- **Different Minecraft versions.** Willow ran on 26.2, the version we recommend. Petal and CanvasMC ran on 26.3, their newest.
- **Different defaults.** Most of Willow's lead over Petal with 1,000 players comes from sending fewer footstep sounds. Petal sends fewer movement updates.
- **Equal settings.** With those optimizations and Willow's security features off, Willow and Petal have the same tick time over three runs: {{n:same.crowd1000.willow:1}} ms on Willow and {{n:same.crowd1000.petal:1}} ms on Petal. Willow used {{n:same.crowd1000cpu.willow:1}} CPU cores, Petal {{n:same.crowd1000cpu.petal:1}}.
- **Your results will differ.** They depend on your hardware, plugins and world.

## Setup

| | |
|---|---|
| Machine | One Linux server with 16 cores. The Minecraft server had 8, the test players the other 8 |
| Java | The same version and flags for all three, and the same number of threads |
| Players | A flat world with a view distance of 8 |
| World generation | Chunky 1.5.123, 8 threads, `chunky start world square 0 0 1500`, chunk limits off |
| Runs | Five per server. Runs disturbed by other programs were repeated |
| Date | December 23, 2026 |
