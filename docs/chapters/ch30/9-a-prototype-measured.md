---
title: "A prototype, measured"
description: "Chapter 30, lesson 9 of System Design: From Zero to Advanced."
chapter: 30
lesson: 9
---

# A prototype, measured

{{where}}

### Why build a prototype? { #s54 data-t=2466 }

Step ten: a prototype. Our estimates contain assumptions, like 200,000 connections per gateway. The riskiest assumptions must be measured, not trusted. How many requests per second can one chat service process handle? How does latency change as concurrency rises? Where’s the bottleneck: CPU, database, or network? Then we recompute capacity with real numbers. We’ll load test the chat service we built in [Chapter 28](../ch28/index.md), for real.

<div class="slide"><p class="intro">Estimates contain assumptions. Measure the ones that matter most:</p><ol><li>How many requests per second can one chat service process handle?</li><li>How does latency change as concurrency rises?</li><li>Where is the bottleneck: CPU, database, network?</li><li>Then: recompute capacity with REAL numbers</li></ol></div>

### The load test script { #s55 data-t=2500 }

Here’s the load test script, using only the tools from this book. It starts the [Chapter 28](../ch28/index.md) chat service in a separate process, with a hundred chats of 50 members each. Each simulated user loops: post a message with a unique idempotency key, read the last 20 messages, and record the time for the pair.

```{ .python }
srv = subprocess.Popen([... 'uvicorn.run(build(members=...), port=8099)'])   # Ch 28 app
async def user(client, n, lat, errors):
    for k in range(n):
        t = time.perf_counter()
        r = await client.post(f"/chats/{chat}/messages", json={"text": f"hello {k}"},
                              headers={"x-user": u, "idempotency-key": unique_key})
        await client.get(f"/chats/{chat}/messages", params={"after": 0, "limit": 20}, ...)
        lat.append((time.perf_counter() - t) * 1000)
for c in (1, 10, 50): asyncio.run(run(c))    # report req/s, p50, p99, errors
```

We run it with one, ten, and 50 concurrent users, reporting requests per second, p50, p99, and errors. 30 lines that turn assumptions into measurements.

### Load testing the Chapter 28 service: real output { #s56 data-t=2536 }

Here’s the real load test. We started the [Chapter 28](../ch28/index.md) chat service as a single uvicorn process, and ran asynchronous clients, each repeatedly sending a message, then reading the last 20. An honest caveat: this ran on a small two-core machine that was also busy with other work, so the absolute numbers are modest. The shape of the results is what matters.

```{ .text }
# uvicorn (1 process) + httpx async clients on the same 2-core machine,
# which was also busy with other work — numbers are illustrative of SHAPE
# each 'user' loops: POST a message, then GET the last 20 messages

concurrency   1:  399 req/s   send+read p50    3.0 ms   p99    8.3 ms   errors 0
concurrency  10:  757 req/s   send+read p50   23.4 ms   p99   64.1 ms   errors 0
concurrency  50:  582 req/s   send+read p50  144.6 ms   p99  536.6 ms   errors 0
```

With one client: about 400 requests per second, and a send-plus-read takes 3 milliseconds at the median, eight at p99. With ten clients: throughput nearly doubles, to about 750, but the median rises to 23 milliseconds. With 50 clients: throughput falls to about 580, and p99 reaches over half a second. No errors, but the process is clearly saturated.

### Reading the results with Little’s law { #s57 data-t=2595 }

We can read these results with Little’s law, a simple rule from queueing theory: the number of requests in the system equals throughput times latency. At 50 clients, 582 requests per second is 291 send and read pairs per second. Little’s law predicts that each pair takes, **on average**, 50 divided by 291, about 172 milliseconds.

<div class="slide sums"><p class="soft">Little’s law: concurrency = throughput × AVERAGE latency</p><p>First test, 50 clients: 582 req/s ÷ 2 = 291 pairs/s → average ≈ 172 ms</p><p>Re-run, 50 clients: predicted 171 ms, measured average 166 ms ✓</p><p>Measured median: only 127 ms — don’t compare the law with the median</p><p class="key">Beyond saturation, more concurrency only adds queueing</p><p class="key">→ cap concurrency per process; scale out; target ~60% of saturation</p></div>

