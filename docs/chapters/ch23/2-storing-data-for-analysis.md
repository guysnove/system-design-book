---
title: "Storing data for analysis"
description: "Chapter 23, lesson 2 of System Design: From Zero to Advanced."
chapter: 23
lesson: 2
---

# Storing data for analysis

{{where}}

### Warehouse, lake, lakehouse { #s13 data-t=625 }

Where does analytical data live? Three common designs. A data warehouse stores cleaned, structured tables, with a strict schema checked on write. It gives fast SQL and is easy for analysts. Snowflake, BigQuery, and Redshift are examples. A data lake stores any files, raw events, logs, even images, in cheap [object storage](../../glossary.md#object-storage){.term}, usually as Parquet, a columnar file format.

<div class="slide wide"><table><thead><tr><th scope="col"></th><th scope="col">Data warehouse</th><th scope="col">Data lake</th><th scope="col">Lakehouse</th></tr></thead><tbody><tr><td>Stores</td><td>Cleaned, structured tables</td><td>Any files: raw events, logs, images</td><td>Open table files on object storage</td></tr><tr><td>Schema</td><td>On write (strict)</td><td>On read (flexible)</td><td>Tables with schema + evolution</td></tr><tr><td>Strengths</td><td>Fast SQL, easy for analysts</td><td>Cheap, keeps everything, ML-friendly</td><td>Both: cheap storage + SQL + ACID</td></tr><tr><td>Examples</td><td>Snowflake, BigQuery, Redshift</td><td>S3 / GCS / ADLS + Parquet</td><td>Delta Lake, Apache Iceberg, Hudi</td></tr></tbody></table></div>

The schema is applied when reading. It keeps everything cheaply, and suits machine learning, but without discipline it becomes a data swamp nobody trusts. A lakehouse combines them: open table formats, like Delta Lake, Apache Iceberg, and Hudi, add tables, schemas, and even ACID transactions on top of files in object storage. You get cheap storage and fast SQL from many engines. Many companies now use a lakehouse, or a lake plus a warehouse.

### Schema on write vs schema on read { #s14 data-t=693 }

Two philosophies. Schema on write checks the shape of data when it arrives, as a warehouse does: bad data is rejected immediately, and queries are simple and safe. But changing the schema needs planning. Schema on read stores anything, and interprets it when querying, as a raw lake does. Nothing is lost at ingestion, and new uses are easy.

<div class="slide sides"><div><b>Schema on write</b><small>Check the shape when data arrives</small><ul><li>Bad data rejected immediately</li><li>Queries are simple and safe</li><li>Changing the schema needs planning</li></ul></div><div><b>Schema on read</b><small>Store anything; interpret when querying</small><ul><li>Never lose data at ingestion</li><li>Flexible for new, unknown uses</li><li>Every reader must handle messy data</li></ul></div></div>

But every reader must cope with messy data. The layers we just saw combine them: schema on read in bronze, schema on write from silver onward.

### Raw, clean, ready: the medallion layers { #s15 data-t=733 }

Data platforms usually organize data in layers, sometimes called the medallion architecture. Bronze holds raw data exactly as received, append-only: events, database changes, logs. Silver holds cleaned data: duplicates removed, types fixed, bad records quarantined, and related data joined. Gold holds business-ready tables: daily active users, messages per country, revenue, the numbers dashboards and executives use.

<figure markdown="span">![Three layers of data. Sources such as apps, databases and logs flow into bronze: raw, exactly as received. After cleaning comes silver: no duplicates, right types, joined. After summing up comes gold: ready tables for the business. Raw data is cheap, so keep it forever. Then every layer can be built again.](../../assets/fig/23-15.webp){ width=1280 height=338 loading=lazy }</figure>

Keeping the raw bronze data is the key design decision. Object storage is cheap, and if a cleaning step had a bug, every later layer can be rebuilt from raw. It’s the [event sourcing](../../glossary.md#event-sourcing){.term} idea from [Chapter 15](../ch15/index.md), applied to a whole company’s data.

### ETL vs ELT { #s16 data-t=788 }

How does data get from sources into these layers? Traditionally with ETL: extract from the source, transform it on a separate processing system, then load the result into the warehouse. When warehouse storage and computing were expensive, this saved money, but the raw data was often lost.

<div class="slide sides"><div><b>ETL: extract → transform → load</b><small>Transform on a separate processing system</small><ul><li>Clean before loading into the warehouse</li><li>Traditional when warehouses were expensive</li><li>Raw data often lost</li></ul></div><div><b>ELT: extract → load → transform</b><small>Load raw first, transform inside the warehouse</small><ul><li>Transform with SQL (e.g. dbt models)</li><li>Raw data kept; transformations versioned like code</li><li>Today’s common default</li></ul></div></div>

Today, ELT is the common default: extract, load the raw data first, then transform it inside the warehouse or lakehouse, usually with SQL. Tools like dbt let teams write each transformation as a versioned SQL model, with tests and documentation, reviewed through pull requests like any code from [Chapter 17](../ch17/index.md).

### A transformation as code (dbt) { #s17 data-t=839 }

Here is what a transformation looks like with dbt. Each model is a SQL file. This one builds the gold `daily_messages` table: per day, country, and app version, the number of messages and distinct active senders, from the silver messages model, excluding test accounts. It is incremental and partitioned by day: each run rebuilds only one day.

```{ .sql }
-- models/gold/daily_messages.sql
{{ config(materialized='incremental', partition_by='day') }}
SELECT day, country_code, app_version,
       count(*)                AS messages,
       count(DISTINCT user_id) AS active_senders
FROM {{ ref('silver_messages') }}
WHERE NOT is_test_account
{% if is_incremental() %} AND day = '{{ var("run_day") }}' {% endif %}
GROUP BY 1, 2, 3

-- tests (schema.yml): not_null(day), accepted_values(country_code), …
```

The `ref` function declares a dependency on silver messages, so dbt knows the order to build models, and can draw the lineage graph automatically. Tests, declared alongside, check that day is never null, and that country codes are valid. SQL, versioned, reviewed, tested: data transformations treated like software.

### Designing analytics events well { #s18 data-t=893 }

Good analytics starts with well-designed events. Each event has a name in the past tense, from an agreed tracking plan, so teams don’t invent `message_sent`, `msg_sent`, and `sent_message` for the same thing. A unique event ID allows deduplication. Two timestamps: when it happened on the device, and when we received it, both in UTC.

```{ .js }
{
  "event": "message_sent",            // past tense, from a tracking plan
  "event_id": "0b4e…",                // unique → deduplicate
  "event_time": "2026-11-02T23:59:50Z", // when it happened (device clock, UTC)
  "received_time": "2026-11-03T00:03:10Z",
  "user_id": "u_8f21",                // pseudonymous
  "props": { "chat_type": "group", "has_media": true, "app_version": "8.2.1" },
  "schema_version": 3
}
```

A pseudonymous user ID, never an email address. Properties describing the event, like chat type, whether it has media, and app version, but never the message text. And a schema version, for safe evolution. Notice how this connects the event design of [Chapter 15](../ch15/index.md), the privacy of [Chapter 19](../ch19/index.md), and the [event time](../../glossary.md#event-time){.term} we’re about to study.

### Getting data in: streams vs files vs APIs { #s19 data-t=945 }

Data arrives in two main ways. Streaming ingestion carries our own app events and database changes through Kafka, within seconds, with a schema registry checking each event’s shape. Third parties usually send batch files or offer APIs we pull from on a schedule: the payment provider’s daily settlement file, advertising reports, app store downloads.

<div class="slide sides"><div><b>Streaming ingestion</b><small>Events and CDC through Kafka</small><ul><li>Seconds of delay</li><li>Our own apps and databases</li><li>Needs a schema registry</li></ul></div><div><b>Batch files and API pulls</b><small>Daily exports, scheduled API calls</small><ul><li>Hours of delay</li><li>Third parties: payments, ads, app stores</li><li>Handle missing, duplicate, or corrected files</li></ul></div></div>

Their quirks need handling: files that arrive late, twice, or corrected a week later. Store each delivery as received in bronze, so corrections can be replayed.

### Quick check

{{ask 23/2}}
