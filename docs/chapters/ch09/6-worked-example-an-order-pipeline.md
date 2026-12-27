---
title: "Worked example: an order pipeline"
description: "Chapter 9, lesson 6 of System Design: From Zero to Advanced."
chapter: 9
lesson: 6
---

# Worked example: an order pipeline

{{where}}

### The task: an asynchronous order pipeline: requirements { #s40 data-t=2238 }

This chapter’s worked example: an asynchronous order processing system for the shop. Here are the requirements. Placing an order must respond in under 300 milliseconds. Payment, inventory, and notification services can each be slow or briefly down, and no order may be lost. Each order must be charged at most once, and never oversold.

<div class="slide"><p class="intro">Design order processing so that:</p><ol><li>Placing an order responds in under 300 ms</li><li>Payment, inventory, and notification steps can be slow or briefly down without losing orders</li><li>Each order is charged at most once and never oversold</li><li>If payment fails, reserved stock is released</li><li>Peak: 2,300 orders per minute during sales</li></ol></div>

If payment fails, the reserved stock must be released. And during sales, up to 2,300 orders arrive per minute. Notice the difference from [Chapter 5](../ch05/index.md), where checkout charged the card synchronously. Here the business accepts that the shopper sees “Order received, processing”, and gets a confirmation a few seconds later, in exchange for speed and resilience.

### Step 1: The services and the event backbone { #s41 data-t=2292 }

Step one: the components. The shopper calls the order service synchronously. That is the only synchronous call. The order service saves the order as `PENDING`, along with an outbox event, in its own database.

<figure markdown="span">![A shopper sends an order to the order service, which saves it with an outbox row. The OrderPlaced event goes to Kafka, with the order ID as the key. Three services read it: inventory, payment and notification.](../../assets/fig/09-41.webp){ width=1280 height=593 loading=lazy }</figure>

The outbox relay publishes “order placed” to a Kafka topic called `order-events`, using the order ID as the key, so all events for one order stay in order. Three services subscribe: inventory, payment, and notification. Each has its own consumer group, its own database, and its own pace.

Each also publishes its own events back to the backbone when it finishes its part. Let’s follow the events.

### Step 1b: Inside the order service: the outbox table { #s42 data-t=2338 }

Let’s look inside the order service. Each order is written to its orders table, and in the same transaction, a row is added to the outbox table: the event type, the order ID, called the aggregate ID, and the payload. The relay has already published rows 9001 and 9002, and recorded when. Row 9003 is still pending.

<div class="slide wide"><table><thead><tr><th scope="col">outbox.id</th><th scope="col">event_type</th><th scope="col">aggregate_id</th><th scope="col">payload</th><th scope="col">sent_at</th></tr></thead><tbody><tr><td>9001</td><td>OrderPlaced</td><td>7731</td><td>{"total": 50.0, …}</td><td>18:04:05.210</td></tr><tr><td>9002</td><td>OrderPlaced</td><td>7732</td><td>{"total": 12.5, …}</td><td>18:04:05.640</td></tr><tr><td>9003</td><td>OrderCancelled</td><td>7698</td><td>{“reason”: “timeout”}</td><td>NULL (pending)</td></tr></tbody></table></div>

If the relay crashed right now, on restart it would find every row with no sent time, and publish them. Some might be published twice, which the consumers handle. Old sent rows are deleted after a few days, so the table stays small.

This modest table is what guarantees that every saved order is announced, and no announcement is ever for an order that was not saved.

### Step 2: The happy path, event by event { #s43 data-t=2392 }

Step two: the happy path. The order service publishes “order placed”, and immediately answers the shopper: “Order received, processing.” That took under 300 milliseconds. Inventory consumes “order placed”, reserves two lamps with a conditional update in its own database, and publishes “stock reserved”.

<figure markdown="span">![A good order, event by event. The order service publishes OrderPlaced for 7731. Inventory reads it, reserves the stock and publishes StockReserved. Payment reads that, charges, and publishes PaymentSucceeded. Then the order becomes confirmed, and the notification service sends an email and a push message. All events go through Kafka.](../../assets/fig/09-43.webp){ width=1280 height=496 loading=lazy }</figure>

Payment consumes “stock reserved”, and charges the card through the provider, passing the event ID as the idempotency key, so a redelivered event can never charge twice. It publishes “payment succeeded”. The order service consumes “payment succeeded”, and marks the order confirmed. Notification consumes it too, and sends the email and a push notification.

The shopper’s app updates to “confirmed”, typically a second or two after placing the order. No service called another directly. Each one reacted to an event, did its job, and announced the result.

### Step 3: When payment fails: compensating { #s44 data-t=2456 }

Step three: what if the card is declined? Nothing can be rolled back in one transaction, because each service has its own database. Instead, payment publishes “payment failed”. Inventory reacts by releasing the two reserved lamps, and announces “stock released”. The order service marks the order canceled. Notification tells the shopper that the payment did not go through.

<figure markdown="span">![A declined card. Payment publishes PaymentFailed for order 7731. Inventory reads it and releases the 2 lamps. The order service marks the order as canceled. The notification service tells the shopper that the payment did not go through.](../../assets/fig/09-44.webp){ width=1280 height=445 loading=lazy }</figure>

Undoing earlier steps with new, opposite actions like this is called compensation, and a business process built from local steps and compensations is called a saga. [Chapter 11](../ch11/index.md) studies sagas carefully. Here, notice that the failure path is designed as deliberately as the happy path.

