---
title: "Worked example: tens of millions of users"
description: "Chapter 11, lesson 7 of System Design: From Zero to Advanced."
chapter: 11
lesson: 7
---

# Worked example: tens of millions of users

{{where}}

### The task: scaling a user database to tens of millions { #s47 data-t=2682 }

This is the worked example of this chapter. We run the user database for a growing consumer app: profiles, login credentials, settings, and an activity log. In year one, 2 million users, 4,000 reads per second at peak, 300 writes, and 40 gigabytes. One PostgreSQL server handles this easily.

<div class="slide wide"><table><thead><tr><th scope="col">Year</th><th scope="col">Users</th><th scope="col">Peak reads/s</th><th scope="col">Peak writes/s</th><th scope="col">Data</th></tr></thead><tbody><tr><td>1</td><td>2 million</td><td>4,000</td><td>300</td><td>40 GB</td></tr><tr><td>2</td><td>10 million</td><td>20,000</td><td>1,500</td><td>200 GB</td></tr><tr><td>3</td><td>40 million</td><td>80,000</td><td>6,000</td><td>1 TB</td></tr><tr><td>4</td><td>80 million</td><td>160,000</td><td>12,000</td><td>2 TB + growing activity data</td></tr></tbody></table></div>

But the forecast, built with [Chapter 4](../ch04/index.md)’s methods, shows 40 million users in year three, 80,000 reads per second and 6,000 writes, and 80 million users in year four. We will walk up the ladder, stage by stage, and at each stage ask: what is the bottleneck, which move fixes it, and what does it cost?

### Stage 1 (year 2): Replicas and a cache { #s48 data-t=2731 }

Stage one, year two: 10 million users, 20,000 reads per second. Reads are the problem, so we use the read-side moves first. A Redis cache serves profiles and sessions, absorbing about 90% of reads. The remaining 2,000 reads per second go to two read replicas, with read-your-writes routing for users who just edited their profile.

<figure markdown="span">![Stage 1. App servers get 90% of their reads from Redis. Writes, 1,500 per second, go to the primary database. Other reads go to replicas 1 and 2. A standby in another zone is ready to take over.](../../assets/fig/11-48.webp){ width=1280 height=745 loading=lazy }</figure>

And a synchronous standby in another zone protects against losing the primary. Writes, at 1,500 per second, still fit comfortably on one primary. This stage is cheap, and buys a year.

### Stage 1: Checking the numbers { #s49 data-t=2773 }

