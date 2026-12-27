---
title: "RabbitMQ, Kafka and the cloud"
description: "Chapter 9, lesson 3 of System Design: From Zero to Advanced."
chapter: 9
lesson: 3
---

# RabbitMQ, Kafka and the cloud

{{where}}

### RabbitMQ: smart routing to queues { #s18 data-t=950 }

Two brokers dominate. RabbitMQ is a classic message broker. Producers send messages to an exchange, with a routing key such as `order.placed`. The exchange copies each message into the queues whose binding rules match the key: the email queue wants everything starting with `order`, the warehouse queue only wants `order.placed`, and the audit queue wants everything.

<figure markdown="span">![RabbitMQ. A producer sends a message with the key order.placed to an exchange, which follows rules. The rule order.* sends a copy to the email queue, with its workers. The rule order.placed sends a copy to the warehouse queue. The rule #, which means everything, sends a copy to the audit queue.](../../assets/fig/09-18.webp){ width=1280 height=488 loading=lazy }</figure>

Consumers then take messages from queues, and acknowledge each one, after which it is deleted. RabbitMQ shines at flexible routing, per-message acknowledgments, priorities, and classic work queues. It is a smart broker: it tracks what each consumer has received.

Its traditional model deletes messages once consumed, so it is not designed for replaying old history, though newer features like streams add that ability.

### Apache Kafka: a distributed, replayable log { #s19 data-t=1009 }

Apache Kafka, created at LinkedIn and now open source, takes a different approach. A Kafka topic is a log: an append-only list of messages stored durably on disk. To scale, each topic is split into partitions, spread across many broker machines. Each message gets a position number in its partition, called an offset.

<figure markdown="span">![Kafka. Producers write to a topic with three partitions. Each partition is a numbered list of events. Two groups read partition 0 at their own speed: the warehouse group is at position 5, and the analytics group is at position 2. Reading does not remove the events.](../../assets/fig/09-19.webp){ width=1280 height=618 loading=lazy }</figure>

Consumers read the log in order, and simply remember the offset they have reached. Messages are not deleted when read. They are kept for a configured time, say seven days. So two consumer groups, warehouse and analytics, read the same partition independently, each at its own offset. This design has powerful consequences.

A new consumer can start from the beginning, and replay history. A buggy consumer can be fixed, then rewind and reprocess. And because it mostly writes sequentially to disk, Kafka sustains enormous [throughput](../../glossary.md#throughput){.term}. The cost: it is more complex to operate, and routing is simpler than RabbitMQ’s.

Kafka has become the standard backbone for event streams and data pipelines, which we revisit in [Chapter 23](../ch23/index.md).

### Kafka consumer groups and rebalancing { #s20 data-t=1086 }

In Kafka, the consumers of one service form a consumer group, and Kafka assigns each partition to exactly one consumer in the group. With four partitions and two consumers, each consumer reads two partitions. When a third consumer joins, or one crashes, Kafka rebalances: it redistributes the partitions among the current members.

<figure markdown="span">![Four partitions and one consumer group. Consumer 1 reads partitions 0 and 1, and consumer 2 reads partitions 2 and 3. When consumer 3 joins, it takes over partitions 1 and 3.](../../assets/fig/09-20.webp){ width=1280 height=637 loading=lazy }</figure>

Each consumer periodically commits its offset, so after a rebalance, the new owner of a partition continues from the last committed position. Anything processed after the last commit, but before the change, will be processed again, which is one more reason consumers must be idempotent.

And a group can never usefully have more consumers than partitions, which is why we choose the number of partitions carefully in this chapter’s worked example.

### Kafka retention and log compaction { #s21 data-t=1142 }

Kafka keeps messages according to a retention policy. The most common is time or size: keep seven days of order events, then delete older data automatically. Any consumer can replay up to a week of history. The other policy is log compaction: Kafka keeps at least the latest message for each key, and discards older messages with the same key.

<div class="slide sides"><div><b>Time / size retention</b><small>Keep everything for N days</small><ul><li>e.g. keep 7 days of order-events</li><li>New consumers can replay a week</li><li>Old segments are deleted automatically</li></ul></div><div><b>Log compaction</b><small>Keep the latest value per key</small><ul><li>e.g. topic of product prices, key = product_id</li><li>Older updates for the same key are removed</li><li>The topic becomes a replayable ‘current state’ table</li></ul></div></div>

Imagine a topic of product prices, keyed by product ID. After compaction, it holds the current price of every product. A new service can read the topic from the beginning, and build its own up-to-date copy of all prices. That turns a stream of changes into a reusable table, an idea we will build on in Chapters 15 and 23.

### RabbitMQ vs Kafka { #s22 data-t=1194 }

Here is the comparison. RabbitMQ uses queues whose messages are deleted after acknowledgment, and the broker tracks each message. Kafka uses a partitioned log that retains messages, and each consumer tracks its own offset. Kafka makes replay natural, while RabbitMQ’s classic model does not. RabbitMQ has richer routing, while Kafka routes by topic and [partition key](../../glossary.md#partition-key){.term}.

<div class="slide"><table><thead><tr><th scope="col"></th><th scope="col">RabbitMQ</th><th scope="col">Kafka</th></tr></thead><tbody><tr><td>Model</td><td>Queues; messages deleted after ack</td><td>Partitioned log; messages retained</td></tr><tr><td>Consumers track</td><td>Broker tracks per message</td><td>Consumer tracks its offset</td></tr><tr><td>Replay history</td><td>Not the classic model</td><td>Yes, built in</td></tr><tr><td>Routing</td><td>Rich (exchanges, bindings)</td><td>By topic and partition key</td></tr><tr><td>Sweet spot</td><td>Task queues, complex routing</td><td>Event streams, very high throughput, pipelines</td></tr></tbody></table></div>

So, as a rule of thumb, RabbitMQ is a great fit for task queues and complex routing, and Kafka for high-volume event streams and data pipelines. Cloud providers also offer managed services, such as Amazon SQS and SNS, Azure Service Bus, and Google Pub/Sub, which remove most of the operational work. Many teams start there.

### Managed messaging in the cloud { #s23 data-t=1251 }

You do not have to run a broker yourself. Amazon offers SQS for queues, SNS for pub-sub, and Kinesis and a managed Kafka service for streams. Microsoft Azure offers Service Bus, with queues and topics, and Event Hubs, which can speak the Kafka protocol. Google Cloud offers Pub/Sub, and a managed Kafka service.

<div class="slide"><table><thead><tr><th scope="col">Cloud</th><th scope="col">Queue</th><th scope="col">Pub-sub / streaming</th></tr></thead><tbody><tr><td>AWS</td><td>SQS (Simple Queue Service)</td><td>SNS (pub-sub) · Kinesis · Amazon MSK (managed Kafka)</td></tr><tr><td>Microsoft Azure</td><td>Service Bus queues, Storage Queues</td><td>Service Bus topics · Event Hubs (Kafka-compatible)</td></tr><tr><td>Google Cloud</td><td>Cloud Tasks</td><td>Pub/Sub · Managed Service for Apache Kafka</td></tr><tr><td>Self-managed</td><td>RabbitMQ</td><td>Apache Kafka, NATS, Pulsar</td></tr></tbody></table></div>

Or you can run open source brokers yourself: RabbitMQ, Kafka, and others such as NATS and Pulsar. Managed services cost more per message but remove most operational work, which matters a lot for small teams.

The concepts in this chapter apply to all of them, though each has its own details, such as message size limits and delivery guarantees, which you must read in its documentation.

### Quick check

{{ask 9/3}}
