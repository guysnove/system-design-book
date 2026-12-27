---
title: "Quiz and practice"
description: "Chapter 23 of System Design: From Zero to Advanced: what to remember, a quiz and a task."
chapter: 23
lesson: quiz
---

# Quiz and practice

{{where}}

## What to remember

1. Separate transaction processing from analytics. Copy data, with change data capture and events, into columnar warehouses or lakehouses, organized in layers.
2. Use batch processing for big, correct, re-runnable work, and streaming for fresh results, using event time, windows, watermarks, and checkpoints.
3. Trust comes from idempotent partitioned steps, raw data kept for backfills, quality checks, data contracts, lineage, and privacy by design.

!!! warning "People often say"

    **“Real-time streaming is always better than batch.”**

    Streaming is essential when decisions need seconds, like abuse detection. But for daily reports, batch is simpler, cheaper, and much easier to correct and re-run. Choose freshness per need, not by fashion.

## Think it through

Try to answer in your own words before you open each answer.

??? question "Why does counting messages by country run much faster in a column store than in a row store?"

    Because it reads only the country column, a tiny fraction of the data, which also compresses very well, and can be scanned in parallel.

??? question "A pipeline step appends yesterday’s totals, and it was accidentally run twice. What went wrong, and how should it be designed?"

    The step was not idempotent, so the numbers doubled. It should overwrite that day’s partition, or merge on a unique key, so re-running gives the same result.

??? question "Messages sent at 23:59 arrive at 00:03, just after midnight, after a phone reconnects. Which time should daily counts use, and how do you handle lateness?"

    Event time. Use windows with a watermark and allowed lateness, and send very late events to a correction path, such as a late data table used by the next batch run.

## Check yourself

{{quiz}}

## Practice

Design analytics for a city bike-sharing service. With events for unlocking, locking, GPS pings, and payments, decide what goes into bronze, silver, and gold. Which metrics need streaming, like bikes available per station, and which can be batch? Write two data quality rules, and one idempotent gold step. And decide how you will protect riders’ location privacy.
