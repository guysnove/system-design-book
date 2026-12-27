---
title: "Replication"
description: "Chapter 10, lesson 3 of System Design: From Zero to Advanced."
chapter: 10
lesson: 3
---

# Replication

{{where}}

### Replication: keeping copies { #s18 data-t=960 }

The most important technique in distributed data is replication: keeping copies of the same data on several machines. Why? Three reasons. Availability: if one copy’s machine dies, others can serve the data. Read capacity: reads can be spread across copies. And latency: a copy can live near users in another region. But copies create the central question of this chapter.

<figure markdown="span">![An application writes to copy 1 of a database. The change is copied to copy 2, and from there to copy 3. More copies give better availability, more reading capacity and shorter distances to users.](../../assets/fig/10-18.webp){ width=1280 height=531 loading=lazy }</figure>

When data changes, how and when do the other copies learn about it? And while they are catching up, what should a user who reads from a lagging copy see? If data never changed, replication would be easy. All the difficulty comes from changes.

### Three ways to replicate { #s19 data-t=1006 }

There are three main styles of replication. In single leader replication, one copy, the leader, accepts all writes, and the others, called followers, copy its changes in order. This is how PostgreSQL, MySQL, and MongoDB usually work. It is simple and avoids conflicts, but every write goes through one machine.

<div class="slide wide"><table><thead><tr><th scope="col">Style</th><th scope="col">Who accepts writes?</th><th scope="col">Examples</th><th scope="col">Main trade-off</th></tr></thead><tbody><tr><td>Single leader</td><td>One leader; followers copy it</td><td>PostgreSQL, MySQL, MongoDB</td><td>Simple; leader is a bottleneck</td></tr><tr><td>Multi-leader</td><td>Several leaders (e.g. one per region)</td><td>Multi-region setups, offline apps</td><td>Conflicting writes must be merged</td></tr><tr><td>Leaderless</td><td>Any replica; quorums decide</td><td>Cassandra, DynamoDB-style</td><td>Tunable; reads may be stale</td></tr></tbody></table></div>

In multi-leader replication, several copies accept writes, for example one leader per region, and they exchange changes. Writes are fast everywhere, but if two leaders change the same data at the same time, the conflict must be resolved somehow.

