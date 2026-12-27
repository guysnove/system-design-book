---
title: "A rate limiter"
description: "Chapter 26, lesson 2 of System Design: From Zero to Advanced."
chapter: 26
lesson: 2
---

# A rate limiter

{{where}}

### Rate limiter: requirements { #s20 data-t=880 }

Design two: a rate limiter, which we first met in [Chapter 13](../ch13/index.md) as a way to protect systems and share capacity fairly. Requirements. Limits are defined per key: per user, perhaps a hundred requests per minute; per address, a thousand; and for login, five attempts in 15 minutes, as in [Chapter 19](../ch19/index.md).

<div class="slide"><table><thead><tr><th scope="col">Requirement</th><th scope="col">Example</th></tr></thead><tbody><tr><td>Limits per key</td><td>Per user: 100 requests/min · per IP: 1,000/min · login: 5/15 min</td></tr><tr><td>Allow short bursts</td><td>A page load fires 20 requests at once — that’s fine</td></tr><tr><td>Fast</td><td>&lt; 1-2 ms added per request</td></tr><tr><td>Shared across servers</td><td>50 API servers must enforce ONE limit per user</td></tr><tr><td>Clear responses</td><td>429 Too Many Requests + Retry-After + limit headers</td></tr><tr><td>If the limiter fails</td><td>Fail open (usually) — don’t take the API down</td></tr></tbody></table></div>

Short bursts must be allowed: loading one page may fire 20 requests at once, and that’s normal. Checking must add only a millisecond or two. The limit must be shared across all 50 API servers: a user can’t get 50 times their limit by spreading requests. Rejected requests get a clear 429 response, with a `Retry-After` header.

And if the limiter itself fails, it should usually fail open, allowing requests, rather than taking the whole API down, except for security-critical limits like login.

### Where rate limits can be enforced { #s21 data-t=937 }

Rate limits can live at several layers. At the edge, a CDN or web application firewall blocks floods, like 10,000 requests per second from one address range, the denial of service defense of [Chapter 19](../ch19/index.md). At the API gateway, per user or per API key limits enforce fairness and paid plans.

<div class="slide"><table><thead><tr><th scope="col">Layer</th><th scope="col">Example</th><th scope="col">Good for</th></tr></thead><tbody><tr><td>Edge / CDN / WAF</td><td>Block 10,000 req/s from one IP range</td><td>Floods, DDoS (Ch 19)</td></tr><tr><td>API gateway</td><td>Per user / API key / plan</td><td>Fairness, quotas</td></tr><tr><td>Inside a service</td><td>Max 5 password resets per account per hour</td><td>Business rules</td></tr><tr><td>Client side</td><td>SDK backs off on 429</td><td>Being a good citizen</td></tr></tbody></table></div>

Inside a service, business rules apply, like at most five password resets per account per hour. And on the client side, a well-written SDK backs off when it receives 429. Real systems use several layers together, each catching what the others can’t.

### Rate limiting algorithms { #s22 data-t=984 }

There are several algorithms. A fixed window counts requests per calendar minute and resets at the start of each minute: simple, but with a flaw at the edges, as we’ll see. A sliding window log stores every request’s timestamp and counts the last 60 seconds: exact, but uses memory for every request.

<div class="slide"><table><thead><tr><th scope="col">Algorithm</th><th scope="col">How it works</th><th scope="col">Pros / cons</th></tr></thead><tbody><tr><td>Fixed window</td><td>Count per calendar minute; reset at :00</td><td>Simple · bursts at window edges</td></tr><tr><td>Sliding window log</td><td>Store each request’s timestamp; count last 60 s</td><td>Exact · memory per request</td></tr><tr><td>Sliding window counter</td><td>Weighted mix of current + previous window</td><td>Close to exact · tiny memory</td></tr><tr><td>Token bucket</td><td>Bucket refills at a rate; each request takes a token</td><td>Allows bursts up to capacity · common</td></tr><tr><td>Leaky bucket</td><td>Requests drain at a constant rate from a queue</td><td>Smooth output · adds waiting</td></tr></tbody></table></div>

A sliding window counter estimates the last 60 seconds by mixing the current and previous window’s counts, nearly exact with tiny memory. The token bucket refills tokens at a steady rate, and each request spends one: it allows bursts up to the bucket’s size, then a steady rate, and is very common.

And the leaky bucket drains requests from a queue at a constant rate, smoothing output, but adding waiting.

### Sliding window counter, by hand { #s23 data-t=1039 }

Let’s compute a sliding window counter by hand. The limit is 100 per minute. It’s now 15 seconds into the minute, 25% through. The previous minute had 80 requests; the current minute has 30 so far.

