---
title: "11. Database scaling and distribution"
description: "Chapter 11 of System Design: From Zero to Advanced."
chapter: 11
---

# 11. Database scaling and distribution

{{chapter_header}}

In [Chapter 8](../ch08/index.md), we scaled application servers easily, because they were [stateless](../../glossary.md#stateless){.term}. The database was always the exception, the one component we could not simply copy. In this chapter, we tackle it directly, using the distributed systems ideas from [Chapter 10](../ch10/index.md): [replication](../../glossary.md#replication){.term}, partitioning, and transactions that span machines.
{ .lead }

### The last box that won’t scale { #s1 data-t=30 }

Here is where many growing systems end up. 40 application servers behind a [load balancer](../../glossary.md#load-balancer){.term}, which can grow to 400 with a few clicks. And behind them, one database, at 90% CPU, with its disk 85% full, growing every day. We already bought the biggest machine available. Caching helped, but writes cannot be cached. Every new user makes the problem worse.

<figure markdown="span">![A load balancer sends to 40 app servers, and it is easy to add more. But all of them use one database, which is at 90% CPU with a disk 85% full. The database is now the limit.](../../assets/fig/11-01.webp){ width=1280 height=207 loading=lazy }</figure>

What now? This is one of the most important, and most feared, moments in a system’s life. By the end of this chapter, you will know the standard moves, in the order engineers usually make them, and the price of each.

## By the end of this chapter you can

- Use primary-replica replication and [read replicas](../../glossary.md#read-replica){.term}, and deal with replication lag.
- Split data across machines, called [sharding](../../glossary.md#sharding){.term} or horizontal partitioning, and choose a good [shard key](../../glossary.md#shard-key){.term}.
- Explain [consistent hashing](../../glossary.md#consistent-hashing){.term}, which we have mentioned twice already, and why it makes adding machines painless.
- Keep data correct when one business operation spans several machines, with [two-phase commit](../../glossary.md#two-phase-commit){.term} and the [saga](../../glossary.md#saga){.term} pattern.
- Compare modern distributed databases.

The worked example scales a user database from one machine to tens of millions of users.

{{lessons}}
