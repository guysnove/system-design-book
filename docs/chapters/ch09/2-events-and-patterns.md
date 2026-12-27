---
title: "Events and patterns"
description: "Chapter 9, lesson 2 of System Design: From Zero to Advanced."
chapter: 9
lesson: 2
---

# Events and patterns

{{where}}

### Publish-subscribe: one event, many listeners { #s11 data-t=550 }

A queue delivers each message to one consumer. But often, several different services care about the same event. When an order is placed, the email service, the warehouse, and analytics all need to know. Publish-subscribe, or pub-sub, solves this. The producer publishes to a topic. Every subscriber to that topic receives its own copy of every message.

<figure markdown="span">![The order service publishes one OrderPlaced event to a topic. Four services each get their own copy: email, warehouse, analytics, and a new fraud check. The order service did not have to change for the new one.](../../assets/fig/09-11.webp){ width=1280 height=711 loading=lazy }</figure>

The email service sends a receipt, the warehouse prepares a parcel, and analytics records the sale, each at its own pace. Now the company adds a fraud checking service. It simply subscribes to the same topic. The order service is not changed at all. It does not even know the fraud service exists.

This is the deepest benefit of pub-sub: new behavior is added by adding listeners, not by editing the producer. Inside each subscribing service, there can still be several competing consumers sharing that service’s copy of the stream.

### Point-to-point queue vs pub-sub topic { #s12 data-t=615 }

To summarize the two shapes. A point-to-point queue delivers each message to one consumer. It distributes work, like “pack this order”: you want it done exactly once, by whichever worker is free. A pub-sub topic delivers each message to every subscriber. It broadcasts facts, like “an order was placed”, to anyone interested. A useful naming habit follows.

<div class="slide sides"><div><b>Queue (point-to-point)</b><small>Each message → ONE consumer</small><ul><li>Distributes work: ‘pack this order’</li><li>Workers compete for messages</li><li>Message gone once acknowledged</li></ul></div><div><b>Topic (publish-subscribe)</b><small>Each message → EVERY subscriber</small><ul><li>Broadcasts facts: ‘an order was placed’</li><li>Each subscriber gets its own copy</li><li>Subscribers added without changing the producer</li></ul></div></div>

Commands, which ask for something to be done, are named like instructions: “pack order”. Events, which report that something happened, are named in the past tense: “order placed”. Commands usually go to queues, and events usually go to topics.

### Asynchronous request-reply { #s13 data-t=660 }

What if a user asks for something slow, like a 40-second sales report, but still needs the result? Use asynchronous request-reply. The API puts a job on a queue and immediately answers 202, “accepted”, with a status address for this job. A worker generates the report.

<figure markdown="span">![A long report as a background job. The page asks the API for a report. The API puts job 55 in a queue and answers at once: accepted. A worker takes the job, which needs 40 seconds. The page asks for the status and hears: running. When the worker is done, the page asks again and gets a link to the file.](../../assets/fig/09-13.webp){ width=1280 height=497 loading=lazy }</figure>

Meanwhile, the user interface checks the status address every few seconds, seeing “running”, and finally “ready”, with a link to the file. Instead of polling, the server could also notify the client through a WebSocket or a webhook, as in Chapters 2 and 5. This pattern keeps the API fast and the workers scalable, while the user still gets their answer.

### Event-driven architecture { #s14 data-t=708 }

When pub-sub becomes the main way services communicate, we call it event-driven architecture. Services announce what happened, like “order placed” or “payment succeeded”, through an event backbone. Other services react to the events they care about. Inventory reacts to “order placed”. Shipping reacts to “payment succeeded”. Notifications react to both. No central program tells everyone what to do.

<figure markdown="span">![The orders service sends OrderPlaced events, and the payments service sends PaymentSucceeded events, to an event backbone such as Kafka or RabbitMQ. From there the events go to the inventory, shipping and notifications services. The services don’t call each other directly.](../../assets/fig/09-14.webp){ width=1280 height=622 loading=lazy }</figure>