In that first test we measured a median of 145 milliseconds, but not the average. The two are different: the median is the middle request, while a few very slow requests pull the average up. Little’s law speaks only about the average, so the median cannot confirm it.

So we ran the test again in December 2026, on another two-core machine, and this time wrote down everything:

| Clients | Requests per second | Average | Median | p95 | p99 | Little’s law predicts |
|---|---|---|---|---|---|---|
| 1 | 642 | 3.1 ms | 3.0 ms | 3.9 ms | 5.3 ms | 3.1 ms |
| 10 | 948 | 20.0 ms | 12.5 ms | 56.8 ms | 93.6 ms | 21.1 ms |
| 50 | 585 | 166 ms | 127 ms | 434 ms | 725 ms | 171 ms |

Now compare the right columns. With 50 clients, the average is 166 and the law predicts 171: a close match. The median is only 127. The code and results are in the book’s [experiments folder](https://github.com/guysnove/system-design-book/tree/main/experiments), so you can run it yourself.

The lesson: beyond saturation, adding concurrency adds only queueing, not throughput. So we cap concurrency per process, scale out with more processes and machines, and plan to run at about 60% of the saturation point, leaving headroom, exactly the autoscaling target from [Chapter 16](../ch16/index.md).

### What to measure next { #s58 data-t=2655 }

What should we measure next? Profile the service at saturation, to see where CPU time goes: JSON encoding, validation, or framework overhead, with the continuous profiling of [Chapter 18](../ch18/index.md). Then run several worker processes per node, and several nodes behind a load balancer, checking that throughput scales linearly.

<div class="slide"><ol><li>Profile at saturation: where does CPU go? (JSON, validation, framework overhead) (Ch 18)</li><li>Multiple worker processes per node; then multiple nodes behind a load balancer</li><li>Real Postgres adapter: insert + outbox latency, connection pool size</li><li>Gateway test: 200k idle WebSockets with heartbeats on one node (Ch 20)</li></ol></div>

Swap in the real Postgres adapter, measuring the insert plus outbox latency, and tuning the connection pool. And test the riskiest assumption of all: 200,000 idle WebSockets with heartbeats on one gateway node. Measure the risky things first.

### Honest limits of our prototype numbers { #s59 data-t=2699 }

Honesty matters, so here are the limits of our prototype numbers. It’s a single process with an in-memory store: no real database, and no network hops between services. And the load generator ran on the same machine, competing for the same CPU, which makes the numbers pessimistic in some ways and optimistic in others.

<div class="slide"><p class="intro">What the measurements do NOT tell us:</p><ol><li>Single process, in-memory store: no real database or network hops</li><li>Load generator on the same machine: it competes for CPU</li><li>Short runs: no garbage-collection or memory-growth effects</li><li>HTTP only: the WebSocket gateway is untested</li></ol></div>

The runs were short, so slow effects like memory growth never showed. And we only tested HTTP; the WebSocket gateway, the riskiest piece, is untested. The numbers are useful, because they show the method and the shape of the curve: latency rising sharply once the service saturates. But they are not a production capacity figure.

### From measurement to capacity plan { #s60 data-t=2749 }

How does a measurement become a capacity plan? The next step is a production-like test: dedicated four-core nodes, a real Postgres, realistic data. Our laptop-style test only shows the method. Suppose that test shows about 2,000 sends per second per instance while meeting the latency objective.

<div class="slide sums"><p class="soft">Production-like test (dedicated 4-vCPU nodes, real Postgres) — the step to run next</p><p>Suppose it shows ~2,000 sends/s per instance at the latency SLO</p><p>Peak 35,000 sends/s ÷ (2,000 × 0.6 headroom) ≈ 30 instances</p><p class="key">+ zone loss (×1.5) → ~45 instances; autoscale min 15 per zone</p><p class="soft">Re-test after every big change; capacity is a measurement, not a guess</p></div>

At 60% of that, 1,200 per instance, a peak of 35,000 sends per second needs about 30 instances. To survive losing a zone, multiply by one and a half: about 45 instances, with an autoscaling minimum of 15 per zone. And re-test after every major change.

Capacity is a measurement, not a guess, and the same method applies to gateways, databases, and consumers.

### Quick check

{{ask 30/9}}
