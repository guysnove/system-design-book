---
title: "Three shorter examples"
description: "Chapter 29, lesson 7 of System Design: From Zero to Advanced."
chapter: 29
lesson: 7
---

# Three shorter examples

{{where}}

## Worked example: key-value store

### Key-value store: requirements and core API { #s49 data-t=2218 }

Worked example three, at interview speed: design a distributed key-value store. This question tests fundamentals from Chapters 10 and 11, rather than product features. Requirements. A simple API: `put`, `get`, and `delete`. Petabytes of data, millions of operations per second, and values up to a megabyte. Ask the key question early: availability or consistency? Here the interviewer says: highly available, with tunable consistency.

<div class="slide"><table><thead><tr><th scope="col">Item</th><th scope="col">Choice</th></tr></thead><tbody><tr><td>API</td><td>put(key, value), get(key), delete(key)</td></tr><tr><td>Scale</td><td>Petabytes; millions of ops/s; values ≤ 1 MB</td></tr><tr><td>Availability vs consistency</td><td>Asked: highly available; tunable consistency</td></tr><tr><td>Latency</td><td>p99 &lt; 10 ms within a region</td></tr><tr><td>Failures</td><td>Nodes fail daily; survive a zone loss</td></tr></tbody></table></div>

Latency under 10 milliseconds at p99 within a region. And nodes fail daily, so the store must survive losing a zone. That answer to the CAP question shapes everything that follows.

### Key-value store: the design in six decisions { #s50 data-t=2257 }

The design, in six decisions. Partitioning: consistent hashing with virtual nodes, from [Chapter 11](../ch11/index.md), so adding a node moves only a small share of keys. Replication: three replicas, placed in different zones. Consistency: quorums, from [Chapter 10](../ch10/index.md). With three replicas, writing to two and reading from two means every read overlaps the latest write; clients can lower these numbers for speed.

<div class="slide"><table><thead><tr><th scope="col">Decision</th><th scope="col">Choice</th><th scope="col">Chapter</th></tr></thead><tbody><tr><td>Partitioning</td><td>Consistent hashing with virtual nodes</td><td>11</td></tr><tr><td>Replication</td><td>N = 3 replicas across zones</td><td>10, 16</td></tr><tr><td>Consistency</td><td>Quorums: W + R &gt; N for strong reads (e.g. W=2, R=2)</td><td>10</td></tr><tr><td>Conflicts</td><td>Version vectors or last-write-wins per use case</td><td>10, 14</td></tr><tr><td>Storage engine</td><td>LSM tree: write-ahead log + memtable + SSTables</td><td>6</td></tr><tr><td>Membership</td><td>Gossip + failure detection; hinted handoff, anti-entropy (Merkle trees)</td><td>10</td></tr></tbody></table></div>

Conflicts: version vectors, which detect concurrent writes, or last write wins where losing a rare concurrent update is acceptable. The storage engine on each node: an LSM tree, a write-ahead log, an in-memory table, and sorted files on disk, ideal for heavy writes.

Membership: gossip between nodes with failure detection, hinted handoff when a replica is temporarily down, and background anti-entropy repair using Merkle trees to find differences efficiently. This is, essentially, the Dynamo paper from [Chapter 25](../ch25/index.md).

### Key-value store: quorum trade-offs, numerically { #s51 data-t=2330 }

Let’s show the quorum trade-off numerically, with three replicas. Write to all three and read from one: reads are fast, but if any replica is down, writes fail. Write to one and read from one: fastest and most available, but reads may be stale.

<div class="slide sums"><p class="soft">N = 3 replicas</p><p>W=3, R=1: reads fast; any replica down → writes fail</p><p>W=1, R=1: fastest, most available; reads may be stale</p><p class="key">W=2, R=2: W+R=4 &gt; 3 → read sees latest write; survives 1 replica down</p><p class="soft">Latency = the slowest of the replicas you wait for → p99 tail matters (Ch 4)</p></div>

