---
title: "NoSQL, and how to choose"
description: "Chapter 6, lesson 6 of System Design: From Zero to Advanced."
chapter: 6
lesson: 6
---

# NoSQL, and how to choose

{{where}}

## NoSQL

### Why NoSQL databases appeared { #s36 data-t=2011 }

Relational databases are excellent general-purpose tools. But in the 2000s, companies like Google, Amazon, and Facebook hit their limits. Their data and traffic had outgrown what one relational server could handle, and spreading a relational database across many machines, with joins and transactions, is very hard. Some of their data did not fit neatly into fixed tables either.

<div class="slide"><p class="intro">In the 2000s, some companies hit limits of a single relational server:</p><ol><li>Scale: data and traffic too big for one machine</li><li>Shape: data that doesn’t fit neatly into fixed tables</li><li>Speed for one access pattern: e.g. ‘get everything for key X’</li><li>Availability across many machines and data centers</li></ol></div>

Often, they needed extreme speed for one particular access pattern, such as fetching everything about one user by key, and they needed to stay available across many machines and data centers. Designs such as Google’s Bigtable and Amazon’s Dynamo, described in influential research papers, inspired a family of databases now called NoSQL.

The name originally suggested “no SQL”, and today is usually read as “not only SQL”. These databases trade some relational features for scale, flexibility, or speed.

### The four NoSQL families { #s37 data-t=2081 }

NoSQL databases come in four main families. Key-value stores are the simplest: give a key, get back a value, like a giant dictionary. Redis and Amazon’s DynamoDB are examples. They are extremely fast for sessions, caches, and shopping carts. Document databases, like MongoDB, store JSON-like documents. Each document can have a different shape, and you can query fields inside them.

<div class="slide wide"><table><thead><tr><th scope="col">Family</th><th scope="col">Data model</th><th scope="col">Examples</th><th scope="col">Great for</th></tr></thead><tbody><tr><td>Key-value</td><td>key → value (opaque blob)</td><td>Redis, DynamoDB</td><td>Sessions, caches, carts</td></tr><tr><td>Document</td><td>key → JSON-like document</td><td>MongoDB</td><td>Profiles, catalogs, varied shapes</td></tr><tr><td>Wide-column</td><td>partition → sorted rows</td><td>Cassandra, ScyllaDB</td><td>Huge write volumes, time series, feeds</td></tr><tr><td>Graph</td><td>nodes + relationships</td><td>Neo4j</td><td>Social graphs, recommendations, fraud</td></tr></tbody></table></div>

Wide-column stores, like Cassandra, spread enormous amounts of data across many machines, organized by a partition key, with rows sorted inside each partition. They excel at heavy write volumes. And graph databases, like Neo4j, store nodes and the relationships between them, making questions like “friends of my friends who like jazz” natural and fast. Each family is a specialist. Each is excellent at its own access pattern, and awkward at others.

### Key-value design: a shopping cart { #s38 data-t=2150 }

Let’s make key-value concrete with a shopping cart. The key is a string that encodes what the value is: `cart:user:981`. The value is the whole cart. The store does not care what is inside. The operations are tiny: get the cart, set the cart, and set an expiry so abandoned carts disappear automatically after 30 days.

```{ .text title="Key" }
cart:user:981
```

```{ .json title="Value" }
{ "items": [ { "product_id": 42, "qty": 2 } ], "updated": "2026-11-03T18:04:05Z" }
```

```{ .text title="Operations" }
GET cart:user:981          → whole cart in ~1 ms
SET cart:user:981 {…}      → replace it
EXPIRE cart:user:981 30d   → forget abandoned carts automatically
```

Each takes about a millisecond, and the store can handle huge numbers of them. What you cannot do is ask “Which carts contain product 42?” The store only knows keys. That is the trade-off of key-value: blazing speed for known keys, almost no flexibility for other questions.

### Graph databases: questions about connections { #s39 data-t=2199 }

Graph databases are built for questions about connections. Suppose we ask for friends of my friends who like jazz. In SQL, that is a join of follows with follows, then with likes. Each extra hop adds another join, and paths of five or six hops become slow and hard to write.

<div class="slide sides"><div><b>In SQL</b><small>Friends of friends who like jazz</small><ul><li>Join follows to follows to likes…</li><li>Each extra ‘hop’ adds another self-join</li><li>Deep paths get slow and hard to write</li></ul></div><div><b>In a graph query (Cypher)</b><small>Same question</small><ul><li>MATCH (me)-[:FOLLOWS]-&gt;()-[:FOLLOWS]-&gt;(f)</li><li>-[:LIKES]→(:Genre {name:'jazz'})</li><li>Hops are followed directly, like pointers</li></ul></div></div>

