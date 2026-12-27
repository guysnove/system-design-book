---
title: "Moving data, and reliable pipelines"
description: "Chapter 23, lesson 5 of System Design: From Zero to Advanced."
chapter: 23
lesson: 5
---

# Moving data, and reliable pipelines

{{where}}

## Moving data

### Change data capture (CDC) { #s36 data-t=1807 }

How do database changes reach the data platform without slowing the database, or changing application code? Change data capture. Every database keeps a log of changes for its own recovery and replication, the write-ahead log from [Chapter 6](../ch06/index.md). ACDC tool, such as Debezium, reads that log, just like a replica would.

<figure markdown="span">![How a change in a database reaches the lakehouse. The chat app changes the country of user 981. Postgres writes the change to its log. Debezium reads the log and sends an event to Kafka: country from Brazil to Portugal. The lakehouse applies the change to its table.](../../assets/fig/23-36.webp){ width=1280 height=389 loading=lazy }</figure>

Each change becomes an event: user nine eighty-one’s country changed from Brazil to Portugal. Events flow through Kafka, and are merged into the lakehouse table within seconds. Unlike nightly snapshots, CDC captures every change, including deletes, with almost no load on the database. We’ve relied on it in several chapters; this is how it works.

### Lambda vs Kappa architecture { #s37 data-t=1861 }

How should batch and streaming combine? The Lambda architecture runs both: a batch layer that is correct but hours behind, and a speed layer that is fast but approximate, merged at query time. It works, but the same logic is written and maintained twice, and the two versions drift apart. The Kappa architecture treats everything as a stream.

<div class="slide sides"><div><b>Lambda</b><small>Batch layer + speed layer, merged at query time</small><ul><li>Batch: correct but slow; stream: fast but approximate</li><li>Same logic written twice</li><li>Common in the 2010s</li></ul></div><div><b>Kappa</b><small>Everything is a stream; reprocess by replaying</small><ul><li>One codebase, one engine</li><li>Needs a replayable log (Kafka, lakehouse)</li><li>Popular as stream engines matured</li></ul></div></div>

To recompute history, you replay the log through the same streaming code. One codebase, one engine, but it needs a replayable log, like Kafka with long retention, or a lakehouse table. Many modern platforms use a pragmatic mix: streaming for fresh metrics, and batch backfills over the same bronze data.

### Replay needs retention { #s38 data-t=1911 }

Both architectures depend on being able to replay the past. Kafka typically keeps about seven days of events hot, enough to catch up after an outage. For years of history, events live cheaply in bronze, or in Kafka’s tiered storage on object storage.

<div class="slide"><p class="intro">Reprocessing is only possible if the past is still there:</p><ol><li>Kafka: keep 7 days hot (catch up after outages)</li><li>Tiered storage / lakehouse bronze: keep years cheaply</li><li>New consumer? Start from the beginning of bronze, then switch to the live stream</li><li>Decide retention per dataset: cost, value, and privacy law</li></ol></div>

A brand new consumer, like a new fraud model, can start from the beginning of bronze, and then switch to the live stream. And retention must be decided per dataset, balancing storage cost, value, and privacy law, which may require deleting data after a set time.

## Reliable pipelines

### Idempotent pipelines: safe to re-run { #s39 data-t=1953 }

Pipelines fail and get re-run: a task times out, a machine dies, or a bug is fixed. So every step should be idempotent, the same idea as in [Chapter 13](../ch13/index.md): running it twice gives the same result as once. This version appends yesterday’s counts to a table. If the job is re-run, every number for that day is doubled, silently.

```{ .sql }
-- ✗ Appends: re-running doubles the numbers
INSERT INTO daily_messages SELECT day, country, count(*) FROM silver.messages
WHERE day = '2026-11-02' GROUP BY 1, 2;

-- ✓ Overwrite exactly one partition: re-run = same result
INSERT OVERWRITE daily_messages PARTITION (day = '2026-11-02')
SELECT country, count(*) FROM silver.messages WHERE day = '2026-11-02' GROUP BY 1;

-- (or MERGE on a unique key)
```

The fixed version overwrites exactly one partition, the day of November second, with freshly computed counts. Running it once, twice, or ten times gives the same table. Merging on a unique key works too. Partitioning tables by date makes this natural, and it also makes backfills easy, as we’ll see.

### Backfills: fixing history { #s40 data-t=2003 }

A backfill re-computes historical data. Suppose we discover that test accounts have been counted as real users since August first. We fix the filter in the step from silver to gold, with a code review and a test. Then we backfill: re-run the DAG for every day from August first to November second, 94 daily partitions.

<div class="slide sums"><p class="soft">Bug: test accounts were counted as real users since 1 August</p><p>Fix the filter in the silver → gold step (code review, tests)</p><p>Backfill: re-run the DAG for 1 Aug … 2 Nov = 94 daily partitions</p><p>Each partition overwritten independently; 10 in parallel → ~2 hours</p><p class="key">Raw bronze data made it possible; idempotency made it safe</p></div>

Because each partition is overwritten independently, we can run ten in parallel, finishing in about two hours. Two earlier decisions made this possible: keeping raw bronze data made it possible to recompute; idempotent, partitioned steps made it safe. Without them, the wrong numbers would stay forever.

### Testing data pipelines { #s41 data-t=2053 }

Pipelines deserve tests, like application code. Unit-test transformation logic on tiny, hand-made datasets that include the nasty cases: nulls, duplicates, and time zones around midnight. Run the whole DAG on a small sample in [continuous integration](../../glossary.md#ci){.term}, before merging, as in [Chapter 17](../ch17/index.md).

<div class="slide"><ol><li>Unit-test transformation logic on tiny, hand-made datasets (edge cases: nulls, duplicates, time zones)</li><li>Run the DAG on a sample in CI before merging</li><li>Compare new vs old output on real data before switching (‘data diff’)</li><li>Separate dev / staging datasets — never test against production tables</li></ol></div>

Before switching to a changed model, compare its output with the old one on real data, a data diff, and explain every difference. And use separate development and staging datasets, so tests never write to production tables.

### Laying out files in a lake { #s42 data-t=2097 }

How data is laid out as files matters enormously. A typical path: the silver messages table, partitioned by day and country, stored as Parquet files. Partition by what queries usually filter on, typically date, so a query for last week skips all other folders entirely.

<div class="slide"><p class="intro">s3://lake/silver/messages/day=2026-11-02/country=BR/part-0001.parquet</p><ol><li>Partition by what queries filter on (usually date) → skip whole folders</li><li>Columnar files (Parquet) with statistics → skip row groups</li><li>Avoid millions of tiny files: compact into ~128 MB-1 GB files</li><li>Table formats (Iceberg, Delta) track files, schema, and snapshots</li></ol></div>

Columnar Parquet files also store minimum and maximum values per block, letting engines skip blocks that can’t match. Avoid millions of tiny files, which are slow to list and open. Streaming writers especially produce small files, so compaction jobs combine them into files of a few hundred megabytes.

And table formats, like Iceberg and Delta, keep track of which files belong to each table version, enabling schema changes, and even time travel to yesterday’s version of a table.

### Quick check

{{ask 23/5}}
