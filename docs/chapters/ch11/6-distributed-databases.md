---
title: "Distributed databases"
description: "Chapter 11, lesson 6 of System Design: From Zero to Advanced."
chapter: 11
lesson: 6
---

# Distributed databases

{{where}}

### Distributed database approaches { #s39 data-t=2206 }

Let’s survey how real databases approach distribution. Sharded SQL keeps familiar databases like MySQL or PostgreSQL, with routing done by the application or a proxy layer such as Vitess, which was built at YouTube, or Citus for PostgreSQL. You keep SQL, but you design around the shard key, and cross-shard transactions are limited.

<div class="slide wide"><table><thead><tr><th scope="col">Approach</th><th scope="col">Examples</th><th scope="col">Transactions across shards</th><th scope="col">Trade-off</th></tr></thead><tbody><tr><td>Sharded SQL (app or proxy routes)</td><td>Vitess, Citus, app-level sharding</td><td>Limited / by design</td><td>Familiar SQL; you own the complexity</td></tr><tr><td>Distributed SQL (‘NewSQL’)</td><td>Google Spanner, CockroachDB, YugabyteDB</td><td>Yes (consensus + distributed commit)</td><td>Higher write latency</td></tr><tr><td>Wide-column / key-value</td><td>Cassandra, DynamoDB</td><td>Per partition (limited options)</td><td>Huge scale; design by query</td></tr><tr><td>Document</td><td>MongoDB (sharded)</td><td>Yes, with limits and cost</td><td>Flexible; shard key matters</td></tr></tbody></table></div>

Distributed SQL databases, sometimes called NewSQL, such as Google’s Spanner, CockroachDB, and YugabyteDB, shard and replicate automatically, use consensus for each shard’s replicas, and support transactions across shards. They offer the convenience of one big SQL database, with the latency costs of coordination we calculated in [Chapter 10](../ch10/index.md).

Wide-column and key-value stores like Cassandra and DynamoDB offer enormous scale, with transactions mostly limited to a single partition, so you design tables around queries. And document databases like MongoDB support sharding and multi-document transactions, with limits and performance costs. No option is free: each moves complexity somewhere, either into your code, or into latency, or into how you model data.

### A sharded database during a network partition { #s40 data-t=2299 }

How does CAP play out in a sharded database? It depends on the replication design. When each shard’s replicas use consensus, the side of a partition holding a majority of a shard’s replicas continues serving that shard, while the minority side refuses writes. Different shards may end up available on different sides. Availability is decided shard by shard.

<div class="slide sides"><div><b>Consensus-replicated shards (CP)</b><small>e.g. distributed SQL</small><ul><li>Side with a majority of a shard’s replicas keeps serving it</li><li>Minority side refuses writes for that shard</li><li>Some shards available, some not — per shard</li></ul></div><div><b>Leaderless quorum store (AP-leaning)</b><small>e.g. Cassandra with ONE</small><ul><li>Any reachable replica accepts writes</li><li>Copies diverge, repaired later</li><li>Stays available; reads may be stale</li></ul></div></div>

In a leaderless quorum store configured with low consistency levels, any reachable replica accepts writes, so both sides stay available, and copies are repaired after the partition heals. Reads may be stale in the meantime. When you choose a distributed database, ask exactly this question: during a partition, which operations keep working, on which side?

### Managed options in the cloud { #s41 data-t=2354 }

Most teams today do not build all of this by hand. Every major cloud offers managed relational databases with replicas, automatic failover, and backups: Amazon’s RDS and Aurora, Azure’s managed PostgreSQL and MySQL, and Google’s Cloud SQL and AlloyDB. For globally distributed SQL, there are services such as Google’s Spanner, and comparable offerings from Amazon and Microsoft.

<div class="slide wide"><table><thead><tr><th scope="col">Need</th><th scope="col">AWS</th><th scope="col">Azure</th><th scope="col">Google Cloud</th></tr></thead><tbody><tr><td>Managed PostgreSQL/MySQL with replicas</td><td>RDS, Aurora</td><td>Azure Database for PostgreSQL/MySQL</td><td>Cloud SQL, AlloyDB</td></tr><tr><td>Globally distributed SQL</td><td>Aurora DSQL</td><td>Azure Cosmos DB for PostgreSQL</td><td>Spanner</td></tr><tr><td>Key-value / wide-column at huge scale</td><td>DynamoDB, Keyspaces</td><td>Cosmos DB</td><td>Bigtable, Firestore</td></tr></tbody></table></div>

For key-value and wide-column data at enormous scale: DynamoDB, Cosmos DB, and Bigtable. Product names and features change frequently, so always check current documentation. Managed services cost more per unit, but they remove a great deal of difficult operational work, which is often the best trade a small team can make.

### The hidden cost: operations { #s42 data-t=2414 }

One last consideration before the demo: operations. With one database, a schema change is one migration, and a backup is one job. With 64 shards, each with three copies, a schema change touches 192 databases, and must be coordinated and resumable if it fails halfway. Backups must be consistent across shards. Monitoring means finding one sick node among nearly 200.

