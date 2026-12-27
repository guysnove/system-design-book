---
title: "Worked example: an analytics platform"
description: "Chapter 23, lesson 7 of System Design: From Zero to Advanced."
chapter: 23
lesson: 7
---

# Worked example: an analytics platform

{{where}}

### The task: the analytics platform for the messaging app { #s52 data-t=2601 }

Our demonstration: the analytics platform for the messaging app. Executives and product teams need daily active users, and messages by country and app version, every morning by six. The trust and safety team needs spam and abuse spikes within seconds. Engineering wants hourly delivery latency trends. Data scientists need daily training data for recommendations and machine learning.

<div class="slide"><table><thead><tr><th scope="col">Need</th><th scope="col">Freshness</th><th scope="col">Users</th></tr></thead><tbody><tr><td>Daily active users, messages by country / app version</td><td>Daily (by 06:00)</td><td>Executives, product</td></tr><tr><td>Spam / abuse spikes</td><td>Seconds</td><td>Trust &amp; safety on-call</td></tr><tr><td>Delivery latency trends</td><td>Hourly</td><td>Engineering</td></tr><tr><td>Training data for recommendations / ML (Ch 22, 24)</td><td>Daily</td><td>Data scientists</td></tr><tr><td>Volume</td><td>5 billion events/day</td><td></td></tr></tbody></table></div>

And the volume: 5 billion events per day. Notice the freshness column: it decides batch versus streaming for each need.

### Step 1: The architecture { #s53 data-t=2642 }

Step one: the architecture. Apps send events, like message sent and app opened, to Kafka. Database changes from production Postgres arrive through change data capture. Production is never queried for analytics again. A Flink job reads the stream, and computes sliding windows per sender, raising abuse alerts within seconds. Everything also lands in bronze, as Iceberg tables on object storage.

<figure markdown="span">![The data platform. Apps send events to Kafka, and changes from the production database come there too. One path goes to Flink, which looks for abuse and sends alerts at once. The other path goes to bronze storage, then every night to silver and gold, and then to the warehouse with dashboards.](../../assets/fig/23-53.webp){ width=1280 height=494 loading=lazy }</figure>

A nightly DAG, with dbt and Spark, builds silver and gold, runs quality checks, and publishes to the warehouse, where dashboards read it. One stream feeds both paths: fresh alerts, and correct daily numbers.

### Step 2: Sizing the data { #s54 data-t=2692 }

Step two: sizing. 5 billion events per day, at about 300 bytes of JSON each, is about one and a half terabytes per day raw. Stored in bronze as compressed Parquet, roughly eight times smaller, about 190 gigabytes per day, or 70 terabytes per year.

<div class="slide sums"><p class="soft">5 billion events/day × ~300 bytes JSON ≈ 1.5 TB/day raw</p><p>Bronze as compressed Parquet (~8×) ≈ 190 GB/day ≈ 70 TB/year</p><p>Object storage at an illustrative $0.02/GB-month ≈ $1,400/month per year of history</p><p class="key">Kafka: 5 B/day ≈ 58,000 events/s average, ~3× at peak → partitions sized for 175k/s</p></div>

At an illustrative two cents per gigabyte-month, each year of history costs about 1,400 dollars a month to keep. Cheap enough to keep raw data for years. Kafka must absorb about 58,000 events per second on average, and around three times that at peak, so partitions are sized for about 175,000 per second. The estimation skills from [Chapter 4](../ch04/index.md), applied to data.

### Step 2b: What the platform costs { #s55 data-t=2748 }

Step two b: what does the platform cost, with illustrative prices? Three years of bronze, about 210 terabytes, roughly 4,200 dollars a month in object storage. Kafka, about 6,000; Flink, about 3,000; nightly Spark jobs, about 2,500. The biggest variable is usually warehouse queries, often priced by data scanned.

<div class="slide sums"><p class="soft">Object storage: 3 years of bronze ≈ 210 TB → ≈ $4,200/month (illustrative)</p><p class="soft">Kafka cluster ≈ $6,000 · Flink ≈ $3,000 · nightly Spark ≈ $2,500</p><p>Warehouse queries: biggest variable — 1 analyst scanning 5 TB/day ≈ $750/month alone</p><p class="key">Fixes: partition filters required, gold tables for common questions, query budgets</p></div>

One analyst repeatedly scanning 5 terabytes a day can cost hundreds of dollars a month alone. The fixes: require partition filters on big tables, build gold tables for common questions so nobody scans raw data, and set query budgets per team. [Chapter 16](../ch16/index.md)’s FinOps, applied to data.

### Step 3: Catching a spam wave in seconds { #s56 data-t=2801 }

Step three: catching a spam wave. Flink consumes message sent events, keyed by sender, and counts, per sender, messages sent to new contacts, in a five-minute sliding window. Normal users send fewer than 20. User 7731 sent 480. Flink emits a suspect event with a high score.

<figure markdown="span">![Finding abuse in minutes. Kafka sends message events to Flink, sorted by sender. Flink counts messages to new contacts in the last 5 minutes. User 7731 has 480, where less than 20 is normal. Flink reports the user. The alerting system limits the user to 1 message per minute, and tells the trust and safety team, who check it.](../../assets/fig/23-56.webp){ width=1280 height=427 loading=lazy }</figure>

The alerting system pages trust and safety, and automatically limits that account’s sending to one message per minute, a reversible action, while a human reviews it and confirms the ban. From the start of the spam wave to the automatic limit: under a minute.