Write two and read two: two plus two is four, more than three, so every read overlaps the latest write, and the system tolerates one replica being down. And remember latency: each request waits for the slowest replica in its quorum, so tail latency, from [Chapter 4](../ch04/index.md), matters. Explaining this with numbers is a top-tier answer.

## Worked example: video platform

### Video platform: the two paths { #s53 data-t=2389 }

Worked example four, rapid: design a video platform like YouTube. Here’s how to cover it in about eight minutes, by leaning on [Chapter 21](../ch21/index.md). Two paths. The write path: the creator uploads with resumable multipart uploads; an event enqueues jobs; transcoders split the video into chunks, encode the ladder in parallel, and package HLS segments into the media origin.

<figure markdown="span">![A video platform in two paths. Upload: the creator sends a file to raw storage, jobs go into a queue, transcoders make the versions, and these go to the media origin. Watching: the viewer first asks the watch API for information and a signed address, and then gets the segments from the CDN. On a miss, the CDN gets them from the media origin.](../../assets/fig/29-53.webp){ width=1280 height=569 loading=lazy }</figure>

The read path: the viewer asks the watch API for metadata, recommendations, and a signed playback URL, then streams segments from the CDN, adapting bitrate, with misses going back to the origin. Key numbers to mention: upload hours per minute, which size the transcode fleet, and views times bitrate, which size the CDN bill.

Then deep dives: the long tail versus popular videos, view counting without hot rows, and copyright matching, all from [Chapter 25](../ch25/index.md). Eight minutes, because the building blocks are already familiar.

## Worked example: autocomplete

### Autocomplete: requirements to design in five lines { #s55 data-t=2468 }

Worked example five, rapid: search autocomplete, suggestions while the user types, within 50 milliseconds. A classic short question, built on [Chapter 22](../ch22/index.md). In five lines. Requirements: the top ten completions for a prefix, within 50 milliseconds, updated hourly, with safe content. Estimate: 10 million searches a day, about six keystrokes each, debounced, roughly 700 requests per second, perhaps 3,000 at peak.

<div class="slide"><table><thead><tr><th scope="col">Step</th><th scope="col">Answer</th></tr></thead><tbody><tr><td>Requirements</td><td>Top 10 completions for a prefix; p99 &lt; 50 ms; updated hourly; safe content</td></tr><tr><td>Estimate</td><td>10 M searches/day × ~6 keystrokes ≈ 700 req/s avg, ~3,000 peak</td></tr><tr><td>Data</td><td>Prefix → top 10 (from 30 days of successful queries)</td></tr><tr><td>Serve</td><td>In-memory table/trie on every suggest server; CDN-cache short prefixes</td></tr><tr><td>Build</td><td>Hourly batch job → new table → atomic swap; blocklist filter</td></tr></tbody></table></div>

Data: for each prefix, the top ten completions, built from 30 days of successful queries. Serve: an in-memory table or trie on every suggest server, and even cache very short prefixes at the CDN edge, because everyone types the same first letters. Build: an hourly batch job creates a new table, filters it with a blocklist, and swaps it in atomically. Deep dives: personalization, typos, and trending queries.

### Autocomplete: deep dive: trending queries { #s56 data-t=2524 }

A good deep dive: trending queries. Hourly batches are simple, cheap, and stable, but a breaking news query appears up to an hour late. For a course platform, that’s fine.

<div class="slide sides"><div><b>Hourly batch only</b><ul><li>Simple, cheap, stable</li><li>A breaking news query appears up to an hour late</li><li>Fine for a course platform</li></ul></div><div><b>Batch + streaming boost</b><ul><li>Stream counts queries per 5-minute window (Ch 23)</li><li>Spiking prefixes merged into the hourly table</li><li>Needed for news, sports, shopping events</li></ul></div></div>

For news, sports, or shopping events, add a streaming layer: count queries in five-minute windows, from [Chapter 23](../ch23/index.md), and merge sharply rising prefixes into the hourly table, with safety filtering, since trending terms are also where offensive suggestions sneak in. Matching the design to the product, again.

### Quick check

{{ask 29/7}}
