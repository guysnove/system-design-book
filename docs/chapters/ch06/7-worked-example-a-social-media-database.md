---
title: "Worked example: a social media database"
description: "Chapter 6, lesson 7 of System Design: From Zero to Advanced."
chapter: 6
lesson: 7
---

# Worked example: a social media database

{{where}}

### The task: a social media database: requirements { #s47 data-t=2674 }

This chapter’s worked example: the database for a social media app. As always, requirements first, and for databases, especially the access patterns: which questions will the app ask most often? Users sign up and view profiles with their newest posts. They write posts and comment. They follow other users, and see a home feed of posts from people they follow.

<div class="slide"><p class="intro">Users can… (and the access patterns that follow):</p><ol><li>Sign up, and view a profile with their newest posts</li><li>Write posts, and comment on posts</li><li>Follow other users; see a home feed of followed users’ posts</li><li>Like posts; see like and comment counts</li><li>Scale: 10M users, 2M posts/day, reads &gt; writes</li></ol></div>

They like posts, and every post shows its like and comment counts. Our estimate, using [Chapter 4](../ch04/index.md)’s methods: 10 million users, 2 million new posts per day, and far more reads than writes. We will design a relational schema first, which is the right starting point, and then discuss what changes at larger scale.

### A repeatable data-modeling process { #s48 data-t=2726 }

Before the steps of our example, here is a repeatable process you can use for any schema. It turns a blank page into a design. List the entities and their attributes, then draw the relationships between them, noting which are one-to-many and which are many-to-many.

<div class="slide"><p class="intro">Use these steps for any new schema:</p><ol><li>List the entities (nouns) and their attributes</li><li>Draw the relationships: one-to-many, many-to-many</li><li>Write the important queries (access patterns)</li><li>Choose keys, constraints, and indexes to serve them</li><li>Estimate sizes and rates; decide what to denormalize or move elsewhere</li></ol></div>

Write the important queries, the access patterns, and then choose keys, constraints, and indexes to serve exactly those queries. Finally, estimate sizes and rates, and decide what, if anything, to denormalize, cache, or move to a specialized store. We will now follow this process for the social app.

### Step 0: A quick size estimate { #s49 data-t=2770 }

Before designing, a quick estimate with [Chapter 4](../ch04/index.md)’s method. 2 million posts a day at about 500 bytes is one gigabyte. 6 million comments at 300 bytes is 1.8. 40 million likes are small, but numerous, about 3.2 gigabytes with their index. In total, about 6 gigabytes per day, or 2.2 terabytes per year.

<div class="slide sums"><p>Posts: 2M/day × ~500 B = 1 GB/day · comments: 6M/day × ~300 B = 1.8 GB/day</p><p>Likes: 40M/day × ~40 B × 2 (row + index) ≈ 3.2 GB/day</p><p class="key">Total ≈ 6 GB/day ≈ 2.2 TB/year (before copies and other indexes)</p><p>Like writes: 40M ÷ 86,400 ≈ 460/s · peak × 5 ≈ 2,300/s</p><p class="key">Feed loads: 10M users × 10/day = 100M ÷ 86,400 ≈ 1,160/s · peak ≈ 5,800/s</p></div>

Likes produce the most writes: about 460 per second on average, 2,300 at peak. Feed loads are the most frequent reads: almost 6,000 per second at peak. These numbers say a single, well-tuned PostgreSQL server can be the source of truth at the start, as long as we add caching and read-only copies for the heavy reads. That shapes everything that follows.

### Step 1: Entities and relationships { #s50 data-t=2828 }

Step one: entities and relationships. Users write posts: one-to-many, with a `user_id` foreign key on `posts`. Comments belong to a post, and are written by a user, so a comment has two foreign keys. Following is many-to-many between users and users. A `follows` table holds pairs: `follower_id` and `followee_id`, both pointing to users. And likes are many-to-many between users and posts. Five tables cover every requirement.

