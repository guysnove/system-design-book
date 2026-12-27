---
title: "What caching is"
description: "Chapter 7, lesson 1 of System Design: From Zero to Advanced."
chapter: 7
lesson: 1
---

# What caching is

{{where}}

### What is caching? The chef’s counter { #s3 data-t=123 }

Picture a chef in a busy kitchen. Every ingredient lives in a pantry in the basement, two minutes away. If the chef walked downstairs for salt every time a dish needed salt, nothing would get cooked. So the chef keeps the most used ingredients on the counter, one second away. The counter is small, so it only holds what is used often.

<figure markdown="span">![Picture: What is caching? The chef’s counter. It shows: Counter; salt, oil, onions — 1 second away; most of the time; only when needed; Chef; Basement pantry; everything — 2 minutes away](../../assets/fig/07-03.webp){ width=872 height=604 loading=lazy }</figure>

When it runs out of space, rarely used things go back downstairs. And the chef must notice when something on the counter has gone stale. That is caching. A cache is a small, fast storage area that keeps copies of frequently used data, so future requests can be served without going to the slower original source. Where does the analogy break? The counter holds the actual salt, while a software cache holds a copy.

And copies can disagree with the original, which, as we will see, is the hardest part of caching.

### Why caching improves performance { #s4 data-t=187 }

