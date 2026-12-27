---
title: "Normalization and transactions"
description: "Chapter 6, lesson 4 of System Design: From Zero to Advanced."
chapter: 6
lesson: 4
---

# Normalization and transactions

{{where}}

## Relational databases to know

### PostgreSQL and MySQL { #s22 data-t=1200 }

The two most popular open source relational databases are PostgreSQL and MySQL. Both are mature, fast, and run some of the largest systems in the world. PostgreSQL is known for rich features and strict correctness. MySQL is known for simplicity and enormous adoption, especially in web applications.

<div class="slide"><table><thead><tr><th scope="col"></th><th scope="col">PostgreSQL</th><th scope="col">MySQL (InnoDB)</th></tr></thead><tbody><tr><td>License</td><td>Open source</td><td>Open source (+ commercial editions)</td></tr><tr><td>Known for</td><td>Rich features, strict correctness</td><td>Simplicity, speed, huge adoption</td></tr><tr><td>Extras</td><td>JSONB, full-text search, extensions</td><td>Mature replication tooling</td></tr><tr><td>Default isolation</td><td>Read committed</td><td>Repeatable read</td></tr><tr><td>Managed cloud options</td><td>Yes (all major clouds)</td><td>Yes (all major clouds)</td></tr></tbody></table></div>

PostgreSQL offers extras like a binary JSON type with indexing, full-text search, and many extensions, such as geographic queries. They have different default isolation levels, as we will see. And every major cloud provider offers both as managed services, where the provider handles backups, patches, and replicas. For a new project, either is an excellent choice. Teams usually pick the one they know best.

## Normalization

### The problem with duplicated data { #s23 data-t=1259 }

Next, a design principle. Look at this single, wide orders table. Ada’s name and email are copied into every one of her orders, and the lamp’s price is copied into every order of a lamp. Now Ada changes her email. Someone updates two rows but misses a third, and the data now disagrees with itself. Which email is correct? And the lamp shows two different prices.

<div class="slide wide"><table><thead><tr><th scope="col">order_id</th><th scope="col">customer</th><th scope="col">customer_email</th><th scope="col">product</th><th scope="col">price</th></tr></thead><tbody><tr><td>1001</td><td>Ada</td><td>ada@mail.example</td><td>Desk lamp</td><td>25.00</td></tr><tr><td>1002</td><td>Ada</td><td>ada@mail.example</td><td>Notebook</td><td>4.00</td></tr><tr><td>1003</td><td>Ada</td><td>ada@OLD.example</td><td>Pen</td><td>1.50</td></tr><tr><td>1004</td><td>Bayo</td><td>bayo@mail.example</td><td>Desk lamp</td><td>24.00</td></tr></tbody></table></div>

Was that a discount, or a mistake? These problems are called update anomalies. When the same fact is stored in many places, the copies eventually drift apart.

### Normalization: one fact, one place { #s24 data-t=1301 }

Normalization fixes this by splitting the table so that each fact is stored in exactly one place. Customers get their own table: Ada’s email lives in one row, and changing it once changes it everywhere. Products get their own table, with the current price. Orders point to their customer with a foreign key.

<figure markdown="span">![Four tables after normalization. Each order points to one customer. Each row in order_items points to one order and one product, and keeps the quantity and the price paid. So a customer’s email and a product’s name are stored only once.](../../assets/fig/06-24.webp){ width=1280 height=454 loading=lazy }</figure>

And because an order can contain many products, we add an `order_items` table. Notice one subtle, deliberate detail: `price_paid`. The price at the moment of purchase is a different fact from the product’s current price, so it is stored with the order item. Copying it is not duplication. It is history.

Database textbooks describe a series of normal forms, first, second, and third normal form. The everyday version is simple: one fact, in one place, identified by a key.

### Denormalization: duplicating on purpose { #s25 data-t=1361 }

But sometimes we deliberately go the other way. A viral post has 5 million likes, and its page is shown a thousand times per second. Counting 5 million rows on every view is far too slow, even with an index. So we denormalize: we store a `like_count` column on the post, and add one each time someone likes it.

