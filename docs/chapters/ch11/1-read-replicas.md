---
title: "Read replicas"
description: "Chapter 11, lesson 1 of System Design: From Zero to Advanced."
chapter: 11
lesson: 1
---

# Read replicas

{{where}}

## Foundations

### The usual order of moves { #s3 data-t=124 }

Engineers usually climb a ladder of moves, cheapest first. This is a common order, not a fixed law: your own bottleneck decides, so you may skip a step or swap two. Step zero: fix slow queries and missing indexes, which is often enough on its own. Step one: a bigger machine. Step two: [cache](../../glossary.md#cache){.term} hot reads, as in [Chapter 7](../ch07/index.md). Step three: read replicas, to spread reads across copies. Step four: split the database by function, moving whole groups of tables to separate databases.

<div class="slide wide"><table><thead><tr><th scope="col">Step</th><th scope="col">Move</th><th scope="col">Helps with</th><th scope="col">Cost</th></tr></thead><tbody><tr><td>0</td><td>Fix queries and indexes (Chapter 6)</td><td>Everything</td><td>Low</td></tr><tr><td>1</td><td>Scale up the machine</td><td>Everything, for a while</td><td>Money; a ceiling</td></tr><tr><td>2</td><td>Cache hot reads (Chapter 7)</td><td>Reads</td><td>Staleness</td></tr><tr><td>3</td><td>Read replicas</td><td>Reads</td><td>Replication lag</td></tr><tr><td>4</td><td>Split by function (vertical partitioning)</td><td>Reads + writes</td><td>Cross-database joins</td></tr><tr><td>5</td><td>Shard (horizontal partitioning)</td><td>Reads + writes + size</td><td>Big complexity</td></tr></tbody></table></div>

And step five, the big one: sharding, splitting the rows of the same table across many machines. Notice that steps two and three only help reads. If writes or total data size are the problem, only steps four and five help. Each step up the ladder buys more capacity, and costs more complexity. Climb only as far as you must.

## Replication

### Primary-replica architecture { #s4 data-t=178 }

Let’s start with replication, applied to databases. In primary-replica architecture, also called leader-follower from [Chapter 10](../ch10/index.md), one primary database accepts all writes. Replicas continuously apply the primary’s write-ahead log, so they hold nearly identical copies, and the application sends read queries to them.

<figure markdown="span">![App servers send all writes to the primary database, and read from replica 1 and replica 2. The primary sends its log of changes to the replicas. Replica 3 is in another zone and stands by in case the primary fails.](../../assets/fig/11-04.webp){ width=1280 height=601 loading=lazy }</figure>

Many applications read ten or a hundred times more than they write, so three replicas can roughly multiply read capacity by four. One replica, usually in another zone, can also act as a standby: if the primary fails, it is promoted, the failover process from [Chapter 10](../ch10/index.md).

Managed database services do all of this with a few settings, which is a big reason teams use them. But two problems come with replicas: lag, and routing. Let’s look at both.

### Read/write separation in application code { #s5 data-t=239 }

With replicas, the application must decide where each query goes. This is called read/write separation. The simplest implementation keeps two connection pools: one to the primary, and one to an address that spreads connections across the replicas. Writes always go to the primary. Ordinary reads go to replicas.

```{ .python title="Two connection pools" }
primary  = pool("postgres://db-primary.internal/app")
replicas = pool("postgres://db-replicas.internal/app")   # DNS → several replicas
```

```{ .python title="Route each query" }
def get_product(pid):     return replicas.query("SELECT … WHERE id=%s", pid)
def place_order(order):   return primary.execute("INSERT INTO orders …", order)
def my_profile(user):     # just edited? read-your-writes → primary
    pool = primary if user.wrote_recently() else replicas
```

And reads that must reflect the user’s own recent changes, the read-your-writes guarantee from [Chapter 10](../ch10/index.md), go to the primary for a short while after that user writes. Some frameworks and database proxies can do this routing automatically. The important thing is that it is a deliberate decision, made query by query.

### Replication lag, in numbers { #s6 data-t=287 }

Replication lag is the delay between a write on the primary and its appearance on a replica. Normally, it is tens of milliseconds, invisible to users. But imagine a heavy batch job that writes 5 gigabytes in two minutes. Replicas fall behind, and lag grows to 45 seconds.

<div class="slide sums"><p class="soft">Normal lag: tens of milliseconds</p><p>Heavy batch job writes 5 GB in 2 minutes → replicas apply slower → lag 45 s</p><p>A user who changed their email sees the old one for 45 s on a replica</p><p>A report reading ‘today’s orders’ from a replica misses the last 45 s</p><p class="key">Monitor lag · remove lagging replicas from rotation (&gt; 5 s) · throttle bulk writes</p></div>

Now a user who just changed their email sees the old one if their read hits a replica, and a report about today’s orders silently misses the last 45 seconds. The defenses: monitor lag constantly, and alert on it. Automatically take a replica out of the read pool if it falls more than a few seconds behind.

Spread large batch writes over time, so replicas can keep up. And route anything that cannot tolerate staleness to the primary.

### How many read replicas? { #s7 data-t=343 }

How many replicas do we need? Suppose 20,000 reads per second at peak, and a cache with a 90% hit ratio, so 2,000 reach the database. About 200 of those are read-your-writes queries that must go to the primary.

<div class="slide sums"><p class="soft">Peak reads 20,000/s · cache hit ratio 90% → 2,000/s reach the database</p><p>Primary also serves read-your-writes: ≈ 200/s</p><p class="soft">One replica comfortably serves ≈ 1,500 reads/s (measured)</p><p class="key">1,800 ÷ 1,500 = 1.2 → 2 replicas, + 1 so we survive losing one = 3</p><p class="soft">If the cache fails: 20,000/s — replicas can’t absorb it → protect the fallback (Ch 7)</p></div>

If load tests show one replica comfortably serves 1,500 reads per second, then 1,800 needs 1.2, so two replicas, plus one more so that losing a replica does not overload the rest: three. And notice the warning. If the cache fails, 20,000 reads per second would hit three replicas sized for 1,800. They would collapse.

As [Chapter 7](../ch07/index.md) taught, a cache you depend on for capacity must be protected like any other critical component.

### What read replicas cannot fix { #s8 data-t=398 }

Read replicas are wonderful for read-heavy systems. They add read capacity, provide a standby for failover, and let heavy analytics queries run on a separate copy without slowing the main application. But be clear about their limits. Every write still goes through the single primary, and is applied again on every replica, so replicas add no write capacity at all.

<div class="slide sides"><div><b>Replicas help</b><ul><li>Read capacity: add copies</li><li>Availability: promote a standby</li><li>Analytics on a separate replica</li></ul></div><div><b>Replicas don’t help</b><ul><li>Write capacity: every write hits the primary — and every replica</li><li>Data size: every replica stores everything</li><li>Write-heavy tables like likes, events, messages</li></ul></div></div>

And every replica stores the full data set, so they do not help when the data outgrows one machine’s disk. Our messaging app from [Chapter 4](../ch04/index.md), with nearly 28,000 writes per second by year three, hits exactly this wall. For that, we must split the data itself.

### Quick check

{{ask 11/1}}