<div class="slide sums"><p class="soft">Limit: 100/min · now = 12:01:15 (25% into the current minute)</p><p class="soft">Previous minute (12:00) count = 80 · current minute (12:01) count = 30</p><p>Estimate last 60 s = 80 × (1 − 0.25) + 30 = 60 + 30 = 90</p><p class="key">90 &lt; 100 → allow (and increment current to 31)</p><p class="soft">Two small counters per key — no list of timestamps</p></div>

We estimate the last 60 seconds as the previous minute’s count, weighted by the part of it still inside our window, 75% of 80, 60, plus the current count, 30: 90. Below 100, so we allow it.

It assumes requests were spread evenly in the previous minute, so it’s an approximation, but it needs just two small counters per key, no list of timestamps, and it avoids the edge burst of fixed windows.

### Token bucket vs fixed window (runnable) { #s24 data-t=1091 }

Here’s a token bucket in a few lines of runnable Python. Each time a request arrives, add tokens for the time elapsed, at the refill rate, up to the capacity. If at least one token remains, spend it and allow the request; otherwise reject. Our bucket holds five tokens, refilling one per second. The real output: five quick requests pass, the burst.

```{ .python }
class TokenBucket:
    def allow(self, now):
        self.tokens = min(self.cap, self.tokens + (now - self.t) * self.rate); self.t = now
        if self.tokens >= 1: self.tokens -= 1; return True
        return False
b = TokenBucket(capacity=5, refill_per_s=1)       # bursts of 5, then 1/second

# Output:
# t=0 OK  t=0.1 OK  t=0.2 OK  t=0.3 OK  t=0.4 OK  t=0.5 429  t=0.6 429
# t=1.6 OK  t=1.7 429  t=3.0 OK  t=3.1 OK  t=3.2 429
# fixed window, 20 requests within 1 second around 60s: 20 allowed (limit was 10/min!)
```

The sixth and seventh, half a second in, are rejected with 429. A second later, one token has refilled, so one request passes, and the next is rejected. After a longer pause, two tokens are available. Bursts, then a steady rate.

And the fixed window flaw: with a limit of ten per minute, ten requests just before the minute ends, and ten just after, are all allowed: 20 requests within one second. That’s why sliding windows and token buckets exist.

### Rate limiter: where it lives { #s25 data-t=1155 }

Where does the limiter live? Usually in the API gateway, as middleware, so every request is checked before reaching any service, and services don’t each reinvent it. Counters live in a shared Redis cluster, keyed by the limited identity, with expiry times, so all gateways enforce one shared limit.

<figure markdown="span">![The rate limiter. Clients call the API gateway, which has the limiter inside. The rules, for example 100 requests per minute for a user and 5 logins in 15 minutes, are sent to the gateway. For each request, the gateway checks and updates a counter in Redis in one step. Allowed requests go on to the API servers.](../../assets/fig/26-25.webp){ width=1280 height=710 loading=lazy }</figure>

The check and the update must happen atomically, in one step, or two gateways could both read 99 and both allow, the race condition of [Chapter 14](../ch14/index.md). Redis scripts, or atomic increment commands, solve this. Limit rules live in configuration, pushed to gateways, so they change without deployment.

### Atomic check-and-update in Redis { #s26 data-t=1204 }

How is the check made atomic across 50 gateways? One common way: a small Lua script, which Redis runs as a single uninterrupted step. Here, for brevity, a fixed window. It increments the counter for this user and minute, sets an expiry when the key is new, and returns zero if the count exceeds the limit.

```{ .lua }
-- Lua script run atomically by Redis: fixed window for brevity
local current = redis.call('INCR', KEYS[1])          -- e.g. rl:user42:202611031201
if current == 1 then redis.call('EXPIRE', KEYS[1], 60) end
if current > tonumber(ARGV[1]) then return 0 end      -- over limit → reject
return 1                                               -- allow

# Gateway: allowed = redis.evalsha(script, keys=[key], args=[100])
# Redis runs the whole script without interleaving → no race between gateways
```

Because Redis executes the whole script without interleaving other commands, two gateways can never both see 99 and both allow request 100. It’s compare-and-set from [Chapter 14](../ch14/index.md), inside the data store. Token buckets and sliding windows are implemented the same way, just with a few more lines.

### Rate limiter: deep dive: exact global vs fast local { #s27 data-t=1253 }

A deep dive: how exact must the limit be? Checking a central counter on every request gives an exact shared limit, at the cost of a network round trip, under a millisecond, and Redis becomes critical infrastructure, so it must be sharded, replicated, and allowed to fail open.

