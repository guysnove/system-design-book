---
title: "Queues"
description: "Chapter 9, lesson 1 of System Design: From Zero to Advanced."
chapter: 9
lesson: 1
---

# Queues

{{where}}

### An everyday queue: the restaurant ticket rail { #s3 data-t=116 }

Let’s start in a restaurant kitchen again. The waiter takes an order, writes a ticket, clips it to the rail, and goes straight back to the dining room. The waiter does not stand in the kitchen waiting for the food. Cooks take the next ticket from the rail whenever they are free.

<figure markdown="span">![A waiter clips order tickets on a rail, where they wait in line. Two cooks each take the next ticket when they are ready. The rail is the queue, and the cooks are the workers.](../../assets/fig/09-03.webp){ width=1280 height=555 loading=lazy }</figure>

If a rush of orders arrives, tickets simply wait on the rail. Nobody drops them. If the kitchen is slow, the waiter can keep taking orders. And if the restaurant gets busier, it adds a cook, without changing anything about the waiters. That rail is a [message queue](../../glossary.md#queue){.term}. Where does the analogy break? A paper ticket can be lost or read by two cooks at once.

Software queues must carefully guarantee that each message is delivered, and decide what happens if it is delivered twice.

### Synchronous vs asynchronous processing { #s4 data-t=169 }

We introduced this distinction in [Chapter 5](../ch05/index.md). In synchronous processing, the caller waits for the result. It is simple to write and reason about, and the caller knows immediately whether the work succeeded. But the caller is only as fast as the slowest step, and only as available as every service it calls.

<div class="slide sides"><div><b>Synchronous</b><small>Caller waits for the result</small><ul><li>Simple to write and reason about</li><li>Caller knows the outcome immediately</li><li>Slow step → slow response</li><li>Downstream failure → caller fails</li></ul></div><div><b>Asynchronous</b><small>Caller hands off work and moves on</small><ul><li>Fast response; work happens later</li><li>Downstream can be slow or briefly down</li><li>Absorbs traffic spikes</li><li>Harder: eventual results, retries, monitoring</li></ul></div></div>

In asynchronous processing, the caller hands the work to someone else, through a queue, and moves on. The response is fast. Downstream services can be slow, or briefly down, and nothing is lost, because messages wait. Spikes are absorbed, like tickets on the rail. The cost is real: results arrive later, so the user interface must show states like “processing”.

Failures happen out of sight, so we need retries and monitoring. And reasoning about the system becomes harder. The rule from [Chapter 5](../ch05/index.md) still holds: do synchronously only what the caller needs before it can continue, and do everything else asynchronously.

### Which steps of checkout must be synchronous? { #s5 data-t=236 }

Let’s apply the rule to checkout, step by step. Validating the cart and reserving stock: the shopper must not be told “confirmed” for something we cannot sell, so synchronous. Charging the card: we must know it was paid, so synchronous. The receipt email: a minute later is perfectly fine, so asynchronous. Analytics: asynchronous.

<div class="slide"><table><thead><tr><th scope="col">Step</th><th scope="col">Does the shopper need it before ‘confirmed’?</th><th scope="col">Choice</th></tr></thead><tbody><tr><td>Validate cart, reserve stock</td><td>Yes — can’t confirm what we can’t sell</td><td>Synchronous</td></tr><tr><td>Charge the card</td><td>Yes — must know it was paid</td><td>Synchronous</td></tr><tr><td>Send receipt email</td><td>No — a minute later is fine</td><td>Asynchronous</td></tr><tr><td>Update analytics</td><td>No</td><td>Asynchronous</td></tr><tr><td>Notify the warehouse to pack</td><td>No — but must never be lost</td><td>Asynchronous, durable</td></tr></tbody></table></div>

And notifying the warehouse to pack the order: the shopper does not need to wait for it, but it must never be lost, so asynchronous, through a durable queue that stores messages safely on disk. With this split, checkout responds in about one second instead of four, and survives the email service being down.

### When not to use a queue { #s6 data-t=284 }

Before going further, a warning: asynchronous is not automatically better. If the caller truly needs the answer now, like a login, a search result, or the current price, a queue only adds delay and complexity. If the work is already fast and reliable, like a 5-millisecond database write, wrapping it in a queue adds moving parts for no gain.

<div class="slide"><p class="intro">Asynchronous isn’t automatically better. Skip it when:</p><ol><li>The caller truly needs the answer now (login, search results, price check)</li><li>The work is fast and reliable already (a 5 ms database write)</li><li>The team can’t yet operate a broker, retries, and DLQs well</li><li>Strict, immediate consistency matters more than resilience</li></ol></div>

If the team cannot yet operate a broker, with retries, dead-letter queues, and monitoring, an asynchronous design may fail in quieter, more confusing ways than a synchronous one. And when users must see the result immediately and consistently, synchronous is simpler. Use queues where their benefits, decoupling, buffering, and retries, solve a real problem.

### The vocabulary: producer, broker, queue, consumer { #s7 data-t=337 }

Here is the vocabulary. A producer is any program that creates messages. A consumer is any program that receives and processes them. Between them sits a message broker: a server whose job is to store messages and deliver them, often holding them in named queues.

<figure markdown="span">![A producer publishes a message to a message broker, which stores it and delivers it to a consumer. The consumer processes the message and sends back a confirmation. An example message: OrderPlaced, order 7731, total 50.](../../assets/fig/09-07.webp){ width=1280 height=307 loading=lazy }</figure>

The producer and consumer never talk directly, and do not even need to be running at the same time. A message is a small piece of data, very often JSON, describing something: here, “order placed”, with the order ID and total.

After a consumer finishes processing a message, it sends an acknowledgment, often shortened to ack, telling the broker: “Done, you may delete it.” If the consumer crashes before acknowledging, the broker gives the message to another consumer. That simple rule, deliver until acknowledged, is the foundation of reliable messaging.

### Anatomy of a message { #s8 data-t=398 }

A message has two parts. Headers carry metadata about the message. A unique message ID, for deduplication. A correlation ID, which links the message to the original user request, so engineers can follow one checkout across every service’s logs. The message type and schema version, so consumers know how to read it. And the content type and creation time.

```{ .text title="Headers (metadata)" }
message_id:     8c1f… (unique, for deduplication)
correlation_id: req_8f3a2c (links to the original request)
type:           OrderPlaced   ·   schema_version: 2
content_type:   application/json   ·   created_at: 2026-11-03T18:04:05Z
```

```{ .json title="Body (payload)" }
{ "order_id": 7731, "customer_id": 981, "total": 50.00 }
```

The body, or payload, carries the business data. Keeping metadata in headers means brokers and tools can route, trace, and deduplicate messages without understanding the business data inside. The correlation ID is the same request ID idea from [Chapter 5](../ch05/index.md), carried across asynchronous boundaries.

### What a queue buys you { #s9 data-t=451 }

Putting a queue between two services gives four big benefits. Decoupling: the producer does not know or care who consumes its messages, how many consumers there are, or whether they are running right now. Each side can be deployed and fail independently. Buffering: a sudden spike of 10,000 orders waits in the queue, instead of overwhelming the warehouse system.

<div class="slide"><p class="intro">Putting a queue between two services gives:</p><ol><li>Decoupling — producer and consumer evolve, deploy, and fail independently</li><li>Buffering — spikes wait in the queue instead of overloading consumers</li><li>Reliability — messages persist until processed; failures are retried</li><li>Scalability — add consumers to process faster (competing consumers)</li></ol></div>

Consumers work through the backlog at their own steady pace. Reliability: messages are stored until processed, so a crashed consumer loses nothing, and failed work is retried. Scalability: if the queue grows, add more consumers. They compete for messages, each message going to just one of them.

This is called the competing consumers pattern, and it is how background work scales horizontally, just like servers behind a [load balancer](../../glossary.md#load-balancer){.term}.

### Competing consumers: scaling the work { #s10 data-t=510 }

Here is competing consumers in action. Two workers take jobs from the `warehouse-jobs` queue. Each job goes to exactly one worker. During a sale, the backlog grows to 12,000 jobs. So we add a third worker, or the autoscaler does, using queue length as its metric, exactly as [Chapter 8](../ch08/index.md) suggested. The backlog starts shrinking. Nothing about the producer changed.

<figure markdown="span">![The order service puts jobs in one queue, which has 12,000 jobs waiting. Three workers take jobs from it, and worker 3 was added to finish faster. Each job goes to only one worker.](../../assets/fig/09-10.webp){ width=1280 height=603 loading=lazy }</figure>

This makes queue length one of the most important numbers to monitor in an asynchronous system: a growing queue means consumers cannot keep up.

### Quick check

{{ask 9/1}}
