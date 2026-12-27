---
title: "Cache servers and patterns"
description: "Chapter 7, lesson 2 of System Design: From Zero to Advanced."
chapter: 7
lesson: 2
---

# Cache servers and patterns

{{where}}

## Cache servers

### Redis: more than a cache { #s12 data-t=642 }

The most popular cache server today is Redis. It keeps all its data in memory, and answers most operations in well under a millisecond. The simplest use is storing strings: here, the JSON for product 42, with an expiry of 60 seconds. But Redis offers much more than strings. Hashes store fields, perfect for sessions. Lists hold recent items.

<div class="slide"><table><thead><tr><th scope="col">Data structure</th><th scope="col">Example use</th><th scope="col">Command</th></tr></thead><tbody><tr><td>String</td><td>Cached JSON for product 42</td><td>SET product:42 ‘{…}’ EX 60</td></tr><tr><td>Hash</td><td>Fields of a user session</td><td>HSET session:abc user 981</td></tr><tr><td>List</td><td>Recent notifications</td><td>LPUSH notif:981 ‘new like’</td></tr><tr><td>Set</td><td>Who is online</td><td>SADD online 981</td></tr><tr><td>Sorted set</td><td>Leaderboard by score</td><td>ZADD scores 1500 ‘ada’</td></tr><tr><td>Counter</td><td>Rate limiting</td><td>INCR rate:981:minute</td></tr></tbody></table></div>

