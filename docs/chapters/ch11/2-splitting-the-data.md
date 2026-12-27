---
title: "Splitting the data"
description: "Chapter 11, lesson 2 of System Design: From Zero to Advanced."
chapter: 11
lesson: 2
---

# Splitting the data

{{where}}

### Vertical partitioning: split by function { #s9 data-t=447 }

There are two ways to split data. The first is vertical partitioning: moving different tables, or groups of tables, to different databases. A single database holds users, orders, the catalog, and a huge, write-heavy events table. We split them by function: a users database, an orders database, a catalog database, and a separate database for events.

<figure markdown="span">![Picture: Vertical partitioning: split by function. It shows: Users DB; Orders DB; Events DB; write-heavy; One database; users - orders - catalog - events; Catalog DB](../../assets/fig/11-09.webp){ width=1280 height=515 loading=lazy }</figure>

Each can be sized and tuned for its own workload, and the heavy events traffic no longer slows down checkout. This often mirrors how teams are organized, and it is a natural step toward the microservices of [Chapter 12](../ch12/index.md), where each service owns its own database.

The cost: queries that joined tables now living in different databases no longer work as a single SQL join. The application must fetch from both and combine the results, and transactions across them become distributed transactions, as we will see later. Vertical partitioning has a limit, too: one table, like users or messages, can still outgrow a single machine.

### Partitioning inside one database: by time { #s10 data-t=523 }

Partitioning also happens inside a single database. PostgreSQL, for example, can split one logical table into many physical partitions. Here, an activity table is partitioned by month: each month’s rows live in their own physical table. Two big benefits. A query for the last seven days only reads the newest partitions, skipping the rest automatically, which is called partition pruning.

```{ .sql title="PostgreSQL declarative partitioning" }
CREATE TABLE activity (user_id BIGINT, at TIMESTAMPTZ, action TEXT)
  PARTITION BY RANGE (at);
CREATE TABLE activity_2026_11 PARTITION OF activity
  FOR VALUES FROM ('2026-11-01') TO ('2026-12-01');
```

```{ .text title="Why" }
Queries for 'last 7 days' read only the recent partitions (partition pruning)
Deleting a month = DROP TABLE activity_2025_11 — instant, no huge DELETE
```

And deleting old data becomes instant: dropping last year’s November partition is one quick command, instead of a huge delete that would churn the database for hours. Time-based partitioning like this is the standard way to manage logs, events, and metrics, and it is not sharding: it is still one database server.

### Horizontal partitioning (sharding): split the rows { #s11 data-t=578 }

The second way is horizontal partitioning, better known as sharding. Instead of splitting different tables, we split the rows of the same table. The users table has 60 million rows. We create three shards, each a separate database with the same schema, and each holding a third of the users.

<figure markdown="span">![Picture: Horizontal partitioning (sharding): split the rows. It shows: Same schema on every shard; Shard 1; users 1-20M; Each row lives on exactly one; shard; Writes, reads, and storage all; spread out; The shard key decides where; a row lives; users table; Shard 2; 60 million rows; users 20M-40M; Shard 3; users 40M-60M](../../assets/fig/11-11.webp){ width=1280 height=575 loading=lazy }</figure>

Now writes, reads, and storage are all spread across three machines, and we can keep adding shards as we grow. Every row lives on exactly one shard, and a rule based on a column called the shard key, here the user ID, decides which one. Sharding is the only move on our ladder that scales writes and data size without limit. It is also the most complex, so let’s understand it carefully.

### What sharding takes away { #s12 data-t=630 }

Before going further, let’s be honest about what sharding takes away. A single database gave us several things for free. Joins across tables: if the rows live on different shards, the database cannot join them, and the application must. Transactions: a change spanning shards now needs two-phase commit or a saga.

<div class="slide"><p class="intro">Things one database gave you for free:</p><ol><li>JOINs across shards — now the application’s job</li><li>Transactions across shards — now 2PC or sagas</li><li>UNIQUE constraints across shards (e.g. email) — need a global index</li><li>Auto-increment IDs — every shard would issue ‘1, 2, 3…’</li><li>Simple schema changes and backups — now ×N, coordinated</li></ol></div>

Unique constraints: a single database guarantees unique emails, but each shard only sees its own rows, so global uniqueness needs a global index. Auto-increment IDs: every shard would hand out one, two, three, producing duplicates. And operations: every schema change, backup, and upgrade now happens across many databases, and must be coordinated. These costs are why teams postpone sharding until they truly need it.

### Generating unique IDs across many machines { #s13 data-t=689 }

How do many machines create unique IDs without asking each other? The simplest answer is a random UUID: 128 bits long, of which 122 are random. The chance of two machines generating the same one is astronomically small, so no coordination is needed. The downside: random IDs scatter new rows all over a B-tree index, which slows inserts, and they say nothing about order.

```{ .text title="Random UUID (version 4)" }
3f2a9c1e-7b4d-4e8a-9c2f-1a5b6c7d8e9f
+ no coordination at all   − 128 bits, random order → poor index locality
```

```{ .text title="Time-ordered ID (Snowflake-style, 64 bits)" }
| 41 bits: milliseconds since epoch | 10 bits: machine ID | 12 bits: sequence |
+ sortable by time, compact, ~4,096 IDs per ms per machine   − needs unique machine IDs, sane clocks
```