<figure markdown="span">![Five tables. Posts point to users, their authors. Comments point to a post and to a user. Likes point to a user and to a post. Follows point to users twice: the follower, and the person followed.](../../assets/fig/06-50.webp){ width=1280 height=525 loading=lazy }</figure>

### Step 2: The schema (PostgreSQL) { #s51 data-t=2865 }

Step two: the schema, written for PostgreSQL. Users have a generated ID, a name, and a unique email. Posts reference their author. Notice the two denormalized counters on `posts`, `like_count` and `comment_count`, which we will justify in a moment. Comments reference both a post and a user.

```{ .sql title="Users, posts, comments" }
CREATE TABLE users    (id BIGSERIAL PRIMARY KEY, name TEXT NOT NULL, email TEXT NOT NULL UNIQUE,
                       created_at TIMESTAMPTZ NOT NULL DEFAULT now());
CREATE TABLE posts    (id BIGSERIAL PRIMARY KEY, user_id BIGINT NOT NULL REFERENCES users(id),
                       body TEXT NOT NULL, like_count INT NOT NULL DEFAULT 0,
                       comment_count INT NOT NULL DEFAULT 0, created_at TIMESTAMPTZ NOT NULL DEFAULT now());
CREATE TABLE comments (id BIGSERIAL PRIMARY KEY, post_id BIGINT NOT NULL REFERENCES posts(id),
                       user_id BIGINT NOT NULL REFERENCES users(id), body TEXT NOT NULL,
                       created_at TIMESTAMPTZ NOT NULL DEFAULT now());
```

```{ .sql title="Follows, likes — composite primary keys" }
CREATE TABLE follows (follower_id BIGINT REFERENCES users(id), followee_id BIGINT REFERENCES users(id),
                      created_at TIMESTAMPTZ NOT NULL DEFAULT now(), PRIMARY KEY (follower_id, followee_id));
CREATE TABLE likes   (user_id BIGINT REFERENCES users(id), post_id BIGINT REFERENCES posts(id),
                      PRIMARY KEY (user_id, post_id));
```

Follows and likes use composite primary keys: the pair of IDs is the key. This has a lovely side effect. The database itself makes it impossible for a user to like the same post twice, or follow the same person twice, because the second insert would violate the primary key. The rule is enforced in one place, for every application, forever.

### Changing the schema safely: migrations { #s52 data-t=2917 }

Requirements change, so schemas change. Each change is written as a numbered script called a migration, kept in the code repository, and applied in order to every environment. But on a live table with billions of rows, careless changes can lock the table for hours. So teams change schemas in small, safe steps. Suppose we add a visibility setting to posts.

```{ .sql title="Migration 0007 — add a ‘visibility’ setting to posts" }
-- step 1 (safe): add a nullable column — instant, no table rewrite
ALTER TABLE posts ADD COLUMN visibility TEXT;
-- step 2: deploy app code that writes visibility for new posts
-- step 3: backfill old rows in small batches
UPDATE posts SET visibility = 'public' WHERE visibility IS NULL AND id BETWEEN 1 AND 100000;
-- step 4: when every row is filled, add the constraint
ALTER TABLE posts ALTER COLUMN visibility SET NOT NULL;
```

Step one: add the column as nullable, which is nearly instant. Step two: deploy code that fills it for new posts. Step three: fill in old rows in small batches, so the database never locks too much at once. Step four: when every row has a value, add the `NOT NULL` rule.

This careful style is called expand and contract, and it lets the application keep running throughout. We will see it again in [Chapter 17](../ch17/index.md).

### Step 3: The important queries { #s53 data-t=2975 }

Step three: write the important queries. The profile: a user’s newest 20 posts, with their counts. The `$1` is a parameter, filled in safely by the database driver. The post page: its comments, oldest first, joined with users to show each commenter’s name. And the home feed: join posts with follows, keeping posts whose author I follow, newest first.

```{ .sql title="Profile: a user’s newest posts" }
SELECT id, body, like_count, comment_count, created_at FROM posts
WHERE user_id = $1 ORDER BY created_at DESC LIMIT 20;
```

