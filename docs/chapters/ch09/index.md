---
title: "9. Message queues and event-driven systems"
description: "Chapter 9 of System Design: From Zero to Advanced."
chapter: 9
---

# 9. Message queues and event-driven systems

{{chapter_header}}

Until now, almost every arrow in our diagrams has been a request that waits for a response. In this chapter, we learn the other half of system design: work that does not need to happen right now, and the queues and events that let systems do it reliably, at their own pace.
{ .lead }

### Checkout, done the slow way { #s1 data-t=24 }

Here is a checkout written the simple way. The order service charges the card, reserves stock, sends a receipt email, and records the sale for analytics, one after another, waiting for each. The shopper stares at a spinner for almost four seconds, mostly waiting for an email to be sent.

<figure markdown="span">![A shopper places an order, and the order service does everything one after another: charge, 800 ms; reserve stock, 120 ms; send the receipt, 2,500 ms; record the sale, 300 ms. The shopper waits about 3.7 seconds. And if email is down, the whole checkout fails.](../../assets/fig/09-01.webp){ width=1280 height=486 loading=lazy }</figure>

Worse, if the email service is down, the whole checkout fails, even though the payment succeeded and the lamp was reserved. The shop loses a sale because of a receipt. Some of these steps must happen before we answer the shopper. Others can safely happen a moment later. Separating them is what this chapter is about.

## By the end of this chapter you can

- Decide when work should be synchronous, and when asynchronous.
- Explain the vocabulary: queues, brokers, producers, consumers, and [publish-subscribe](../../glossary.md#pubsub){.term}.
- Compare the two most famous brokers, RabbitMQ and Apache Kafka, and describe event-driven architecture.
- Master the reliability tools: delivery guarantees, [idempotency](../../glossary.md#idempotency){.term}, retries, and [dead-letter queues](../../glossary.md#dead-letter){.term}.
- Reason about message ordering, and about [backpressure](../../glossary.md#backpressure){.term}, which is what happens when work arrives faster than it can be done.

The worked example designs an asynchronous order processing system.

{{lessons}}
