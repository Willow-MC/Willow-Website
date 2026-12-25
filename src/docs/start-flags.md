# Start flags

Willow runs without any flags. Before real players join, you should at least give it a fixed amount of memory. We recommend this start script:

```bash start.sh
java -Xms8G -Xmx8G \
  --add-modules=jdk.incubator.vector \
  --enable-native-access=ALL-UNNAMED \
  -XX:+UseG1GC \
  -XX:+UnlockExperimentalVMOptions \
  -XX:G1ReservePercent=20 \
  -jar willow.jar --nogui
```

| Flag | What it does |
|---|---|
| `-Xms8G -Xmx8G` | The memory for the server. Use the same number twice, and leave 1 to 2 GB of the machine free. |
| `--add-modules=jdk.incubator.vector` | Lets Willow use the vector instructions of your CPU. |
| `--enable-native-access=ALL-UNNAMED` | Lets Willow load native libraries without a warning. |
| `-XX:+UseG1GC` | A garbage collector that works well for Minecraft. |
| `-XX:G1ReservePercent=20` | Keeps some memory back for bursts, like many players joining at once. |

The two lines with `UnlockExperimentalVMOptions` and `G1ReservePercent` belong together.

## Compact object headers

`-XX:+UseCompactObjectHeaders` reduces memory use. The console tells you if it would help.

## io_uring in Docker

`networking.io-uring` makes player connections more efficient on Linux. Docker blocks it unless the seccomp profile of the container allows it. Willow then uses epoll.