<div class="slide"><table><thead><tr><th scope="col">Task</th><th scope="col">One database</th><th scope="col">64 shards × 3 replicas</th></tr></thead><tbody><tr><td>Schema change</td><td>One migration</td><td>192 databases, coordinated, resumable</td></tr><tr><td>Backup + restore test</td><td>One job</td><td>Consistent backups across shards</td></tr><tr><td>Monitoring</td><td>One dashboard</td><td>Find the 1 sick node among 192</td></tr><tr><td>Version upgrade</td><td>One maintenance window</td><td>Rolling, shard by shard, over days</td></tr><tr><td>Debugging a query</td><td>EXPLAIN</td><td>Which shard? Which replica? How stale?</td></tr></tbody></table></div>

Upgrades roll out over days. And debugging a slow query starts with: which shard, which replica, and how stale was it? This operational cost is real and permanent. It is the strongest argument for climbing the ladder slowly, and for managed services that do much of this work for you.

### Testing a sharded system { #s43 data-t=2467 }

A classic mistake is developing against a single database, then deploying to many shards. Bugs that only appear when data spans shards stay hidden until production. So run at least two to four shards in development and tests, and write tests for cross-shard flows: transfers, sagas, and global index lookups.

<div class="slide"><p class="intro">Bugs hide where shards meet:</p><ol><li>Run at least 2-4 shards in development and tests — never just 1</li><li>Tests for cross-shard flows: transfers, sagas, global indexes</li><li>Inject replica lag in tests to catch read-your-writes bugs</li><li>Rehearse moving a logical shard in a staging environment</li></ol></div>

Inject artificial replica lag in tests, to catch code that assumes it can immediately read its own writes from a replica. And rehearse operational procedures, like moving a logical shard, in a staging environment before ever doing them in production.

### Secondary indexes on sharded data { #s44 data-t=2510 }

One more design decision. Users are sharded by user ID, but login needs to find a user by email. A local index on each shard indexes only that shard’s rows. Writes stay fast, on one shard, but a lookup by email must ask every shard: scatter-gather. A global index is a separate table mapping email to user ID, itself sharded by email.

<div class="slide sides"><div><b>Local (per-shard) index</b><small>Each shard indexes its own rows</small><ul><li>Writes stay on one shard: fast</li><li>Query by email → ask EVERY shard</li><li>Good when index queries are rare</li></ul></div><div><b>Global index</b><small>An index sharded by the indexed value</small><ul><li>email → user_id, sharded by email</li><li>Query by email → ONE index shard, then ONE data shard</li><li>Writes touch two shards → often updated asynchronously</li></ul></div></div>

A lookup goes to exactly one index shard, then one data shard. But now each new user writes to two different shards, which is a distributed write. Many databases update global indexes asynchronously, so the index is eventually consistent: for a brief moment after signing up, a lookup by email might not find the new user. Knowing this saves you from a very confusing bug report.

### Reading across shards: consistent snapshots { #s45 data-t=2568 }

Even reads can be tricky across shards. A report sums account balances. It reads Ada’s balance on shard three: 100. 10 milliseconds later, a transfer of 30 dollars from Ada to Bruno commits on both shards. Then the report reads Bruno’s balance on shard nine, which now includes the 30 dollars.

<figure markdown="span">![Picture: Reading across shards: consistent snapshots. It shows: 10:00:00.000 read Ada’s balance › 100; 10:00:00.010 transfer $30 Ada › Bruno commits on both; 10:00:00.020 read Bruno’s balance › 80; total = 180 — but real total is 150 + … money appeared!; fix: read all shards ‘as of’ one snapshot timestamp](../../assets/fig/11-45.webp){ width=1280 height=389 loading=lazy }</figure>

The report counted the same 30 dollars twice: once in Ada’s old balance, once in Bruno’s new one. The fix is a consistent snapshot: read every shard as of the same moment. Distributed databases provide this with snapshot timestamps, often relying on carefully synchronized clocks or logical timestamps, as discussed in [Chapter 10](../ch10/index.md).

Without such support, reports should run against a copy that was frozen at one point in time, such as a warehouse load.

### Keeping derived data in sync with change data capture { #s46 data-t=2628 }

How do global indexes, search engines, and warehouses stay in sync with the shards, without the application writing to all of them, which would create the dual-write problem from [Chapter 9](../ch09/index.md)? A common answer is change data capture: a process reads each shard’s replication log, which records every committed row change.

<figure markdown="span">![Picture: Keeping derived data in sync with change data capture. It shows: Email index; WAL / binlog; row changes; CDC reader; Search index; User shards; Change stream; source of truth; reads each shard’s log; Na; Warehouse](../../assets/fig/11-46.webp){ width=1280 height=524 loading=lazy }</figure>

It publishes those changes to a stream, and separate consumers update the email index, the search index, and the warehouse. The database stays the single source of truth, and everything else is derived from it, asynchronously and reliably. The derived copies are eventually consistent, typically seconds behind. Tools such as Debezium do exactly this, and [Chapter 23](../ch23/index.md) returns to it.

### Quick check

{{ask 11/6}}
