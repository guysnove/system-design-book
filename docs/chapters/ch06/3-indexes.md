---
title: "Indexes"
description: "Chapter 6, lesson 3 of System Design: From Zero to Advanced."
chapter: 6
lesson: 3
---

# Indexes

{{where}}

### Indexes: the book index analogy { #s16 data-t=856 }

Now, the answer to our first hard question. How do you find Ada’s posts among 2 billion? Without help, the database must perform a full table scan: read every single row and check its user ID. Like finding every mention of [TCP](../../glossary.md#tcp){.term} in a textbook by reading every page.

<div class="slide sides"><div><b>Without an index</b><small>Full table scan</small><ul><li>Read every page of the book to find ‘TCP’</li><li>Database reads every row: O(n)</li><li>2 billion rows → far too slow</li></ul></div><div><b>With an index</b><small>Look it up</small><ul><li>Back-of-book index: ‘TCP … pages 41, 87’</li><li>Sorted structure (B-tree) → a few steps</li><li>Finds rows among billions in milliseconds</li></ul></div></div>

A book solves this with an index at the back: a sorted list of terms, each with the pages where it appears. A database index is the same idea. It is a separate, sorted structure, most often a B-tree, that maps a column’s values to the rows containing them.

Because it is sorted and organized as a shallow tree, the database finds any value in a handful of steps, even among billions of rows.

### Inside a B-tree index (simplified) { #s17 data-t=909 }

Here is a simplified picture of a B-tree. The top node, the root, splits the key range: user IDs below 500 go left, the rest go right. Each lower node splits its range again. And the bottom nodes, called leaves, point to where the rows actually live.

<figure markdown="span">![A B-tree index, shown as a tree with three levels. The root splits the numbers at 500. The next level splits again at 250 and 750. The bottom level has four blocks of user IDs in order, which point to the rows. To find an ID, the database follows one path from top to bottom.](../../assets/fig/06-17.webp){ width=1280 height=564 loading=lazy }</figure>

To find user 342: the root says “go left”, the next node says “250 to 499”, and the leaf lists the rows. Three steps. Real B-tree nodes hold hundreds of keys each, so even a billion rows need only about four or five levels. And because leaves are kept in sorted order, ranges, like posts created this week, are fast too.

### Measuring an index on one million rows { #s18 data-t=960 }

Let’s measure it. We create a posts table with 1 million rows, each with a random user ID between 1 and 100,000. The `timed` function runs a query and measures how long it takes. Our query finds all posts by user 4242. `EXPLAIN QUERY PLAN` asks the database how it intends to run the query.

```{ .python }
import random, sqlite3, time
random.seed(1)
db = sqlite3.connect(":memory:")
db.execute("CREATE TABLE posts (id INTEGER PRIMARY KEY, user_id INTEGER, body TEXT)")
db.executemany("INSERT INTO posts (user_id, body) VALUES (?, ?)",
               ((random.randint(1, 100_000), "hi") for _ in range(1_000_000)))
def timed(q):
    t = time.perf_counter(); n = len(db.execute(q).fetchall())
    return n, (time.perf_counter() - t) * 1000          # rows found, milliseconds
q = "SELECT * FROM posts WHERE user_id = 4242"
print(db.execute("EXPLAIN QUERY PLAN " + q).fetchone()[3], timed(q))
db.execute("CREATE INDEX idx_posts_user ON posts(user_id)")
print(db.execute("EXPLAIN QUERY PLAN " + q).fetchone()[3], timed(q))
```

```{ .text .output title="Output" }
SCAN posts (14, 36.84623599997394)
SEARCH posts USING INDEX idx_posts_user (user_id=?) (14, 0.08174799995686044)
```

Without an index, the plan says `SCAN posts`: read every row. It found 14 posts in about 37 milliseconds on this machine. Now we create an index on user ID, and run the same query. The plan changes to `SEARCH`, using the index. Same 14 posts, in about 0.08 milliseconds. Roughly 400 times faster, and the gap grows as the table grows. Exact timings vary by machine, but the shape of this result is universal.

{{simulation}}

### Reading a query plan (PostgreSQL) { #s19 data-t=1024 }

On a real server database like PostgreSQL, `EXPLAIN ANALYZE` runs the query and shows the plan the database chose, with timings. Read it from the inside out. Here: an index scan, using our composite index on `user_id` and `created_at`, with the condition user ID equals 42, returning 20 rows in hundredths of a millisecond.

```{ .text title="EXPLAIN ANALYZE SELECT * FROM posts WHERE user_id = 42 ORDER BY created_at DESC LIMIT 20;" }
Limit  (actual time=0.031..0.052 rows=20)
  ->  Index Scan using posts_user_created_idx on posts
        Index Cond: (user_id = 42)
        (actual time=0.030..0.049 rows=20)
Planning Time: 0.11 ms   Execution Time: 0.07 ms
```

```{ .text title="Warning signs" }
Seq Scan on a big table · rows estimated 10 vs actual 2,000,000 · Sort with huge row counts
```

The limit stops early, because the index already delivers rows in the right order, so no sorting is needed. This is what a healthy plan looks like. Warning signs to look for: a sequential scan, which is PostgreSQL’s name for a full table scan, on a big table.

Estimated row counts wildly different from actual ones, which means the planner’s statistics are out of date. Or a sort over millions of rows. Reading plans is a skill that improves with practice, and it is the single most useful database debugging tool.

### Indexes are not free { #s20 data-t=1092 }

If indexes are so fast, why not index every column? Because every index is a trade-off. Reads that filter, join, or sort on the indexed columns become much faster. But every insert, update, and delete must now also update every index on that table, so writes get slower. And each index uses disk space and memory.

<div class="slide"><p class="intro">Every index is a trade-off:</p><ol><li>Faster reads that filter, join, or sort on the indexed columns</li><li>Slower writes: every INSERT/UPDATE must also update each index</li><li>Extra disk and memory</li><li>So: index the columns your important queries actually use</li></ol></div>

So the rule is: start from the queries your application actually runs, especially the frequent and important ones, and add the indexes those queries need. Then check with `EXPLAIN` that the database really uses them. For a read-heavy app, generous indexing pays off. For a write-heavy app, every extra index has a real cost.

### Composite indexes and column order { #s21 data-t=1143 }

An index can cover several columns, called a composite index, and the order of the columns matters. Take an index on `user_id`, then `created_at`. It is like a phone book sorted by last name, then first name. The query “user 1’s posts, newest first” is perfect: jump to user 1, and the posts are already in date order.

<div class="slide"><table><thead><tr><th scope="col">Query</th><th scope="col">Index on (user_id, created_at)</th><th scope="col">Why</th></tr></thead><tbody><tr><td>WHERE user_id = 1 ORDER BY created_at DESC</td><td>✓ perfect</td><td>Equality, then sorted range</td></tr><tr><td>WHERE user_id = 1</td><td>✓ uses it</td><td>Leftmost column</td></tr><tr><td>WHERE created_at &gt; ‘2026-11-01’</td><td>✗ can’t use well</td><td>Skips the first column</td></tr><tr><td>WHERE user_id = 1 AND created_at &gt;…</td><td>✓ perfect</td><td>Both, in order</td></tr></tbody></table></div>

Filtering on user ID alone still works, because it is the leftmost column. But filtering only by date cannot use this index well, just as a phone book sorted by last name cannot help you find everyone named Ada. The rule: put columns tested for equality first, then the column used for ranges or sorting. Our profile page query, a user’s newest posts, needs exactly this index.

### Quick check

{{ask 6/3}}
