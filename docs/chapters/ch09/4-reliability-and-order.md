---
title: "Reliability and order"
description: "Chapter 9, lesson 4 of System Design: From Zero to Advanced."
chapter: 9
lesson: 4
---

# Reliability and order

{{where}}

## Reliability

### Delivery guarantees { #s24 data-t=1307 }

Now the heart of reliable messaging: delivery guarantees. With at-most-once delivery, a message is delivered zero or one times. If anything fails, it is simply lost. Acceptable for things like detailed metrics, where losing a few data points is fine. With [at-least-once delivery](../../glossary.md#at-least-once){.term}, a message is delivered one or more times.

<div class="slide wide"><table><thead><tr><th scope="col">Guarantee</th><th scope="col">Means</th><th scope="col">Risk</th><th scope="col">Typical use</th></tr></thead><tbody><tr><td>At-most-once</td><td>Delivered 0 or 1 times</td><td>Messages can be lost</td><td>Metrics, logs you can drop</td></tr><tr><td>At-least-once</td><td>Delivered 1 or more times</td><td>Duplicates</td><td>The common default</td></tr><tr><td>Exactly-once (effect)</td><td>Effect happens once</td><td>Needs special care</td><td>Payments, balances</td></tr></tbody></table></div>

It is never lost, because the broker keeps redelivering until it is acknowledged, but that means duplicates can happen. This is the most common setting. Exactly-once is what everyone wants: every message has its effect exactly once.

Across a network, guaranteeing that a message is delivered exactly once is, in general, impossible, for the same reason as the lost acknowledgment in [Chapter 3](../ch03/index.md). But we can achieve an exactly-once effect, by combining at-least-once delivery with consumers that safely ignore duplicates. Keep the two ideas apart: delivery is how many times the message arrives, and effect is how many times the business result happens. The email may be delivered to your code twice, but the customer is charged once.

Kafka offers exactly-once features within its own system, but once your consumer touches a database or an outside service, idempotency is still your job.

### Why duplicates happen: the acknowledgment window { #s25 data-t=1383 }

Let’s see exactly why duplicates happen. The broker delivers a message. The consumer updates the database, marking order 7731 as paid. Then, before it sends the acknowledgment, it crashes. From the broker’s point of view, the message was never confirmed, so after a timeout, it redelivers it. A second consumer receives the same message, and processes it again.

<figure markdown="span">![Why a message can arrive twice. The broker delivers payment message 88. The consumer marks order 7731 as paid, but crashes before it confirms. After 30 seconds without a confirmation, the broker delivers the message again. Now the consumer must not send a second email.](../../assets/fig/09-25.webp){ width=1280 height=444 loading=lazy }</figure>

If processing means setting a status to paid, no harm is done. But if it means sending an email, the customer gets two. If it means charging a card, the customer pays twice. The opposite order, acknowledge first and then process, would avoid duplicates but lose messages whenever a consumer crashed. There is no ordering that avoids both problems. So we design consumers to be idempotent.

### Making consumers idempotent { #s26 data-t=1440 }

An idempotent consumer produces the same result whether it handles a message once or five times. Five techniques make that possible. First, record every processed event ID in a table, ideally in the same database transaction as the work itself, and skip any ID already seen.

<div class="slide"><table><thead><tr><th scope="col">Technique</th><th scope="col">Example</th></tr></thead><tbody><tr><td>Record processed message IDs</td><td>INSERT INTO processed(event_id) … skip if it already exists</td></tr><tr><td>Use naturally idempotent writes</td><td>SET status = ‘PAID’ (not ‘add 1 to paid_count’)</td></tr><tr><td>Conditional updates</td><td>UPDATE orders SET status='PAID' WHERE id=7731 AND status='PENDING'</td></tr><tr><td>Pass idempotency keys downstream</td><td>Charge card with key = event_id → provider deduplicates</td></tr><tr><td>Unique constraints</td><td>UNIQUE(order_id) on shipments → second insert fails harmlessly</td></tr></tbody></table></div>

Second, prefer writes that are naturally idempotent: set the status to `PAID`, rather than add one to a counter. Third, conditional updates: change the status to `PAID` only if it is still `PENDING`. A duplicate then changes nothing. Fourth, pass an idempotency key to outside services, like the payment provider from [Chapter 5](../ch05/index.md), so they deduplicate for you.

Fifth, let unique constraints in the database reject a second shipment for the same order. With these, at-least-once delivery plus idempotent processing gives the exactly-once effect we wanted.

### Retries, duplicates, and a dead-letter queue in Python { #s27 data-t=1503 }

Let’s follow these ideas in a small Python program. A queue holds messages for three orders, plus a duplicate delivery of order 102. The email service is flaky: it times out 40% of the time. The consumer loop takes a message, and first checks whether its ID was already processed. If so, it skips it.

```{ .python }
import queue, random
random.seed(8)
q, dead_letters, processed = queue.Queue(), [], set()
def send_email(msg):                                   # flaky downstream service
    if random.random() < 0.4: raise TimeoutError("email service timeout")
for oid in (101, 102, 103): q.put({"id": f"order-{oid}", "attempt": 1})
q.put({"id": "order-102", "attempt": 1})              # a duplicate delivery!
while not q.empty():
    msg = q.get()
    if msg["id"] in processed:                         # idempotency check
        print(f"skip duplicate {msg['id']}"); continue
    try:
        send_email(msg); processed.add(msg["id"])
        print(f"done   {msg['id']} (attempt {msg['attempt']})")
    except TimeoutError:
        if msg["attempt"] < 3:
            q.put({**msg, "attempt": msg["attempt"] + 1})   # retry later
            print(f"retry  {msg['id']} (attempt {msg['attempt']} failed)")
        else:
            dead_letters.append(msg); print(f"DLQ    {msg['id']} after 3 attempts")
print("dead letter queue:", [m["id"] for m in dead_letters])
```

```{ .text .output title="Output" }
retry  order-101 (attempt 1 failed)
done   order-102 (attempt 1)
retry  order-103 (attempt 1 failed)
skip duplicate order-102
done   order-101 (attempt 2)
retry  order-103 (attempt 2 failed)
DLQ    order-103 after 3 attempts
dead letter queue: ['order-103']
```

Otherwise it sends the email and records the ID. If sending times out, and this was attempt one or two, it puts the message back with the attempt number increased, to retry later. After the third failure, it moves the message to a dead-letter queue, instead of retrying forever. The real output: order 101 fails once, then succeeds on attempt two.

Order 102 succeeds immediately, and its duplicate is skipped. Order 103 fails three times and lands in the dead-letter queue, where an engineer can inspect it. Real brokers and libraries provide exactly these features: retry counts, delays, and dead-letter queues. Note that a real idempotency record would be stored durably in a database, not in memory.

### Retry strategies { #s28 data-t=1583 }

How should a consumer retry? Immediate retries hammer a service that is already struggling. Fixed delays are better, but when thousands of messages failed at the same moment, they all retry at the same moment too. Exponential backoff doubles the wait each time: one second, two, four, eight, giving the failing service room to recover.

<div class="slide"><table><thead><tr><th scope="col">Strategy</th><th scope="col">Waits</th><th scope="col">Use it?</th></tr></thead><tbody><tr><td>Immediate retry</td><td>0, 0, 0</td><td>Rarely — hammers a struggling service</td></tr><tr><td>Fixed delay</td><td>5 s, 5 s, 5 s</td><td>Simple; synchronized retries can pile up</td></tr><tr><td>Exponential backoff</td><td>1 s, 2 s, 4 s, 8 s …</td><td>Yes — gives the service time to recover</td></tr><tr><td>Backoff + jitter</td><td>≈1 s, ≈2.3 s, ≈3.6 s … (randomized)</td><td>Best — spreads retries out</td></tr><tr><td>Max attempts, then DLQ</td><td>e.g. 5 attempts or 1 hour</td><td>Always — never retry forever</td></tr></tbody></table></div>

And adding jitter, a bit of randomness to each wait, spreads the retries out so they do not arrive as a synchronized wave. This is the same lesson as jittered TTLs in [Chapter 7](../ch07/index.md). And always set a limit: a maximum number of attempts, or a maximum total time, after which the message moves to a dead-letter queue.

Also distinguish errors: a timeout is worth retrying, but a message with invalid data will fail every time, so retrying it only wastes effort. Send it to the dead-letter queue immediately.

### Delayed and scheduled messages { #s29 data-t=1646 }

Queues can also schedule work for later. Many brokers support delayed messages, which become visible only after a set time. A classic use: when a shopper starts a bank transfer payment, publish a message, “cancel if unpaid”, to be delivered after 30 minutes. When it arrives, the consumer checks the order. Still waiting for payment? Cancel it and release the stock.

```{ .text title="On checkout" }
publish  CancelIfUnpaid { order_id: 7731 }   deliver_after: 30 minutes
```

```{ .text title="30 minutes later" }
consumer: order 7731 still PENDING_PAYMENT?  yes → cancel + release stock
                         no  → already paid, do nothing (idempotent)
```

Already paid? Do nothing. Notice the check makes the consumer idempotent and safe even if the customer paid at minute 29. Delayed messages replace fragile timers held in a server’s memory, which would be lost on restart. Backoff retries are often implemented the same way.

### Priorities: separate queues for urgent work { #s30 data-t=1696 }

Not all messages are equally urgent. If a million newsletter emails sit in the same queue as a one-time login code, the login code may wait hours, and the user gives up. The simplest fix is separate queues by priority, each with its own reserved workers.

<figure markdown="span">![A notification producer uses two queues. Urgent messages, such as password resets, have their own workers and leave within seconds. Newsletters go to a bulk queue, where a million may wait for hours. The newsletters cannot slow down the urgent messages.](../../assets/fig/09-30.webp){ width=1280 height=512 loading=lazy }</figure>

Urgent messages like password resets and one-time codes go to a small, fast lane, and bulk work goes to its own lane. Some brokers, like RabbitMQ, also support priority levels within a queue, but separate queues are easier to reason about and monitor. This is the same idea as an express lane at the supermarket.

### Dead-letter queues and poison messages { #s31 data-t=1741 }

Some messages can never be processed: a missing field, a value that breaks the code, an order that refers to a deleted product. These are called poison messages. If the consumer keeps retrying, a poison message can block the queue and waste resources forever.

<figure markdown="span">![A consumer takes a message from the order-events queue and fails 5 times. The message moves to a dead-letter queue, where it is parked and not lost. An alert tells an engineer, who looks at it, fixes the problem, and sends it again.](../../assets/fig/09-31.webp){ width=1280 height=590 loading=lazy }</figure>

So after the maximum attempts, the broker or consumer moves it to a dead-letter queue, a separate queue for messages that could not be processed. The main queue keeps flowing. The message is parked, not lost. Then people get involved. An alert fires whenever the dead-letter queue is not empty.

An engineer inspects the message and the error, fixes the bug or the data, and replays the message back into the main queue. A dead-letter queue that nobody watches is just a slower way of losing data, so monitoring it is essential.

## Ordering

### Message ordering { #s32 data-t=1800 }

Does order matter? Often, yes. For one order, the events “created”, “paid”, and “canceled” must be applied in that sequence. Applying “canceled” before “paid” could leave the order in the wrong final state. But with competing consumers, order breaks easily. Worker one takes “created”, worker two takes “paid”. Worker one is slow, so “paid” is processed before “created”.

<figure markdown="span">![One queue holds the events Created, Paid and Cancelled of an order. Worker 1 takes Created and is slow. Worker 2 takes Paid and is fast. So Paid is processed before Created, in the wrong order.](../../assets/fig/09-32.webp){ width=1280 height=455 loading=lazy }</figure>

Retries break order too: a failed message is retried after later ones have succeeded. Parallelism and strict ordering fight each other. The question is: how much order do we really need?

### Ordering per key: partitions { #s33 data-t=1842 }

The standard solution is ordering per key, rather than global ordering. In Kafka, the producer attaches a key to each message, here the order ID. The key is hashed to choose a partition, so every event for order 7731 lands in the same partition, partition two, in the order sent.

<figure markdown="span">![The producer uses the order ID as the key. A hash of the key chooses the partition: events of order 7732 go to partition 1, and events of orders 7731 and 7733 go to partition 2. Each partition has one consumer, so the events of one order stay in order.](../../assets/fig/09-33.webp){ width=1280 height=560 loading=lazy }</figure>

Within a consumer group, each partition is read by exactly one consumer at a time, in order. So all events for one order are processed in sequence, while different orders are processed in parallel by different consumers. We get order where it matters, and parallelism everywhere else.

The limits: parallelism is capped by the number of partitions, and one very busy key, a hot key again, can overload a single partition.

### Quick check

{{ask 9/4}}