In a graph database like Neo4j, the same question is written as a pattern, in a query language called Cypher: me, follows someone, who follows f, who likes the genre jazz. Relationships are stored as direct links, so following them is fast, even many hops deep. Graph databases shine for recommendations, fraud detection, and network analysis. For ordinary records and transactions, a relational database is still simpler.

### MongoDB in a little more detail { #s40 data-t=2256 }

Let’s look a little closer at the two NoSQL databases that you will meet most in this book. MongoDB stores documents in collections, roughly like rows in tables. Internally, documents are stored in a binary form of JSON called BSON. Flexible schema does not mean no schema.

<div class="slide"><p class="intro">Key ideas when you use MongoDB:</p><ol><li>Collections of JSON-like documents (stored as BSON)</li><li>Schema-flexible — but you still need a schema, enforced by your code or validation rules</li><li>Secondary indexes, just like relational databases</li><li>Replica sets for availability; sharding for scale</li></ol></div>

Your application still expects certain fields, so the schema moves from the database into your code, or into MongoDB’s optional validation rules. Without discipline, a collection fills with documents of slightly different shapes, and bugs follow. MongoDB supports secondary indexes, just like relational databases, so the same index thinking applies.

For [availability](../../glossary.md#availability){.term}, it runs as a replica set: one primary and copies on other machines. For scale, it can shard collections across machines, which we study in [Chapter 11](../ch11/index.md).

### The document model (MongoDB) { #s41 data-t=2320 }

Here is the document model. In MongoDB, a post can be one document that contains everything shown on its page: the author’s name, the body, a list of tags, and even the comments, nested inside. Reading the whole post page is one fast lookup. No joins. Queries can reach inside documents, here finding posts tagged “databases”.

```{ .json title="One document in the ‘posts’ collection" }
{
  "_id": "p10",
  "author": { "id": 1, "name": "Ada" },
  "body": "Learning SQL",
  "tags": ["databases", "beginners"],
  "comments": [ { "by": "Bayo", "text": "Nice!" }, { "by": "Chen", "text": "Same!" } ]
}
```

```{ .js title="Query" }
db.posts.find({ "tags": "databases" }).sort({ "_id": -1 }).limit(20)
```

The trade-offs: the author’s name is now copied into every post, so renaming Ada means updating many documents, the same anomaly we just learned about. And documents have size limits, so a post with a million comments cannot hold them all inside.

Document databases shine when data is naturally self-contained, like a product with many varied attributes, and when you mostly read it as a whole.

### Wide-column (Cassandra): design for the query { #s42 data-t=2378 }

Cassandra looks like SQL on the surface, but you design differently. Instead of normalizing first and querying later, you start from the question, and build a table for it. Here the question is: a user’s newest posts. The partition key is `user_id`: all of one user’s posts live together, on the same set of machines.

```{ .sql title="Table designed for one question: ‘a user’s newest posts’" }
CREATE TABLE posts_by_user (
  user_id    bigint,
  created_at timestamp,
  post_id    uuid,
  body       text,
  PRIMARY KEY ((user_id), created_at, post_id)
) WITH CLUSTERING ORDER BY (created_at DESC);
```

```{ .sql title="The query it makes fast" }
SELECT body FROM posts_by_user WHERE user_id = 1 LIMIT 20;
```

Inside the partition, rows are sorted by `created_at`, newest first. So the query “user 1’s newest 20 posts” reads one partition, already in order. It is fast no matter how many billions of posts exist, and Cassandra can spread partitions across hundreds of machines.

The cost: there are no joins, and if you also need posts by tag, you build and maintain a second table holding the same posts organized by tag. Data is duplicated on purpose, one table per query. That is the opposite of normalization, and it is the price of massive scale.

### Cassandra: a ring of equal nodes { #s43 data-t=2445 }

Cassandra is built from equal nodes arranged in a logical ring. Each partition key is hashed to a position on the ring, which decides which nodes own that partition. With a replication factor of three, every partition is stored on three different nodes. There is no single leader.

<figure markdown="span">![Four database nodes, A, B, C and D, form a ring. The app writes user 1 to node A. Each key belongs to a place on the ring, and its data is stored on 3 nodes. There is no single leader, so any node can take a request. For each query you choose how many nodes must answer.](../../assets/fig/06-43.webp){ width=1280 height=479 loading=lazy }</figure>

Any node can accept a request and forward it to the right replicas, so losing one machine does not stop the cluster. And consistency is tunable for each query: wait for one replica, for a majority, called a quorum, or for all of them. Waiting for fewer is faster, but may return slightly older data.

These ideas, hashing to a ring, replication, and quorums, are central to distributed systems, and Chapters 10 and 11 explain them properly.

## Choosing

### Relational vs NoSQL { #s44 data-t=2501 }

Let’s compare honestly. Relational databases enforce a fixed schema, model relationships with joins and foreign keys, and offer strong transactions across many rows. NoSQL databases usually have flexible schemas, embed or duplicate related data, and often limit transactions to a single item, although several now support more.

<div class="slide"><table><thead><tr><th scope="col"></th><th scope="col">Relational (PostgreSQL, MySQL)</th><th scope="col">NoSQL (varies by family)</th></tr></thead><tbody><tr><td>Schema</td><td>Fixed, enforced by the database</td><td>Flexible; often enforced by the app</td></tr><tr><td>Relationships</td><td>Joins + foreign keys</td><td>Embed or duplicate; few joins</td></tr><tr><td>Transactions</td><td>Strong ACID, multi-row</td><td>Often per item; some support more</td></tr><tr><td>Scaling</td><td>Vertical first; sharding is work</td><td>Many are built to spread across nodes</td></tr><tr><td>Queries</td><td>Ad-hoc questions are easy</td><td>Fast for planned access patterns</td></tr></tbody></table></div>

Relational databases traditionally scale up on one bigger machine first, and splitting them across machines takes real work. Many NoSQL systems were designed from the start to spread data across many nodes. And relational databases make new, unplanned questions easy, while NoSQL databases are fastest for the access patterns you planned for.

The lines have blurred: PostgreSQL stores JSON documents, MongoDB supports multi-document transactions, and distributed SQL databases exist. Choose by requirements, not fashion.

### Choosing the right database { #s45 data-t=2572 }

So how do you choose? If you handle money, orders, or inventory, where correctness matters most, choose a relational database. And if you are not sure yet, which is common early on, a relational database like PostgreSQL is the safe default. It handles a wide range of workloads well, and scales further than most products ever need.

<div class="slide"><table><thead><tr><th scope="col">If you need…</th><th scope="col">Start with</th></tr></thead><tbody><tr><td>Money, orders, inventory; strong correctness</td><td>Relational (PostgreSQL / MySQL)</td></tr><tr><td>Not sure yet; a typical web app</td><td>Relational — the safe default</td></tr><tr><td>Very fast lookups by key, short-lived data</td><td>Key-value (Redis)</td></tr><tr><td>Self-contained records with varied fields</td><td>Document (MongoDB)</td></tr><tr><td>Massive write volume, simple known queries</td><td>Wide-column (Cassandra)</td></tr><tr><td>Questions about connections</td><td>Graph (Neo4j)</td></tr></tbody></table></div>

Reach for a specialist when a requirement points to it: very fast key lookups for short-lived data, self-contained records with varied fields, massive write volumes with simple known queries, or questions about connections. Many large systems use several databases, each for the data it suits best.

That approach is called polyglot persistence, and it adds operational work, so each extra database must earn its place.

### Other kinds of storage you’ll meet { #s46 data-t=2631 }

Databases are not the only storage in a system. Object storage holds files, like photos, videos, and backups, cheaply and durably. Never put large files inside a relational database row. Store them in object storage, and keep only their address in the database. Caches hold temporary copies of hot data. Search indexes power text search. Warehouses and lakes hold history for analytics.

<div class="slide"><table><thead><tr><th scope="col">Storage</th><th scope="col">Holds</th><th scope="col">Chapter</th></tr></thead><tbody><tr><td>Object storage (e.g. S3)</td><td>Files: photos, videos, backups</td><td>16, 21</td></tr><tr><td>Cache (e.g. Redis)</td><td>Temporary copies of hot data</td><td>7</td></tr><tr><td>Search index (e.g. OpenSearch)</td><td>Text search and ranking</td><td>22</td></tr><tr><td>Data warehouse / lake</td><td>Analytics over huge history</td><td>23</td></tr><tr><td>Vector database</td><td>Embeddings for AI search</td><td>24</td></tr></tbody></table></div>

And vector databases support AI search. Each has its own chapter later. A real system picks the right store for each kind of data.

### Quick check

{{ask 6/6}}