In leaderless replication, used by Cassandra, as we saw in [Chapter 6](../ch06/index.md), any replica accepts writes, and clients read and write to several replicas at once, using [quorums](../../glossary.md#quorum){.term} to decide. It tolerates failures gracefully, but reads may be stale unless quorums are configured carefully. We will look at each more closely, starting with the most common.

### Multi-leader conflicts: who wins? { #s20 data-t=1074 }

In multi-leader and leaderless systems, two copies can change the same data at the same time. Ada edits a note title on her phone in Lagos while her laptop, connected to Europe, edits it too. Who wins? The simplest rule is last write wins, keeping the write with the latest timestamp.

<div class="slide"><table><thead><tr><th scope="col">Strategy</th><th scope="col">How</th><th scope="col">Risk</th></tr></thead><tbody><tr><td>Last write wins (LWW)</td><td>Keep the write with the latest timestamp</td><td>Silently loses data; clocks disagree</td></tr><tr><td>Merge the values</td><td>Shopping carts: union of items</td><td>May resurrect deleted items</td></tr><tr><td>CRDTs</td><td>Data types designed to merge automatically (counters, sets, text)</td><td>Limited types; more complex</td></tr><tr><td>Ask the user / app logic</td><td>Keep both versions; resolve later</td><td>Extra UX and code</td></tr></tbody></table></div>

It is easy, and it silently throws away the other write, and as we saw, timestamps from different clocks are unreliable. Merging is better when the data allows it: two versions of a shopping cart can be combined into one with all items, at the risk of bringing back an item someone deleted.

Conflict-free replicated data types, or CRDTs, are special data structures, like counters, sets, and even collaborative text, mathematically designed so concurrent changes always merge to the same result. Collaborative editors use ideas like these. And sometimes the right answer is to keep both versions and ask the user.

Avoiding conflicts in the first place, as this chapter’s worked example does, is often the simplest strategy of all.

### How followers copy the leader { #s21 data-t=1150 }

How does a follower actually copy the leader? The naive way, statement-based replication, sends the SQL statements themselves. But a statement using the current time or a random number produces different results on each copy, so it is rarely used now.

<div class="slide"><table><thead><tr><th scope="col">Method</th><th scope="col">What is sent</th><th scope="col">Notes</th></tr></thead><tbody><tr><td>Statement-based</td><td>The SQL itself: UPDATE … SET …</td><td>Breaks with now(), random(), etc.</td></tr><tr><td>Physical log shipping</td><td>Write-ahead log bytes</td><td>Exact copy; same database version needed</td></tr><tr><td>Logical (row-based) log</td><td>‘Row 42: balance 100 → 70’</td><td>Version-independent; powers change data capture</td></tr></tbody></table></div>

Physical log shipping sends the bytes of the write-ahead log from [Chapter 6](../ch06/index.md), producing an exact copy, but leader and followers must run the same database version. Logical, or row-based, replication sends a description of each changed row: “row 42, balance changed from 100 to 70”. It works across versions, and even into other systems.

That logical change stream is exactly what change data capture tools read, to feed caches, search indexes, and data warehouses, as we will see in [Chapter 23](../ch23/index.md).

### Single-leader replication: synchronous vs asynchronous { #s22 data-t=1209 }

Inside single leader replication, there is a key choice. The client sends an update to the leader. The leader writes it to its log, the same write-ahead log from [Chapter 6](../ch06/index.md), and sends the change to its followers. With synchronous replication, the leader waits until a follower confirms before telling the client “OK”.

<figure markdown="span">![One write with a leader and two followers. The client sets the balance to 70. The leader writes it to its log, sends it to follower 1, waits for the confirmation, and tells the client OK: two copies have it. Follower 2 gets it 300 ms later, and shows the old value until then.](../../assets/fig/10-22.webp){ width=1280 height=505 loading=lazy }</figure>

The data is now safe on two machines: if the leader dies a second later, nothing is lost. But every write waits for a network round trip, and if that follower is down, writes stall. With asynchronous replication, the leader replies immediately, and followers catch up later, here 300 milliseconds later. Writes are fast and never blocked by a slow follower.

But for those 300 milliseconds, follower two still shows the old balance, and if the leader dies before followers catch up, the newest writes are lost. Many systems choose a middle ground: one synchronous follower for safety, and the rest asynchronous for speed.

### Leader failover, step by step { #s23 data-t=1278 }

When a single leader dies, the system must fail over. Detect the failure, usually by missed heartbeats over some seconds. Choose a new leader, ideally the follower with the most up-to-date data, so the fewest writes are lost. Promote it, and redirect clients’ writes to it. Then comes the dangerous part. The old leader was perhaps only frozen, not dead.

<figure markdown="span">![Failover. The old leader sends no heartbeat for 10 seconds, so it is presumed dead. The follower with the latest data is promoted, and clients send their writes to it. When the old leader returns and still thinks it is the leader, its writes are rejected, and it becomes a follower.](../../assets/fig/10-23.webp){ width=1280 height=444 loading=lazy }</figure>

It wakes up, still believing it is the leader, and starts accepting writes. Two leaders: split brain. So the old leader must be fenced: prevented from writing, for example because storage or other nodes reject anything from an outdated leadership term. Failover sounds simple, but getting it right is famously tricky, which is why teams prefer well-tested tools over home-made scripts.

### Fencing tokens: rejecting the past { #s24 data-t=1331 }

A common fencing technique uses numbers. Every time a new leader is elected, the term number increases. Node A led in term seven, froze, and node B was elected in term eight. Every write carries the writer’s term, and the storage, or the other replicas, remember the highest term they have seen. B’s writes, stamped eight, are accepted.

```{ .text title="Each leadership term gets a higher number" }
term 7: Node A is leader
A freezes · term 8: Node B elected leader
```

```{ .text title="Storage remembers the highest term seen" }
write from B (term 8) → accepted, highest = 8
write from A (term 7) → REJECTED: stale term
```

When A wakes up and tries to write with term seven, it is rejected as stale. These numbers are called fencing tokens, or epochs. Raft, which we study in [Chapter 14](../ch14/index.md), uses exactly this idea.

### Replication lag: reading your own writes { #s25 data-t=1371 }

Asynchronous replication causes a very visible problem. Ada changes her profile name. The write goes to the leader, which says “OK”. She reloads her profile, and to spread the load, reads go to followers. This follower has not caught up yet, so it shows her old name. To Ada, her change disappeared.

<figure markdown="span">![Ada changes her name to Ada L. on the leader and gets OK. Then she reloads her profile, and the read goes to a follower that is behind, so she sees the old name. She thinks her change disappeared. The fix: let users read their own writes, for example from the leader.](../../assets/fig/10-25.webp){ width=1280 height=453 loading=lazy }</figure>

The guarantee Ada expects has a name: “read your own writes”. Systems provide it with simple techniques: for a short time after a user writes, send that user’s reads to the leader, or remember the position of their last write and wait for a follower that has caught up. Users tolerate seeing other people’s updates a second late. They do not tolerate their own changes vanishing.

### Quick check

{{ask 10/3}}
