---
title: "When caches fail, and how to spread them"
description: "Chapter 7, lesson 4 of System Design: From Zero to Advanced."
chapter: 7
lesson: 4
---

# When caches fail, and how to spread them

{{where}}

## Failure modes

### Cache stampede (thundering herd) { #s27 data-t=1525 }

Now a dangerous failure mode. The flash sale’s product page is in the cache, receiving a thousand [requests per second](../../glossary.md#rps){.term}. Then its TTL expires. In that instant, every request misses at once, and all of them run the same expensive query against the database at the same time.

<figure markdown="span">![Picture: Cache stampede (thundering herd). It shows: Cache; product:42 just expired; miss!; 1,000 requests; same second; everyone queries; 1,000 identical queries at once; Database](../../assets/fig/07-27.webp){ width=1280 height=508 loading=lazy }</figure>

The database is overwhelmed, queries slow down, so the cache stays empty longer, so even more requests pile on. This is called a cache [stampede](../../glossary.md#stampede){.term}, or thundering herd. A cache that normally protects the database can, at the moment of expiry, aim the whole crowd at it.

### Preventing stampedes { #s28 data-t=1569 }

Several techniques prevent stampedes. Request coalescing, sometimes called single flight, lets only the first missing request go to the database, while the others wait for its result. Across many servers, the same effect comes from a short lock in the cache: set this lock key only if it does not exist, with a five second expiry.

<div class="slide"><table><thead><tr><th scope="col">Technique</th><th scope="col">How it works</th></tr></thead><tbody><tr><td>Request coalescing (single flight)</td><td>Only the first miss queries the database; others wait for its result</td></tr><tr><td>A short lock in the cache</td><td>SET lock:product:42 NX EX 5 → only the lock holder reloads</td></tr><tr><td>Refresh before expiry</td><td>Reload hot keys in the background before their TTL ends</td></tr><tr><td>Jittered TTLs</td><td>Spread expiry times so many keys don’t expire together</td></tr><tr><td>Serve stale while revalidating</td><td>Keep returning the old copy for a few seconds while one request refreshes</td></tr></tbody></table></div>

Whoever wins the lock reloads the data. For very hot keys, refresh them in the background before they expire, so they never miss. Use jittered TTLs, so keys created together do not expire together. And serve stale while revalidating: keep returning the slightly old value for a few more seconds while a single request refreshes it. Large websites usually combine several of these.

### Caching “not found” (negative caching) { #s29 data-t=1625 }

Another subtle problem: requests for things that do not exist. A bot requests product 99999999. The cache misses, the database says not found, and since there is nothing to cache, the next request misses again. 10,000 such requests per second all go straight to the database. This is sometimes called cache penetration.

```{ .text title="The problem" }
GET /v1/products/99999999   ← doesn't exist
cache miss → database → not found → nothing cached
a bot repeats this 10,000×/s → every request hits the database
```

```{ .text title="The fix" }
SET product:99999999 "NOT_FOUND" EX 30
next requests are answered from the cache: 404
```

The fix is negative caching: cache the fact that it was not found, with a short TTL, here 30 seconds. Now repeated requests for missing items are answered from the cache with 404. Combined with rate limiting from [Chapter 5](../ch05/index.md), this protects the database from both buggy clients and attackers.

## Distributed caching

### Distributed caching: spreading keys across nodes { #s30 data-t=1676 }

When one cache server’s memory, or its capacity for requests, is not enough, we spread the keys across several cache servers. This is sharding. The client computes a hash of the key, a number derived from it, and the hash decides which node holds that key.

<figure markdown="span">![Picture: Distributed caching: spreading keys across nodes. It shows: One server’s memory isn’t; enough shard the keys; hash(key) decides which; Cache node 1; node holds it; keys A-H; Consistent hashing: adding a; node moves few keys (Ch 11); hash(key); copy; App servers; Cache node 2; Replica of node 2; Replicas keep hot data; keys |-Q; available if a node dies; Cache node 3; keys R-Z](../../assets/fig/07-30.webp){ width=1280 height=453 loading=lazy }</figure>

Every application server uses the same rule, so they all find product 42 on the same node. A naive rule, hash modulo the number of nodes, has a problem: adding a fourth node changes the result for almost every key, so the whole cache effectively empties at once, and the database gets stampeded.

A smarter technique, consistent hashing, means adding or removing a node only moves a small fraction of the keys. We will study it in [Chapter 11](../ch11/index.md). And for [availability](../../glossary.md#availability){.term}, each cache node can have a replica, so if a node dies, its keys are still served. Redis Cluster provides both sharding and replicas.

Even so, design the application so that losing part of the cache makes it slower, never incorrect.

### The hot key problem { #s31 data-t=1750 }

Sharding has its own trap: the hot key. Every key lives on exactly one node. During the sale, product 42 receives 50,000 requests per second, and they all go to node two, which overloads, while nodes one and three sit quietly. Adding more nodes does not help, because the key still lives in one place.

<figure markdown="span">![Picture: The hot key problem. It shows: Node 1; quiet; everyone; App servers; Node 2; Fix: local copy in each app server, or replicate the key; product:42 › 50k req/s; Node 3](../../assets/fig/07-31.webp){ width=1280 height=460 loading=lazy }</figure>

The fixes: keep a tiny in-process copy of the hottest keys inside each application server, for just a few seconds, or store several copies of the key under different names, like product 42, copy one, copy two, and pick one at random. Detecting hot keys early is another reason to monitor per-node load, not just the cluster average.

### When not to cache { #s32 data-t=1803 }

Caching is powerful, but it adds code, another system to run, and the risk of stale data. So know when not to use it. When data changes faster than it is read, the cache is constantly invalidated, and the hit ratio is low. When every request is unique, like highly personalized search results, there is nothing to reuse.

<div class="slide"><p class="intro">Caching adds complexity. Skip it when:</p><ol><li>Data changes faster than it’s read (low hit ratio)</li><li>Every request is unique (search with personal filters, random access)</li><li>Staleness is unacceptable and invalidation is hard</li><li>The database is already fast enough — measure first!</li></ol></div>

When staleness is unacceptable and invalidation would be complex, the risk may outweigh the gain. And when the database is already fast enough. Always measure first: find the slow, repeated reads, and cache those. A cache added without measurements often hides a missing index, which would have been the simpler fix.

### What to monitor on a cache { #s33 data-t=1853 }

Finally, watch your caches. The hit ratio should be high and stable. A sudden fall usually means a code change broke the cache keys, or a deployment emptied the cache. Rising evictions mean the cache is too small, throwing away useful data. Memory near its limit, latency spikes, and especially jumps in the database’s read rate, are the signs to act on.

<div class="slide"><table><thead><tr><th scope="col">Metric</th><th scope="col">Healthy sign</th><th scope="col">Warning sign</th></tr></thead><tbody><tr><td>Hit ratio</td><td>Stable and high (e.g. 90% +)</td><td>Falling suddenly</td></tr><tr><td>Evictions per second</td><td>Low</td><td>Rising: cache too small</td></tr><tr><td>Memory used</td><td>Below the limit with headroom</td><td>At the limit</td></tr><tr><td>Latency (p99)</td><td>Sub-millisecond</td><td>Spikes: overloaded node or big values</td></tr><tr><td>Database read rate</td><td>Low and steady</td><td>Jumps: cache misses or a cache node down</td></tr></tbody></table></div>

The database read rate is a great indirect signal: when it suddenly doubles, the cache is probably not doing its job. [Chapter 18](../ch18/index.md) covers how to set these up.

### Caches and security { #s34 data-t=1895 }

One last warning. A cache holds copies of your data, so protect it like a database. Cache servers have been found exposed to the internet without passwords, letting anyone read or wipe them. Keep them in a private network zone, as in [Chapter 3](../ch03/index.md), and require authentication. Encrypt traffic between the application and the cache.

<div class="slide"><p class="intro">A cache holds copies of your data — protect it like a database:</p><ol><li>Never expose Redis or Memcached to the internet; require authentication</li><li>Encrypt traffic (TLS) between app servers and the cache</li><li>Don’t cache secrets; be careful with personal data and its TTL</li><li>Deleting a user means deleting their cached copies too</li></ol></div>

Do not cache secrets like passwords or full card details, and give personal data short TTLs. And remember: when a user deletes their account, their cached copies must disappear too, or the privacy promise from [Chapter 6](../ch06/index.md) is broken.

### Cold caches and warming up { #s35 data-t=1941 }

A brand new or restarted cache is called cold. Its hit ratio is zero, so every request goes to the database. This happens after a cache restart, when opening a new region, or after a deployment that changes key versions. To avoid a stampede, warm the cache: preload the hottest keys, like the top 10,000 products, before sending it traffic.

<div class="slide"><p class="intro">An empty cache means a 0% hit ratio — all traffic hits the database:</p><ol><li>After a cache restart, a new region, or a deployment that changes keys</li><li>Warm the cache: preload the hottest keys before taking traffic</li><li>Shift traffic gradually, so the cache fills while load is low</li><li>Never flush a production cache casually</li></ol></div>

Or shift traffic gradually, so the cache fills while the load is still small. And treat flushing a production cache as a dangerous operation, like dropping a database table. Many real outages started with someone emptying a cache to fix a small stale-data problem, and then watching the database collapse under the sudden load.

### Quick check

{{ask 7/4}}