Let’s check stage one’s numbers, as we did in [Chapter 8](../ch08/index.md). 20,000 reads per second, with a 90% [cache hit ratio](../../glossary.md#hit-ratio){.term}, leaves 2,000 for the database. Two replicas at 1,500 each give 3,000: 67% busy. Fine, on a normal day. But lose one replica, and capacity drops to 1,500, below the 2,000 needed. The remaining replica overloads, and its lag explodes.

<div class="slide sums"><p>Peak reads 20,000/s × (1 − 0.90 cache hit) = 2,000/s to the database</p><p>2 replicas × 1,500/s = 3,000/s capacity → 2,000/s is 67% — OK</p><p>Lose one replica → 1,500/s capacity &lt; 2,000/s — overload!</p><p class="key">→ Run 3 replicas (or route overflow reads to the primary)</p></div>

So we run three replicas. And the primary, handling 1,500 writes per second against a measured limit of about 6,000, is at a comfortable 25%. Always check the failure case, not just the normal case.

### Stage 2 (year 3): Split off the activity log { #s50 data-t=2824 }

Stage two, year three. Writes reach 6,000 per second, and the data a terabyte. Measuring shows that 5,000 of those writes, and most of the data, are the activity log: logins, clicks, settings changes. Only a thousand writes per second are actual profile and credential changes. So we partition vertically.

<figure markdown="span">![Stage 2. App servers write profiles to the users database, 1,000 writes per second. User activity goes as events into a queue, and from there into a separate activity store, Cassandra, with 5,000 writes per second.](../../assets/fig/11-50.webp){ width=1280 height=511 loading=lazy }</figure>

The activity log moves out of PostgreSQL into a write-optimized wide-column store, fed asynchronously through a queue, as in [Chapter 9](../ch09/index.md), and partitioned by user ID and day. The users database shrinks to about 300 gigabytes and a thousand writes per second. Once again, it fits on one primary.

One measurement, and one vertical split, postponed sharding the core users table, which is the most complex step.

### Stage 2b: Designing the activity table to avoid hot partitions { #s51 data-t=2881 }

In stage two, the activity log moved to a wide-column store. A naive design partitions by user ID alone. For most users, that is fine. But an extremely active account, perhaps an automated integration, accumulates millions of rows in a single partition that grows forever, becoming slow and hot. The fix is a composite [partition key](../../glossary.md#partition-key){.term}: user ID and day.

```{ .text title="Bad: one partition per user forever" }
PRIMARY KEY ((user_id), at)
a very active user's partition grows to millions of rows → one hot, huge partition
```

```{ .text title="Better: bucket by day" }
PRIMARY KEY ((user_id, day), at)
each partition = one user's activity for one day: bounded size
'last 7 days' = read 7 partitions, all for this user
```

Each partition now holds one user’s activity for one day, so partitions stay bounded in size. Showing the last seven days reads seven partitions, all known in advance. This technique, called time bucketing, is the standard way to model time series in Cassandra-style databases.

### Stage 3 (year 4): Shard the users table { #s52 data-t=2933 }

Stage three, year four: 80 million users, and the profile and credential writes alone are again approaching the limits of one primary. Now we shard. Following our earlier advice, we create 1,024 logical shards, keyed by a hash of the user ID, and place 256 of them on each of four physical servers, each with its own replicas.

<figure markdown="span">![Stage 3. The app has a shard router. Four servers, A to D, each hold 256 of the 1,024 logical shards. User 981 belongs to logical shard 301, which is on server B. To log in by email, the app first asks a separate index that turns an email into a user ID.](../../assets/fig/11-52.webp){ width=1280 height=677 loading=lazy }</figure>

The application’s shard router maps user 981 to logical shard 301, which lives on server B. Almost every query, my profile, my settings, includes the user ID, so it touches exactly one server. Login is the exception: it starts with an email. So we add a global index, mapping email to user ID, itself sharded by email.

Login reads one index shard, then one user shard. The index is written in the same saga-like flow as sign-up, with a uniqueness check, because two users must never share an email, the CP choice from [Chapter 10](../ch10/index.md).

### Stage 3b: Migrating to shards without downtime { #s53 data-t=3008 }

Moving 80 million users to shards cannot mean a weekend of downtime. The common approach has six steps. One: the old database remains the source of truth. Two: the application starts writing every change to both the old database and the new shards. Three: a background job copies historical data into the shards, in small batches.

<figure markdown="span">![Moving to shards without closing. 1. The app writes to the old database, as before. 2. It also writes to the new shards. 3. Old data is copied in batches. 4. The old and new data are compared. 5. Reads move to the shards, from 1% to 100%. 6. The app stops writing to the old database, and keeps it as a backup.](../../assets/fig/11-53.webp){ width=1280 height=451 loading=lazy }</figure>

Four: a verifier compares old and new, and fixes any differences. Five: reads move to the shards gradually, 1% of users, then ten, then all, watching errors at each step, the same canary idea from [Chapter 8](../ch08/index.md). Six: writes to the old database stop, and it is kept for a while as a safety net.

Large migrations are done this way, carefully and reversibly, often over weeks. The architecture diagram changes in a day. The migration takes a month.

### Stage 3c: Changing the schema on 1,024 shards { #s54 data-t=3069 }

Remember expand and contract from [Chapter 6](../ch06/index.md)? With 1,024 shards, it becomes essential. First expand: a migration tool adds the nullable `timezone` column to every shard, recording which shards are done, so it can resume after any failure. Then deploy code that uses the column when present, and falls back to a default when it is not.

<div class="slide"><p class="intro">Adding a ‘timezone’ column to users, everywhere:</p><ol><li>Expand: ADD COLUMN timezone (nullable) on every shard — a tool runs it, resumable</li><li>Deploy code that reads timezone if present, defaults if not</li><li>Backfill each shard in small batches; track progress per shard</li><li>Contract: when all 1,024 shards are done, enforce NOT NULL</li></ol></div>

Backfill each shard in small batches, tracking progress per shard. Only when all 1,024 report complete, contract: enforce `NOT NULL`. At no point does the application depend on every shard being in the same state at the same moment. That property, tolerating mixed states during a change, is essential in any distributed system.

### Stage 4: Growing again is now routine { #s55 data-t=3123 }

Stage four shows why we chose logical shards. Growth continues, and four servers are no longer enough. We add four more. Each old server hands half of its logical shards, 128, to a new server. In total, half of the data moves, which is unavoidable, since the new servers must hold half the data. But it moves in 1,000 small, independent pieces.

<div class="slide sums"><p class="soft">1,024 logical shards on 4 servers → 256 each</p><p>Add servers E-H: move 128 logical shards from each old server to the new ones</p><p>Data moved = half of all data, in small independent pieces</p><p class="key">Each logical shard ≈ 2 TB ÷ 1,024 ≈ 2 GB → each move takes minutes</p><p class="soft">No re-hashing of keys; the router’s map changes one shard at a time</p></div>

With about 2 terabytes of user data, each logical shard is around 2 gigabytes, so each move takes minutes, and can be paused, verified, and retried. No key is re-hashed. The router’s map simply updates one logical shard at a time. What was a frightening migration in stage three has become a routine operation. Designing for growth on day one pays for itself many times over.

### Stage 5: Planning year five { #s56 data-t=3182 }

Finally, stage five: planning ahead, the habit from [Chapter 4](../ch04/index.md). The forecast for year five is 150 million users, 4 terabytes of user data, and 25,000 writes per second at peak. Measurements show one server comfortably handles about 3,000 writes per second and 500 gigabytes. Writes need about nine servers, and storage about eight. Writes are the deciding constraint.

<div class="slide sums"><p class="soft">Forecast: 150M users · user data ≈ 4 TB · 25,000 writes/s at peak</p><p class="soft">One server comfortably: ≈ 3,000 writes/s and ≈ 500 GB (measured)</p><p>Writes: 25,000 ÷ 3,000 ≈ 9 servers · size: 4 TB ÷ 500 GB = 8 servers</p><p class="key">Plan 12 servers (headroom): ≈ 85 logical shards each</p><p class="soft">Logical shards still ≈ 4 GB each — the 1,024 choice still works</p></div>

With headroom, we plan 12 servers, each holding about 85 logical shards. And each logical shard would hold about 4 gigabytes, still small enough to move in minutes. The choice of 1,024 logical shards, made in year four, still works in year five. Good capacity planning is a series of these small, confirmed calculations.

### Failure drill: a shard server dies { #s57 data-t=3240 }

A failure drill. Server B dies. Its replica, in another zone, is promoted, as in [Chapter 10](../ch10/index.md), in about 30 seconds. Who was affected? Only users whose data lives on server B: a quarter of users, for about 30 seconds, and only for writes and uncached reads. The other three quarters noticed nothing. Sharding is not only about capacity.

<figure markdown="span">![Server B, with shards 256 to 511, is down. After about 30 seconds its replica takes over, and the app uses it. Only the users on server B, one quarter of all users, notice it.](../../assets/fig/11-57.webp){ width=1280 height=564 loading=lazy }</figure>

It also limits the blast radius of a failure: one broken shard affects a fraction of users, not all of them. Some companies deliberately make this unit of failure small, an idea called cell-based architecture.

### Backups for a sharded database { #s58 data-t=3285 }

Backups get harder too. Each shard archives its write-ahead log continuously and takes nightly base backups, as in [Chapter 6](../ch06/index.md). To recover from a disaster, every shard must be restored to the same moment, so that, for example, a user and their orders reflect the same point in time.

<div class="slide"><p class="intro">Restoring 1,024 shards to ‘yesterday 10:14’ must give a consistent picture:</p><ol><li>Each shard: continuous WAL archiving + nightly base backups (Chapter 6)</li><li>Point-in-time restore of every shard to the SAME timestamp</li><li>Cross-shard data (global email index) restored to that time too — then verified</li><li>Practice it: a full restore drill every quarter</li></ol></div>

Cross-shard structures, like the global email index, must be restored to that same time, and then verified against the user shards, fixing any mismatches. And all of this must be practiced, with a full restore drill every quarter, timed, because the time it takes is part of your recovery promise in [Chapter 13](../ch13/index.md).

### The journey, summarized { #s59 data-t=3332 }

Here is the journey. Year one, one primary and a standby. Year two, reads were the bottleneck, so a cache and read replicas, at the cost of lag. Year three, measuring showed the activity log dominated writes and size, so a vertical split, at the cost of joins across stores.

<div class="slide wide"><table><thead><tr><th scope="col">Stage</th><th scope="col">Bottleneck</th><th scope="col">Move</th><th scope="col">New cost</th></tr></thead><tbody><tr><td>Year 1</td><td>None</td><td>One primary + standby</td><td></td></tr><tr><td>Year 2</td><td>Reads</td><td>Cache + read replicas</td><td>Lag, staleness</td></tr><tr><td>Year 3</td><td>Writes + size (activity)</td><td>Vertical split to Cassandra</td><td>No joins across stores</td></tr><tr><td>Year 4</td><td>Writes on users</td><td>1,024 logical shards</td><td>Router, global index, migration</td></tr><tr><td>Later</td><td>More growth</td><td>Move logical shards</td><td>Routine operations</td></tr></tbody></table></div>

Year four, sharding the users table into logical shards, at the cost of a router, a global index, and a careful migration. And after that, growth is routine. Notice that we sharded last, and only the table that needed it, after measuring. That is exactly how experienced teams do it.
