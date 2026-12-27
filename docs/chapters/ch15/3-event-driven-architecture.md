---
title: "Event-driven architecture"
description: "Chapter 15, lesson 3 of System Design: From Zero to Advanced."
chapter: 15
lesson: 3
---

# Event-driven architecture

{{where}}

### Commands vs events { #s20 data-t=1048 }

Now the system level, starting with event-driven architecture. First, an important distinction. A command says “please do this”, and is sent to one specific receiver: “send welcome email to user 42”. The sender knows who must act, and the receiver may refuse. An event says “this happened”, and is broadcast to anyone interested: “user signed up: user 42, at 10:02”.

<div class="slide sides"><div><b>Command</b><small>‘Please do this’ — sent to one receiver</small><ul><li>SendWelcomeEmail(user=42)</li><li>The sender knows who must act</li><li>Can be refused</li><li>Imperative: future tense</li></ul></div><div><b>Event</b><small>‘This happened’ — broadcast to anyone interested</small><ul><li>UserSignedUp(user=42, at=10:02)</li><li>The sender doesn’t know who listens</li><li>A fact: cannot be refused</li><li>Past tense</li></ul></div></div>

The sender does not know, or care, who is listening. And an event is a fact about the past, so it cannot be refused. Events are named in the past tense. Event-driven architecture builds systems mainly from events, so that components react to facts, rather than order each other around.

### Publish-subscribe: adding features without touching the sender { #s21 data-t=1099 }

Here is publish subscribe in action. When someone signs up, the user service publishes a “user signed up” event to a topic. The email service subscribes and sends a welcome email. Analytics subscribes and counts sign-ups. The user service does not call either of them. It does not even know they exist.

<figure markdown="span">![The user service publishes one event, UserSignedUp, to a topic. The email service sends a welcome email, analytics counts the sign-up, and a new rewards service gives 100 points. The user service was not changed for the new one.](../../assets/fig/15-21.webp){ width=1280 height=678 loading=lazy }</figure>

Now the business wants a new feature: give every new user 100 reward points. With events, we simply add a rewards service that subscribes to the same topic. We did not change, redeploy, or even talk to the user service team. This is the main benefit of event-driven architecture: loose coupling. Producers and consumers evolve independently, and new features plug in by listening.

### Choreography vs orchestration { #s22 data-t=1151 }

