---
title: "Consistent hashing"
description: "Chapter 11, lesson 4 of System Design: From Zero to Advanced."
chapter: 11
lesson: 4
---

# Consistent hashing

{{where}}

### The trouble with hash mod N { #s23 data-t=1292 }

Let’s see why simple hashing hurts when we grow. With four shards, a key’s shard is its hash modulo four. Key 17 goes to shard one. Now add a fifth shard, and use modulo five: key 17 moves to shard two. Look down the table. Key 22 stays, 35 moves, 41 stays, 58 moves.

<div class="slide wide"><table><thead><tr><th scope="col">Key hash</th><th scope="col">mod 4 (4 shards)</th><th scope="col">mod 5 (add a shard)</th><th scope="col">Moved?</th></tr></thead><tbody><tr><td>17</td><td>1</td><td>2</td><td>yes</td></tr><tr><td>22</td><td>2</td><td>2</td><td>no</td></tr><tr><td>35</td><td>3</td><td>0</td><td>yes</td></tr><tr><td>41</td><td>1</td><td>1</td><td>no</td></tr><tr><td>58</td><td>2</td><td>3</td><td>yes</td></tr><tr><td>63</td><td>3</td><td>3</td><td>no</td></tr><tr><td>76</td><td>0</td><td>1</td><td>yes</td></tr></tbody></table></div>

