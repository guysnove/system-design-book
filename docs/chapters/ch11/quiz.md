---
title: "Quiz and practice"
description: "Chapter 11 of System Design: From Zero to Advanced: what to remember, a quiz and a task."
chapter: 11
lesson: quiz
---

# Quiz and practice

{{where}}

## What to remember

1. Climb the ladder one step at a time, usually from fixing indexes, to bigger machines, caches, read replicas, vertical splits, and only then sharding.
2. Shard by a high-cardinality key that your main queries include, and use logical shards or consistent hashing so that growth moves only the data it must.
3. When one operation spans machines, use two-phase commit sparingly, and prefer sagas with idempotent steps and well designed compensations.

!!! warning "People often say"

    **“Adding read replicas will fix our database scaling problem.”**

    Replicas only scale reads. Every write still goes to one primary, and is repeated on every replica, and every replica stores all the data. If writes or size are the problem, you need partitioning: vertical or horizontal.

## Think it through

Try to answer in your own words before you open each answer.

??? question "Orders are sharded by order ID, and the “my orders” page is slow. Why? What would you change?"

    “My orders” does not include the shard key, so it must ask every shard. Shard orders by customer ID instead, or add a global index from customer ID to order IDs.

??? question "Going from 10 to 11 servers, roughly what fraction of keys move with hash modulo N? And with consistent hashing?"

    With modulo, about ten elevenths, roughly 91%. With consistent hashing, about one eleventh, roughly 9%: just the share the new server should own.

??? question "In a saga, why should “send confirmation email” be the last step?"

    Because an email cannot be unsent. Irreversible steps should come after every step that might still fail, so you never need to compensate them.

## Check yourself

{{quiz}}

## Practice

Shard the messages table of our messaging app. Evaluate three candidate keys: message ID, sender ID, and conversation ID, against the most important query: “show the latest 50 messages in a conversation”. Decide how to handle a huge, very active group chat, a hot partition. And plan how many logical shards you would create for five years of growth.
