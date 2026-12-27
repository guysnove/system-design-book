---
title: "Resilience and observability"
description: "Chapter 12, lesson 4 of System Design: From Zero to Advanced."
chapter: 12
lesson: 4
---

# Resilience and observability

{{where}}

## Resilience

### Cascading failure { #s30 data-t=1560 }

Now the most dangerous failure mode in microservices: the cascading failure. The external card provider becomes slow, taking 30 seconds per request, without failing outright. Payments has, say, 50 workers, and each is now stuck waiting 30 seconds. Within moments, all 50 are busy, and new payment requests queue up.

<figure markdown="span">![A slow card provider needs 30 seconds to answer. Payments waits for it, so all workers of orders wait for payments. One slow service at the end stops the whole chain behind the gateway.](../../assets/fig/12-30.webp){ width=1280 height=155 loading=lazy }</figure>

Orders calls payments and waits too, so its workers fill up, and soon orders cannot even show order history, which has nothing to do with payments. The gateway’s connections fill up next, and the whole shop goes down, because one external dependency became slow. Slowness is more contagious than failure. A dependency that fails quickly is easy to handle.

One that hangs drags everything with it. The next patterns exist to stop this cascade.

### Timeouts and bulkheads { #s31 data-t=1618 }

Two simple defenses come first. Timeouts, which we have stressed since [Chapter 3](../ch03/index.md): payments gives up on the provider after three seconds, and orders gives up on payments after four. Now a slow dependency frees workers quickly. A few requests fail, but the problem stays small. Bulkheads limit how much of a service’s capacity any one dependency can consume.

<div class="slide sides"><div><b>Timeouts</b><small>Never wait forever</small><ul><li>Payments → provider: give up after 3s</li><li>Orders → payments: give up after 4s</li><li>Workers are freed quickly; errors stay small</li></ul></div><div><b>Bulkheads</b><small>Separate pools so one problem can’t sink the ship</small><ul><li>Payments calls get at most 20 workers</li><li>Order history uses its own pool</li><li>Like watertight compartments in a ship’s hull</li></ul></div></div>

Calls to payments may use at most 20 workers. Order history has its own separate pool. So even if payments hangs, order history keeps working. The name comes from ships, whose hulls are divided into watertight compartments, so one leak cannot sink the whole ship.

### Retry amplification across layers { #s32 data-t=1664 }

Here is a subtle and dangerous effect. The gateway calls orders, which calls payments, which calls the provider. Each layer is configured, sensibly in isolation, to retry up to three times. When the provider fails, payments tries three times. Orders, seeing payments fail, retries payments three times, and each of those tries the provider three times. The gateway does the same.

<div class="slide sums"><p class="soft">Gateway → Orders → Payments → Provider; each layer retries up to 3 times</p><p>One user request can become 3 × 3 × 3 = 27 calls to the provider</p><p class="key">When the provider is struggling, retries multiply the load ×27</p><p>Fix: retry at ONE layer only (usually closest to the failure)</p><p class="soft">Plus: retry budgets, backoff with jitter, and circuit breakers</p></div>

One user request becomes three times three times three: 27 calls to a provider that is already struggling. This is retry amplification, and it has caused many large outages. The fix: retry at only one layer, usually the one closest to the failure, and have the others fail fast. Add retry budgets, backoff with jitter, and circuit breakers. Retries must be designed for the whole call path, not service by service.

### The circuit breaker { #s33 data-t=1725 }

The most famous resilience pattern is the circuit breaker, popularized by Michael Nygard’s book Release It. It wraps calls to a dependency and, like an electrical circuit breaker, it has states. Normally it is closed, and calls flow through, while it counts failures. If failures pass a threshold, say three in a row or 50% in ten seconds, it trips open.

