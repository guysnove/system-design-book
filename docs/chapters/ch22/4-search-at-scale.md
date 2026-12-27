---
title: "Search at scale"
description: "Chapter 22, lesson 4 of System Design: From Zero to Advanced."
chapter: 22
lesson: 4
---

# Search at scale

{{where}}

### Keeping the index in sync with the database { #s22 data-t=1005 }

Search architecture starts with a key principle: the database is the source of truth, and the search index is a derived copy, optimized for searching. How do we keep them in sync? Change data capture reads the database’s change log, so every new, edited, or deleted lesson becomes an event on a stream.

<figure markdown="span">![Keeping the search index up to date. The lessons database is the source of truth. Its log of changes is read and published as events. An indexer takes the events, prepares the text, and updates the search cluster, which is only a copy.](../../assets/fig/22-22.webp){ width=1280 height=548 loading=lazy }</figure>

An indexer consumes the events, analyzes the text, enriches documents with extra fields, like completion counts or the instructor’s name, and upserts them into the search cluster. Because the index is derived, it can always be rebuilt from scratch, by replaying the source, just like the read models of [CQRS](../../glossary.md#cqrs){.term} in [Chapter 15](../ch15/index.md).

Avoid having the application write to both the database and the index directly; when one write fails, they drift apart.

### Scaling search: shards, replicas, scatter-gather { #s23 data-t=1062 }

When the index grows too big, or the query rate too high, for one machine, we partition it, as in [Chapter 11](../ch11/index.md). Each shard holds a slice of the documents, with its own inverted index, and has replicas, as in [Chapter 10](../ch10/index.md), for availability and extra read capacity. A query arrives at a coordinator node, which sends it to every shard.

<figure markdown="span">![A search over three shards. The coordinator sends the query to all three. Each shard has one third of the documents and a replica, and returns its own top 10. The coordinator combines them into the final top 10.](../../assets/fig/22-23.webp){ width=1280 height=603 loading=lazy }</figure>

This is called scatter. Each shard finds its own top ten, and the coordinator merges them into the global top ten. This is gather. The slowest shard decides the query’s latency, the tail latency problem from [Chapter 4](../ch04/index.md), so shards should be balanced, and replicas let the coordinator pick a fast copy. More shards spread data; more replicas spread queries.

### Sizing the search cluster { #s24 data-t=1116 }

Let’s size the cluster for our platform. 20,000 lessons, each with a title, description, and transcript, about 50 kilobytes of text, roughly one gigabyte of source text. The inverted index is typically between half and the same size as the source text, and the vectors take about 61 megabytes: 20,000 lessons times 768 numbers times four bytes. That’s small.

<div class="slide sums"><p class="soft">20,000 lessons × (text + transcript ≈ 50 KB) ≈ 1 GB of source text</p><p>Inverted index ≈ 0.5-1× source; vectors: 20,000 × 768 × 4 bytes ≈ 61 MB</p><p>Small! 1 shard would fit — use 3 shards × 2 replicas for availability and QPS</p><p class="key">Peak 3,000 queries/s; one replica ≈ 500-1,000 q/s → 6 copies is comfortable</p></div>

One shard would fit easily. We still use three shards with two replicas each, mainly for availability and query throughput. At a peak of 3,000 queries per second, and assuming one copy handles roughly 500 to a thousand simple queries per second, six copies are comfortable. A load test confirms the real number.

Many teams over-shard small indexes; shards have overhead, so size them from data, not habit.

### Near-real-time indexing { #s25 data-t=1177 }

How quickly does a new document become searchable? Engines built on Lucene write new documents into an in-memory buffer, which periodically becomes a new, small, immutable piece of the index, called a segment. A refresh, by default about once per second in Elasticsearch, makes new segments searchable.

<div class="slide"><ol><li>New documents go to an in-memory buffer, then become a new immutable ‘segment’</li><li>A ‘refresh’ (e.g. every 1 s) makes new segments searchable</li><li>Background merging combines small segments into bigger ones</li><li>So: a new lesson becomes searchable about 1-2 seconds after indexing</li></ol></div>

In the background, small segments are merged into bigger ones, much like the compaction of LSM trees we met with databases. The result is near-real-time search: a new lesson becomes searchable about one or two seconds after it is indexed, plus whatever delay the change data pipeline adds. Fast enough for nearly everything.

### Changing the index safely: reindex behind an alias { #s26 data-t=1225 }

Changing text analysis, like adding stemming, requires rebuilding the index, because existing terms were stored the old way. The safe technique is an alias: the API always queries the name lessons, which points to the real index, lessons version 1. In the background, we build lessons version 2 with the new analyzer, replaying the source data, and catching up with recent changes.

<figure markdown="span">![Changing an index without stopping. The search API always asks for the name lessons. This name is an alias. Before, it points to lessons_v1. A new index, lessons_v2, is built in the background. Then the alias is switched to it in one step.](../../assets/fig/22-26.webp){ width=1280 height=630 loading=lazy }</figure>

We test it, then switch the alias atomically. Queries move instantly, with no downtime, and if quality drops, we switch back. It’s the blue green deployment of [Chapter 17](../ch17/index.md), applied to an index.

### Search engine options { #s27 data-t=1270 }

Which engine should you use? Elasticsearch and OpenSearch, both built on Lucene, are distributed and support keyword and [vector search](../../glossary.md#vector-search){.term}: the most common choice for product search. Solr is the mature Lucene-based alternative, common in enterprises and libraries.

<div class="slide"><table><thead><tr><th scope="col">Option</th><th scope="col">Notes</th><th scope="col">Good for</th></tr></thead><tbody><tr><td>Elasticsearch / OpenSearch</td><td>Lucene-based, distributed, keyword + vector</td><td>Most product search</td></tr><tr><td>Apache Solr</td><td>Lucene-based, mature</td><td>Enterprise, libraries</td></tr><tr><td>PostgreSQL full-text + pgvector</td><td>Inside your database; simpler operations</td><td>Small-medium catalogues</td></tr><tr><td>Managed (Algolia, cloud search)</td><td>Hosted, fast to start, per-request pricing</td><td>Small teams, instant search</td></tr></tbody></table></div>

For small and medium catalogues, PostgreSQL’s built-in full text search, plus the pgvector extension, may be enough, with much simpler operations, since there’s no second system to sync. And hosted services, like Algolia or cloud providers’ search, get small teams started quickly. With 20,000 lessons, our platform could honestly start with PostgreSQL.

### Quick check

{{ask 22/4}}