<div class="slide sides"><div><b>Central counter (Redis) per request</b><ul><li>Exact shared limit</li><li>+1 network round trip (~0.5-1 ms)</li><li>Redis becomes critical: shard it; fail open</li></ul></div><div><b>Local buckets + periodic sync</b><ul><li>Each gateway keeps its own bucket in memory</li><li>Syncs usage every ~100 ms</li><li>Slightly over limit at times — usually acceptable</li></ul></div></div>

Alternatively, each gateway keeps local buckets in memory, and syncs usage with the others every hundred milliseconds or so. It’s faster and more resilient, but a client may briefly exceed the limit. For fairness limits, that’s usually fine; for security limits, like login attempts, use the exact approach. Approximate where you can, exact where you must.

### Beyond fixed limits: adaptive concurrency limits { #s28 data-t=1302 }

Fixed numbers, like a hundred per minute, protect against greedy clients, but not against the service itself getting slower. Adaptive concurrency limits watch the service’s latency, and adjust how many requests may be in flight at once.

<figure markdown="span">![An adaptive limiter stands before a service and watches how long the answers take. When the service becomes slower, the limiter allows fewer requests at the same time, here 80 instead of 120. When it becomes faster, it allows more.](../../assets/fig/26-28.webp){ width=1280 height=356 loading=lazy }</figure>

When latency rises, a sign of overload, the limit drops, from 120 to 80, shedding load before the service collapses; when latency recovers, the limit grows again. It’s the load shedding of [Chapter 13](../ch13/index.md), driven automatically by measurements, similar to how TCP adapts its sending rate to network congestion.

### Rate limiter: telling clients what happened { #s29 data-t=1346 }

Tell clients clearly what happened. Return 429, “too many requests”, with `Retry-After: 12`, which means 12 seconds, and headers describing the limit, how many requests remain, and when it resets. Many APIs use headers like these, and a standard for them is being developed. The body explains it in plain language.

```{ .text }
HTTP/1.1 429 Too Many Requests
Retry-After: 12
RateLimit-Limit: 100
RateLimit-Remaining: 0
RateLimit-Reset: 12
{ "error": "rate_limited", "message": "Limit 100 requests/min. Try again in 12 s." }

# Well-behaved clients wait Retry-After (+ jitter, Ch 13), never hammer
```

Well-behaved clients wait for the `Retry-After` time, plus a little random jitter, from [Chapter 13](../ch13/index.md), rather than retrying immediately and making things worse. Good rate limiting is half server design, and half a clear contract with clients.

### Rate limits as a product: plans and quotas { #s30 data-t=1390 }

For public APIs, rate limits are part of the product. A free plan might allow bursts of ten, one request per second, and 10,000 calls a month, then 429 until the next month. A pro plan allows much more, and bills for extra usage instead of blocking.

<div class="slide wide"><table><thead><tr><th scope="col">Plan</th><th scope="col">Burst / rate</th><th scope="col">Monthly quota</th><th scope="col">Over quota</th></tr></thead><tbody><tr><td>Free</td><td>10 burst, 1/s</td><td>10,000 calls</td><td>429 until next month</td></tr><tr><td>Pro</td><td>100 burst, 20/s</td><td>1M calls</td><td>Billed per extra 1,000</td></tr><tr><td>Enterprise</td><td>Custom</td><td>Custom</td><td>Contract + alerts at 80%</td></tr></tbody></table></div>

Enterprise customers get custom limits, and alerts at 80% of their quota, so nobody is surprised. Notice two different mechanisms: short-term rate limits protect the system, while long-term quotas implement the business model. Usage counting for quotas often runs through the data pipelines of [Chapter 23](../ch23/index.md).

### Operating a rate limiter { #s31 data-t=1437 }

Operating a rate limiter. Watch 429s per key and per rule: a big customer suddenly being blocked means a support ticket, or a misconfigured rule, is coming. Watch the limiter’s own latency, and Redis’s health, because the limiter is now on the critical path of every request. Count fail-open events: how often were we unprotected? And introduce new rules in shadow mode first, logging “would have blocked”, without blocking, just like shadow deployments of models in [Chapter 24](../ch24/index.md). A rate limit that’s too strict is an outage you caused yourself.

<div class="slide"><table><thead><tr><th scope="col">Watch</th><th scope="col">Why</th></tr></thead><tbody><tr><td>429s per key and per rule</td><td>A big customer suddenly blocked = support ticket incoming</td></tr><tr><td>Limiter latency and Redis health</td><td>The limiter is now on every request’s critical path</td></tr><tr><td>Fail-open events</td><td>How often were we unprotected?</td></tr><tr><td>Shadow mode for new rules</td><td>Log ‘would have blocked’ before enforcing</td></tr></tbody></table></div>

### Quick check

{{ask 26/2}}