The benefits are loose coupling and easy extension. The costs: the overall flow of a business process is no longer visible in one place, it is spread across many reactions. Debugging requires tracing events across services, which [Chapter 18](../ch18/index.md) covers, and designing events carefully becomes as important as designing APIs.

### Choreography vs orchestration { #s15 data-t=763 }

There are two ways to run a multi-step business process with events. In choreography, there is no conductor. Each service listens for events and reacts, like dancers who know the routine. It is loosely coupled, and adding a new reaction is easy. But nobody holds the full picture: to understand the order process, you must read the code of several services.

<div class="slide sides"><div><b>Choreography</b><small>Services react to each other’s events</small><ul><li>No central controller</li><li>Very loosely coupled; easy to add reactions</li><li>Hard to see the whole flow</li><li>Our worked example uses this</li></ul></div><div><b>Orchestration</b><small>A coordinator tells each service what to do</small><ul><li>One place describes the whole process</li><li>Easier to monitor, change, and handle failures</li><li>The orchestrator is a central dependency</li><li>Workflow engines, e.g. Temporal, Step Functions</li></ul></div></div>

In orchestration, a coordinator, called an orchestrator, explicitly tells each service what to do next, and waits for the outcome, often through messages. The whole process is described in one place, making it easier to monitor, change, and handle failures. The cost is a central component every step depends on.

Workflow engines such as Temporal, AWS Step Functions, or Azure Durable Functions provide orchestration as a service. Simple flows often start as choreography, and complex processes with many failure paths often move to orchestration.

### Designing a good event { #s16 data-t=832 }

Events are contracts, just like APIs, so they deserve design. Here is a good “order placed” event. It has a unique event ID, which consumers will use to detect duplicates. A type, and a schema version. The time it happened. And the important business data: order, customer, items, and total.

```{ .text title="OrderPlaced (version 2)" }
{
  "event_id": "evt_01HZX3…",            ← unique: for deduplication
  "type": "OrderPlaced", "version": 2,
  "occurred_at": "2026-11-03T18:04:05Z",
  "order_id": 7731, "customer_id": 981,
  "items": [ { "product_id": 42, "qty": 2, "unit_price": 25.00 } ],
  "total": 50.00, "currency": "USD"
}
```

```{ .text title="Rules of thumb" }
Past tense name · unique ID · timestamp · schema version
Carry enough data that most consumers needn't call back
Evolve like APIs: add fields; don't remove or rename
```

Rules of thumb: name events in the past tense, always include a unique ID, a timestamp, and a version. Carry enough data that most consumers do not need to call back to the order service for details, which would recreate the coupling we wanted to remove.

And evolve events exactly like APIs from [Chapter 5](../ch05/index.md): add fields freely, but never remove or rename them without a new version, because consumers you have never heard of may depend on them.

### Evolving event schemas safely { #s17 data-t=889 }

Because events are stored and replayed, and consumers are deployed at different times, event formats need the same care as APIs. Teams define events with a schema, using formats such as JSON Schema, Avro, or Protocol Buffers. A schema registry is a service that stores every version of each event’s schema, and rejects a producer’s change if it would break consumers.

<div class="slide"><p class="intro">Producers and consumers change at different times:</p><ol><li>Define events with a schema (JSON Schema, Avro, or Protobuf)</li><li>A schema registry stores versions and rejects incompatible changes</li><li>Backward compatible: new consumers can read old events</li><li>Forward compatible: old consumers can read new events — so only ADD optional fields</li></ol></div>

Two words describe safe changes. Backward compatible means new consumers can read old events, which matters when replaying history. Forward compatible means old consumers can read new events, which matters while consumers have not been updated yet. Adding optional fields keeps both. Removing or renaming fields breaks one or the other.

These are the same rules as API versioning in [Chapter 5](../ch05/index.md), applied to messages.

### Quick check

{{ask 9/2}}