In general, changing N from four to five moves about four fifths of all keys. For a cache, that empties most of the cache at once, the [stampede](../../glossary.md#stampede){.term} danger from [Chapter 7](../ch07/index.md). For a database, it means copying most of the data between machines. We need a scheme where adding a shard moves only the data that the new shard should own.

### Consistent hashing: the ring { #s24 data-t=1341 }

Consistent hashing, introduced in a 1997 research paper and made famous by systems like Amazon’s Dynamo and Cassandra, solves this. Imagine the range of hash values bent into a circle, a ring. Each node is placed at a position on the ring, by hashing its name.

<figure markdown="span">![Consistent hashing. Nodes A, B, C and D are on a ring. Each key has a place on the ring and belongs to the next node clockwise. A new node E joins between A and B, and takes only the keys between A and E. All other keys stay where they are.](../../assets/fig/11-24.webp){ width=1187 height=781 loading=lazy }</figure>

Each key is also hashed to a position on the ring, and belongs to the first node found moving clockwise from it. Every node owns the arc of the ring just before it. Now add node E.

It lands somewhere on the ring, between A and B, and takes over only the keys in the arc just before it, keys that previously belonged to B. Every other key stays exactly where it was. Adding a node moves only about one N-th of the keys, instead of nearly all of them.

Removing a node is just as gentle: its keys move to the next node clockwise.

### Virtual nodes: smoothing the ring { #s25 data-t=1405 }

One refinement makes consistent hashing practical. With just one position per node, random placement produces uneven arcs: one node might own 40% of the ring. And when a node fails, its entire load lands on a single neighbor.

<div class="slide sides"><div><b>One point per node</b><ul><li>Random positions → uneven arcs</li><li>One node may own 40% of keys</li><li>A failed node dumps all its load on ONE neighbor</li></ul></div><div><b>Many virtual nodes per node</b><small>e.g. 100-256 points each</small><ul><li>Each node owns many small arcs</li><li>Load evens out statistically</li><li>A failed node’s load spreads across all others</li><li>Bigger machines get more points</li></ul></div></div>

The fix is virtual nodes: each physical node is placed at many positions on the ring, perhaps 100 or more, by hashing its name with a number attached. Now each node owns many small arcs scattered around the ring, so load evens out. When a node fails, its many small arcs are absorbed by many different neighbors.

And a bigger machine can simply be given more virtual nodes. Cassandra and many caching systems use exactly this.

### Replication on the ring { #s26 data-t=1456 }

The ring also tells us where to keep replicas. With a replication factor of three, a key is stored on its owner, and also on the next two distinct nodes clockwise. Key K belongs to node A, with copies on B and C.

<figure markdown="span">![Copies on the ring. Key K belongs to node A, and copies are on the next two nodes clockwise, B and C. When node A fails, B and C still have the data. Node D is also on the ring.](../../assets/fig/11-26.webp){ width=1187 height=801 loading=lazy }</figure>

If node A fails, B and C still hold K, and reads and writes continue with the [quorum](../../glossary.md#quorum){.term} rules from [Chapter 10](../ch10/index.md). When A returns, it catches up from its neighbors. Real systems also make sure the three copies land in different racks or zones, so that one failure cannot take out all of them, avoiding the correlated failures we discussed.

### Measuring it: modulo vs consistent hashing { #s27 data-t=1499 }

Let’s measure it. We hash 100,000 user keys. The naive method takes the hash modulo the number of servers. The `Ring` class places each node at 100 positions, its virtual nodes, sorted around the ring. To find a key’s node, it uses binary search, `bisect`, to find the first point clockwise from the key’s hash, wrapping around at the end.

```{ .python }
import bisect, hashlib
def h(s): return int(hashlib.md5(s.encode()).hexdigest(), 16)
keys = [f"user:{i}" for i in range(100_000)]
def modulo(key, n): return h(key) % n                       # naive: hash mod number of servers
class Ring:
    def __init__(self, nodes, vnodes=100):                    # each node owns many points on the ring
        self.points = sorted((h(f"{n}#{v}"), n) for n in nodes for v in range(vnodes))
        self.hashes = [p for p, _ in self.points]
    def node(self, key):                                      # first point clockwise from the key
        i = bisect.bisect(self.hashes, h(key)) % len(self.points)
        return self.points[i][1]
before = {k: modulo(k, 4) for k in keys}; after = {k: modulo(k, 5) for k in keys}
print(f"modulo 4 -> 5 servers: {sum(before[k] != after[k] for k in keys) / len(keys):.0%} of keys move")
r4, r5 = Ring(["A", "B", "C", "D"]), Ring(["A", "B", "C", "D", "E"])
print(f"consistent hashing 4 -> 5: {sum(r4.node(k) != r5.node(k) for k in keys) / len(keys):.0%} of keys move")
```

```{ .text .output title="Output" }
modulo 4 -> 5 servers: 80% of keys move
consistent hashing 4 -> 5: 20% of keys move
```

Then we go from four servers to five, and count how many keys changed servers. The real output: with modulo, 80% of keys move. With consistent hashing, 20% move, which is exactly the share the new fifth server should own. Moving 20% of the data instead of 80 can be the difference between an easy afternoon and a week-long, risky migration.

{{simulation}}

### Rebalancing: plan for growth from day one { #s28 data-t=1555 }

Moving data between servers is called rebalancing, and good designs plan for it from the start. A very common approach: create many more logical shards than servers, say 1,024, and place several on each physical server. Keys always map to the same logical shard. To grow, you move whole logical shards to new servers.

<div class="slide sides"><div><b>Fixed number of logical shards</b><small>e.g. 1,024 logical shards</small><ul><li>Data is split into many small logical shards</li><li>Several logical shards per physical server</li><li>Grow: move whole logical shards to new servers</li><li>No re-hashing of keys</li></ul></div><div><b>Split shards when they grow</b><small>Range-based systems</small><ul><li>A shard that gets too big splits in two</li><li>Each half can move to another server</li><li>Automatic in CockroachDB, MongoDB, Bigtable-style systems</li></ul></div></div>

Nothing is re-hashed, and each move is small and controllable. Range-based systems take a different approach: when a shard grows too large or too busy, it is split in two, and one half can move to another server. Databases like CockroachDB, MongoDB, and systems inspired by Google’s Bigtable do this automatically.

Either way, the lesson is the same: choosing a sharding scheme that can grow gracefully is far easier on day one than in the middle of a crisis.

### How a logical shard actually moves { #s29 data-t=1616 }

How does one logical shard move between servers while the system is live? First, the rebalancer copies a snapshot of the shard to the new server. Second, it streams every change made since the snapshot, using the same replication log as before. Third, it waits until the new copy is nearly caught up.

<figure markdown="span">![Moving a shard to a new server without stopping. 1. Copy a snapshot of shard 301 to the new server. 2. Send the changes made since then. 3. Wait until the new copy has almost caught up. 4. Pause writes for about 1 second. 5. Change the router map to the new server. 6. Continue, and delete the old copy later.](../../assets/fig/11-29.webp){ width=1280 height=444 loading=lazy }</figure>

Fourth, it briefly pauses writes to that one shard, perhaps for a second, while the last changes are applied. Fifth, it updates the router’s map. Sixth, writes resume, now going to the new server, and the old copy is deleted later. Only the users on that one logical shard notice anything at all, a one-second pause.

Repeat a thousand times, and you have moved half the data with no downtime.

### Hot partitions: when one key is too popular { #s30 data-t=1668 }

Even with perfect hashing, a single key can be too popular. A celebrity posts, and 50,000 reads per second hit the one shard holding their data. The hot key problem from [Chapter 7](../ch07/index.md) appears at the database layer. The fixes are similar. Cache the hot data so most reads never reach the shard. Keep extra replicas of the hot shard.

<figure markdown="span">![The followers of a celebrity send 50,000 reads per second to shard 7, which holds the celebrity’s posts and is overloaded. The fixes: cache the posts, copy the hot key, or split it into ten parts.](../../assets/fig/11-30.webp){ width=1280 height=466 loading=lazy }</figure>

Or, for writes, split the hot key artificially: instead of one counter for a viral post’s likes, keep ten counters, keyed `post:42:0` to `post:42:9`, pick one at random for each like, and add them up when reading. This trick is called key salting. It spreads the load across shards, at the cost of slightly more work when reading.

### Quick check

{{ask 11/4}}
