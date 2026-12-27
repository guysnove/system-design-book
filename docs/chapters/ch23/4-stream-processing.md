---
title: "Stream processing"
description: "Chapter 23, lesson 4 of System Design: From Zero to Advanced."
chapter: 23
lesson: 4
---

# Stream processing

{{where}}

### Event time vs processing time { #s28 data-t=1389 }

Stream processing has a subtle but crucial idea: two kinds of time. Event time is when something actually happened, for example, a message sent at 11:59 and 50 seconds, on a phone in a tunnel. Business questions are about event time: how many messages were sent yesterday? Processing time is when our system saw the event: three minutes after midnight, when the phone reconnected.

<div class="slide sides"><div><b>Event time</b><small>When it actually happened (on the phone)</small><ul><li>Message sent at 23:59:50</li><li>What business questions are about</li><li>Events can arrive late or out of order</li></ul></div><div><b>Processing time</b><small>When our system saw it</small><ul><li>Arrived at 00:03:10 (phone was offline)</li><li>Easy, but gives wrong answers</li><li>‘Yesterday’ would miss this message</li></ul></div></div>

Counting by processing time is easy, but gives wrong answers: this message would count for today, not yesterday. Mobile apps, offline modes, and retries make late events common, so serious stream processing uses event time, and must handle lateness.

### Windows: grouping an endless stream { #s29 data-t=1439 }

An endless stream can’t be totaled, so stream processors group events into windows. Tumbling windows are fixed and don’t overlap: ten o’clock to 10:01, then 10:01 to 10:02. Good for messages per minute. Sliding, or hopping, windows have a fixed size but overlap: the last five minutes, recomputed every minute.

<div class="slide sides"><div><b>Tumbling</b><ul><li>Fixed, non-overlapping: 10:00–10:01, 10:01–10:02</li><li>Messages per minute</li></ul></div><div><b>Sliding / hopping</b><ul><li>Fixed size, overlapping: last 5 min, every 1 min</li><li>Moving averages, rate alerts</li></ul></div><div><b>Session</b><ul><li>Ends after a gap of inactivity (e.g. 30 min)</li><li>A user’s study session</li></ul></div></div>

Good for moving averages, and rate alerts like more than a hundred failed logins in five minutes. Session windows end after a gap of inactivity, say 30 minutes, so each window captures one user’s study session, however long it was.

### How much state does a streaming job hold? { #s30 data-t=1484 }

Streaming jobs keep state, so let’s size it. Our abuse rule tracks, per sender, messages to new contacts in a five-minute sliding window. With 10 million active senders and about a hundred bytes of counters each, that’s around one gigabyte of state, or about 125 megabytes for each of eight workers.

<div class="slide sums"><p class="soft">Abuse rule: per sender, messages to new contacts in a 5-minute sliding window</p><p>10 million active senders × ~100 bytes of counters</p><p>≈ 1GB of state — spread over 8 workers ≈ 125 MB each</p><p class="key">Kept in RocksDB on local disk + checkpointed to object storage</p><p class="soft">Expire idle keys, or state grows forever</p></div>

Flink keeps large state in an embedded key-value store called RocksDB, on local disk, and checkpoints it to object storage. One essential rule: expire keys that have been idle, for example senders silent for an hour. Otherwise state grows forever, and the job slowly runs out of memory. A classic streaming bug.

### Watermarks: when is a window complete? (runnable) { #s31 data-t=1535 }

If events can arrive late, when is a window complete? Stream processors use a watermark: a moving estimate saying we believe we’ve now seen all events up to this time. In our small runnable program, the watermark is the latest event time seen, minus 60 seconds of allowed lateness. A one-minute window is emitted once the watermark passes its end.

```{ .python }
ALLOWED_LATENESS = 60                       # seconds
watermark = max_event_time_seen - ALLOWED_LATENESS
# a window [w, w+60) is emitted once watermark passes its end

# arrivals: 10:00:05  10:00:40  10:01:02  10:00:55(late)  10:01:30  10:02:10
#           10:00:20(VERY late)  10:02:45  10:03:05
# Output:
# watermark 10:01:10 -> emit window 10:00 count=3
# event 10:00:20 IN: window 10:00 already closed -> sent to late-data table
# watermark 10:02:05 -> emit window 10:01 count=2
```

Here are the arrivals, including one event from 10:00:55 that arrives late, and one from 10:00:20 that arrives very late. The real output: when the watermark reaches 10:01 and ten seconds, the ten o’clock window is emitted with a count of three, correctly including the slightly late event.

