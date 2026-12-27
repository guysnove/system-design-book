---
title: "Two kinds of work with data"
description: "Chapter 23, lesson 1 of System Design: From Zero to Advanced."
chapter: 23
lesson: 1
---

# Two kinds of work with data

{{where}}

### Two very different workloads: OLTP vs OLAP { #s6 data-t=271 }

The root of the problem is that there are two very different workloads. OLTP, online transaction processing, runs the product: save this message, load Ada’s chat. Tiny reads and writes, found by key, thousands per second, each in milliseconds, working on the current state. Databases like Postgres and DynamoDB are built for this, as we saw in [Chapter 6](../ch06/index.md).

<div class="slide sides"><div><b>OLTP — online transaction processing</b><small>Running the product</small><ul><li>‘Save this message’, ‘load Ada’s chat’</li><li>Tiny reads/writes by key, thousands per second</li><li>Milliseconds; current state</li><li>Postgres, MySQL, DynamoDB</li></ul></div><div><b>OLAP — online analytical processing</b><small>Understanding the business</small><ul><li>‘Messages per country per day, last 90 days’</li><li>Few huge queries scanning billions of rows</li><li>Seconds to minutes; history</li><li>Warehouses: BigQuery, Snowflake, Redshift, ClickHouse</li></ul></div></div>

OLAP, online analytical processing, helps people understand the business: messages per country, per day, over the last 90 days. A few huge queries, each scanning billions of rows, taking seconds or minutes, over long history. Analytical databases, called data warehouses, like BigQuery, Snowflake, Redshift, and ClickHouse, are built for this.

Running OLAP queries on an OLTP database is what went wrong in our story. The fix is to copy data to a system built for analysis.

### An analogy: the restaurant kitchen and the accountant { #s7 data-t=340 }

An analogy: a restaurant. The kitchen handles many small, fast orders: one soup for table seven. It must never stop during service. That’s OLTP. The accountant asks big questions: what sold best on Fridays this year? Nobody would let the accountant stand in the kitchen during dinner, reading every order slip.

<div class="slide sides"><div><b>The kitchen (OLTP)</b><ul><li>Many small, fast orders: ‘one soup, table 7’</li><li>Must never stop during service</li></ul></div><div><b>The accountant (OLAP)</b><ul><li>‘What sold best on Fridays this year?’</li><li>Works from copies of the receipts, in the back office</li></ul></div></div>

Instead, they work from copies of the receipts, in the back office. A data warehouse is that back office.

### Why not just query a read replica? { #s8 data-t=374 }

Couldn’t we just send analysts to a read replica, from [Chapter 10](../ch10/index.md)? It’s a reasonable first step: it protects the primary from heavy queries. But it’s still a row store, so big scans remain slow, and it contains only this one database’s data, usually only the current state.

<div class="slide sides"><div><b>Read replica (Ch 10)</b><small>Good first step</small><ul><li>Protects the primary from heavy reads</li><li>Still a row store: big scans are slow</li><li>Only this database’s data, current state only</li></ul></div><div><b>Analytics platform</b><small>What grows with the company</small><ul><li>Columnar, parallel: seconds over billions</li><li>Joins data from every source</li><li>Keeps full history for trends</li></ul></div></div>

An analytics platform is columnar and parallel, answering in seconds over billions of rows; it joins data from every source; and it keeps full history for trends. Small companies start with a replica; growing ones need the platform.

### Row storage vs columnar storage { #s9 data-t=415 }

Warehouses store data differently. A row store, used by OLTP databases, keeps each row’s values together on disk: the ID, user, country, text, and time of one message, then the next message. Perfect for fetching or updating one whole message in one place. A column store keeps each column’s values together: all the countries, then all the times, then all the texts.

<figure markdown="span">![Picture: Row storage vs columnar storage. It shows: Fetch one whole message: one place on disk; Row store (OLTP); id, user, country, text, time) (id, user, …); Column store (OLAP); SELECT country, count() reads ONLY the country column; country: BR BR IN IN IN DE … I time: … I text:](../../assets/fig/23-09.webp){ width=1280 height=578 loading=lazy }</figure>

Now, counting messages by country reads only the country column, skipping the texts entirely, which are most of the bytes. And a column full of similar values, BR, BR, IN, IN, compresses extremely well, often ten times or more. Reading less data is the main reason analytical queries over billions of rows can finish in seconds.

### Why columns win for analytics { #s10 data-t=473 }

Let’s put numbers on it. 5 billion messages at about 200 bytes per row is about one terabyte. In a row store, counting by country reads roughly all of that terabyte. In a column store, the country column is about two bytes per message, 10 gigabytes, and after compression, perhaps one gigabyte. That is about a thousand times less data to read.

<div class="slide sums"><p class="soft">5 billion messages × ~200 bytes per row ≈ 1TB</p><p>Row store: count by country must read ≈ 1TB</p><p>Column store: country column ≈ 2 bytes × 5 B = 10 GB → compressed ≈ 1GB</p><p class="key">≈ 1,000× less data to read; scanned in parallel across many machines</p></div>

Warehouses also split the scan across many machines in parallel, the partitioning ideas from [Chapter 11](../ch11/index.md). Together, that turns a 40-minute query into a few seconds.

### Row vs column, measured (runnable) { #s11 data-t=516 }

Let’s measure it, with a small runnable Python program. We generate 200,000 messages, and store them twice, compressed: once as rows, and once with each column stored separately. The real output. The row layout is about 11 megabytes, and any query must read all of it.

```{ .python }
# 200,000 messages: id, user, country, time, text — compressed with zlib
row_blob = zlib.compress(all rows as JSON lines)
cols = {name: zlib.compress(all values of that column)}

# Output:
# row layout:    10.83 MB to read for ANY query
# column layout: id 0.42 MB, user 0.52 MB, country 0.11 MB, time 0.47 MB, text 8.03 MB
# count by country: row 584 ms (read 10.83 MB) | column 31 ms (read 0.11 MB)
#                   same answer: True
```

In the column layout, the country column compresses to just 0.11 megabytes, because it contains only six repeating values; the message text is 8 megabytes. Counting by country took 584 milliseconds from rows, and 31 milliseconds from the column, reading about 100 times less data, with the same answer. Real columnar engines add much more cleverness, but this is the core idea.

### Approximate answers, much faster { #s12 data-t=571 }

Sometimes an approximate answer, instantly, beats an exact one, slowly. Counting distinct senders over 90 days exactly means tracking up to 300 million IDs in memory, several gigabytes. A HyperLogLog sketch, a clever probabilistic structure, estimates the count using about 16 kilobytes, with around 1% error. Even better, sketches can be merged: daily sketches combine into weekly or monthly counts in milliseconds.

<div class="slide sums"><p class="soft">Exact distinct senders over 90 days: track 300 M IDs in memory ≈ several GB</p><p>HyperLogLog sketch: ~16 KB, error ≈ 1%</p><p>Sketches can be merged: daily sketches → weekly / monthly in milliseconds</p><p class="key">Use for dashboards and exploration; use exact for billing</p></div>

Use approximations for dashboards and exploration, where 1% doesn’t change a decision. Use exact counts for anything involving money, like billing. Most warehouses offer approximate distinct counts built in.

### Quick check

{{ask 23/1}}
