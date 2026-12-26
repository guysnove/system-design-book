---
title: "23. Data-intensive systems"
description: "Chapter 23 of System Design: From Zero to Advanced."
chapter: 23
---

# 23. Data-intensive systems

{{chapter_header}}

In many modern systems, the hard part is not the number of requests, but the amount, complexity, and speed of data: billions of events per day, flowing from apps into reports, dashboards, machine learning models, and back into products. In this chapter, we learn how data moves through a company, and how to build pipelines that are fast, correct, and trustworthy.
{ .lead }

### “How many messages did we send yesterday?” { #s1 data-t=32 }

On Monday morning, the chief executive asks a simple question: how many messages did we send yesterday, by country? An analyst writes one SQL query, and runs it directly on the production database, the one serving 10 million users. The query must scan 5 billion rows. The database’s CPU jumps to 100%.

<figure markdown="span">![Picture: “How many messages did we send yesterday?”. It shows: question; heavy SQL query; CEO; Analyst; Production Postgres; simple question; runs a big query…; serving 10 M users; Query scans 5 billion rows › database CPU 100% app slows for everyone](../../assets/fig/23-01.webp){ width=1280 height=423 loading=lazy }</figure>

Messages slow down for everyone, alerts fire, and the on-call engineer from [Chapter 18](../ch18/index.md) is paged, by a report. Meanwhile, the answer takes 40 minutes, and the analyst still can’t join it with the marketing data, which lives somewhere else entirely. Production databases are built to serve users, not to answer big questions.

By the end of this chapter, you will be able to design the data platform that answers them, without touching production.

## By the end of this chapter you can

- Distinguish transaction processing from analytical processing, called [OLTP](../../glossary.md#oltp-olap){.term} and OLAP, and explain why analytics uses [columnar storage](../../glossary.md#columnar){.term}.
- Choose between a data warehouse, a data lake, and a lakehouse, and design the pipelines that fill them, called ETL and ELT.
- Explain batch processing, with MapReduce and Spark, and [stream processing](../../glossary.md#batch-stream){.term}, with windows and [watermarks](../../glossary.md#watermark){.term}.
- Use change data capture, and design pipelines that are idempotent and observable.
- Model analytics data, and govern it: quality, lineage, and privacy.

Our demonstration builds the analytics platform for the messaging app, with runnable code.

### Words you will meet in this chapter { #s3 data-t=150 }

A few words first. A pipeline is a set of automated steps that move and transform data. Batch processing handles data in chunks on a schedule; stream processing handles it continuously as it arrives. A warehouse is an analytics database of clean tables; a lake is cheap storage of raw files.

<div class="slide"><table><thead><tr><th scope="col">Word</th><th scope="col">Plain meaning</th></tr></thead><tbody><tr><td>Pipeline</td><td>Automated steps that move and transform data</td></tr><tr><td>Batch / stream</td><td>Process data in chunks on a schedule / continuously as it arrives</td></tr><tr><td>Warehouse / lake</td><td>Analytics database of clean tables / cheap storage of raw files</td></tr><tr><td>Partition</td><td>A slice of a table, usually one day, stored separately</td></tr><tr><td>Schema</td><td>The agreed shape of the data: fields and types</td></tr><tr><td>Backfill</td><td>Re-running a pipeline over past data</td></tr></tbody></table></div>

A partition is a slice of a table, usually one day, stored separately. A schema is the agreed shape of the data: its fields and types. And a backfill means re-running a pipeline over past data, usually to fix something.

### Where a company’s data comes from { #s4 data-t=192 }

Where does a company’s data come from? Product databases, captured through change data capture: users, chats, and payments. And app events, like message sent and app opened, often billions per day. Server logs and metrics, from [Chapter 18](../ch18/index.md), often terabytes per day. Third parties, like the payment provider, advertising platforms, and app stores, usually delivered as daily files or through APIs.

<div class="slide"><table><thead><tr><th scope="col">Source</th><th scope="col">Example</th><th scope="col">Typical volume</th></tr></thead><tbody><tr><td>Product databases</td><td>Users, chats, payments (via CDC)</td><td>Millions of changes/day</td></tr><tr><td>App events</td><td>message_sent, app_opened, screen_viewed</td><td>Billions/day</td></tr><tr><td>Server logs and metrics</td><td>Requests, errors, latency (Ch 18)</td><td>Terabytes/day</td></tr><tr><td>Third parties</td><td>Payments provider, ads, app stores, CRM</td><td>Daily files / APIs</td></tr><tr><td>Humans</td><td>Support tickets, surveys, spreadsheets</td><td>Small but important</td></tr></tbody></table></div>

And humans: support tickets, surveys, and the inevitable spreadsheets. A data platform’s first job is to bring all of these together reliably.

### Who works with data { #s5 data-t=235 }

Several roles work with data. Data engineers build and run the pipelines and the platform. Analytics engineers turn raw data into clean, tested tables and metric definitions, mostly in SQL. Data analysts answer business questions and build dashboards. Data and machine learning scientists run experiments and build models, the subject of the next chapter. A good platform serves all of them, from the same trusted data.

<div class="slide"><table><thead><tr><th scope="col">Role</th><th scope="col">Main work</th><th scope="col">Typical tools</th></tr></thead><tbody><tr><td>Data engineer</td><td>Builds and runs pipelines and the platform</td><td>Spark, Kafka, Airflow, dbt</td></tr><tr><td>Analytics engineer</td><td>Models clean, tested tables and metrics</td><td>SQL, dbt</td></tr><tr><td>Data analyst</td><td>Answers business questions, dashboards</td><td>SQL, BI tools</td></tr><tr><td>Data / ML scientist</td><td>Experiments, models, predictions (Ch 24)</td><td>Python, notebooks</td></tr></tbody></table></div>

{{lessons}}