When several services must cooperate on one business process, there are two styles, which we touched on with [sagas](../../glossary.md#saga){.term} in [Chapter 12](../ch12/index.md). Choreography is like dancers who each know their part and react to the music: “order placed” triggers payment, “payment done” triggers shipping. There is no central coordinator, so it is very decoupled.

<div class="slide sides"><div><b>Choreography</b><small>Each service reacts to events on its own</small><ul><li>OrderPlaced → Payment charges → PaymentDone → Shipping ships</li><li>No central coordinator: very decoupled</li><li>Hard to see or change the whole flow</li></ul></div><div><b>Orchestration</b><small>A coordinator tells each service what to do</small><ul><li>Order workflow: charge, then reserve, then ship</li><li>The flow is visible in one place</li><li>The coordinator becomes a central dependency</li></ul></div></div>

But the whole flow is not written down anywhere, so it is hard to see or change. Orchestration is like a conductor: a workflow coordinator tells each service what to do, in order. The flow is visible in one place, and easy to change and monitor. But the coordinator becomes a central dependency.

A useful rule: choreography for simple, independent reactions, orchestration for long processes with many steps and failure handling. Tools like Temporal and AWS Step Functions help with orchestration.

### Two styles of event { #s23 data-t=1214 }

Events come in two styles. A thin event, called an event notification, carries little more than an ID: “order placed, order 981”. Consumers who need details must call back to the order service to fetch them. Events stay small, but every consumer adds load to the producer, and depends on it being up.

```{ .text title="Event notification (thin)" }
OrderPlaced { orderId: 981 }
Consumers call back to fetch details → small events, more calls, coupling at read time
```

```{ .text title="Event-carried state transfer (fat)" }
OrderPlaced { orderId: 981, items: […], total: 54.20, address: … }
Consumers have everything they need → no callbacks, bigger events, data copied
```

A fat event, called event-carried state transfer, includes everything consumers are likely to need: the items, the total, and the address. Consumers never call back, so they keep working even if the order service is down. The cost: bigger events, and data copied into several places. Many teams start with fat events for important business facts, and thin ones for high-volume signals.

### A well-designed event { #s24 data-t=1267 }

What does a well-designed event look like? It has a unique event ID, so consumers can detect duplicates. A type, in the past tense, like “message sent”. A schema version, so the format can evolve safely. And the time it occurred.

```{ .js }
{
  "event_id":    "7f3c9e1a-…",          // unique → consumers deduplicate
  "type":        "MessageSent",          // past tense: a fact
  "version":     2,                      // schema version
  "occurred_at": "2026-11-03T10:02:17Z",
  "producer":    "chat-service",
  "key":         "chat-7",                // partition key → order per chat
  "data": { "message_id": 9912, "chat_id": 7, "sender": "ada" }
}
```

It names its producer, and has a key, here the chat ID, which the broker uses to keep events for the same chat in order. Then the data itself. Events are a contract between teams, just like an API. Many companies register their event schemas in a schema registry, which checks that new versions don’t break existing consumers.

### Event-driven: benefits and costs { #s25 data-t=1312 }

Let’s weigh event-driven architecture honestly. Benefits: loose coupling, so new consumers can be added freely. Producers don’t wait for consumers, so responses are fast. The event broker absorbs traffic spikes, as we saw in [Chapter 9](../ch09/index.md). And the stream of events is a natural record of what happened in the business. Costs: it becomes hard to see the whole flow.

<div class="slide sides"><div><b>Benefits</b><ul><li>Loose coupling: add consumers freely</li><li>Producers don’t wait: faster responses</li><li>Buffers absorb traffic spikes (Ch 9)</li><li>Natural audit trail of business facts</li></ul></div><div><b>Costs</b><ul><li>Hard to see the whole flow: ‘who reacts to this?’</li><li>Eventual consistency: consumers lag behind</li><li>Duplicates and ordering issues → idempotent consumers</li><li>Debugging needs tracing (Ch 18)</li></ul></div></div>

When an order is placed, who reacts? Nobody has the full picture in one place. Consumers lag behind, so the system is eventually consistent. Events may arrive twice, or out of order, so consumers must be idempotent. And debugging needs distributed tracing, from [Chapter 18](../ch18/index.md). Event-driven systems trade simplicity of control for flexibility and resilience.

### What carries the events? { #s26 data-t=1369 }

What actually carries the events? Apache Kafka, from [Chapter 9](../ch09/index.md), keeps events in a durable log that consumers can replay from any point. It suits high volume, and new consumers that need history. RabbitMQ is a classic message broker with flexible routing rules, great for task queues.

<div class="slide"><table><thead><tr><th scope="col">Tool</th><th scope="col">Style</th><th scope="col">Good for</th></tr></thead><tbody><tr><td>Apache Kafka</td><td>Durable, replayable log</td><td>High volume; replaying history; event sourcing feeds</td></tr><tr><td>RabbitMQ</td><td>Message broker with flexible routing</td><td>Task queues, routing rules</td></tr><tr><td>Cloud: SNS + SQS, Pub/Sub, Event Grid</td><td>Managed publish-subscribe</td><td>No servers to run; easy fan-out</td></tr></tbody></table></div>

And cloud providers offer managed [publish-subscribe](../../glossary.md#pubsub){.term} services, such as Amazon SNS with SQS, Google Pub/Sub, and Azure Event Grid, so you don’t run any servers. The pattern stays the same; the tool depends on volume, replay needs, and your platform.

### Quick check

{{ask 15/3}}