### Step 4: The nightly DAG { #s57 data-t=2846 }

Step four: the nightly DAG. At two, it waits until the bronze partition for the day is complete, using the stream’s watermark. At 2:20, Spark builds silver: deduplicating, validating, quarantining bad rows, and joining user attributes from the CDC tables. At 3:30, dbt builds the gold tables, idempotently, one day at a time. At ten past four, quality checks run.

<div class="slide"><table><thead><tr><th scope="col">Time</th><th scope="col">Task</th><th scope="col">Notes</th></tr></thead><tbody><tr><td>02:00</td><td>Wait for bronze partition day=D complete</td><td>Watermark from Kafka → Iceberg sink</td></tr><tr><td>02:20</td><td>Silver: dedupe, validate, join users (CDC)</td><td>Spark; quarantine bad rows</td></tr><tr><td>03:30</td><td>Gold: DAU, messages by country/version</td><td>dbt models, idempotent per day</td></tr><tr><td>04:10</td><td>Quality checks</td><td>Volume, uniqueness, consistency</td></tr><tr><td>04:20</td><td>Publish to warehouse + dashboards</td><td>Only if checks pass; late data corrected next run</td></tr></tbody></table></div>

And at 4:20, only if the checks pass, the results are published to the warehouse and dashboards, well before six. Late events from the late data table are folded in on the next run.

### Step 4b: Correcting for late data { #s58 data-t=2893 }

Step four b: late data. Phones that were offline for days still send their events eventually. When the nightly run publishes a day at 4:20, it contains about 99.6% of that day’s events. Late events still land in bronze, under their event time day.

<div class="slide"><p class="intro">Phones offline for days still send events eventually:</p><ol><li>Nightly run publishes day D at 04:20 (≈ 99.6% of its events)</li><li>Late events land in bronze under their event-time day</li><li>Re-run days D-1… D-3 each night (idempotent overwrite) → ≈ 99.99%</li><li>Dashboards mark the last 3 days as ‘may still change’</li></ol></div>

So each night, the DAG also re-runs the previous three days, overwriting their partitions idempotently, bringing them to about 99.99%. And dashboards honestly mark the last three days as may still change. Correctness and honesty, rather than false precision.

### Step 4c: When things break { #s59 data-t=2939 }

Step four c: when things break. If the Spark job crashes at three, Airflow retries it automatically, safely, because it’s idempotent. If the change data capture connector stalls, a lag metric above 15 minutes alerts the team, and it restarts from its saved position in the database log, losing nothing.

<div class="slide"><table><thead><tr><th scope="col">Failure</th><th scope="col">Detection</th><th scope="col">Response</th></tr></thead><tbody><tr><td>Spark job crashes at 03:00</td><td>Airflow task failure</td><td>Auto-retry ×3; idempotent, so safe</td></tr><tr><td>CDC connector stalls</td><td>Lag metric &gt; 15 min</td><td>Restart from saved log position</td></tr><tr><td>Flink worker dies</td><td>Job restart event</td><td>Resume from checkpoint; replay from Kafka</td></tr><tr><td>Bad data from a new app version</td><td>Volume / validity checks</td><td>Block publish, quarantine, backfill</td></tr></tbody></table></div>

If a Flink worker dies, the job resumes from its last checkpoint, replaying a few seconds of events from Kafka. And if a new app version sends bad data, quality checks block publishing, the rows are quarantined, and a backfill fixes the affected days. Every failure has a defined, rehearsed response.

### Step 5: The CEO’s question, answered properly { #s60 data-t=2987 }

Step five: the chief executive’s question, answered properly. The analyst queries the gold daily messages table, joined with the country and date dimensions, for November second, grouped by region. The warehouse reads only a few columns of one daily partition, and answers in about a second, with zero load on the production database.

```{ .sql }
SELECT c.region, d.day, sum(f.messages) AS messages
FROM gold.daily_messages f
JOIN dim_country c USING (country_code)
JOIN dim_date d USING (day)
WHERE d.day = DATE '2026-11-02'
GROUP BY 1, 2 ORDER BY messages DESC;

-- reads only a few columns of one partition · ~1.2 s · zero load on production
```

And because the number comes from a tested, documented gold table listed in the catalog, everyone in the company gets the same answer. That trust is the real product of a data platform.

### Step 6: The catalog entry everyone can find { #s61 data-t=3028 }

Step six: the catalog entry that makes the table trustworthy. The gold daily messages table has an owner, with a help channel, and a precise description: test accounts excluded, and day means the UTC date of the event time. No guessing. Freshness: ready by six, UTC, with the last three days possibly changing.

```{ .text }
dataset:     gold.daily_messages
owner:       analytics-engineering (#data-help)
description: Messages sent per day, country, app version. Excludes test
             accounts. Day = UTC date of event_time.
freshness:   by 06:00 UTC daily; last 3 days may still change (late data)
upstream:    silver.messages ← bronze.events (Kafka message_sent v3)
quality:     volume ±30% vs same weekday · unique (day, country, version)
privacy:     aggregated, no user IDs; groups < 10 senders suppressed
```

Lineage upstream, back to the Kafka event and its schema version. The quality checks that guard it. And the privacy rules: aggregated, no user IDs, small groups suppressed. A new analyst can find, understand, and trust this number in five minutes.
