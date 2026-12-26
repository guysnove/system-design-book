---
title: "Shard keys and queries"
description: "Chapter 11, lesson 3 of System Design: From Zero to Advanced."
chapter: 11
lesson: 3
---

# Shard keys and queries

{{where}}

### Choosing a shard key { #s18 data-t=1016 }

The shard key is the most important decision in sharding, and it is very hard to change later. A good key has three properties. First, high cardinality: many distinct values, so data can spread finely. User ID has millions of values. Country has only a couple of hundred, and one big country would produce one enormous shard. Second, it spreads writes evenly.

<div class="slide"><table><thead><tr><th scope="col">Candidate key</th><th scope="col">Verdict</th><th scope="col">Why</th></tr></thead><tbody><tr><td>user_id</td><td>✓ good</td><td>High cardinality; most queries are ‘for this user’</td></tr><tr><td>country</td><td>✗ bad</td><td>Few values; one big country = one huge shard</td></tr><tr><td>created_at (date)</td><td>✗ bad</td><td>All of today’s writes hit one shard</td></tr><tr><td>order_id (for orders)</td><td>~ depends</td><td>Even spread, but ‘my orders’ hits every shard</td></tr><tr><td>customer_id (for orders)</td><td>✓ often best</td><td>‘My orders’ on one shard; even spread</td></tr></tbody></table></div>

A creation date fails badly: all of today’s writes land on today’s shard, while the others sit idle. Third, and most important, it matches the most common queries, so they touch only one shard. For orders, sharding by order ID spreads data evenly, but the frequent query, show my orders, must ask every shard.

Sharding by customer ID keeps all of a customer’s orders together, so that query hits exactly one shard. Rule: choose the key that most of your important queries include.

### Keep related data together { #s19 data-t=1083 }

A powerful trick is to shard several related tables by the same key, so that everything belonging to one user lands on the same shard: their user row, their orders, their addresses. Now, the queries that matter most, show my orders with their addresses, can still use ordinary joins, and a change touching only one user’s data is an ordinary, single-shard transaction.

<figure markdown="span">![Picture: Keep related data together. It shows: users row; user 981; orders; Shard 12; JOINs and transactions stay on ONE shard; customer\_id 981; everything for user 981; addresses; user\_id 981](../../assets/fig/11-19.webp){ width=1280 height=561 loading=lazy }</figure>

This is called co-location, and some databases make it explicit, with features like interleaved or co-located tables. Most of the pain of sharding disappears when the operations that must be fast and atomic stay within one shard.

### How a query finds its shard { #s20 data-t=1130 }

When the application needs user 981, something must translate the key into a shard. That routing logic can live in three places: in a library inside the application, in a proxy between the application and the databases, such as Vitess for MySQL, or inside the database itself, in systems designed for sharding, like Cassandra, MongoDB, or CockroachDB.

<figure markdown="span">![Picture: How a query finds its shard. It shows: Shard 1; user 981; only shard 2; Shard router; App server; Shard 2; hash(user\_id) › shard; Shard 3](../../assets/fig/11-20.webp){ width=1280 height=681 loading=lazy }</figure>

Here, the router computes the hash, and sends the query only to shard two. The goal is that almost every query includes the shard key, and touches exactly one shard. Those queries are fast, and they scale perfectly as shards are added. Queries without the shard key are the expensive exception, and we will see them next.

### Queries without the shard key: scatter-gather { #s21 data-t=1184 }

Now a query that does not include the shard key, like an admin searching for users named Ada. The router has no idea which shard holds them, so it sends the query to every shard, and combines the answers. This is called scatter-gather.

<figure markdown="span">![Picture: Queries without the shard key: scatter-gather. It shows: Every shard does work —; cost grows with shard count; Shard 1; Latency = the slowest shard; Sorting/limits must be merged; in the router; Fix: a secondary index keyed; Admin search; Router; differently, or a search; users named Ada’; ask ALL shards; Shard 2; system (Ch 22); Shard 3](../../assets/fig/11-21.webp){ width=1280 height=516 loading=lazy }</figure>

It works, but with a hundred shards, one query becomes a hundred queries, and its latency is that of the slowest shard. Sorting and limits must be merged in the router. If such queries are rare, like admin tools, that is fine.

If they are frequent, we build a second structure keyed by what we search for: for example, a separate table mapping email to user ID, itself sharded by email, or a search system, as in [Chapter 22](../ch22/index.md). Designing shards means designing for the queries you will run thousands of times per second.

### Strategies for data that spans shards { #s22 data-t=1241 }

For data that genuinely spans shards, there are several strategies. Co-locate what belongs together, as we just saw. For small tables that rarely change, like countries, currencies, or product categories, simply keep a full copy on every shard, so joins with them stay local. These are called reference, or broadcast, tables.

<div class="slide"><table><thead><tr><th scope="col">Strategy</th><th scope="col">How</th><th scope="col">Good for</th></tr></thead><tbody><tr><td>Co-locate</td><td>Shard related tables by the same key</td><td>Per-user data</td></tr><tr><td>Reference tables</td><td>Copy small, rarely-changing tables to every shard</td><td>Countries, currencies, product categories</td></tr><tr><td>Denormalize</td><td>Store the needed fields with the row</td><td>Author name on each post</td></tr><tr><td>Application join</td><td>Query two shards, combine in code</td><td>Occasional lookups</td></tr><tr><td>Separate analytics store</td><td>Copy everything to a warehouse</td><td>Reports across all users (Ch 23)</td></tr></tbody></table></div>

Denormalize: store the author’s name directly with each post, accepting the update cost from [Chapter 6](../ch06/index.md). Join in the application for occasional lookups. And for reports across all users, do not query the shards at all: copy the data into an analytics warehouse designed for such questions, as [Chapter 23](../ch23/index.md) explains.

### Quick check

{{ask 11/3}}