```{ .sql title="Post page: its comments, oldest first" }
SELECT c.body, u.name FROM comments c JOIN users u ON u.id = c.user_id
WHERE c.post_id = $1 ORDER BY c.created_at LIMIT 50;
```

```{ .sql title="Home feed: newest posts from people I follow" }
SELECT p.* FROM posts p JOIN follows f ON f.followee_id = p.user_id
WHERE f.follower_id = $1 ORDER BY p.created_at DESC LIMIT 20;
```

Writing queries before choosing indexes is the right order, because indexes exist to serve queries.

### Step 4: Indexes for those queries { #s54 data-t=3013 }

Step four: indexes, one per important query. `posts` by `user_id` then `created_at`, newest first, serves the profile, exactly the composite index we discussed. `comments` by `post_id` then `created_at` serves the post page. The primary key of `follows` already starts with `follower_id`, so “Who do I follow?” is fast.

<div class="slide"><table><thead><tr><th scope="col">Index</th><th scope="col">Serves</th></tr></thead><tbody><tr><td>posts (user_id, created_at DESC)</td><td>Profile page; feed’s join on author</td></tr><tr><td>comments (post_id, created_at)</td><td>Post page comments in order</td></tr><tr><td>follows PRIMARY KEY (follower_id, followee_id)</td><td>Who do I follow? (feed)</td></tr><tr><td>follows (followee_id, follower_id)</td><td>Who follows me? (follower lists)</td></tr><tr><td>likes PRIMARY KEY (user_id, post_id)</td><td>Did I already like this?</td></tr></tbody></table></div>

For the reverse question, “Who follows me?”, we add a second index in the other order. And the primary key of `likes` answers “Did I already like this?” instantly. Notice we did not index everything. Every index is justified by a real query.

### Step 5: Liking a post, safely { #s55 data-t=3058 }

Step five: let’s write the like operation carefully, because it touches the denormalized counter. Begin a transaction. Insert the like. If the primary key says this user already liked the post, we stop: nothing changes. Otherwise, increase the counter with `like_count = like_count + 1`.

<figure markdown="span">![Liking a post in one transaction. The app server begins, and inserts a like for user 981 and post 10. If the database says duplicate key, the user already liked it, so stop. If it is new, the app adds one to the like count and commits. Both changes happen, or neither.](../../assets/fig/06-55.webp){ width=1280 height=445 loading=lazy }</figure>

Notice we do not read the count into the application, add one, and write it back. If two people liked the post at the same moment, both would read 100, and both would write 101, losing a like. The database does the addition itself, safely. Then commit: both changes happen, or neither. The counter can never drift from the `likes` table.

### Step 5a: Adding a comment { #s56 data-t=3108 }

Adding a comment follows the same pattern as a like. In one transaction, insert the comment and increase the post’s comment count, then commit. After the commit, and only then, publish a “comment added” event to a queue, so a separate worker can notify the post’s author. If the transaction failed, no notification is sent about a comment that does not exist.

<figure markdown="span">![Adding a comment. In one transaction, the app server inserts the comment, adds one to the comment count, and commits. After that, it puts a CommentAdded message in a queue to notify the author, and answers the commenter.](../../assets/fig/06-56.webp){ width=1280 height=445 loading=lazy }</figure>

Then reply 201. The database guarantees the data, and the queue handles the slower side effects, exactly the synchronous versus asynchronous split from [Chapter 5](../ch05/index.md).

### Step 5b: When a user deletes their account { #s57 data-t=3149 }

What happens when a user deletes their account? A hard delete removes the user row, and foreign keys declared with `ON DELETE CASCADE` automatically remove their posts, comments, and likes. The data is truly gone, which privacy laws such as Europe’s GDPR may require. But other people’s posts had like counters that included this user’s likes, and those must be corrected too.

