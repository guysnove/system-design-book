---
title: "Worked example: a news feed"
description: "Chapter 29, lesson 6 of System Design: From Zero to Advanced."
chapter: 29
lesson: 6
---

# Worked example: a news feed

{{where}}

### News feed: requirements and estimates { #s39 data-t=1768 }

Worked example two: design a news feed, like the home timeline of a social network. It’s one of the most common interview questions, because it hides one famous trade-off. Requirements: users post text and media, follow others, and view a home feed of posts from the people they follow, newest or ranked first.

<div class="slide"><table><thead><tr><th scope="col">Requirement</th><th scope="col">Value</th></tr></thead><tbody><tr><td>Post (text + media); follow users; view home feed</td><td>Feed: posts from followees, newest/ranked first</td></tr><tr><td>Daily users</td><td>200 M; each posts ~2/day, views feed ~20/day</td></tr><tr><td>Feed latency</td><td>p99 &lt; 300 ms</td></tr><tr><td>Freshness</td><td>A new post appears in followers’ feeds within ~5 s (eventual)</td></tr><tr><td>Followers</td><td>Average 200; some accounts have 50 M</td></tr></tbody></table></div>

200 million daily users, each posting about twice a day, and viewing the feed about 20 times. The feed must load within 300 milliseconds at p99. New posts should appear in followers’ feeds within about five seconds: eventual consistency is fine. And the twist: the average user has 200 followers, but some celebrities have 50 million.

### News feed: the clarifying conversation { #s40 data-t=1809 }

Here’s what the clarifying conversation might sound like. “Chronological or ranked?” “Start chronological; ranking later.” “Any accounts with huge followings?” “Yes, some with tens of millions.” That one answer reveals the whole interview’s key challenge. “How fresh must the feed be?” “A few seconds is fine.” That permits asynchronous fan-out. Three questions, and the design space is clear. Good questions aren’t a formality; they find the problem’s shape.

<figure markdown="span">![Good first questions about a news feed. By time or ranked? Start by time, ranking comes later. Are there accounts with very many followers? Yes, some have tens of millions. How fresh must the feed be? A few seconds is fine.](../../assets/fig/29-40.webp){ width=1280 height=444 loading=lazy }</figure>

### News feed: the numbers (runnable) { #s41 data-t=1845 }

Let’s compute, with a small runnable script. 200 million users posting twice a day is about 4,600 posts per second; viewing 20 times a day is about 46,000 feed reads per second. Reads dominate, ten to one. The real output shows the trade-off.

```{ .python }
dau, posts_per_user_day, feed_views_per_user_day = 200e6, 2, 20
avg_followers, celebrity_followers = 200, 50e6

# Output:
# posts/s ≈ 4,630   feed reads/s ≈ 46,296
# fan-out on WRITE: 925,926 feed inserts/s (avg 200 followers)
# one celebrity post on write: 50,000,000 inserts -> at 1M inserts/s = 50 s
# fan-out on READ: each feed view merges posts from ~200 followees -> 9,259,259 lookups/s
# hybrid: push for normal users, pull for accounts with > 100k followers, merge at read time
```

Fan-out on write, copying each post into every follower’s feed when it’s posted, means about 926,000 feed inserts per second, and a single celebrity post means 50 million inserts, about 50 seconds of work at a million per second. Fan-out on read, assembling the feed when viewed, means merging posts from 200 followees per view, about 9 million lookups per second.

Neither extreme works alone. The script’s last line is the answer we’ll design next.

### News feed: API and data model { #s42 data-t=1906 }

The news feed’s API: create a post with text and media keys, follow a user, and get the feed with a cursor and a limit of 20. Data: posts, sharded by post ID; follows, indexed in both directions; and a feed cache per user, a capped list of post IDs in Redis, which can always be rebuilt.

```{ .text }
POST /posts                    {text, media_keys[]}         → 201 {post_id}
POST /users/{id}/follow
GET  /feed?cursor=…&limit=20   → {items: [post…], next_cursor}

posts(post_id PK, author_id, text, media, created_at)        ← shard by post_id
follows(follower_id, followee_id, created_at)                 ← two indexes / two tables
feed:{user_id}  (Redis list of post_ids, capped ~800)          ← rebuildable cache
```

Stating that the feed is a cache, not the source of truth, earns credit: it means losing it is survivable.

### News feed: the hybrid design { #s43 data-t=1940 }

The hybrid design. When a normal user posts, a queue triggers fan-out workers, which push the post’s ID into each follower’s feed cache, a list of a few hundred recent post IDs per user. Writes are spread out asynchronously, meeting the five second freshness goal. When a celebrity posts, we don’t fan out at all; the post is simply stored.

<figure markdown="span">![A mixed news feed. When a normal user posts, workers add the post ID to a prepared list for each follower, in a cache, about 800 IDs. When a celebrity posts, the post is only stored. When someone opens the feed, the feed service takes the prepared list, adds the posts of followed celebrities, sorts them, and sends them.](../../assets/fig/29-43.webp){ width=1280 height=514 loading=lazy }</figure>

