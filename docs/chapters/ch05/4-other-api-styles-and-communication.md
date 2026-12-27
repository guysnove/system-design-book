---
title: "Other API styles and communication"
description: "Chapter 5, lesson 4 of System Design: From Zero to Advanced."
chapter: 5
lesson: 4
---

# Other API styles and communication

{{where}}

## Other API styles

### GraphQL: the client chooses the fields { #s22 data-t=1321 }

REST is not the only style. Consider a phone screen showing an order: its status, each item’s name and price, and the courier tracking link. With REST, the app might need several calls: one for the order, one per product, one for the courier. That is called under-fetching. And each call may return many fields the screen does not need.

```{ .text title="One request: POST /graphql" }
query {
  order(id: 7731) {
    status
    items { quantity product { name price } }
    courier { trackingUrl }
  }
}
```

```{ .text title="Response: exactly the requested shape" }
{ "data": { "order": { "status": "PAID",
  "items": [ { "quantity": 1, "product": { "name": "Desk lamp", "price": 25 } } ],
  "courier": { "trackingUrl": "https://…" } } } }
```

That is over-fetching, which wastes mobile data. GraphQL, created at Facebook and now open source, takes a different approach. There is usually a single endpoint. The client sends a query describing exactly the shape of data it wants: the order’s status, the items with quantity, product name and price, and the courier’s tracking URL.

The response has exactly that shape, in one round trip. Mobile and web teams love this flexibility. But there are costs. Every request goes to one address with a post, so ordinary HTTP caching does not work. A careless query can ask for enormous amounts of nested data, so servers must limit query depth and cost.

And the server must be careful not to run one database query per item, a performance trap called the N plus one problem. GraphQL fits best when many different clients need different views of rich, connected data.

### gRPC: contracts and speed between services { #s23 data-t=1413 }

Inside a company, services call each other millions of times per minute, and speed and strictness matter more than human readability. That is where gRPC shines. You first write a contract in a file using a language called Protocol Buffers. This one defines an inventory service with a reserve method, its request message, and its reply.

```{ .text title="Contract: inventory.proto" }
service Inventory {
  rpc Reserve (ReserveRequest) returns (ReserveReply);
}
message ReserveRequest { int64 product_id = 1; int32 quantity = 2; }
message ReserveReply   { bool ok = 1; int32 remaining = 2; }
```

```{ .python title="Calling it from Python (generated code)" }
reply = inventory.Reserve(ReserveRequest(product_id=42, quantity=1))
if reply.ok: print('reserved, remaining:', reply.remaining)
```

Tools then generate code for many languages from that file. Calling another service looks almost like calling a local function. Messages are sent in a compact binary format, over HTTP/2, so they are smaller and faster to process than JSON.

If someone changes the contract incorrectly, the code fails to compile, instead of failing in production. gRPC also supports streaming, where many messages flow in either direction over one call. The costs: binary messages are not human-readable, and browsers cannot call gRPC directly without a translating proxy.

So a common pattern is REST or GraphQL at the edge, for apps and partners, and gRPC between internal services.

### gRPC call types { #s24 data-t=1495 }

gRPC supports four shapes of call. Unary is the familiar one: one request, one response, like reserving stock. Server streaming sends one request and receives a stream of responses, like live order status updates. Client streaming sends many messages and gets one reply, like uploading thousands of sensor readings and receiving a summary.

<div class="slide"><table><thead><tr><th scope="col">Type</th><th scope="col">Shape</th><th scope="col">Example</th></tr></thead><tbody><tr><td>Unary</td><td>1 request → 1 response</td><td>Reserve stock for an order</td></tr><tr><td>Server streaming</td><td>1 request → many responses</td><td>Live order-status updates</td></tr><tr><td>Client streaming</td><td>many requests → 1 response</td><td>Upload sensor readings, get a summary</td></tr><tr><td>Bidirectional</td><td>many ↔ many, independently</td><td>Real-time chat between services</td></tr></tbody></table></div>

And bidirectional streaming lets both sides send messages independently over one long-lived call. Streaming is possible because gRPC runs on HTTP/2, which, as we saw in [Chapter 2](../ch02/index.md), can carry many independent streams over one connection.

### Choosing an API style { #s25 data-t=1546 }

Here is a summary to help you choose. REST is the default for public APIs and simple create, read, update, delete operations, with excellent caching and universal support. GraphQL suits many different clients needing different views of connected data. gRPC suits fast, strict, internal service calls. They also differ in format, browser support, and how strictly the contract is enforced.