<figure markdown="span">![The three states of a circuit breaker. Closed: calls go through normally. After too many failures it becomes open: calls fail at once, and a fallback is used. After a cool-down it becomes half-open: one trial call is allowed. If the trial works, it closes again. If it fails, it opens again.](../../assets/fig/12-33.webp){ width=1060 height=714 loading=lazy }</figure>

Now it stops calling the dependency entirely, and immediately returns an error or a fallback. This protects both sides: our workers are not tied up waiting, and the struggling dependency gets breathing room to recover, instead of being flooded with requests. After a cool-down period, it moves to half-open, and lets a single trial call through.

If it succeeds, the circuit closes, and normal traffic resumes. If it fails, the circuit opens again for another cool-down. The system automatically stops calling a broken dependency, and automatically resumes when it recovers.

### A circuit breaker in Python { #s34 data-t=1794 }

Here is a small circuit breaker in Python. It remembers how many failures to tolerate, how long to stay open, its current failure count, its state, and when it opened. When called while open, it checks the cool-down. If the cool-down has not passed, it returns a fallback immediately, without calling the dependency at all.

```{ .python }
import time
healthy = False
def recommendations():                                            # a service that is down at first
    if not healthy: raise ConnectionError("service down")
    return ["desk lamp"]

class CircuitBreaker:
    def __init__(self, max_failures=3, reset_after=2.0):
        self.max_failures, self.reset_after = max_failures, reset_after
        self.failures, self.state, self.opened_at = 0, "CLOSED", 0.0
    def call(self, fn):
        if self.state == "OPEN":
            if time.time() - self.opened_at < self.reset_after:
                return "fallback (circuit open, not calling)"     # fail fast
            self.state = "HALF_OPEN"                              # allow one trial call
        try:
            result = fn()
            self.failures, self.state = 0, "CLOSED"               # success closes the circuit
            return result
        except Exception:
            self.failures += 1
            if self.state == "HALF_OPEN" or self.failures >= self.max_failures:
                self.state, self.opened_at = "OPEN", time.time()
            return "fallback (call failed)"
cb = CircuitBreaker()
for i in range(5): print(i + 1, cb.state.ljust(9), cb.call(recommendations))
time.sleep(2.1); healthy = True
print(6, "(2 s later)", cb.call(recommendations), "->", cb.state)
```

```{ .text .output title="Output" }
1 CLOSED    fallback (call failed)
2 CLOSED    fallback (call failed)
3 CLOSED    fallback (call failed)
4 OPEN      fallback (circuit open, not calling)
5 OPEN      fallback (circuit open, not calling)
6 (2 s later) ['desk lamp'] -> CLOSED
```

Otherwise, it moves to half-open, and lets this one call through as a trial. If the call succeeds, the failure count resets, and the circuit closes. If it fails, the count increases, and the circuit opens if the trial failed or the threshold is reached. We test it with a recommendations service that is down.

The real output: calls one to three fail and return a fallback, and after the third, the circuit opens. Calls four and five do not even try: they return the fallback instantly. Then the service recovers, and two seconds later the trial call succeeds, returns the personalized list, and the circuit closes.

Production libraries add sliding windows, metrics, and per-dependency settings, and service meshes can apply breakers without changing code.

### Graceful fallbacks { #s35 data-t=1874 }

When a circuit is open, what should the user see? Each dependency deserves a planned fallback. If recommendations fail, show a cached list of best-sellers. If reviews fail, hide the reviews section. The product page still loads. If inventory fails, show the last known stock with a gentle note.

<div class="slide"><table><thead><tr><th scope="col">Dependency fails</th><th scope="col">Fallback</th><th scope="col">User sees</th></tr></thead><tbody><tr><td>Recommendations</td><td>Show best-sellers (cached list)</td><td>Generic suggestions</td></tr><tr><td>Reviews</td><td>Hide the reviews section</td><td>Product page without reviews</td></tr><tr><td>Inventory (display)</td><td>Show last known stock, ‘availability may vary’</td><td>Slightly stale info</td></tr><tr><td>Payments</td><td>No fallback: fail clearly, offer retry</td><td>‘Payment unavailable, try again’</td></tr></tbody></table></div>

