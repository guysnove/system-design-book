---
title: "Quiz and practice"
description: "Chapter 9 of System Design: From Zero to Advanced: what to remember, a quiz and a task."
chapter: 9
lesson: quiz
---

# Quiz and practice

{{where}}

## What to remember

1. Do synchronously only what the caller needs right now, and hand everything else to queues, which decouple services, buffer spikes, and retry failures.
2. Queues distribute work to one consumer, topics broadcast events to every subscriber. RabbitMQ excels at routing, and Kafka at replayable, partitioned event streams.
3. Reliability comes from a toolkit: at-least-once delivery with idempotent consumers, retries with backoff, dead-letter queues, ordering per key, the outbox pattern, and backpressure.

!!! warning "People often say"

    **“Our broker guarantees exactly-once delivery, so our consumers will never see duplicates.”**

    Even when a broker offers exactly-once features internally, the moment a consumer touches a database, sends an email, or calls a payment provider, a crash at the wrong moment can repeat the work. Design every consumer to be idempotent. It is cheap insurance against expensive mistakes.

## Think it through

Try to answer in your own words before you open each answer.

??? question "A consumer sends welcome emails. Why might a user receive two, and how do you prevent it?"

    With at-least-once delivery, a crash after sending but before acknowledging causes redelivery. Store processed event IDs, or pass an idempotency key to the email provider, and skip repeats.

??? question "All events for one order must be processed in order, but you need 20 consumers working in parallel. How?"

    Use a partitioned topic keyed by order ID. All of one order’s events land in the same partition, read in order by one consumer, while other orders are spread across other partitions in parallel.

??? question "A service saves an order, then crashes before publishing “order placed”. What is the problem, and what is the fix?"

    This is the dual-write problem: the order exists, but nobody is told. The fix is the outbox pattern: write the event into an outbox table in the same transaction as the order, and let a relay publish it afterwards.

## Check yourself

{{quiz}}

## Practice

Design asynchronous video processing for an upload site, with events like “video uploaded”, “transcoded”, “thumbnail ready”, and “published”. Decide whether each is a queue or a topic, and choose partition keys. Plan what happens when transcoding fails three times. And estimate how many transcoding consumers you need for 1,000 uploads per hour, if each video takes four minutes to process.