<div class="slide wide"><table><thead><tr><th scope="col"></th><th scope="col">REST</th><th scope="col">GraphQL</th><th scope="col">gRPC</th></tr></thead><tbody><tr><td>Best for</td><td>Public APIs, simple CRUD</td><td>Varied clients, rich data</td><td>Internal service calls</td></tr><tr><td>Format</td><td>JSON (text)</td><td>JSON (text)</td><td>Protocol Buffers (binary)</td></tr><tr><td>HTTP caching</td><td>Excellent</td><td>Hard</td><td>Not typical</td></tr><tr><td>Browser support</td><td>Native</td><td>Native</td><td>Needs a proxy</td></tr><tr><td>Contract</td><td>Optional (OpenAPI)</td><td>Schema required</td><td>Schema required</td></tr><tr><td>Learning curve</td><td>Low</td><td>Medium</td><td>Medium</td></tr></tbody></table></div>

None is best in general. And real systems often use all three, each in the place it fits. When you choose, say why, using the requirements, just as we did with [TCP](../../glossary.md#tcp){.term} and [UDP](../../glossary.md#udp){.term}.

## Communication patterns

### Synchronous vs asynchronous communication { #s26 data-t=1593 }

Whatever the API style, there are two fundamentally different ways for services to communicate. In synchronous communication, the caller sends a request and waits for the answer, like a phone call. The order service must know whether the payment succeeded before it can confirm the order, so it calls the payment service and waits.

<figure markdown="span">![Picture: Synchronous vs asynchronous communication. It shows: Sync: caller waits for the; answer; Payment service; Use when the result decides; must answer now; what happens next; charge — wait; Async: caller sends and; moves on; Order service; Use for work that can happen; OrderPaid event; later; survives slow or down; Email worker; receivers; Message queue; Analytics worker](../../assets/fig/05-26.webp){ width=1280 height=484 loading=lazy }</figure>

In asynchronous communication, the caller drops a message into a queue and moves on immediately, like leaving a voicemail. Sending the receipt email and updating analytics do not need to finish before the customer sees, order confirmed. Asynchronous messages also survive a receiver that is slow or temporarily down: the queue holds the message until it can be processed.

The trade-off is that the caller does not know immediately whether the work succeeded, and the system becomes harder to reason about. Rule of thumb: synchronous when the answer decides what happens next, asynchronous for everything else. [Chapter 9](../ch09/index.md) is all about the asynchronous side.

### Calling an API safely: timeouts and retries { #s27 data-t=1665 }

Whenever one program calls another synchronously, the caller needs a policy for failure. First, what if there is no answer at all? A timeout or connection error. We saw in [Chapter 3](../ch03/index.md) that a timeout does not mean the operation failed. So retry only if the operation is idempotent, or carries an idempotency key. 503 and 429 mean: try again later.

<div class="slide"><table><thead><tr><th scope="col">Response</th><th scope="col">Retry?</th><th scope="col">How</th></tr></thead><tbody><tr><td>Timeout / connection error</td><td>maybe</td><td>Only if idempotent or has an idempotency key</td></tr><tr><td>503 Unavailable, 429 Too Many</td><td>yes</td><td>Wait: Retry-After, or exponential backoff</td></tr><tr><td>500 Internal Error</td><td>carefully</td><td>A few times, with backoff</td></tr><tr><td>400, 401, 403, 404, 409</td><td>no</td><td>Same request will fail again — fix it first</td></tr><tr><td>Every call</td><td></td><td>Always set a timeout (e.g. 2-10 s)</td></tr></tbody></table></div>

Wait first, using the retry after header if present, otherwise exponential backoff: wait one second, then two, then four, adding a little randomness. A 500 might be a temporary glitch, so a few careful retries are reasonable. But 400, 401, 403, 404, and 409 mean the request itself is wrong, or not allowed. Sending it again will fail again.

And on every single call, set a timeout. A caller without a timeout can hang forever, holding a worker, and that is how one slow service drags down a whole system. [Chapter 13](../ch13/index.md) turns these rules into patterns like circuit breakers.

### Webhooks: APIs that call you back { #s28 data-t=1741 }

Sometimes the other side needs to tell us something later, maybe hours later. Polling every minute, asking, is it done yet, would be wasteful. Instead, many external APIs use webhooks. We register a URL of ours with the provider. We start a slow operation, like a bank transfer, and the provider answers 202, accepted: it will take a while.

<figure markdown="span">![Picture: Webhooks: APIs that call you back. It shows: Register: notify https://shop.example/hooks/payments; Start a bank transfer payment for order 7731; 202 Accepted — this takes hours; later: transfer cor; POST /hooks/payments {order 7731: PAID} + signature; verify signature - mark PAID (idempotently); 200 OK — gotit](../../assets/fig/05-28.webp){ width=1280 height=477 loading=lazy }</figure>

When the transfer completes, the provider calls us: it sends a post request to our webhook address, with the result. Two important rules. First, verify the signature on the webhook, because anyone on the internet could send a fake, payment succeeded, message to that address.

Second, process it idempotently, because providers retry webhooks if our reply is slow, so the same notification may arrive twice. Then reply 200, so they stop retrying.

### Quick check

{{ask 5/4}}
