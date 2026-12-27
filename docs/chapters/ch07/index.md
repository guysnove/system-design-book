---
title: "7. Caching systems"
description: "Chapter 7 of System Design: From Zero to Advanced."
chapter: 7
---

# 7. Caching systems

{{chapter_header}}

Our database from [Chapter 6](../ch06/index.md) is correct and well indexed. But in a busy app, it spends most of its day answering the very same questions, again and again. In this chapter, we learn the most widely used performance technique in all of computing: keeping a copy of the answer close by.
{ .lead }

### The same question, 5,000 times a second { #s1 data-t=27 }

A flash sale starts. 5,000 shoppers per second open the same product page, the desk lamp. Every request asks the database the same question: “Give me product 42.” The answer has not changed in hours, but the database works it out from scratch, 5,000 times every second. Its processors hit 98%. Queries queue up.

<figure markdown="span">![A flash sale. Many shoppers use the app servers, and every page asks the database for the same product 42. The database is at 98% CPU and fails.](../../assets/fig/07-01.webp){ width=1280 height=193 loading=lazy }</figure>

Pages that loaded in 50 milliseconds now take five seconds, then time out. The fix is not a bigger database. It is to stop asking the database the same question. By the end of this chapter, you will know how to do that safely, and the traps that come with it.

## By the end of this chapter you can

- Explain caching, hits and misses, and why it improves performance so dramatically.
- Place [caches](../../glossary.md#cache){.term} at the right layer of a system, from the user’s browser to the server.
- Use cache servers like Redis and Memcached with four standard patterns: [cache-aside](../../glossary.md#cache-aside){.term}, read-through, write-through, and write-behind.
- Choose expiry times and [eviction](../../glossary.md#eviction){.term} policies.
- Handle the hard parts: [invalidation](../../glossary.md#invalidation){.term}, consistency, stampedes, and caches spread across many machines.

The worked example adds Redis to a product catalog service.

{{lessons}}