```{ .text title="Also common" }
UUID version 7 (time-ordered UUIDs) · ULIDs · ranges of IDs handed out by a central allocator
```

A popular alternative, made famous by Twitter’s Snowflake system, packs 64 bits: 41 bits of milliseconds since a chosen starting date, ten bits identifying the machine, and 12 bits of sequence within that millisecond. IDs sort roughly by creation time, fit in a normal 64-bit integer, and each machine can generate about 4,000 per millisecond.

The costs: every generator needs a unique machine number, and clocks must not jump backwards. Newer standards like UUID version 7, and formats like ULIDs, combine a timestamp with randomness, giving time ordering without machine numbers. Choosing an ID scheme early is important, because IDs spread into URLs, logs, and other systems forever.

### Ways to assign rows to shards { #s14 data-t=779 }

How do we decide which shard holds a row? Range partitioning assigns ranges of the key to shards: user IDs 1 to 20 million on shard one, and so on. Range queries are easy, but new users all get the highest IDs, so all new signups hammer the last shard: a hot spot.

<div class="slide wide"><table><thead><tr><th scope="col">Strategy</th><th scope="col">Rule</th><th scope="col">Good</th><th scope="col">Bad</th></tr></thead><tbody><tr><td>Range</td><td>user_id 1-20M → shard 1…</td><td>Range scans are easy</td><td>Hot spots: new users all hit the last shard</td></tr><tr><td>Hash</td><td>hash(user_id) mod N</td><td>Even spread</td><td>Range queries hit every shard; resharding moves data</td></tr><tr><td>Directory (lookup)</td><td>A table says which shard holds each key</td><td>Flexible; move single keys</td><td>Lookup service is critical</td></tr><tr><td>Geographic</td><td>Region of the user → shard</td><td>Locality, data laws</td><td>Uneven regions</td></tr></tbody></table></div>

Hash partitioning computes a hash of the key and uses it to pick a shard. Hashes spread keys evenly, so load is balanced. But keys that are next to each other end up on different shards, so range queries must ask every shard. And with a simple modulo, adding a shard moves most of the data, as we will see.

Directory partitioning keeps a lookup table saying which shard holds each key, or each group of keys. It is very flexible, and individual keys can be moved, but the directory becomes a critical component that must be fast and highly available.

And geographic partitioning, as in [Chapter 10](../ch10/index.md)’s demo, places users’ data in their home region, for [latency](../../glossary.md#latency){.term} and for data residency laws. Real systems often combine these.

### Why sequential keys create hot spots in range sharding { #s15 data-t=857 }

Let’s picture the range partitioning hot spot. User IDs are handed out in increasing order. With range partitioning, every new signup gets an ID larger than all existing ones, so every new write lands on the last range. The first three shards sit idle for writes, while the last one takes everything. The same happens with time-based keys, like timestamps.

<figure markdown="span">![Picture: Why sequential keys create hot spots in range sharding. It shows: Range 0-20M; idle; Range 20M-40M; New signups; ids 80,000,001, 80,000,002 …; Range 40M-60M; Range 60M-co; ALL new writes](../../assets/fig/11-15.webp){ width=939 height=781 loading=lazy }</figure>

The solutions: hash the key before range partitioning, losing range scans; or prefix the key with a small hash bucket, spreading sequential keys across shards; or use a time-ordered random ID with enough randomness in the leading bits. When you choose a key, always imagine where tomorrow’s writes will land.

### Range shards that split automatically { #s16 data-t=909 }

Databases built on range partitioning, like CockroachDB, and the Bigtable family, manage ranges automatically. Here, the range A to M has grown to 64 gigabytes, while N to Z holds only eight. When a range passes a size or load threshold, the database splits it at a middle key: A to F, and G to M.

<figure markdown="span">![Picture: Range shards that split automatically. It shows: split; Range A-F; 32 GB; Range A-M; grew to 64 GB; Range G-M; 32 GB › moved to another node; Range N-Z; 8 GB](../../assets/fig/11-16.webp){ width=1219 height=781 loading=lazy }</figure>

One half can then move to a less busy node. Busy ranges keep splitting, quiet ranges can merge back. This gives the benefits of range partitioning, efficient range scans, while automatically dissolving most hot spots, without any human choosing shard boundaries.

### Sharding by geography: data residency { #s17 data-t=956 }

Sometimes the shard key is decided by law, not performance. Privacy and data protection laws in several countries require that certain personal data stays within particular borders, a requirement called data residency. So each user’s data is placed in a shard group in their home region, and a directory records each user’s region.

<figure markdown="span">![Picture: Sharding by geography: data residency. It shows: EU shard group; Frankfurt + Paris; Directory; user › home region; Africa shard group; Johannesburg + Lagos; EU users’ personal data stays in the EU](../../assets/fig/11-17.webp){ width=1137 height=679 loading=lazy }</figure>

European users’ personal data lives only in European data centers, and African users’ in African ones. This is geographic partitioning, combining the directory and geographic strategies we saw earlier. It also gives users low latency, as in [Chapter 10](../ch10/index.md)’s demo.

The hard parts are cross-region features, like a European messaging an African user, and users who move countries, which require a careful, audited migration of their data.

### Quick check

{{ask 11/2}}