<div class="slide sides"><div><b>Normalized</b><small>Count likes when needed</small><ul><li>SELECT COUNT(*) FROM likes WHERE post_id = 10</li><li>Always correct</li><li>Slow for a post with 5 million likes, shown 1,000× per second</li></ul></div><div><b>Denormalized</b><small>Store a counter on the post</small><ul><li>posts.like_count, +1 on every new like</li><li>Reading is instant</li><li>Must keep it in sync — risk of drift</li></ul></div></div>

Reads become instant. The price is that the same fact now lives in two places, the likes table and the counter, and our code must keep them in sync, for example by updating both inside one transaction. The guideline: start normalized, because it is correct and flexible.

Denormalize a specific piece of data when a measured read problem demands it, and document why.

## Transactions

### Why transactions? A bank transfer { #s26 data-t=1415 }

Now, our second hard question. Ada sends 30 dollars to Bayo. That is two changes: subtract 30 from Ada, add 30 to Bayo. What if the server crashes after the first change, but before the second? 30 dollars has vanished from the world.

<figure markdown="span">![30 moves from Ada’s account, which goes from 100 to 70, to Bayo’s account, which should go from 50 to 80. The second step is crossed out. If the system crashes between the two updates, the money is lost.](../../assets/fig/06-26.webp){ width=1280 height=361 loading=lazy }</figure>

Or what if two transfers from Ada’s account run at the same moment, both see 100 dollars, and both succeed, spending money she does not have? A transaction groups several operations into one unit that either completes entirely, or has no effect at all.

### ACID { #s27 data-t=1455 }

Relational databases describe their transaction guarantees with the word ACID. A is for atomicity: all or nothing. If anything fails partway, the database rolls everything back, as if the transaction never started. C is for consistency: every transaction takes the database from one valid state to another, respecting all the rules, like “the balance is never negative”.

<div class="slide"><table><thead><tr><th scope="col">Property</th><th scope="col">Promise</th><th scope="col">In the transfer</th></tr></thead><tbody><tr><td>Atomicity</td><td>All or nothing</td><td>Both updates happen, or neither does</td></tr><tr><td>Consistency</td><td>Rules always hold</td><td>Balance never negative; money not created</td></tr><tr><td>Isolation</td><td>Concurrent transactions don’t interfere</td><td>Two transfers can’t both spend the same $100</td></tr><tr><td>Durability</td><td>Committed means saved</td><td>After ‘OK’, a power cut can’t undo it</td></tr></tbody></table></div>

I is for isolation: transactions running at the same time do not see each other’s half-finished work, so two transfers cannot both spend the same hundred dollars. And D is for durability: once the database says “committed”, the change survives crashes and power cuts. How? Before changing the data files, the database first writes the change to an append-only log on disk, called the write-ahead log.

After a crash, it replays the log. That is the answer to our question about the power cut mid-save.

### How a database keeps data safe on disk { #s28 data-t=1523 }

How does a database achieve durability without being slow? Let’s look inside. When a transaction changes data, the database first appends a description of the change to the write-ahead log, a file that is only ever added to at the end. Appending is fast, even on slow disks.

<figure markdown="span">![How a database survives a crash. First, a transaction writes its change to the write-ahead log on disk. Second, it changes the page in memory. Third, later, the changed pages are written to the data files.](../../assets/fig/06-28.webp){ width=1280 height=487 loading=lazy }</figure>

When the transaction commits, the database makes sure the log record has truly reached the disk. The actual data is organized in fixed-size blocks called pages, kept in a memory area called the buffer cache. The change is applied to the page in memory, which is very fast.

The changed pages are written to the data files later, in the background, in efficient batches. If the power fails before that, nothing is lost: on restart, the database replays the log and rebuilds the missing changes. This is the same idea as an accountant’s journal: record every entry in the journal first, and update the ledger later.

The same log, by the way, is what powers replication to other servers, as we will see in [Chapter 11](../ch11/index.md).

### A transaction that rolls back { #s29 data-t=1599 }