But some things have no safe fallback: if payments fail, we must not pretend the order was paid. Fail clearly, and offer to try again. Deciding these fallbacks is product design as much as engineering. A system that degrades gracefully, losing features rather than falling over, is one of the main benefits microservices can provide, if designed this way. [Chapter 13](../ch13/index.md) calls this graceful degradation.

## Observability

### Distributed tracing: following one request { #s36 data-t=1927 }

In a monolith, a slow request can be investigated in one program’s logs. In microservices, one checkout touches the gateway, orders, inventory, and payments, each with separate logs. Which one was slow? Distributed tracing answers this. When a request enters the system, it gets a unique trace ID, which every service passes along in a header with each call it makes.

<figure markdown="span">![One request as a trace with the ID 7f3a. The gateway calls orders, 1,240 ms in total. Orders calls inventory, 40 ms, and then payments, 1,150 ms, which waits for the card provider. All parts share the same ID, so they form one timeline that shows where the time went.](../../assets/fig/12-36.webp){ width=1280 height=427 loading=lazy }</figure>

Each service records spans: named pieces of work with start and end times, tagged with the trace ID. A tracing system collects the spans and assembles them into one timeline. Here, the checkout took 1,240 milliseconds, and the timeline shows immediately that 1,120 of them were spent waiting for the external payment provider.

OpenTelemetry is the standard way to produce traces, and [Chapter 18](../ch18/index.md) shows the full picture. In microservices, tracing is not optional. It is how you see the system at all.

### Logs that can be joined together { #s37 data-t=1996 }

Logs must change too. Every service writes structured logs, usually JSON lines, rather than free-form text, and every line includes the trace ID. All logs flow to one central system.

```{ .json title="Gateway log" }
{"ts":"18:04:05.201","level":"info","trace_id":"7f3a","user":981,"route":"POST /v1/orders","status":201,"ms":1240}
```

```{ .json title="Orders log" }
{"ts":"18:04:05.215","level":"info","trace_id":"7f3a","order_id":7731,"event":"saga_started"}
```

```{ .json title="Payments log" }
{"ts":"18:04:06.330","level":"warn","trace_id":"7f3a","provider":"cardco","ms":1120,"msg":"slow provider response"}
```

Now an engineer searches for trace seven f three a, and sees the gateway’s request, the order saga starting, and the payment service’s warning about a slow provider, in order, across three services. Without shared IDs and central collection, debugging 40 services means logging into 40 places, and guessing which lines belong together.

### Three golden numbers for every service { #s38 data-t=2038 }

Every service should publish the same three basic metrics, a practice often summarized with the letters RED. Rate: how many [requests per second](../../glossary.md#rps){.term} it receives. A sudden drop often means something upstream broke. Errors: what fraction of requests fail. And duration: how long requests take, as [percentiles](../../glossary.md#percentile){.term}, from [Chapter 4](../ch04/index.md).

<div class="slide"><table><thead><tr><th scope="col">Metric</th><th scope="col">Question</th><th scope="col">Example alert</th></tr></thead><tbody><tr><td>Rate</td><td>How many requests per second?</td><td>Traffic dropped 80% suddenly (something upstream broke)</td></tr><tr><td>Errors</td><td>What fraction fail?</td><td>5xx &gt; 1% for 5 minutes</td></tr><tr><td>Duration</td><td>How long do they take (p50, p95, p99)?</td><td>p99 &gt; 800 ms for 10 minutes</td></tr></tbody></table></div>

With every service reporting the same three numbers in the same way, a single dashboard shows the health of 40 services at a glance, and it becomes obvious which one is sick. [Chapter 18](../ch18/index.md) builds this into a full observability practice.

### Quick check

{{ask 12/4}}
