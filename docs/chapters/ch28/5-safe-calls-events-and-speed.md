---
title: "Safe calls, events and speed"
description: "Chapter 28, lesson 5 of System Design: From Zero to Advanced."
chapter: 28
lesson: 5
---

# Safe calls, events and speed

{{where}}

### Every outbound call: timeout, retry policy, breaker { #s34 data-t=1626 }

Every call to another service gets the resilience toolkit of Chapters 12 and 13, configured in one shared client per dependency. A connect timeout of 200 milliseconds, and a read timeout of half a second: never wait forever. Retries with exponential backoff and jitter, at most three attempts, and only for idempotent requests. A circuit breaker that opens after five failures.

```{ .python }
members_api = HttpClient(
    base_url=settings.members_url,
    timeout=Timeout(connect=0.2, read=0.5),        # never wait forever (Ch 13)
    retry=ExpJitter(max_attempts=3, only_idempotent=True),
    breaker=CircuitBreaker(failures=5, reset_after=10),   # Ch 12
    pool=Pool(max_connections=50),                  # bulkhead per dependency
)

# One shared, reviewed client per dependency — not ad-hoc requests.get() calls
```

And a connection pool limited to 50, acting as a bulkhead. The rule: one shared, reviewed client per dependency, not scattered ad hoc calls that each forget a timeout. Many production outages trace back to a single outbound call with no timeout. Centralizing it makes the safe way the default way.

### Publishing events safely: the outbox in code { #s35 data-t=1680 }

Our architecture said the chat service publishes events. In code, we use the outbox pattern from [Chapter 9](../ch09/index.md). The Postgres adapter inserts the message and an outbox row, “message sent”, keyed by chat, in one transaction. Both rows are saved, or neither: we can never store a message and lose its event.

```{ .python }
def append(self, chat_id, sender, text, client_id):
    with self.db.transaction():
        m = self._insert_message(chat_id, sender, text, client_id)
        self._insert_outbox(topic="message.sent", key=chat_id,
                            payload={"chat": chat_id, "seq": m.seq, "sender": sender})
    return m                                    # both rows, or neither

# separate relay process:
for row in outbox.unpublished(limit=500):
    kafka.send(row.topic, key=row.key, value=row.payload); outbox.mark_published(row.id)
```

A separate relay process reads unpublished outbox rows, sends them to Kafka keyed by chat, preserving each chat’s order, and marks them published. If the relay crashes between sending and marking, the event is sent again, so consumers deduplicate by chat and sequence. A pattern from the whiteboard, implemented in ten lines.

### Background workers: same structure, different entry point { #s36 data-t=1729 }

Services also run background workers, like a consumer that sends push notifications for new messages. It uses the same structure: a composition root builds the service from settings, and the domain logic stays in the domain. Only the entry point differs: a loop over events, instead of HTTP routes.

```{ .python }
# app/workers/push_consumer.py — consumes message.sent events
def main():
    service = build_push_service(load_settings())      # same composition root idea
    for event in kafka.consume("message.sent", group="push"):
        try:
            service.notify_members(event.chat, event.seq)   # idempotent by (chat, seq)
            kafka.commit(event)
        except Retryable: backoff_and_retry(event)
        except Exception: dead_letter(event); kafka.commit(event)   # Ch 9
```

For each event, it notifies members, idempotently by chat and sequence, then commits its position. Temporary failures are retried with backoff; anything else goes to a dead-letter queue, from [Chapter 9](../ch09/index.md), so one poison event can’t block the stream forever. The same graceful shutdown rules apply.

### Common performance traps in service code { #s37 data-t=1777 }

A few performance traps appear in nearly every codebase. The N + 1 query: load 50 messages, then run a separate query for each sender’s name, 51 database round trips, about a hundred milliseconds, where one query with a join, or one batched lookup by IDs, takes two.

<div class="slide sides"><div><b>The N+1 query</b><ul><li>Load 50 messages, then 50 queries for each sender’s name</li><li>51 round trips ≈ 51 × 2 ms = 100 ms</li><li>Fix: one query with a JOIN, or batch by IDs</li></ul></div><div><b>Other usual suspects</b><ul><li>New DB connection per request → use a pool (Ch 6)</li><li>Unbounded queries → always LIMIT + cursor</li><li>Serializing huge objects → return only needed fields</li></ul></div></div>

Other usual suspects: opening a new database connection per request, instead of using a pool, as [Chapter 6](../ch06/index.md) warned; queries without limits, which work in testing and explode in production, so always use a limit and a cursor; and serializing huge objects, when the client needs three fields. Tracing from [Chapter 18](../ch18/index.md) makes all of these visible.

### Caching as a decorator around a port { #s38 data-t=1827 }

