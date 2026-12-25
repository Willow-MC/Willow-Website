# Building Willow

This page is for people who want to change Willow. To run a server, use the [downloads](../downloads.html).

{{soon}}
You need Git, with your name and email set up, and Java 25.

```bash
git clone {{clone}}
cd Willow
./gradlew applyAllPatches
./gradlew createPaperclipJar
```

The jar ends up in `canvas-server/build/libs`. The first run takes a while, because it downloads Minecraft.

`./gradlew runDevServer` starts a test server right away.

## Branches

| Branch | Minecraft |
|---|---|
| `main` and `ver/26.2` | 26.2 |
| `ver/26.3` | 26.3 |
| `dev/26.4.1` | 26.4.1 |

## Make changes

Willow is a set of patches on top of Canvas. After `applyAllPatches` you find the patched sources of Minecraft in `canvas-server/src/minecraft/java`. Commit your change there, then run `./gradlew rebuildAllServerPatches` to turn it back into patches. Willow's own classes are in `canvas-server/src/main/java/io/willowmc`.

Run the tests before you open a pull request:

```bash
./gradlew :canvas-server:test --tests 'io.willowmc.*'
```

## License

Willow is licensed under the [GNU General Public License 3.0]({{repo}}/blob/main/LICENSE), like the projects it builds on.
