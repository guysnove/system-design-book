---
title: "How services talk"
description: "Chapter 12, lesson 3 of System Design: From Zero to Advanced."
chapter: 12
lesson: 3
---

# How services talk

{{where}}

### Inter-service communication { #s21 data-t=1115 }

Services talk in the ways we already know. Synchronous requests, using [REST](../../glossary.md#rest){.term} or gRPC from [Chapter 5](../ch05/index.md), when the caller needs the answer now, like checking a price or charging a card. Asynchronous events, when other services just need to know something happened. Asynchronous commands, through queues, when one service asks another to do work later.

<div class="slide"><table><thead><tr><th scope="col">Style</th><th scope="col">Use when</th><th scope="col">Technology</th></tr></thead><tbody><tr><td>Synchronous request/response</td><td>Caller needs the answer now (price check, payment)</td><td>REST, gRPC</td></tr><tr><td>Asynchronous events</td><td>Others react to what happened; no answer needed</td><td>Kafka, RabbitMQ, cloud pub/sub</td></tr><tr><td>Asynchronous commands</td><td>Ask a service to do work later</td><td>Queues</td></tr><tr><td>Async request-reply</td><td>Long-running work with a result</td><td>Queue + status endpoint / callback</td></tr></tbody></table></div>

And asynchronous request-reply for long-running work, from [Chapter 9](../ch09/index.md). A healthy microservice system leans toward asynchronous events between services, keeping synchronous calls for the cases that truly need an immediate answer, because every synchronous call creates a runtime dependency.

### Ask: does the caller really need to wait? { #s22 data-t=1163 }

A practical habit for microservices: for every synchronous call, ask whether the caller really needs to wait. Teams often start by having orders call loyalty to add points, call analytics, and call email. Each call adds latency and another way for checkout to fail. Async-first: orders publishes one event, “order confirmed”, and loyalty, analytics, and email subscribe.

<div class="slide sides"><div><b>Synchronous habit</b><ul><li>Orders calls Loyalty to add points</li><li>Orders calls Analytics to record the sale</li><li>Orders calls Email to send a receipt</li><li>Any slow one slows checkout</li></ul></div><div><b>Async-first</b><ul><li>Orders publishes OrderConfirmed</li><li>Loyalty, Analytics, Email subscribe</li><li>Checkout depends only on what it truly needs</li><li>New listeners need no change to Orders</li></ul></div></div>

Checkout now depends only on inventory and payments, which it truly needs. And adding a new reaction later requires no change to orders. This single habit removes a large share of cascading failure risk.

### The cost of synchronous call chains { #s23 data-t=1208 }

Let’s quantify the danger of synchronous calls. Suppose a user request passes through five services in a chain, each one available 99.9% of the time. The request only succeeds if all five are up. Multiply: 0.999 to the fifth power is about 0.995, 99 and a half percent. Each service alone would be down about 43 minutes a month.

<div class="slide sums"><p class="soft">A request passes through 5 services in a chain, each 99.9% available</p><p>Overall availability = 0.999⁵ ≈ 0.995 → 99.5%</p><p class="key">Downtime: 99.9% ≈ 43 min/month → 99.5% ≈ 3.6 hours/month</p><p>Latency adds up too: 5 × (30 ms + network) ≈ 200 ms</p><p class="soft">Fewer synchronous hops, async where possible, caches, and fallbacks</p></div>

The chain is down about 3.6 hours a month, five times worse. Latency adds up too: five services at 30 milliseconds plus network overhead is around 200 milliseconds. This is the opposite of the replica math in [Chapter 10](../ch10/index.md): redundancy multiplies availability up, while dependencies in series multiply it down.

So keep synchronous chains short, use asynchronous events where possible, cache, and give every call a fallback.

{{simulation}}

### Chatty vs chunky APIs { #s24 data-t=1274 }

Remember the N + 1 problem from [Chapter 6](../ch06/index.md)? It reappears between services, only worse, because every call crosses the network. Fetching 50 orders, then 50 product lookups one by one, is 51 calls. At 5 milliseconds each, over a quarter of a second.

<div class="slide sides"><div><b>Chatty (N + 1 across the network)</b><ul><li>GET /orders → 50 order IDs</li><li>then GET /products/{id} × 50</li><li>51 network calls ≈ 51 × 5 ms = 255 ms</li></ul></div><div><b>Chunky (batch)</b><ul><li>GET /orders → 50 orders</li><li>GET /products?ids=1,2,…,50</li><li>2 network calls ≈ 10 ms</li></ul></div></div>

Design APIs to be chunky: provide batch endpoints, such as `GET /products` with a list of IDs, so the same work takes two calls and about 10 milliseconds. When services constantly need many small calls to each other, it is often a sign that the boundary is in the wrong place, or that a local copy of the data would serve better.

### The API gateway in a microservice system { #s25 data-t=1321 }

Clients should not need to know about 20 services. As in [Chapter 5](../ch05/index.md), an [API gateway](../../glossary.md#api-gateway){.term} gives them one front door. It checks authentication once, applies rate limits, and routes each path to the right service.

<figure markdown="span">![A mobile app sends one request for product page 42 to the API gateway. The gateway asks the catalog, reviews and inventory services, and combines the answers. It also checks who is asking, and limits the number of requests.](../../assets/fig/12-25.webp){ width=1280 height=565 loading=lazy }</figure>

It can also aggregate: one request for a product page fans out to catalog, reviews, and inventory, in parallel, and returns a single combined response, saving the mobile app several round trips over a slow network. Larger organizations often use the backend for frontend pattern from [Chapter 5](../ch05/index.md): one gateway layer per kind of client.

The warning: keep business logic out of the gateway. A gateway full of business rules becomes a new monolith that every team must change.

### Service discovery between services { #s26 data-t=1374 }

Inside the system, services find each other through service discovery, exactly as described in [Chapter 10](../ch10/index.md). Each instance registers itself, and callers look up healthy instances by service name, through internal DNS or a registry, often handled automatically by the platform, such as Kubernetes. With dozens of services, each [autoscaling](../../glossary.md#autoscaling){.term}, nobody could maintain lists of addresses by hand.

<figure markdown="span">![Orders asks the discovery system, DNS or a registry, where payments is. It learns that there are 6 healthy instances, and calls one of them directly.](../../assets/fig/12-26.webp){ width=1280 height=458 loading=lazy }</figure>

### Service meshes: networking as infrastructure { #s27 data-t=1405 }

Timeouts, retries, circuit breakers, encryption, and tracing are needed in every service. Instead of building them into each service’s code, many organizations use a service mesh. Each service instance gets a small sidecar proxy, often Envoy, running beside it.

<figure markdown="span">![A service mesh. Orders does not call payments directly. It talks to its own small proxy, a sidecar, which sends the call, encrypted and traced, to the sidecar next to payments, and that one passes it on. A control plane gives all sidecars their rules.](../../assets/fig/12-27.webp){ width=1280 height=540 loading=lazy }</figure>

The service sends its calls to its local sidecar, which handles discovery, mutual TLS encryption, retries, timeouts, and metrics, and forwards to the destination’s sidecar. A central control plane configures all the sidecars with policies, such as “calls to payments time out after four seconds”. Istio and Linkerd are well-known meshes. The benefit is consistency across every service and language.

The cost is another complex layer to run, extra latency for each hop, and more things to debug. Small systems rarely need one.

### Business transactions across services: sagas { #s28 data-t=1466 }

With a database per service, placing an order is no longer one transaction. It is a saga, from [Chapter 11](../ch11/index.md). The orders service creates a pending order and an outbox event in one local transaction. Inventory reserves stock and replies.

<figure markdown="span">![A saga between services. Orders creates a pending order, and asks inventory to reserve stock, which works. It asks payments to charge, which fails. So orders asks inventory to release the stock, and marks the order as canceled.](../../assets/fig/12-28.webp){ width=1280 height=496 loading=lazy }</figure>

Orders asks payments to charge, and here payment fails, so orders runs the compensation: inventory releases the stock, and the order is canceled. Every saga step must be safe to repeat, or idempotent. But not every step can be undone, so plan three kinds of steps:

- **Steps you can undo**, such as reserving stock. Each needs a compensation, and they come first.
- **The point of no return**, such as charging the card in a shop that never cancels after payment. Once it succeeds, the saga must go forward.
- **Steps you repeat until they succeed**, such as sending the confirmation email. They come last, and need retries instead of a compensation.

If you find that a feature needs a saga across five services just to save one form, that is a strong sign your boundaries are wrong.

### Idempotency between services { #s29 data-t=1514 }

Every rule about [idempotency](../../glossary.md#idempotency){.term} from Chapters 5 and 9 applies between our own services too. Orders calls payments with an idempotency key derived from the order number and the action, “charge”. If the call times out and orders retries, or a saga step is replayed, payments recognizes the key and returns the stored result, instead of charging twice.

```{ .text title="Orders → Payments (with a key)" }
POST /internal/v1/charges
Idempotency-Key: order-7731-charge
{ "order_id": 7731, "amount": 50.00 }
```

```{ .text title="Payments" }
key seen before? → return the stored result (no second charge)
new key? → charge, store result under the key, return it
```

Deriving keys from business identifiers, rather than random values, means even a restarted orchestrator produces the same key. In a microservice system, assume every call might be repeated, and make sure repeating it is harmless.

### Quick check

{{ask 12/3}}
