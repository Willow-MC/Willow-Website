# Start flags

Willow works without any flags. These give it more room and let it use everything Java 25 has:

```bash start.sh
java -Xms8G -Xmx8G \
  --add-modules=jdk.incubator.vector \
  --enable-native-access=ALL-UNNAMED \
  -XX:+UseG1GC \
  -XX:+UnlockExperimentalVMOptions \
  -XX:G1ReservePercent=20 \
  -jar willow.jar --nogui
```

| Flag | Why |
|---|---|
| `-Xms8G -Xmx8G` | The memory for the server. Use the same number twice, and leave 1 to 2 GB of the machine free. |
| `--add-modules=jdk.incubator.vector` | Lets Willow use the wide instructions of your CPU. |
| `--enable-native-access=ALL-UNNAMED` | Lets Willow load its native parts without a warning. |
| `-XX:+UseG1GC` | A garbage collector that works well for Minecraft. |
| `-XX:G1ReservePercent=20` | Keeps some memory back for bursts, like many players joining at once. |

The two lines with `UnlockExperimentalVMOptions` and `G1ReservePercent` belong together.

## Use less memory

`-XX:+UseCompactObjectHeaders` makes every Java object a little smaller. Willow reminds you of it in the console if it would help.

## io_uring in Docker

`networking.io-uring` needs fewer system calls for player connections on Linux. Docker blocks it unless the seccomp profile of the container allows it. If it isn't available, Willow uses epoll like before.
