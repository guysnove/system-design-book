---
title: "Batch processing"
description: "Chapter 23, lesson 3 of System Design: From Zero to Advanced."
chapter: 23
lesson: 3
---

# Batch processing

{{where}}

### Batch vs stream processing { #s20 data-t=987 }

Now processing. Batch processing works on a bounded chunk of data: all of yesterday’s events. It runs on a schedule, hourly or nightly. It is simple, efficient, and easy to re-run if something went wrong. But its results are hours old. Stream processing works on an unbounded flow of events, continuously, as they arrive.

<div class="slide sides"><div><b>Batch</b><small>Process a bounded chunk: ‘all of yesterday’</small><ul><li>Runs on a schedule (hourly, nightly)</li><li>Simple, efficient, easy to re-run</li><li>Results are hours old</li></ul></div><div><b>Stream</b><small>Process an unbounded flow, event by event</small><ul><li>Runs continuously</li><li>Results in seconds</li><li>Harder: late events, state, failures</li></ul></div></div>

Results are ready in seconds, which matters for fraud detection, abuse detection, live dashboards, and alerts. But it is harder: events arrive late or out of order, the processor must keep state, and failures must not double-count. Let’s look at each.

### MapReduce: the idea behind big batch processing { #s21 data-t=1033 }

Big batch processing grew from an idea Google published in 2004, called MapReduce. Split the input into chunks, and give each chunk to a worker. In the map step, each worker turns each record into key value pairs: for a message log line, the key is the day and country, and the value is one.

<figure markdown="span">![MapReduce. An input of 1 million log lines is split into 4 parts. Four map workers turn each line into a day, a country and the number 1. Shuffle groups the same keys together. Reduce adds the numbers for each key.](../../assets/fig/23-21.webp){ width=1280 height=159 loading=lazy }</figure>

In the shuffle step, all pairs with the same key are brought together, on the same machine. In the reduce step, each key’s values are combined, here summed. The beauty is that map and reduce are simple functions, while the framework handles distribution, retries, and machine failures, so the same code runs on four workers or 4,000. Hadoop made this popular; today Apache Spark is the usual tool.

### MapReduce in miniature (runnable) { #s22 data-t=1087 }

Here is MapReduce in miniature, as a runnable Python program over 1 million generated log lines. The map phase runs on four worker processes in parallel. Each counts its own chunk by day and country. Counting locally before the shuffle, called a combiner, means far less data has to move between machines.

```{ .python }
def map_phase(lines):                     # runs on each of 4 worker processes
    out = Counter()
    for line in lines:
        e = json.loads(line); out[(e["day"], e["country"])] += 1   # pre-combined
    return out
with Pool(4) as p: partials = p.map(map_phase, chunks)            # map
# shuffle: group partial counts by key · reduce: sum them

# Output (1,000,000 log lines):
# ('2026-11-01', 'BR') 100,530   partials: [25124, 25389, 24932, 25085]
# ('2026-11-01', 'IN') 175,532   partials: [43976, 43883, 43756, 43917]
# total: 1,000,000
```

The real output: on November 1, Brazil had 100,530 messages, assembled from four partial counts, one per worker. India, 175,532. The total is exactly 1 million, nothing lost or double-counted. Spark would express this in one line (group by day and country, then count), and run it across a cluster.

### Data skew: the straggler problem { #s23 data-t=1141 }

Distributed processing has a classic trap: data skew. Suppose we group messages by chat ID across a hundred reducers. Most chats have a few thousand messages per day. But one giant public channel has 400 million messages, and all of them go to the same reducer, because they share a key. It’s the hot partition problem from [Chapter 11](../ch11/index.md) again.

<div class="slide sums"><p class="soft">Group messages by chat_id across 100 reducers</p><p>Most chats: a few thousand messages per day</p><p>One giant public channel: 400 million messages → one reducer gets them all</p><p class="key">99 reducers finish in 2 min; the last one takes 3 hours</p><p class="key">Fixes: salt hot keys (chat_id + random 0-9), combine early, handle big keys separately</p></div>

99 reducers finish in two minutes; the last takes three hours, and the whole job waits for it. Fixes: salt hot keys, adding a random number from zero to nine so the big chat is split across ten reducers, then combine the ten partial results; combine early; or process known giant keys separately.