The very late event arrives after the window closed, so instead of being silently lost, it goes to a late data table, where a batch job can correct the totals later. Longer allowed lateness means more complete results, but slower ones. That’s the central trade-off of streaming.

{{simulation}}

### Streaming SQL { #s32 data-t=1606 }

Stream processors increasingly speak SQL. In Flink SQL, we declare a table backed by a Kafka topic, with an event time column, and a watermark 60 seconds behind it, exactly the rule from our runnable demo. Then a query that looks almost like ordinary SQL: count messages per country, in one-minute tumbling windows, by event time.

```{ .sql }
-- Flink SQL: messages per country per minute, by event time
CREATE TABLE messages (
  country STRING, event_time TIMESTAMP(3),
  WATERMARK FOR event_time AS event_time - INTERVAL '60' SECOND
) WITH ('connector' = 'kafka', 'topic' = 'message_sent', …);

SELECT window_start, country, COUNT(*) AS messages
FROM TABLE(TUMBLE(TABLE messages, DESCRIPTOR(event_time), INTERVAL '1' MINUTE))
GROUP BY window_start, window_end, country;
```

The difference is that it never ends: it emits a new row every time a window closes. Analysts who know SQL can now build streaming jobs.

### A stream processing job { #s33 data-t=1649 }

A typical streaming job reads from a Kafka topic, from [Chapter 9](../ch09/index.md), partitioned by user. A stream processor, such as Apache Flink, Kafka Streams, or Spark Structured Streaming, runs as several parallel instances, each handling some partitions. It keeps state, such as the open windows and per-user counters, in memory.

<figure markdown="span">![A streaming job. Eight Flink workers read messages from Kafka and count them in time windows. They write counts per minute to a results database, send alerts about spam, and save their state every 30 seconds, so that they can continue after a crash.](../../assets/fig/23-33.webp){ width=1280 height=586 loading=lazy }</figure>

Every 30 seconds, it saves a consistent snapshot of its state, and its position in each partition, called a checkpoint. If a machine dies, the job restarts from the last checkpoint, and re-reads events from that position in Kafka. Results go to a database, and alerts, such as a sudden spike of spam, go to the alerting system.

With transactional writes to the output, Flink and Kafka can provide exactly-once results, the exactly-once effect from [Chapter 20](../ch20/index.md). This holds only when every part supports it and is set up for it: a source that can be replayed, a processor with checkpoints, and a destination with transactions or safe repeats. If the last step sends an email, no setting can make it exactly once.

### Enriching a stream with a table { #s34 data-t=1710 }

Streams often need context. A message sent event contains only a user ID, but the abuse rule wants the sender’s account age and plan. The users table arrives as a stream too: its CDC changelog. A stream-table join keeps the latest row for each user in its state, updated by the changelog, and attaches it to each passing event.

<figure markdown="span">![Joining a stream with a table. One stream has the events of sent messages. The other has the changes of the users table. The join job keeps the latest row of each user in memory, and adds the country and plan to each message event.](../../assets/fig/23-34.webp){ width=1280 height=505 loading=lazy }</figure>

The output, enriched events, carries the country and plan. No database lookups per event, and the enrichment stays correct as users change. This pattern turns CDC streams into live lookup tables.

### Delivery guarantees in pipelines { #s35 data-t=1756 }

Every pipeline has a delivery guarantee, like the messaging guarantees of Chapters 9 and 20. At most once commits its position before processing, so a crash loses data. At least once processes first, then commits, so a crash replays some events, producing duplicates unless the output is idempotent.

<div class="slide"><table><thead><tr><th scope="col">Guarantee</th><th scope="col">How</th><th scope="col">Risk</th></tr></thead><tbody><tr><td>At most once</td><td>Commit position before processing</td><td>Data loss on crash</td></tr><tr><td>At least once</td><td>Process, then commit position; replay on crash</td><td>Duplicates → need idempotent sinks</td></tr><tr><td>Exactly once (effect)</td><td>Checkpoint state + position + output together (transactions)</td><td>More latency and complexity</td></tr></tbody></table></div>

Exactly once, as an effect, checkpoints the state, the input position, and the output together, using transactions, so a crash rolls everything back to a consistent point. It costs some latency and complexity. For counts that feed money or safety decisions, it’s worth it; for rough dashboards, at least once with deduplication is often enough.

### Quick check

{{ask 23/4}}