Why is caching so effective? Remember the [latency](../../glossary.md#latency){.term} table from [Chapter 4](../ch04/index.md). Reading from a cache server’s memory takes around a tenth of a millisecond over the network, while a real database query often takes 5 to 20 milliseconds, sometimes far more. So caching does three things at once. It lowers latency, often answering 50 to 200 times sooner.

<div class="slide sums"><p class="soft">Read from memory (cache) ≈ 0.1ms over the network · database query ≈ 5-20 ms</p><p>1. Lower latency: answer 50-200× sooner</p><p>2. Less load: every cache hit is a query the database never sees</p><p>3. Lower cost: memory is cheap compared with a bigger database</p><p class="key">90% hit ratio → database handles only 10% of reads</p></div>

It reduces load: every cache hit is a query the database never has to run. And it lowers cost, because memory for a cache is cheap compared with scaling up a database. With a 90% hit ratio, the database handles only 10% of reads. Ten times less work, from one simple idea. That is why nearly every large system uses caching at several layers.

### Cache hits and cache misses { #s5 data-t=244 }

Two words describe every cache lookup. A cache hit means the data was found in the cache: a fast answer. A cache miss means the data was not there, or had expired. The application goes to the database, and then stores the result in the cache, so the next request is a hit.

<figure markdown="span">![Picture: Cache hits and cache misses. It shows: Hit: found in cache › fast; answer; Cache; Miss: not there › go to the; database; 1. look here first; Store the result so next time; is a hit; 3. store a copy; App server; Hit ratio = hits + (hits +; misses); Database](../../assets/fig/07-05.webp){ width=1280 height=549 loading=lazy }</figure>

The most important number for any cache is its hit ratio: hits divided by all lookups. A cache with a 95% hit ratio is doing wonderful work. A cache with a 20% hit ratio adds complexity, uses memory, and adds an extra network call to most requests, for little benefit. Always measure it.

### Worked example: average latency with a cache { #s6 data-t=293 }

Let’s calculate. Suppose a hit costs 1 millisecond. A miss costs that same 1 millisecond to check the cache, plus 20 milliseconds for the database, so 21. The average latency is the hit ratio times one, plus the miss ratio times 21. With a 0% hit ratio, every request costs 21 milliseconds, slightly worse than having no cache at all.

<div class="slide sums"><p class="soft">Cache hit: 1 ms · cache miss: 1 ms (check) + 20 ms (database) = 21ms</p><p class="soft">Average = hit ratio × 1 + (1 − hit ratio) × 21</p><p>Hit ratio 0%: 21ms (worse than no cache at all: 20 ms)</p><p>Hit ratio 80%: 0.8 × 1 + 0.2 × 21 = 0.8 + 4.2 = 5.0 ms</p><p class="key">Hit ratio 95%: 0.95 × 1 + 0.05 × 21 = 0.95 + 1.05 = 2.0 ms</p><p class="key">Database load at 95%: only 5 of every 100 reads</p></div>

A useless cache has a cost. At 80%: 0.8 plus 4.2, 5 milliseconds. At 95%: about 2 milliseconds, ten times faster than the database alone. And the database now handles only five reads in every hundred. Notice how much the last few percent matter: going from 80 to 95% hit ratio cuts both latency and database load by more than half.

### Caches live at every layer { #s7 data-t=356 }

Caching is not one box. It happens at every layer between the user and the data. Closest to the user, the browser or mobile app keeps copies of images, scripts, and even API responses. Next, a content delivery network keeps copies on servers near users around the world. We study those in [Chapter 21](../ch21/index.md).

<figure markdown="span">![Picture: Caches live at every layer. It shows: Browser / app cache; CDN edge; Reverse proxy cache; App: in-process + Redis; near the user; HTTP cache, local storage; Database buffer cache](../../assets/fig/07-07.webp){ width=1280 height=399 loading=lazy }</figure>

In our data center, a reverse proxy can cache whole responses. Inside the application, there may be a small in-memory cache in each server process, and a shared cache server like Redis. Even the database caches, keeping hot pages in its buffer cache, as we saw in [Chapter 6](../ch06/index.md).

The rule of thumb: the closer to the user a cache sits, the more work it saves, and the harder it is to update or remove the data once it is copied there.

### What can be cached? { #s8 data-t=416 }

What exactly gets cached? Most often, database query results, like product forty-two’s row. But also the results of expensive computations, like a user’s recommendations, which might take seconds to calculate. Whole rendered pages, or fragments of pages.

<div class="slide"><table><thead><tr><th scope="col">Cached thing</th><th scope="col">Example</th><th scope="col">Saves</th></tr></thead><tbody><tr><td>Database query results</td><td>Product 42’s row</td><td>A database round trip</td></tr><tr><td>Computed results</td><td>A user’s recommendations</td><td>Seconds of computation</td></tr><tr><td>Rendered pages or fragments</td><td>The HTML for a category page</td><td>Template rendering work</td></tr><tr><td>External API responses</td><td>Today’s exchange rates</td><td>A slow, paid third-party call</td></tr><tr><td>Sessions and tokens</td><td>Who is logged in</td><td>A database lookup per request</td></tr></tbody></table></div>

Responses from external APIs, which may be slow, rate limited, or even charged per call: exchange rates do not need to be fetched on every request. And session data, so each request does not need a database lookup to know who is logged in. Anything that is expensive to produce and read more often than it changes is a candidate.

### Client-side caching with HTTP headers { #s9 data-t=464 }

Client-side caching is controlled by the server, through the cache control header we met in [Chapter 5](../ch05/index.md). A product image whose file name contains a fingerprint of its content can be cached for a year. If the image changes, it gets a new file name, so a stale copy is never shown. This trick is called cache busting.

```{ .text title="A product image — never changes" }
GET /static/lamp.4f9a2c.jpg
← Cache-Control: public, max-age=31536000, immutable
```

```{ .text title="A product response — may change" }
GET /v1/products/42
← Cache-Control: public, max-age=60    ETag: "v7"
```

```{ .text title="My account — personal, sensitive" }
GET /v1/me/orders
← Cache-Control: private, no-store
```

An API response that might change can be cached for a short time, here 60 seconds, plus an ETag for cheap revalidation. And personal, sensitive data, like your orders, is marked private and no store: no shared cache may keep it, and ideally not even the device.

Getting this header wrong in the other direction is a real security risk: a shared cache could show one user’s private page to another.

### Server-side: in-process vs distributed cache { #s10 data-t=520 }

On the server side, there are two kinds of cache. An in-process cache is simply memory inside each application server, like a Python dictionary. It is the fastest possible, microseconds, with no network involved. But with 20 application servers, there are 20 separate caches, which may hold different versions of the same data, and each restart empties one.

<div class="slide sides"><div><b>in-process cache</b><small>A dictionary inside each app server</small><ul><li>Fastest: no network hop (~microseconds)</li><li>Each server has its own copy → they disagree</li><li>Lost on restart; limited by one server’s memory</li></ul></div><div><b>Distributed cache</b><small>Shared cache servers (Redis, Memcached)</small><ul><li>~0.1-1 ms: one network hop</li><li>All app servers see the same data</li><li>Survives app restarts; scales to terabytes</li></ul></div></div>

A distributed cache runs on dedicated cache servers that every application server talks to over the network. It costs a network hop, a fraction of a millisecond, but all servers share the same data, it survives application restarts, and it can grow by adding cache servers.

Many systems use both: a tiny in-process cache for a few extremely hot items, and a shared cache for everything else.

### Caching inside code: memoization { #s11 data-t=580 }

The simplest in-process cache is built into Python. The lru_cache decorator remembers a function’s results, keyed by its arguments. This idea is called memoization. Our shipping cost function pretends to be slow, half a second, like a complicated calculation or a remote call. The first call with Nigeria and two kilograms takes half a second: a miss.

```{ .python }
from functools import lru_cache
import time
@lru_cache(maxsize=1024)            # remember up to 1,024 recent results
def shipping_cost(country, weight_kg):
    time.sleep(0.5)                 # pretend: slow calculation or remote call
    return round(5 + 2.5 * weight_kg, 2)
t = time.perf_counter(); print(shipping_cost("NG", 2), f"{time.perf_counter() - t:.3f}s")
t = time.perf_counter(); print(shipping_cost("NG", 2), f"{time.perf_counter() - t:.6f}s")
print(shipping_cost.cache_info())
```

```{ .text .output title="Output" }
10.0 0.500s
10.0 0.000003s
CacheInfo(hits=1, misses=1, maxsize=1024, currsize=1)
```

The second identical call takes 3 microseconds: a hit. And cache info reports one hit, one miss. Notice the name: least recently used, with a maximum of 1,024 entries, exactly the eviction policy we will study. Memoization is perfect for pure functions, whose result depends only on their inputs.

It is dangerous for anything that reads changing data, because the decorator has no [TTL](../../glossary.md#ttl){.term}.

### Quick check

{{ask 7/1}}
