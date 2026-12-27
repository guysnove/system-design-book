---
title: "Worked example: a product catalog"
description: "Chapter 7, lesson 5 of System Design: From Zero to Advanced."
chapter: 7
lesson: 5
---

# Worked example: a product catalog

{{where}}

### The task: the product catalog service: before { #s36 data-t=1994 }

This chapter’s worked example: adding Redis caching to a product catalog service. Here is the system before. Shoppers reach six catalog servers through a load balancer, and every product read queries PostgreSQL. At peak, 6,000 product reads per second, and only 20 price updates per second: a strongly read-heavy workload.

<figure markdown="span">![The shop before caching. Shoppers go through a load balancer to 6 catalog servers, and every request goes to PostgreSQL. At peak there are 6,000 product reads and 20 price updates per second. The database is at 85% CPU, and pages take 180 ms instead of 50.](../../assets/fig/07-36.webp){ width=1280 height=338 loading=lazy }</figure>

The p95 latency is 180 milliseconds against a target of 50, and the database runs at 85% CPU. The upcoming sale will break it.

### Step 1: Add Redis with cache-aside { #s37 data-t=2036 }

Step one: the design change. We keep everything as it was, and add one Redis deployment, a primary with a replica for availability. The catalog service now uses cache-aside: check Redis first, and only on a miss query PostgreSQL and store the result. We choose cache-aside because if Redis fails, the service can still fall back to the database.

<figure markdown="span">![The shop with a cache. Shoppers go through the load balancer to the catalog service. It first asks Redis, which has a primary and a replica. Only on a miss does it ask PostgreSQL.](../../assets/fig/07-37.webp){ width=1280 height=506 loading=lazy }</figure>

Notice how small the architectural change is: one new box, and one new arrow.

### Step 2: The new request flow { #s38 data-t=2072 }

Step two: the request flow. For the popular lamp, the service asks Redis, gets a hit in about a third of a millisecond, and responds in about 5 milliseconds in total, including the network and the service’s own work. For a rarely viewed product, Redis misses.

<figure markdown="span">![Two requests. For popular product 42, the catalog service finds the answer in Redis and replies in about 5 ms. For product 7, which people rarely view, Redis has nothing. The service reads PostgreSQL, saves a copy in Redis for about an hour, and replies in about 25 ms.](../../assets/fig/07-38.webp){ width=1280 height=568 loading=lazy }</figure>

The service queries PostgreSQL, stores the result with a one hour TTL plus jitter, and responds in about 25 milliseconds. The next shopper who opens that product gets a hit. Notice the key name includes `v1`, a schema version. If we ever change the format of the cached JSON, we bump the version, and old entries are simply never read.

### Step 2b: The real cache-aside code (redis-py) { #s39 data-t=2121 }

Here is how the catalog service’s code looks with a real Redis client library, redis-py. Notice the socket timeout of 50 milliseconds: a slow or dead cache must never freeze our requests. `get_product` builds a versioned key, and asks Redis. On a hit, it decodes the JSON and returns.

```{ .python }
import json, random, redis
r = redis.Redis(host="cache.internal", port=6379, socket_timeout=0.05)

def get_product(pid):
    key = f"product:{pid}:v1"
    try:
        cached = r.get(key)
        if cached is not None:
            return json.loads(cached)                     # hit
    except redis.RedisError:
        pass                                              # cache down: fall back
    product = db.fetch_product(pid)                        # miss: source of truth
    if product is None:
        r.set(key, json.dumps(None), ex=30)                # negative cache
        return None
    ttl = int(3600 * random.uniform(0.9, 1.1))            # 1 h ± 10% jitter
    try: r.set(key, json.dumps(product), ex=ttl)
    except redis.RedisError: pass
    return product
```

If Redis raises an error, we catch it and carry on to the database. The cache is an accelerator, not a dependency for correctness. On a miss, we read from the database, the source of truth. Products that do not exist are cached as “none” for 30 seconds. Real products are cached for an hour, with 10% random jitter.

And even storing into the cache is wrapped, so a cache failure never breaks a request. A dozen lines, and they encode almost every lesson of this chapter. In a real service, the `db` object would also use connection pooling, as in [Chapter 6](../ch06/index.md).

### Step 3: What we cache, and for how long { #s40 data-t=2187 }

Step three: decide what to cache, for how long, and how to invalidate, using the freshness table from earlier. Product details live for an hour, with jitter, and are deleted whenever an editor changes them. The price is stored separately, under its own key, with a 60-second TTL, and deleted whenever it changes.

<div class="slide wide"><table><thead><tr><th scope="col">Key</th><th scope="col">Value</th><th scope="col">TTL</th><th scope="col">Invalidation</th></tr></thead><tbody><tr><td>product:{id}:v1</td><td>Name, description, images</td><td>1 h ± 10%</td><td>DEL when edited</td></tr><tr><td>price:{id}</td><td>Current price</td><td>60 s</td><td>DEL when price changes</td></tr><tr><td>category:{slug}:page:{n}</td><td>List of product IDs</td><td>5 min</td><td>TTL only</td></tr><tr><td>product:{id}:v1 (missing)</td><td>NOT_FOUND</td><td>30 s</td><td>TTL only</td></tr><tr><td>stock:{id}</td><td>— not cached during sales —</td><td></td><td>always read the database</td></tr></tbody></table></div>

