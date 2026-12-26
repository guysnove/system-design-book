---
title: "Quiz and practice"
description: "Chapter 7 of System Design: From Zero to Advanced: what to remember, a quiz and a task."
chapter: 7
lesson: quiz
---

# Quiz and practice

{{where}}

## What to remember

1. A cache keeps copies of hot data in fast memory, and its hit ratio decides whether it helps.
2. Cache-aside, with TTLs and delete on write, is the common default pattern, and LRU is the usual eviction policy.
3. Design for staleness, stampedes, and cache failure. The cache is for speed. The database remains the source of truth.

!!! warning "People often say"

    **“Just add a cache, and the system becomes fast and safe.”**

    A cache adds speed, but also stale data, new failure modes, and another system to run. Measure first, fix missing indexes, and then cache the specific data that benefits, deliberately.

## Think it through

Try to answer in your own words before you open each answer.

??? question "A cache hit takes 1 millisecond, and a miss takes 31. What is the average latency at a 90% hit ratio?"

    0.9 times one, plus 0.1 times 31: 0.9 plus 3.1, which is 4 milliseconds.

??? question "A popular key expires, and 2,000 requests hit the database at the same moment. What is this called? Name two fixes."

    A cache stampede, or thundering herd. Fixes include single flight or a lock so only one request reloads, refreshing hot keys before expiry, jittered TTLs, and serving stale data while one request refreshes.

??? question "Should the checkout read the price it charges from the cache?"

    No. The cache may be slightly stale. The price actually charged must come from the database, the source of truth. Caches are for showing, databases are for deciding.

## Check yourself

{{quiz}}

## Practice

Add caching to the social media app from Chapter 6. Identify the hottest reads and estimate their hit ratios. Choose keys, TTLs, and invalidation for profiles, posts, and like counts. Decide how to keep like counts roughly right under heavy load. And think carefully about what happens to the database if Redis restarts with an empty cache.