Caching fits neatly as a decorator around a port, from [Chapter 27](../ch27/index.md). `CachedMembership` wraps any message store. It checks a cache key for this chat and user; on a hit, it answers immediately; on a miss, it asks the real store, and caches the answer for 30 seconds: the cache-aside pattern of [Chapter 7](../ch07/index.md).

```{ .python }
class CachedMembership:                              # wraps any MessageStore
    def __init__(self, inner, cache, ttl=30): ...
    def is_member(self, chat_id, user):
        key = f"member:{chat_id}:{user}"
        hit = self.cache.get(key)
        if hit is not None: return hit == "1"
        ok = self.inner.is_member(chat_id, user)
        self.cache.set(key, "1" if ok else "0", ttl=self.ttl); return ok
    # on leave/kick: cache.delete(key)  → invalidation (Ch 7)
```

When someone leaves or is removed from a chat, the key is deleted, so access is revoked immediately, not up to 30 seconds later, an important security detail. The domain code doesn’t change at all; caching is wired in the composition root.

### A latency budget per endpoint { #s39 data-t=1872 }

Give important endpoints a latency budget, like the spam check in [Chapter 24](../ch24/index.md). Sending a message targets a p99 of 120 milliseconds. The gateway’s authentication and rate limit get 10 milliseconds; the cached membership check, two; the insert of the message and outbox row in one transaction, 15. Serialization and network, ten.

<div class="slide"><table><thead><tr><th scope="col">POST /messages (p99 target 120 ms)</th><th scope="col">Budget</th></tr></thead><tbody><tr><td>Gateway: auth + rate limit</td><td>10 ms</td></tr><tr><td>Membership check (cached)</td><td>2 ms</td></tr><tr><td>Insert message + outbox (one transaction)</td><td>15 ms</td></tr><tr><td>Serialization + network</td><td>10 ms</td></tr><tr><td>Headroom for tail latency</td><td>~80 ms</td></tr></tbody></table></div>

That leaves about 80 milliseconds of headroom for tail latency, garbage collection, and busy moments. When someone proposes adding a synchronous call to another service in this path, the budget makes the cost visible, and often pushes the work into an asynchronous consumer instead.

### Where security lives in the code { #s40 data-t=1922 }

Where does security live in this code? Authentication happens at the gateway or in middleware: verify the token, and pass the user ID inward, from [Chapter 19](../ch19/index.md). [Authorization](../../glossary.md#authorization){.term} lives in the domain: the membership check is inside the chat service’s `send` method, so every entry point, HTTP, a queue consumer, or an admin script, gets it automatically.

<div class="slide"><table><thead><tr><th scope="col">Concern</th><th scope="col">Layer</th><th scope="col">Example</th></tr></thead><tbody><tr><td>Authentication</td><td>Gateway / middleware</td><td>Verify token; pass user ID to the service (Ch 19)</td></tr><tr><td>Authorization</td><td>Domain</td><td>is_member() check inside ChatService.send</td></tr><tr><td>Input validation</td><td>API models</td><td>text ≤ 4,096 chars; reject unknown fields</td></tr><tr><td>Injection safety</td><td>Adapters</td><td>Parameterized SQL only</td></tr><tr><td>Secrets</td><td>Config</td><td>From the secrets manager at startup</td></tr></tbody></table></div>

Input validation lives in the API models: text length limits, and rejecting unknown fields. Injection safety lives in the adapters, using only parameterized SQL. And secrets live in configuration, loaded from the secrets manager. Put each rule in exactly one layer, where it can’t be bypassed.

### Middleware order matters { #s41 data-t=1977 }

The order of middleware matters. First, tracing and a request ID, so everything that follows is traceable, including rejected requests. Second, telemetry, so every outcome is measured, including 401s and 429s. Third, authentication, so we know who’s calling. Fourth, per-user rate limiting, from [Chapter 26](../ch26/index.md), which needs that user ID. And finally, the route handler.

<div class="slide"><table><thead><tr><th scope="col">Order</th><th scope="col">Middleware</th><th scope="col">Why here</th></tr></thead><tbody><tr><td>1</td><td>Tracing + request ID</td><td>Everything after it is traceable, including rejections</td></tr><tr><td>2</td><td>Telemetry (logs, metrics)</td><td>Measure every outcome, including 401 and 429</td></tr><tr><td>3</td><td>Authentication</td><td>Know who is calling</td></tr><tr><td>4</td><td>Rate limiting (per user)</td><td>Needs the user ID from step 3 (Ch 26)</td></tr><tr><td>5</td><td>Route handler</td><td>Business logic last</td></tr></tbody></table></div>

Put rate limiting before authentication, and you can only limit by address; put telemetry last, and rejected requests become invisible.

### Quick check

{{ask 28/5}}