### Step 4: When the payment service is down for 10 minutes { #s45 data-t=2505 }

Step four: the payment service crashes for ten minutes during a sale. In the synchronous design, every checkout would fail. Here, the order service keeps accepting orders, inventory keeps reserving stock, and “stock reserved” events simply accumulate in Kafka. At 2,300 orders per minute, about 23,000 events pile up, and a lag alert wakes an engineer.

<figure markdown="span">![The payment service is down. The order service keeps accepting orders, and the events wait in Kafka. An alert shows that payment is 23,000 events behind. When the service is back, it catches up.](../../assets/fig/09-45.webp){ width=1280 height=425 loading=lazy }</figure>

Shoppers see “processing” for longer than usual. When payment restarts, it continues from its last committed offset, and works through the backlog. If necessary, the autoscaler adds payment consumers, up to the number of partitions, to catch up quickly. No order is lost, none is charged twice. The outage became a delay instead of a failure. That is the essential promise of asynchronous design.

### Step 4b: A poison message in the pipeline { #s46 data-t=2561 }

Now a poison message. A “payment succeeded” event arrives for an order whose customer record has no email address, because of an old bug. The notification service fails five times, recognizes the error as permanent, parks the event in its dead-letter queue, and commits its offset. Orders 7791 onward continue normally.

<figure markdown="span">![A bad message. The event for order 7790 has no email field, and the notification service fails 5 times. It parks the event in the dead-letter queue and continues with 7791 and 7792. The queue alerts an engineer, who fixes the data and sends 7790 again.](../../assets/fig/09-46.webp){ width=1280 height=444 loading=lazy }</figure>

Without this, one bad event would block every notification behind it in that partition. An alert fires, the engineer finds the missing email, fixes the customer record, and replays the parked event. The customer receives their confirmation, a little late. One bad record never became an outage.

### Step 5: Sizing the pipeline { #s47 data-t=2610 }

Step five: size the pipeline. 2,300 orders per minute is about 38 per second, and each order produces about five events, so roughly 190 events per second. That is light work for Kafka. The bottleneck is the payment consumer, which waits about 250 milliseconds for the provider on each charge, so one consumer handles about four per second.

<div class="slide sums"><p>Peak 2,300 orders/min ≈ 38 orders/s · ≈ 5 events per order → ≈ 190 events/s</p><p class="soft">Payment consumer: 250 ms per charge → 4 per second per consumer</p><p>38 payments/s ÷ 4 = 10 consumers at 100% → ~16 at 60%</p><p class="key">Partitions ≥ max consumers we may need → choose 32</p><p class="key">Backlog after 10-min outage: 38 × 600 ≈ 23,000 → with 32 consumers (128/s): ≈ 4 min to clear</p></div>

38 per second needs ten consumers at full speed, or about 16 at 60%. Since consumers in a group cannot exceed partitions, we choose 32 partitions, leaving room to scale up for catch-up.

And after a ten minute outage, the backlog of about 23,000 payments would clear, with 32 consumers handling 128 per second, while new orders keep arriving at 38, in roughly four and a half minutes. Calculations like this turn “it should catch up” into a number you can promise.

### Step 5b: The pipeline dashboard during a sale { #s48 data-t=2678 }

Finally, here is what the team watches during a sale. Inventory is keeping up, with a lag of 120 events, one second behind. But payment is 2,400 events behind, the oldest waiting over a minute, with 14 errors per minute because the payment provider is slow. Order status and notification are healthy, though notification has one message in its dead-letter queue.

<div class="slide wide"><table><thead><tr><th scope="col">Consumer group</th><th scope="col">Lag (events)</th><th scope="col">Oldest message</th><th scope="col">Errors/min</th><th scope="col">DLQ</th></tr></thead><tbody><tr><td>inventory</td><td>120</td><td>1 s</td><td>0</td><td>0</td></tr><tr><td>payment</td><td>2,400</td><td>65 s</td><td>14 (provider slow)</td><td>0</td></tr><tr><td>order-status</td><td>40</td><td>&lt; 1 s</td><td>0</td><td>0</td></tr><tr><td>notification</td><td>310</td><td>4 s</td><td>2</td><td>1</td></tr></tbody></table></div>

From this one table, the team knows exactly where to act: scale payment consumers, check the provider’s status page, and look at the parked notification. Asynchronous systems are only as good as their visibility.

### Step 6: What we gained, what we paid { #s49 data-t=2722 }

Step six: the [trade-offs](../../glossary.md#tradeoff){.term}. We gained fast responses, resilience, since outages became delays, easy extension by adding subscribers, and independent scaling for each service. We paid with a “processing” state in the user experience, idempotency and outboxes everywhere, a business flow that is harder to see in one place, and a Kafka cluster to operate.

<div class="slide sides"><div><b>Gained</b><ul><li>Checkout responds in &lt; 300 ms</li><li>Outages become delays, not failures</li><li>New subscribers added without touching orders</li><li>Each service scales on its own lag</li></ul></div><div><b>Paid</b><ul><li>‘Processing’ state in the UX; results arrive later</li><li>Idempotency, outbox, DLQs everywhere</li><li>Business flow spread across services</li><li>Kafka to run, monitor, and secure</li></ul></div></div>

For a large shop during sales, it is clearly worth it. For a small shop with a few orders a minute, the synchronous checkout from [Chapter 5](../ch05/index.md) is simpler, and probably better. Choose by requirements.