<div class="slide sides"><div><b>Hard delete (CASCADE)</b><small>DELETE FROM users WHERE id = 981</small><ul><li>Foreign keys with ON DELETE CASCADE remove posts, comments, likes</li><li>Data truly gone — good for privacy laws</li><li>Counters on other posts must be fixed too</li></ul></div><div><b>Soft delete</b><small>UPDATE users SET deleted_at = now()</small><ul><li>Rows stay; queries filter deleted_at IS NULL</li><li>Easy undo, keeps history</li><li>Must still erase personal data when the law requires</li></ul></div></div>

A soft delete instead marks the user with a `deleted_at` timestamp, and every query filters out deleted rows. It is easy to undo and keeps history, which is why many systems prefer it. But personal data must still be erased when the law requires, so soft-deleted rows often have their personal fields wiped after a grace period. Deletion seems trivial, but it touches correctness, performance, and law at once.

### Step 6: When the feed query gets too slow { #s58 data-t=3208 }

Step six: think about scale. Our feed query computes the feed when it is read, called fan-out on read. It is simple and always fresh. But for someone following 2,000 people, every feed load merges 2,000 timelines, and feeds are loaded constantly. The alternative, fan-out on write, precomputes feeds.

<div class="slide sides"><div><b>Fan-out on read</b><small>Our join, at read time</small><ul><li>Simple, always fresh</li><li>Following 2,000 people = merge 2,000 timelines</li><li>Slow when feeds are read constantly</li></ul></div><div><b>Fan-out on write</b><small>Precompute each user’s feed</small><ul><li>On each new post, add it to every follower’s feed list</li><li>Reading the feed = one fast lookup</li><li>A celebrity with 50M followers = 50M writes!</li></ul></div></div>

When someone posts, the system adds the post to a feed list for each of their followers, often in a wide-column store or cache. Reading a feed becomes one fast lookup. But a celebrity with 50 million followers creates 50 million writes for a single post.

Large social networks have described using hybrids: precompute for most users, and merge celebrity posts at read time. We will return to this in [Chapter 25](../ch25/index.md). Notice how a database choice follows directly from an access pattern.

### Step 7: The storage plan { #s59 data-t=3271 }

Step seven: the storage plan. PostgreSQL is the source of truth for users, posts, comments, follows, and likes. Strong constraints and transactions protect the important data. Redis holds sessions and hot data, which we will design in [Chapter 7](../ch07/index.md). Photos and videos go to object storage, with only their addresses in PostgreSQL.

<figure markdown="span">![App servers use several stores. PostgreSQL is the source of truth for users, posts, comments, follows and likes. Redis holds sessions and busy counters. Object storage holds photos and videos. A separate feed store, such as Cassandra, is added later, only when needed.](../../assets/fig/06-59.webp){ width=1280 height=577 loading=lazy }</figure>

And only when measurements show the feed query is a bottleneck, a dedicated feed store, perhaps Cassandra, is added for precomputed feeds. Start simple and correct, measure, and add specialized storage when a real requirement demands it.

### Step 8: Backups and recovery { #s60 data-t=3317 }

Step eight, which every real system needs: backups. Replicas protect against a server dying, but not against mistakes, because a bad update or an accidental delete is copied to every replica instantly. So we also keep nightly full backups, encrypted, in another region.

<div class="slide"><table><thead><tr><th scope="col">Protection</th><th scope="col">Protects against</th><th scope="col">How</th></tr></thead><tbody><tr><td>Replicas (Chapter 11)</td><td>A server dying</td><td>Live copies on other machines</td></tr><tr><td>Nightly full backups</td><td>Disasters, ransomware</td><td>Stored in another region, encrypted</td></tr><tr><td>Continuous log archiving</td><td>‘Undo the last 2 hours’</td><td>Point-in-time recovery from the WAL</td></tr><tr><td>Regular restore tests</td><td>Backups that don’t work</td><td>Restore into a test server monthly</td></tr></tbody></table></div>

We archive the write-ahead log continuously, which enables point-in-time recovery: restoring the database to how it was at, say, 10:14 this morning, just before a bad deployment. And the most important row: regularly test restoring. A backup that has never been restored is only a hope. Many companies discovered during a disaster that their backups were broken. Backups also connect to the recovery targets we will define in [Chapter 13](../ch13/index.md).