Sets track membership, like who is online. Sorted sets keep items ordered by score, perfect for leaderboards. And atomic counters power [rate limiting](../../glossary.md#rate-limit){.term}, as in [Chapter 5](../ch05/index.md). Redis can also save data to disk and replicate it to other servers. That makes it useful beyond caching, but remember: by default, treat data in a cache as something that could disappear.

### Sessions in Redis (Chapter 3, revisited) { #s13 data-t=697 }

Remember [stateless](../../glossary.md#stateless){.term} servers from [Chapter 3](../ch03/index.md), with sessions kept in a shared store? Redis is the most common choice for that store. At login, the server stores a session as a hash, with the user ID and role, and an expiry of 30 minutes.

```{ .text title="Login" }
HSET session:9f2c… user_id 981 role customer
EXPIRE session:9f2c… 1800        ← 30 minutes of inactivity
```

```{ .text title="Every request (any app server)" }
HGETALL session:9f2c…   → { user_id: 981, role: customer }   (~0.3 ms)
EXPIRE session:9f2c… 1800        ← slide the timeout forward
```

```{ .text title="Logout" }
DEL session:9f2c…
```

On every request, whichever application server receives it looks up the session in a fraction of a millisecond, and pushes the expiry forward, so active users stay logged in. Logging out simply deletes the key. Here Redis is used as a fast shared store rather than a pure cache: losing it would log everyone out.

So session stores usually run with replicas, and teams decide consciously whether a restart may log users out.

### Redis vs Memcached { #s14 data-t=749 }

The other classic cache server is Memcached, which predates Redis. It does one thing: store strings by key, in memory, very efficiently, across many threads. It has no persistence and no built-in replication. When all you need is a simple, fast cache, it is excellent, and some of the largest websites have used it at enormous scale.

<div class="slide sides"><div><b>Memcached</b><small>Simple, very fast key-value cache</small><ul><li>Strings only</li><li>Multi-threaded; very efficient</li><li>No persistence, no replication built in</li><li>Great when you only need a cache</li></ul></div><div><b>Redis</b><small>In-memory data-structure server</small><ul><li>Strings, hashes, lists, sets, sorted sets…</li><li>Optional persistence and replication</li><li>Atomic operations, scripts, pub/sub</li><li>Cache + sessions + counters + queues</li></ul></div></div>

Redis offers rich data structures, optional persistence, replication, and atomic operations, so one tool can serve as cache, session store, counter, and lightweight queue. The [trade-off](../../glossary.md#tradeoff){.term} is a little more complexity. For most new projects, teams choose Redis or a compatible alternative, because of its flexibility. Both teach the same caching principles.

### Designing cache keys { #s15 data-t=802 }

Cache bugs are often key bugs. Good keys are namespaced, starting with the kind of thing, like `product`. They include a version, so a change in the cached format never reads old data. And they include every input that affects the result: a category page sorted by price, page two, is a different result from page one. Bad keys cause real incidents.

```{ .text title="Good keys — namespaced, versioned, include every input" }
product:42:v3
category:lamps:sort=price:page=2:v1
user:981:recommendations:v2
```

```{ .text title="Bad keys" }
42                         ← 42 what? collides with other data
category:lamps             ← forgot sort and page → wrong results returned
recs                       ← personal data shared across users!
```

A bare number collides with other data. Forgetting the sort or page parameter returns the wrong page to users. And the worst: forgetting the user ID in a key for personal data, so one user’s recommendations, or worse, account details, are shown to someone else. Always ask: what makes this answer different? Every one of those things belongs in the key.

## Caching patterns

### Pattern 1: cache-aside (lazy loading) { #s16 data-t=856 }

How do the application, the cache, and the database work together? There are four standard patterns. The most common is cache-aside, also called lazy loading. The application itself is in charge. First, it asks the cache. On a miss, it queries the database. Then the application writes the result into the cache with an expiry time, and returns it.

<figure markdown="span">![Cache-aside. The application asks Redis for product 42, and it is a miss. It reads the row from the database, saves a copy in Redis for 60 seconds, and returns the product. The next request for product 42 is a hit.](../../assets/fig/07-16.webp){ width=1280 height=496 loading=lazy }</figure>

The next request finds it in the cache. Cache-aside is popular because it is simple, and the cache only ever holds data that someone actually asked for. If the cache server fails, the application can still go to the database, just more slowly. The costs: the first request for each item is slow, and the application code must manage the cache explicitly. And as we will see, keeping it fresh needs care.

### Cache-aside in Python (with a fake slow database) { #s17 data-t=915 }

Here is cache-aside in a few lines of Python. A dictionary plays the cache, storing each value with its expiry time. A fake database function sleeps 20 milliseconds, to imitate a real query. `get_product` builds a key, `product:42`. If the cache has it, and it has not expired, return it. That is a hit.

```{ .python }
import time
cache = {}                                    # key -> (value, expires_at)
def slow_db_get_product(pid):
    time.sleep(0.020)                         # pretend the database takes 20 ms
    return {"id": pid, "name": "Desk lamp", "price": 25.0}
def get_product(pid, ttl=60):
    key = f"product:{pid}"
    hit = cache.get(key)
    if hit and hit[1] > time.time():          # cache hit, not expired
        return hit[0]
    value = slow_db_get_product(pid)          # cache miss: go to the database
    cache[key] = (value, time.time() + ttl)   # store a copy for next time
    return value
for attempt in (1, 2, 3):
    t = time.perf_counter(); get_product(42)
    print(f"call {attempt}: {(time.perf_counter() - t) * 1000:.3f} ms")
```

```{ .text .output title="Output" }
call 1: 20.105 ms
call 2: 0.005 ms
call 3: 0.001 ms
```

Otherwise, call the database, store the result with an expiry time 60 seconds in the future, and return it. That is a miss. We call it three times and time each call. The real output: the first call takes about 20 milliseconds, a miss. The second and third take a few microseconds.

In a real system, the cache would be Redis on another machine, so a hit would take a fraction of a millisecond rather than microseconds, but the shape is exactly the same.

### Pattern 2: read-through { #s18 data-t=976 }

Pattern two, read-through, moves the responsibility. The application only ever talks to the cache. On a miss, the cache itself loads the data from the database, stores it, and returns it. The application code becomes simpler, because it never sees a miss.

<figure markdown="span">![Read-through. The application talks only to the cache layer. When something is missing, the cache layer itself loads it from the database.](../../assets/fig/07-18.webp){ width=1280 height=170 loading=lazy }</figure>

This requires a cache that knows how to reach the database, through a loader function or a caching library, or a managed service that supports it. Read-through and cache-aside behave the same from the outside. The difference is who writes the loading code. Read-through keeps caching logic in one place, while cache-aside keeps the cache simple and the application in control.

### Patterns 3 and 4: write-through vs write-behind { #s19 data-t=1023 }

The last two patterns are about writes. In write-through, every write goes to the cache and the database together, before the application replies. The cache is always fresh for data that was written through it. The cost: every write is slower, because it updates two places, and you may fill the cache with data nobody reads.

<div class="slide sides"><div><b>Write-through</b><small>Write cache + database together</small><ul><li>Every write updates the cache and the database before replying</li><li>Cache always fresh for written data</li><li>Writes are slower (two places)</li><li>Caches data that may never be read</li></ul></div><div><b>Write-behind (write-back)</b><small>Write cache now, database later</small><ul><li>Write to the cache; reply immediately</li><li>Database updated later, in batches</li><li>Very fast writes; absorbs bursts</li><li>Risk: cache crash → recent writes lost</li></ul></div></div>

In write-behind, also called write-back, the application writes only to the cache and replies immediately. The cache updates the database later, often in batches. Writes become very fast, and bursts are absorbed smoothly, which suits things like counting video views. But if the cache crashes before flushing, recent writes are lost.

So never use write-behind for data you cannot afford to lose, like payments or messages. A related approach, called write-around, writes only to the database and lets the cache fill on later reads, which is what cache-aside usually does.

### Write-behind in practice: counting views { #s20 data-t=1090 }

Here is write-behind used well. A popular video gets 50,000 views per minute. Writing each view to the database would be 50,000 writes. Instead, each view does a single atomic increment in Redis, which takes microseconds. Every 60 seconds, a worker atomically reads and resets the counter, and adds the total to the database in one update. 50,000 writes become one.

<figure markdown="span">![Counting views with fewer writes. Viewers watch video 77, 50,000 times a minute, and each time the app adds one to a counter in Redis. Every 60 seconds a worker takes the number, 50,000, and adds it to the database in a single write. If Redis crashes, up to 60 seconds of views are lost, which is acceptable here.](../../assets/fig/07-20.webp){ width=1280 height=444 loading=lazy }</figure>

The accepted risk: if Redis crashes, up to a minute of view counts is lost. For view counts, that is perfectly acceptable. For orders or payments, it never is. Write-behind is a tool for high-volume data where approximate is good enough.

### Quick check

{{ask 7/2}}
