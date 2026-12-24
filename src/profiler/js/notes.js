// What well-known methods do, in a sentence. Shown next to them in the call tree.
const NOTES = [
  [/(^|\.)MinecraftServer\.tickServer$/, "One whole tick of a region. Everything the game does is below this."],
  [/ServerLevel\.tick$/, "The world part of a tick: entities, block entities, chunks, block ticks and weather."],
  [/EntityTickList\.forEach$/, "Goes through all entities that are close enough to a player to tick."],
  [/ServerLevel\.tickNonPassenger$/, "Ticks one entity after another. Open it to see which kinds take the time."],
  [/Level\.tickBlockEntities$/, "Hoppers, furnaces, spawners, beacons and other blocks that do something by themselves."],
  [/HopperBlockEntity\./, "Hoppers look for items above them and push into the block below, even when nothing moves. A composter or a full container on top saves the search."],
  [/ServerChunkCache\.tickChunks$/, "Random ticks, mob spawning and sending block changes for loaded chunks. Grows with the simulation distance."],
  [/NaturalSpawner\./, "Looks for places to spawn mobs. Spawn limits and spawn intervals change how much it does."],
  [/PathFinder\.findPath$/, "A mob works out where to walk. Expensive when many mobs can't reach their target."],
  [/WalkNodeEvaluator\./, "Part of finding a path: looks at the blocks around each step."],
  [/PoiManager\./, "Looks for beds, job sites and other places of interest, mostly for villagers."],
  [/Brain\.tick/, "Decides what a villager, piglin or similar mob does next."],
  [/Villager\.(tick|customServerAiStep)$/, "Villagers are among the most expensive mobs, because they keep looking for beds, job sites and each other."],
  [/ItemEntity\.tick$/, "Items on the ground. They look for equal items nearby to merge with."],
  [/EntityLookup\.getEntities|EntityGetter\.getEntitiesOfClass/, "Searches the entities in an area. The cost grows with how many are packed together."],
  [/(^|\.)Entity\.(move|collide)$/, "Moves an entity and checks what it bumps into. Crowded mobs make it slow."],
  [/pushEntities$/, "Entities that stand in each other push one another away. The cost grows quickly in crowded pens."],
  [/ServerGamePacketListenerImpl\.tick$/, "Handles what one player's connection has to do each tick."],
  [/ChunkMap\.|ChunkTracker|EntityTracker/, "Decides what each player can see and sends it to them."],
  [/ChunkHolderManager\./, "Decides which chunks load and unload as players move."],
  [/NoiseBasedChunkGenerator|ChunkStatus|ChunkGenerator\./, "Generates new terrain. Creating the world ahead of time avoids it during play."],
  [/(LightEngine|StarLight|ThreadedLevelLightEngine)/, "Works out light after blocks change or chunks load."],
  [/LockSupport\.park|Unsafe\.park|Object\.wait|Thread\.sleep|epollWait|EpollEventLoop\.epoll/, "The thread is waiting here, not working. Normally you can skip this."],
  [/^GC worker|G1|ZGC|scavenge/i, "The garbage collector frees memory. If it takes a lot, look at the Memory page."],
  [/SimplePluginManager\.callEvent|PaperEventManager\.callEvent|RegisteredListener/, "Runs the plugins that listen to an event. Open it to see which ones."],
  [/TickThreadRunner\.run$/, "One of the threads that tick regions."],
  [/RegionScheduleHandle\.runTick$/, "Starts the next tick of a region."],
  [/PrioritisedThread\.run$/, "A chunk worker: loads, generates and saves chunks beside the tick."],
  [/EventLoop\.run$/, "A network thread. It reads and writes packets."],
  [/^(java\.lang\.)?Thread\.run$/, "Where Java starts a thread. The interesting part is below."],
];
const seen = new WeakMap();
export function note(label) {
  if (!label.m && !/GC/.test(label.full)) return null;
  if (!seen.has(label)) seen.set(label, NOTES.find(([test]) => test.test(label.full))?.[1] ?? null);
  return seen.get(label);
}