### Apache Spark and friends { #s24 data-t=1195 }

Apache Spark generalized MapReduce. Instead of writing every intermediate result to disk, it keeps data in memory between steps where possible, often making jobs many times faster. You write SQL or DataFrame code, and Spark plans the steps, and distributes them across a cluster, like a database query planner for a whole data center.

<div class="slide"><ol><li>Spark: keeps intermediate data in memory → much faster than classic MapReduce</li><li>Write SQL or DataFrame code; Spark plans and distributes it</li><li>Same engine for batch, SQL, ML, and micro-batch streaming</li><li>Alternatives: warehouse SQL engines, Trino/Presto, DuckDB for single-machine analytics</li></ol></div>

The same engine handles batch jobs, SQL, machine learning, and streaming in small batches. Alternatives include the warehouses’ own SQL engines, Trino for querying data where it lies, and DuckDB, which analyzes surprisingly large datasets on a single machine. A good rule: don’t use a cluster for data that fits on a laptop.

### The same job in Spark { #s25 data-t=1251 }

Here is the same job written for Spark, in Python. Read the silver messages table from Parquet files in the lake. Filter to one day, which Spark turns into partition pruning: it simply skips every other day’s folder. Then group by day and country, and count.

```{ .python }
from pyspark.sql import SparkSession, functions as F
spark = SparkSession.builder.getOrCreate()
msgs = spark.read.parquet("s3://lake/silver/messages/")
daily = (msgs.where(F.col("day") == "2026-11-02")      # partition pruning
             .groupBy("day", "country")
             .agg(F.count("*").alias("messages")))
daily.write.mode("overwrite").partitionBy("day") \
     .parquet("s3://lake/gold/daily_messages/")        # idempotent per day
```

Write the result, overwriting that day’s partition only, so the job is idempotent, a point we’ll return to. Spark splits this into map, shuffle, and reduce stages, runs them across the cluster, and retries failed pieces automatically. A few lines of code, potentially thousands of machines.

### Orchestrating batch pipelines: DAGs { #s26 data-t=1295 }

Real batch pipelines have many steps with dependencies. They are described as a DAG, a directed acyclic graph: tasks connected by arrows, with no cycles. At two in the morning, load raw events, and load a database snapshot. Then clean and deduplicate the events. Join users with events, but only after both inputs are ready.

<figure markdown="span">![Tasks with an order. At 02:00 two tasks start: load the raw events, then clean them; and load a snapshot of the database. When both are ready, users and events are joined. Then the daily metrics are calculated, and the data quality is checked. If a check fails, nothing is published.](../../assets/fig/23-26.webp){ width=1280 height=461 loading=lazy }</figure>

Then compute daily metrics, and run data quality checks that can block publishing if something looks wrong. An orchestrator, such as Apache Airflow, Dagster, or Prefect, runs the DAG: in the right order, with retries, alerts, and a history of every run.

### A DAG as code (Airflow-style) { #s27 data-t=1342 }

Here is such a DAG as code, in the style of Apache Airflow. It runs at two every morning. `catchup=True` means that if the scheduler was down for three days, it runs the missing days. Each task retries three times, ten minutes apart.

```{ .python }
with DAG("daily_messages", schedule="0 2 * * *", catchup=True,
         default_args={"retries": 3, "retry_delay": timedelta(minutes=10)}) as dag:
    raw     = wait_for_partition(table="bronze.events", day="{{ ds }}")
    snap    = load_cdc_snapshot(day="{{ ds }}")
    silver  = spark_job("clean_and_dedupe", day="{{ ds }}")
    joined  = spark_job("join_users", day="{{ ds }}")
    gold    = dbt_run(select="gold.daily_*", vars={"run_day": "{{ ds }}"})
    checks  = dbt_test(select="gold.daily_*")
    raw >> silver >> joined;  snap >> joined;  joined >> gold >> checks
```

The tasks: wait for the bronze partition, load the CDC snapshot, clean, join users, run dbt for the gold models, and run their tests. The last line declares the arrows. Every task receives the logical date, `ds`, so the whole DAG can be run for any past day, which makes backfills a matter of choosing dates.

### Quick check

{{ask 23/3}}
