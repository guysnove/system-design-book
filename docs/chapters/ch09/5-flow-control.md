---
title: "Flow control"
description: "Chapter 9, lesson 5 of System Design: From Zero to Advanced."
chapter: 9
lesson: 5
---

# Flow control

{{where}}

### Backpressure: when work arrives faster than it’s done { #s34 data-t=1895 }

Queues absorb spikes beautifully. But if producers send 2,000 messages per second, and consumers can only finish 800, the queue grows by 1,200 messages every second, forever. After an hour, that is over 4 million messages, and each new message waits longer and longer. A queue does not create capacity. It only buys time.

<figure markdown="span">![Picture: Backpressure: when work arrives faster than it’s done. It shows: Queues absorb short spikes; not permanent overload; Unbounded queue › memory; or disk fills, delays grow; Options: scale consumers,; slow producers (429),; Producers; Queue; Consumers; bound the queue, or shed; 2,000 msg/s; growing by 1,200/s; 800 msg/s max; low-priority work](../../assets/fig/09-34.webp){ width=1280 height=346 loading=lazy }</figure>

Backpressure means letting the slow part push back on the fast part. The options: add consumers if the bottleneck can scale. Slow the producers down, for example by having the API return 429 when the queue is too long. Put a maximum size on the queue, so it refuses new work rather than growing without limit.

Or shed low priority work, like analytics events, to protect important work, like payments. The worst choice is to ignore it, and discover the problem when the disk is full.

### Worked example: can the backlog ever clear? { #s35 data-t=1958 }

Let’s quantify backpressure. During a 20-minute flash sale, 1,500 messages per second arrive, but consumers finish only 1,000. The backlog grows by 500 per second, times 1,200 seconds: 600,000 messages. After the sale, arrivals drop to 400 per second, so the backlog shrinks by 600 per second. 600,000 divided by 600 is 1,000 seconds, about 17 minutes to catch up.

<div class="slide sums"><p class="soft">Flash sale: 1,500 msg/s arrive for 20 minutes · consumers finish 1,000 msg/s</p><p>Backlog grows by 500/s × 1,200 s = 600,000 messages</p><p>After the sale, arrivals drop to 400/s → backlog shrinks by 1,000 − 400 = 600/s</p><p class="key">600,000 ÷ 600 = 1,000 s ≈ 17 minutes to catch up</p><p class="soft">If arrivals never drop below 1,000/s, the backlog never clears → must scale or shed</p></div>

Acceptable for analytics, maybe not for order confirmations. And if arrivals never drop below the consumers’ capacity, the backlog never clears at all. A temporary imbalance can be buffered. A permanent one must be fixed by scaling consumers, or by shedding work. Doing this arithmetic tells you which situation you are in.

{{simulation}}

### The dual-write problem and the outbox pattern { #s36 data-t=2018 }

Here is a subtle problem that bites almost every event-driven system. The order service must do two things: save the order in its database, and publish order placed to the broker. If it saves, then crashes before publishing, the order exists but nobody hears about it.

<figure markdown="span">![Picture: The dual-write problem and the outbox pattern. It shows: BEGIN; INSERT order 7731; INSERT outbox: OrderPlaced 7731; COMMIT (both or neither); read new outbox rows; publish OrderPlaced 7731; mark row as sent](../../assets/fig/09-36.webp){ width=1280 height=497 loading=lazy }</figure>

If it publishes first, then the database write fails, everyone hears about an order that does not exist. Two systems cannot be updated in one transaction. This is called the dual-write problem. The [outbox pattern](../../glossary.md#outbox){.term} fixes it. Inside one database transaction, the service writes the order and also writes the event into an outbox table in the same database.

Both are committed together, or neither is. A separate relay process reads new outbox rows and publishes them to the broker, then marks them as sent. If the relay crashes, it simply publishes again after restarting. That may cause a duplicate, which our idempotent consumers already handle.

Tools that read the database’s change log directly, called change data capture, can serve as the relay. We will meet them in [Chapter 23](../ch23/index.md).

### A preview: event sourcing { #s37 data-t=2097 }

Kafka’s replayable log hints at a bigger idea, called event sourcing. Instead of storing only the current state, like a balance of 90 dollars, the system stores every event that ever happened to the account: opened, deposited 100, withdrew 30, deposited 20. The current balance is calculated by replaying the events.

```{ .text title="Store the events, not just the current state" }
account 55:  Opened(0) → Deposited(100) → Withdrew(30) → Deposited(20)
current balance = replay: 0 + 100 − 30 + 20 = 90
```

```{ .text title="Benefits and costs" }
+ full history, audit trail, rebuild any view, time travel
− harder queries, schema evolution, replays get slow → snapshots
```

The benefits: a complete history and audit trail, the ability to rebuild any view of the data, and even to ask what the balance was last Tuesday. The costs: querying is harder, event schemas must evolve carefully forever, and replaying millions of events gets slow, so systems keep periodic snapshots. Banks’ ledgers have always worked this way. [Chapter 15](../ch15/index.md) studies event sourcing and its partner pattern, CQRS.

### Monitoring an asynchronous system { #s38 data-t=2154 }

Because asynchronous work happens out of sight, it needs its own monitoring. The most important number is queue depth, which Kafka calls consumer lag: how far behind the consumers are. A steadily growing lag means they cannot keep up. The age of the oldest message tells you how long users are waiting. Error and retry counts reveal failing downstream services.

<div class="slide"><table><thead><tr><th scope="col">Metric</th><th scope="col">Warning sign</th></tr></thead><tbody><tr><td>Queue depth / consumer lag</td><td>Growing steadily: consumers can’t keep up</td></tr><tr><td>Age of the oldest message</td><td>Minutes old when it should be seconds</td></tr><tr><td>Processing errors and retries</td><td>A spike: a downstream service is failing</td></tr><tr><td>Dead-letter queue size</td><td>Anything above zero needs a look</td></tr><tr><td>End-to-end latency (event → effect)</td><td>Users waiting too long for emails, updates</td></tr></tbody></table></div>

The dead-letter queue size should normally be zero. And end-to-end [latency](../../glossary.md#latency){.term} measures what users feel: the time from an event happening to its effect, like the receipt arriving. [Chapter 18](../ch18/index.md) shows how to collect and alert on these.

### Testing asynchronous systems { #s39 data-t=2197 }

Asynchronous bugs hide in timing, so they rarely appear in simple tests. Test deliberately for the situations we discussed. Deliver every message twice in your tests, and check the results do not change. Deliver messages out of order, and with delays. Kill consumers in the middle of processing, and restart them.

<div class="slide"><p class="intro">Async bugs hide in timing. Test deliberately:</p><ol><li>Deliver every message twice in tests — results must not change</li><li>Deliver out of order, and with delays</li><li>Kill consumers mid-processing; restart them</li><li>Fill the DLQ on purpose and practice the replay</li></ol></div>

And practice the recovery path: put a message in the dead-letter queue on purpose, and rehearse replaying it. Chaos experiments like these, which [Chapter 13](../ch13/index.md) formalizes, turn rare production surprises into routine test cases.

### Quick check

{{ask 9/5}}