Accounts above a threshold, say a hundred thousand followers, are treated as pull accounts. When a user views their feed, the feed service reads their pushed feed cache, pulls recent posts from the few celebrities they follow, merges them, ranks them, and then hydrates the IDs into full posts from a post cache.

Twitter engineers described a similar hybrid in public talks around 2012 and 2013: push for most accounts, pull for the few with huge audiences. Saying this, with the numbers, is the heart of a strong answer.

{{simulation:31}}

### News feed: ranking at read time { #s44 data-t=2009 }

If the feed is ranked, not chronological: candidates are the 800 or so pushed post IDs, plus about 50 recent celebrity posts. A light ranking model scores them with features like recency, how often the viewer interacts with the author, early engagement, and media type. Diversity rules prevent five posts in a row from the same author.

<div class="slide"><ol><li>Candidates: ~800 pushed IDs + recent celebrity posts (~50)</li><li>Light ranker: recency, author affinity, engagement so far, media type</li><li>Diversity rules: not 5 posts in a row from one author</li><li>Budget: ~30 ms for ranking within the 300 ms p99</li></ol></div>

And give ranking a latency budget, about 30 milliseconds, within the 300-millisecond target. The two-stage pattern of [Chapter 22](../ch22/index.md), sized for an interview answer.

### News feed: deep dives an interviewer may ask { #s45 data-t=2050 }

Likely follow-up questions, with good answers. Ranked instead of chronological? Two stages: candidates from the feed cache, then a ranking model, from Chapters 22 and 24. Inactive users? Don’t fan out to users inactive for 30 days or more; rebuild their feed when they return, saving huge amounts of work. Deleted or edited posts? Feeds store only IDs, and hydration checks each post’s current status, so nothing needs mass rewriting.

<div class="slide"><table><thead><tr><th scope="col">Question</th><th scope="col">Good answer</th></tr></thead><tbody><tr><td>Ranking instead of time order?</td><td>Two-stage: candidates from feed cache → ranking model (Ch 22, 24)</td></tr><tr><td>Inactive users?</td><td>Skip fan-out for users inactive 30+ days; build on next login</td></tr><tr><td>Deleted / edited posts?</td><td>Feeds store IDs only; hydration checks status — no mass rewrite</td></tr><tr><td>Pagination?</td><td>Cursor = (score, post_id); never OFFSET (Ch 5)</td></tr><tr><td>Hot post with 1 M likes/min?</td><td>Sharded counters / stream aggregation (Ch 11, 25)</td></tr></tbody></table></div>

Pagination? A cursor of score and post ID, never offsets. And a viral post receiving a million likes a minute? Sharded counters, or stream aggregation, avoiding a hot row. Every answer reuses something you’ve learned.

### News feed: storage and caches { #s46 data-t=2106 }

Storage choices for the feed. Posts are sharded by post ID, written once and read many times, with a cache for popular posts. The follow graph is stored in both directions, followers and following, because both are queried: fan-out needs followers; pull needs following. The feed cache is a Redis list per user of about 800 post IDs.

<div class="slide"><table><thead><tr><th scope="col">Data</th><th scope="col">Store</th><th scope="col">Why</th></tr></thead><tbody><tr><td>Posts</td><td>Sharded by post_id (or author)</td><td>Write once, read many; cache hot posts</td></tr><tr><td>Follow graph</td><td>Two tables: followers(user), following(user)</td><td>Both directions queried</td></tr><tr><td>Feed cache</td><td>Redis list per user, ~800 IDs</td><td>Fast reads; rebuildable</td></tr><tr><td>Media</td><td>Object storage + CDN</td><td>Bandwidth (Ch 21)</td></tr><tr><td>Counters (likes)</td><td>Sharded counters / stream aggregation</td><td>Hot keys (Ch 11)</td></tr></tbody></table></div>

It’s rebuildable from the source data, so losing a cache node is an inconvenience, not a disaster. Media goes to object storage behind a CDN. And like counters use sharded counters or stream aggregation, to avoid hot keys. Each line reuses a chapter.

### News feed: failures and operations { #s47 data-t=2156 }

Failures and operations, the senior signals. If the fan-out queue backs up during a huge event, feeds lag, so the feed service can fall back to pulling for affected users. If a feed cache node is lost, feeds are rebuilt on demand from posts and the follow graph.

<div class="slide"><ol><li>Fan-out queue backs up (big event): feeds lag; fall back to pull for affected users</li><li>Feed cache node lost: rebuild on demand from posts + graph</li><li>Ranking service down: serve chronological feed (graceful degradation, Ch 13)</li><li>SLIs: feed load p99, post-to-feed delay, empty-feed rate</li></ol></div>

If the ranking service is down, serve a chronological feed: graceful degradation from [Chapter 13](../ch13/index.md). And measure feed load latency, the delay from posting to appearing in feeds, and the rate of empty feeds, which catches silent failures. Four bullets, and you’ve shown you can run this system, not just draw it.