Separating fast-changing fields from slow-changing ones is a very useful trick. Category pages store lists of product IDs for five minutes. Missing products are cached as “not found” for 30 seconds, which protects against bots. And stock counts are not cached during sales at all, because overselling is unacceptable, and the checkout always checks the database.

### Step 4: When a price changes { #s41 data-t=2240 }

Step four: a price change. The admin tool sends the new price. The service updates PostgreSQL, and only after the database commits, deletes the price key from Redis, then replies. The next shopper’s request misses, and loads the new price of 20 dollars.

<figure markdown="span">![Changing a price. The admin tool sends the new price, 20, to the catalog service. The service first saves it in PostgreSQL, and after the commit it deletes the cached price in Redis. The next read misses, and loads the new price. If the delete gets lost, the old copy still ends when its time is over.](../../assets/fig/07-41.webp){ width=1280 height=504 loading=lazy }</figure>

And if the delete ever fails, perhaps Redis was briefly unreachable, the 60-second TTL guarantees the old price disappears within a minute. Database first, then cache, and a TTL as the safety net. That combination is simple, and good enough for displayed prices.

### Step 5: Surviving the flash sale { #s42 data-t=2284 }

Step five: the flash sale itself. 10,000 requests per second for the same product. The product key is refreshed in the background before it expires, so it never misses. If it ever does, single-flight ensures only one request queries PostgreSQL, while the others briefly receive the slightly stale copy.

<figure markdown="span">![10,000 requests per second, all for product 42, reach the catalog service. Redis answers them, because the copy is refreshed before it expires. Only one request at a time refreshes it, so PostgreSQL gets about one query per minute.](../../assets/fig/07-42.webp){ width=1280 height=512 loading=lazy }</figure>

The database sees roughly one query per minute for this product, instead of 10,000 per second. That is the difference between a sale and an outage.

### Step 6: The results, estimated { #s43 data-t=2320 }

Step six: results. Suppose after warm-up we measure a 96% hit ratio. The database now handles 4% of 6,000 reads: 240 per second instead of 6,000. 25 times less work. Average latency: 0.96 times 5 milliseconds, plus 0.04 times 25, about 6 milliseconds. The p95 falls to around 20 milliseconds, comfortably under the target, and database CPU drops to around 15%.

<div class="slide sums"><p class="soft">Measured hit ratio after warm-up: 96%</p><p class="key">Database reads: 6,000/s × 4% = 240/s (was 6,000/s) → 25× less</p><p>Average latency ≈ 0.96 × 5 ms + 0.04 × 25 ms = 4.8 + 1.0 ≈ 6 ms</p><p class="key">p95 ≈ 20 ms (target 50 ms ✓) · database CPU ≈ 15%</p><p class="soft">Redis memory: 200,000 products × 4 KB ≈ 0.8 GB — tiny</p></div>

And the cost? 200,000 products at about 4 kilobytes each is under one gigabyte of memory, a small Redis instance. These figures are illustrative estimates for this example, but this order of improvement is typical for read-heavy workloads.

### Step 7: What if Redis goes down? { #s44 data-t=2382 }

Step seven: what if Redis goes down? The catalog service uses a short timeout on every cache call, say 50 milliseconds, so a dead cache does not freeze requests. Then it falls back to the database. The system is slower, but still correct. But here is the trap. 6,000 reads per second suddenly hit a database that was sized for 240.

<figure markdown="span">![Redis cannot be reached. The catalog service waits only 50 ms, then falls back to PostgreSQL: slower, but still correct. But 6,000 reads per second would overload the database, so limit the fallback, show slightly old data, and use the Redis replica.](../../assets/fig/07-44.webp){ width=1280 height=549 loading=lazy }</figure>

It may collapse, turning a cache failure into a full outage. So the fallback must be protected: limit how many requests may go to the database at once, serve stale data from a small in-process cache, and fail over quickly to the Redis replica. A cache you depend on for capacity is no longer optional.

It is part of your availability design, and [Chapter 13](../ch13/index.md) treats it that way.

### Step 8: Trade-offs we accepted { #s45 data-t=2439 }

Step eight: name the trade-offs. We gained 25 times fewer database reads, latency that meets the target, and a system that survives a flash sale. We paid with displayed prices that may lag by up to a minute, one more system to operate and monitor, and new failure modes that we had to design for.

<div class="slide sides"><div><b>Gained</b><ul><li>~25× fewer database reads</li><li>p95 latency 180 ms → ~20 ms</li><li>Survives flash-sale traffic</li></ul></div><div><b>Paid</b><ul><li>Displayed prices may lag up to 60 s</li><li>One more system to run and monitor</li><li>New failure modes: stampede, Redis outage</li></ul></div></div>

For a read-heavy catalog, that is clearly worth it. For an account balance, it would not be. That is caching in one sentence: speed and scale, paid for with freshness and complexity.