Let’s see atomicity happen. An accounts table, with a check constraint: balance must never go below zero. Ada has 100, Bayo 50. The `transfer` function wraps two updates in a `with` block, which in Python’s SQLite library means one transaction: commit if everything succeeds, roll back if anything fails. Notice we deliberately add to Bayo first, then subtract from Ada.

```{ .python }
import sqlite3
db = sqlite3.connect(":memory:")
db.execute("CREATE TABLE accounts (name TEXT PRIMARY KEY, balance INTEGER CHECK (balance >= 0))")
db.executemany("INSERT INTO accounts VALUES (?, ?)", [("ada", 100), ("bayo", 50)])
db.commit()
def transfer(src, dst, amount):
    try:
        with db:   # one transaction: commit if all succeed, roll back on any error
            db.execute("UPDATE accounts SET balance = balance + ? WHERE name = ?", (amount, dst))
            db.execute("UPDATE accounts SET balance = balance - ? WHERE name = ?", (amount, src))
        print("transfer ok")
    except sqlite3.IntegrityError as e:
        print("rolled back:", e)
transfer("ada", "bayo", 30)
transfer("ada", "bayo", 500)
print(db.execute("SELECT * FROM accounts").fetchall())
```

```{ .text .output title="Output" }
transfer ok
rolled back: CHECK constraint failed: balance >= 0
[('ada', 70), ('bayo', 80)]
```

Transferring 30 works. Then try to transfer 500. Bayo’s balance is increased first, but subtracting 500 from Ada would break the check constraint. The database rejects it, and rolls back the whole transaction, including the addition to Bayo. Final balances: Ada 70, Bayo 80. Money is never created or destroyed. That is atomicity and consistency working together.

### Isolation levels (a first look) { #s30 data-t=1661 }

Perfect isolation is expensive, so databases let you choose a level. Read committed, the default in PostgreSQL, guarantees you never see another transaction’s unfinished changes. Repeatable read, the default for MySQL’s main storage engine, also guarantees that rows you read will not change under you within your transaction. Serializable is the strongest: the result is as if transactions ran one after another. Be careful: the same level name can behave differently in different databases. PostgreSQL’s repeatable read, for example, is stricter than the SQL standard requires, and not the same as MySQL’s. Always check your own database’s documentation.

<div class="slide"><table><thead><tr><th scope="col">Level</th><th scope="col">Protects against</th><th scope="col">Notes</th></tr></thead><tbody><tr><td>Read committed</td><td>Reading others’ uncommitted changes</td><td>PostgreSQL’s default</td></tr><tr><td>Repeatable read</td><td>Data changing between two reads in one transaction</td><td>MySQL InnoDB’s default</td></tr><tr><td>Serializable</td><td>All anomalies: as if transactions ran one at a time</td><td>Safest; may abort and retry more often</td></tr></tbody></table></div>

It is the safest, but under heavy contention more transactions are aborted and must be retried. For now, remember that weaker levels allow subtle race conditions, so code that must never oversell or double-spend needs careful design. [Chapter 14](../ch14/index.md) explores exactly that.

### Locks and deadlocks { #s31 data-t=1715 }

How does isolation work? Often with locks. When a transaction updates a row, it locks that row until it commits, and other transactions wanting to change the same row must wait. Transaction A transfers from Ada to Bayo, and locks Ada’s row first. At the same moment, transaction B transfers from Bayo to Ada, and locks Bayo’s row first.

<figure markdown="span">![A deadlock. Transaction A locks Ada’s row, and transaction B locks Bayo’s row. Then A wants Bayo’s row and must wait, and B wants Ada’s row and must wait. The database notices, stops B so that it can try again later, and A continues.](../../assets/fig/06-31.webp){ width=1280 height=496 loading=lazy }</figure>

Then A needs Bayo’s row, and waits. And B needs Ada’s row, and waits. Each is waiting for the other, forever. This is called a deadlock. Databases detect it, abort one of the transactions with an error, and let the other continue. Two practical lessons. First, application code must be ready to retry a transaction that was aborted.

Second, you can avoid many deadlocks by always locking rows in the same order, for example, lowest account ID first. And keep transactions short, so locks are held briefly.

### Quick check

{{ask 6/4}}
