---
title: "Faster queries"
description: "Chapter 6, lesson 5 of System Design: From Zero to Advanced."
chapter: 6
lesson: 5
---

# Faster queries

{{where}}

### Basic query optimization { #s32 data-t=1782 }

When a database is slow, the cause is usually one of a few simple things. A missing index. Run explain on the slow query, and look for full table scans on big tables. Fetching too much: select star when you need two columns, or a list with no limit. The N plus one problem, which we will picture in a moment.

<div class="slide"><p class="intro">Most slow databases are slow for a few simple reasons:</p><ol><li>Missing index → use EXPLAIN to see scans</li><li>Fetching too much: SELECT *, no LIMIT, no pagination</li><li>The N + 1 problem: one query per item in a loop</li><li>Doing in the app what SQL does better (filter, sort, count)</li><li>Long transactions holding locks</li></ol></div>

Pulling thousands of rows into the application to filter or count them, when the database could do it in one efficient query. And long transactions that hold locks, making everyone else wait. Fixing these five covers a surprising share of real performance problems, long before you need a bigger machine.

### Connection pooling { #s33 data-t=1831 }

Here is a scaling issue that surprises many teams. Opening a database connection is slow, involving a TCP handshake, authentication, and setup, and each open connection uses memory on the database server. Imagine 40 application servers, each running 20 workers, each with its own connection: 800 connections. A database server can struggle with that many. The solution is connection pooling.

<figure markdown="span">![Picture: Connection pooling. It shows: App server 1; App server 2; Connection pool; reuses ~100 connections; PostgreSQL; each connection costs memory; 40 servers](../../assets/fig/06-33.webp){ width=1280 height=510 loading=lazy }</figure>

A pool keeps a fixed set of connections open and lends one to each request for as long as it needs it, then takes it back. Pools live inside each application, and for large deployments, in a separate pooling service in front of the database, such as PgBouncer for PostgreSQL.

This is another case of reusing an expensive setup, exactly like reusing HTTP connections in [Chapter 2](../ch02/index.md).

### The N + 1 query problem { #s34 data-t=1895 }

Here is the N plus one problem. The app loads 20 posts with one query. Then, in a loop, it fetches the author of each post, one query per post. That is 21 round trips to the database instead of one or two. At 1 millisecond each, 21 milliseconds, and for a page with a hundred items, much worse.

<figure markdown="span">![Picture: The N + 1 query problem. It shows: SELECT  FROM posts LIMIT 20; SELECT name FROM users WHERE id = 1; SELECT name FROM users WHERE id = 2; 18 more single-row queries …; 21 round trips x 1 ms = 21ms; Better: one JOIN, or WHERE id IN (1, 2, …, 20); 1-2 round trips = 2 ms](../../assets/fig/06-34.webp){ width=1280 height=496 loading=lazy }</figure>

The fix is to fetch everything at once: a join, or one query asking for all 20 authors with where ID in a list. One or two round trips. This bug is very common with tools that hide SQL behind objects, called ORMs, because a simple loop in the code silently becomes hundreds of queries. Remember the [latency](../../glossary.md#latency){.term} lessons from [Chapter 2](../ch02/index.md): round trips are expensive.

### ORMs: objects instead of SQL { #s35 data-t=1950 }

Many applications do not write SQL directly. They use an object relational mapper, or ORM, such as SQLAlchemy or the Django ORM in Python, or Hibernate in Java. You work with objects, like post.author.name, and the ORM writes the SQL. It reduces repetitive code, handles parameters safely, and often includes tools for changing the schema.

<div class="slide sides"><div><b>Benefits</b><small>e.g. SQLAlchemy, Django ORM, Hibernate</small><ul><li>Work with objects: post.author.name</li><li>Less repetitive code; safe parameters</li><li>Database migrations tooling</li></ul></div><div><b>Risks</b><small>Know what SQL it generates</small><ul><li>Hidden N + 1 queries in loops</li><li>Inefficient queries for complex reports</li><li>Easy to forget indexes exist at all</li></ul></div></div>

The risk is that it hides what really happens. Accessing post.author inside a loop can silently trigger the N plus one problem. Complex reports may become inefficient queries. The healthy approach: use the ORM for everyday work, turn on query logging during development to see the SQL it produces, and write SQL by hand for the queries that matter most.

### Quick check

{{ask 6/5}}
