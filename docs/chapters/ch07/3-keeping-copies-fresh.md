---
title: "Keeping copies fresh"
description: "Chapter 7, lesson 3 of System Design: From Zero to Advanced."
chapter: 7
lesson: 3
---

# Keeping copies fresh

{{where}}

## Freshness

### TTL: time to live { #s21 data-t=1140 }

Every cached item should have a time to live, or TTL, the same idea as in [DNS](../../glossary.md#dns){.term}. After the TTL, the copy expires and the next request reloads it. Choosing a TTL means asking: how long can users live with a slightly old answer? A product description that changes weekly can live for an hour.

<div class="slide sums"><p class="soft">TTL = how long a cached copy may be used</p><p>Product description: changes weekly → TTL 1 hour</p><p>Product price: changes daily, must be accurate → TTL 60 s + invalidate on change</p><p>Stock count during a sale: changes every second → TTL 1-5 s, or don’t cache</p><p class="key">Longer TTL → higher hit ratio, staler data</p><p class="soft">Add random jitter (e.g. 60 s ± 10%) so keys don’t all expire together</p></div>

A price must be accurate, so it gets a short TTL of 60 seconds, plus active invalidation when it changes, which we will see shortly. And a stock count during a flash sale changes every second, so it gets a TTL of a few seconds, or is not cached at all.

The trade-off is always the same: a longer TTL gives a higher hit ratio, but staler data. One practical trick: add a little random jitter to TTLs, so that thousands of keys created at the same moment do not all expire at the same moment. We will see why that matters when we discuss stampedes.

### Eviction policies: when the cache is full { #s22 data-t=1211 }

Memory is limited, so a full cache must decide what to throw away, which is called eviction. The most common policy is LRU, least recently used. It evicts the item that has gone unused for the longest time, betting that recently used items will be used again soon. That bet is usually right.

<div class="slide"><table><thead><tr><th scope="col">Policy</th><th scope="col">Evicts…</th><th scope="col">Good for</th></tr></thead><tbody><tr><td>LRU — least recently used</td><td>the item not used for the longest time</td><td>Most workloads (the common default)</td></tr><tr><td>LFU — least frequently used</td><td>the item used the fewest times</td><td>Stable popularity (top products)</td></tr><tr><td>FIFO — first in, first out</td><td>the oldest item, regardless of use</td><td>Simple; rarely the best</td></tr><tr><td>TTL-based</td><td>items closest to expiring</td><td>When freshness matters most</td></tr></tbody></table></div>

LFU, least frequently used, evicts the item used the fewest times overall. It protects consistently popular items, like a best-selling product, but can be slow to adapt when popularity changes. FIFO, first in, first out, simply evicts the oldest item, whether or not it is popular, which is simple but rarely best.

And some caches prefer evicting items that are about to expire anyway. Redis lets you choose a policy, including approximate LRU and LFU variants. For most applications, LRU is a strong default.

### LRU eviction in a few lines { #s23 data-t=1279 }

Here is LRU in Python, using an ordered dictionary, which remembers the order of its keys. Getting a key moves it to the end, the most recently used position. Putting a key also moves it to the end. If the cache is now over capacity, we pop the first item, which is the least recently used, and evict it.

```{ .python }
from collections import OrderedDict
class LRUCache:
    def __init__(self, capacity):
        self.capacity, self.items = capacity, OrderedDict()
    def get(self, key):
        if key not in self.items: return None
        self.items.move_to_end(key)           # mark as most recently used
        return self.items[key]
    def put(self, key, value):
        self.items[key] = value; self.items.move_to_end(key)
        if len(self.items) > self.capacity:
            evicted, _ = self.items.popitem(last=False)   # drop least recently used
            print("evicted:", evicted)
c = LRUCache(capacity=2)
c.put("A", 1); c.put("B", 2)
c.get("A")                                    # A is now most recently used
c.put("C", 3)                                 # cache full: who goes?
print("keys now:", list(c.items))
```

```{ .text .output title="Output" }
evicted: B
keys now: ['A', 'C']
```

Let’s test it with a capacity of two. Put A, then B. Then read A, which makes A the most recently used. Now put C. The cache is full, so who goes? The real output: B is evicted, because it was used least recently, and the cache holds A and C.

Real caches implement the same idea with efficient structures, so every operation stays fast.

{{simulation}}

## Cache invalidation

### Cache invalidation: keeping copies honest { #s24 data-t=1332 }

There is a famous saying in computing, usually attributed to the engineer Phil Karlton: “There are only two hard things in computer science: cache invalidation and naming things.” Invalidation means removing or updating a cached copy when the original changes. There are three main approaches. First, simply let copies expire with a TTL.

<div class="slide sides"><div><b>Expire (TTL)</b><small>Wait for the copy to time out</small><ul><li>Simplest; nothing to coordinate</li><li>Data can be stale for up to one TTL</li></ul></div><div><b>Delete on write</b><small>When data changes, delete the key</small><ul><li>UPDATE database → DEL product:42</li><li>Next read reloads fresh data</li><li>The most common approach</li></ul></div><div><b>Versioned keys</b><small>Change the key, not the value</small><ul><li>product:42:v8 instead of v7</li><li>Old copies are simply never read again</li><li>Great for CDNs and static files</li></ul></div></div>

Nothing to coordinate, but data may be stale for up to one TTL. Second, delete on write. When the application updates the price in the database, it also deletes the cache key. The next read misses, and loads the fresh value. This is the most common approach. Notice we delete rather than update the cached value.

Deleting is simpler and avoids some race conditions. Third, versioned keys. Instead of changing a cached value, change the key itself: `product:42:v8`. Old copies are never read again, and simply expire. This is the same idea as fingerprinted file names for images.

Most systems combine these: delete on write for speed of freshness, plus a TTL as a safety net in case a delete is ever missed.

### A consistency trap: the stale-write race { #s25 data-t=1416 }

Even delete on write has a subtle trap. Follow two requests that happen at the same time. A reader misses the cache, and reads the price from the database: 25 dollars. But before it writes that to the cache, it pauses, maybe for a garbage collection. Meanwhile, a writer updates the price to 20 dollars, and deletes the cache key. So far, so good.

<figure markdown="span">![A race that leaves an old price in the cache. A reader misses in the cache and reads the old price, 25 dollars, from the database. Then a writer changes the price to 20 and deletes the cached copy. After that, the reader saves its old 25 in the cache. The wrong price is shown until the copy expires.](../../assets/fig/07-25.webp){ width=1280 height=445 loading=lazy }</figure>

Now the reader wakes up, and writes its old value, 25 dollars, into the cache. The cache now holds a stale price, and will serve it until the TTL expires. This is why a TTL is essential even when you invalidate: it limits how long any mistake can last.

For data where staleness is unacceptable, like the price actually charged at checkout, always read from the database, the source of truth, never from the cache. The cache is for showing, the database is for deciding.

### How fresh must each kind of data be? { #s26 data-t=1480 }

So the practical question for each kind of data is: how stale may it be? Product descriptions and images can be minutes or hours old. A displayed price should be seconds old at most. The price actually charged must never be stale, so it comes from the database.

<div class="slide"><table><thead><tr><th scope="col">Data</th><th scope="col">Staleness users tolerate</th><th scope="col">Caching approach</th></tr></thead><tbody><tr><td>Product description, images</td><td>minutes to hours</td><td>Long TTL, versioned keys</td></tr><tr><td>Displayed price</td><td>seconds</td><td>Short TTL + delete on write</td></tr><tr><td>Price charged at checkout</td><td>none</td><td>Always read the database</td></tr><tr><td>Like counts on a post</td><td>a few seconds</td><td>Cache; small errors acceptable</td></tr><tr><td>Account balance</td><td>none</td><td>Database (or carefully consistent cache)</td></tr></tbody></table></div>

Like counts can be a few seconds behind, and nobody minds if a count is slightly off. But an account balance must be exact. Making this table for your system is part of requirements gathering. It tells you exactly what may be cached, and how. Caching trades freshness for speed, so choose deliberately, item by item.

### Quick check

{{ask 7/3}}
