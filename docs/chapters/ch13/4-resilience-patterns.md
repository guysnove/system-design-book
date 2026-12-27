---
title: "Resilience patterns"
description: "Chapter 13, lesson 4 of System Design: From Zero to Advanced."
chapter: 13
lesson: 4
---

# Resilience patterns

{{where}}

### The resilience toolkit { #s29 data-t=1603 }

Let’s assemble the resilience toolkit, several pieces of which we have already met. Timeouts stop us waiting forever. Retries with exponential backoff and jitter recover from brief failures, without creating retry storms. [Idempotency](../../glossary.md#idempotency){.term} makes those retries safe. Circuit breakers stop us hammering a broken dependency. Bulkheads stop one problem from consuming all our capacity.

<div class="slide"><table><thead><tr><th scope="col">Pattern</th><th scope="col">Protects against</th><th scope="col">Covered in</th></tr></thead><tbody><tr><td>Timeouts</td><td>Waiting forever on a slow dependency</td><td>this chapter</td></tr><tr><td>Retries + exponential backoff + jitter</td><td>Transient failures, without retry storms</td><td>this chapter</td></tr><tr><td>Idempotency</td><td>Duplicates from retries</td><td>Ch 5, 9</td></tr><tr><td>Circuit breakers</td><td>Hammering a broken dependency</td><td>Ch 12 + here</td></tr><tr><td>Bulkheads</td><td>One problem consuming all capacity</td><td>Ch 12</td></tr><tr><td>Graceful degradation</td><td>Total failure when a part fails</td><td>this chapter</td></tr><tr><td>Load shedding</td><td>Overload collapse</td><td>this chapter</td></tr></tbody></table></div>

Graceful degradation keeps the core working when a part fails. And load shedding protects a system from collapsing under more traffic than it can handle. Let’s look more closely at the ones we have not fully covered yet.

### Choosing timeouts { #s30 data-t=1646 }

How long should a timeout be? Start from data. If a dependency’s p99 latency is 300 milliseconds, a per-attempt timeout a little above that, say 500 milliseconds, cuts off the truly stuck requests, while rarely interrupting healthy ones. Then consider the user’s overall deadline: perhaps two seconds for the whole operation.

<div class="slide sums"><p class="soft">Dependency’s normal p99 latency: 300 ms</p><p>Per-attempt timeout ≈ a little above p99 → e.g. 500 ms</p><p class="soft">User-facing deadline for the whole operation: 2 s</p><p class="key">Budget: attempt 1 (500 ms) + backoff + attempt 2 (500 ms) ≈ 1.3 s &lt; 2 s ✓</p></div>

Within that deadline, we can afford one attempt, a short backoff, and one retry: about 1.3 seconds. It fits. One more important practice: pass the remaining deadline along to downstream services, so that inner calls give up when the user has already given up.

Otherwise, servers keep doing work for requests nobody is waiting for anymore, wasting capacity during exactly the moments it is scarce.

### How one slow service takes down everything { #s31 data-t=1704 }

Why do timeouts matter so much? Because of cascading failure. Imagine the bank becomes slow, taking 30 seconds per call. The payments service has, say, 200 worker threads. Each payment ties up a thread for 30 seconds, so very soon all 200 are waiting.

<figure markdown="span">![A slow bank needs 30 seconds per call. All threads of payments wait for it, then all threads of orders wait for payments, then all threads of the API gateway wait for orders. One slow service makes everything stop.](../../assets/fig/13-31.webp){ width=1280 height=155 loading=lazy }</figure>

Now payments cannot answer anyone, so orders’ threads fill up waiting for payments, and then the gateway’s threads fill up waiting for orders. Even pages that have nothing to do with payments stop working, because the gateway has no free threads. One slow dependency froze the entire system. Timeouts, bulkheads, and circuit breakers exist to stop exactly this chain reaction.

### Exponential backoff with jitter { #s32 data-t=1753 }

Here is exponential backoff with jitter in a few lines of Python. The upper limit of each wait doubles with every attempt, starting at half a second, and is capped at eight seconds. The actual wait is a random value between zero and that limit, an approach often called full jitter.

```{ .python }
import random
random.seed(11)
def backoff_delays(attempts, base=0.5, cap=8.0):
    """Exponential backoff with 'full jitter': wait a random time up to base * 2^n (capped)."""
    return [round(random.uniform(0, min(cap, base * 2 ** n)), 2) for n in range(attempts)]
print("no jitter:  ", [min(8.0, 0.5 * 2 ** n) for n in range(6)])
for client in ("client A", "client B", "client C"):
    print(f"{client}:   ", backoff_delays(6))
```

```{ .text .output title="Output" }
no jitter:   [0.5, 1.0, 2.0, 4.0, 8.0, 8.0]
client A:    [0.23, 0.56, 1.85, 1.86, 4.06, 4.7]
client B:    [0.09, 0.51, 1.26, 3.17, 0.75, 2.43]
client C:    [0.05, 0.81, 1.39, 0.17, 7.86, 7.72]
```

Without jitter, every client waits exactly the same: half a second, one, two, four, eight, eight. If a thousand clients failed at the same moment, they all retry at the same moments, in synchronized waves. With jitter, the real output shows three clients’ waits scattered: client A waits 0.23 seconds, client B 0.09, client C 0.05, and so on.

Retries are spread across time, and the recovering service sees a smooth trickle instead of spikes. Amazon’s engineers published an analysis showing jitter dramatically reduces the total work during contention.

### Why jitter matters { #s33 data-t=1819 }

Let’s look closer at why jitter matters. Imagine 1,000 clients that all failed at the same moment. Without jitter, they all retry at exactly one second, then all at two seconds, then four. Each retry is a wave of a thousand requests hitting the server together. The server recovers, and is immediately knocked down again. This is called the thundering herd.

<div class="slide sides"><div><b>Backoff without jitter</b><small>1,000 clients fail at the same moment</small><ul><li>All retry at exactly 1 s, then 2 s, then 4 s</li><li>Each retry wave hits the server at once</li><li>Server recovers, then is knocked down again</li></ul></div><div><b>Backoff with full jitter</b><small>Each waits a random time up to the limit</small><ul><li>Retries spread evenly over 0-1 s, 0-2 s, 0-4 s</li><li>Smooth, gentle load</li><li>Server can recover</li></ul></div></div>

With full jitter, each client waits a random time between zero and the limit. The same thousand retries are spread smoothly across the whole interval, and the recovering server sees gentle, even load. One line of code, a random number, makes the difference between recovery and a repeated outage.

### Rules for safe retries { #s34 data-t=1867 }

Here is a checklist before any retry. Is the error transient, like a timeout, 503, or 429? Retrying a 400 or 404 just repeats the mistake. Is the operation idempotent, or does it carry an idempotency key? If not, a retry might do the work twice. Is there still time left within the overall deadline? Is this the one layer responsible for retrying, avoiding the amplification we calculated in [Chapter 12](../ch12/index.md)? And is the circuit breaker closed, and the retry budget not exhausted? If every answer is yes, retry with backoff and jitter. Otherwise, fail fast, and let the caller decide.

<div class="slide"><p class="intro">Before retrying, check all of these:</p><ol><li>Is the error transient? (timeout, 503, 429) — not 400/401/403/404</li><li>Is the operation idempotent, or does it carry an idempotency key?</li><li>Is there time left within the overall deadline?</li><li>Is this the ONE layer that retries? (avoid amplification, Ch 12)</li><li>Is the circuit closed and the retry budget not exhausted?</li></ol></div>

### Retry amplification { #s35 data-t=1916 }

Retries have a hidden multiplier. Suppose each layer retries three times, so four attempts in total, and there are three layers between the user and the bank: the gateway, orders, and payments. If the bank fails, payments tries four times. But orders retries payments four times, and the gateway retries orders four times.

<div class="slide sums"><p class="soft">Each layer retries 3 times (4 attempts total)</p><p class="soft">Gateway → Orders → Payments → Bank: 3 layers of retries</p><p>Attempts reaching the bank per user request: 4 × 4 × 4 = 64</p><p class="key">During an outage, the bank receives 64× its normal load</p><p class="key">Fix: retry at ONE layer only + a retry budget (e.g. ≤ 10% extra)</p></div>

So one user request can produce four times four times four, 64 attempts at the bank. Just when the bank is struggling, it receives 64 times its normal load. That is a retry storm.

The fixes: retry at one layer only, usually the one closest to the failure, and use a retry budget, which limits retries to a small fraction of normal traffic, for example 10%. When the budget is used up, fail fast instead.

### Graceful degradation: lose features, not the service { #s36 data-t=1974 }

Graceful degradation means designing the system so that when a component fails, users lose a feature, not the whole service. If recommendations fail, show popular items. If search fails, users can still browse categories. If reviews fail, show the product without them. If real-time stock fails, show a gentle note, and check stock at checkout.

<div class="slide"><table><thead><tr><th scope="col">When this fails…</th><th scope="col">…the app still does this</th></tr></thead><tbody><tr><td>Recommendations engine</td><td>Shows popular items</td></tr><tr><td>Search cluster</td><td>Shows categories and browsing</td></tr><tr><td>Reviews service</td><td>Shows the product without reviews</td></tr><tr><td>Real-time stock service</td><td>Shows ‘usually in stock’, checks at checkout</td></tr><tr><td>Payment provider A</td><td>Routes to provider B (if contracted)</td></tr></tbody></table></div>

And for critical paths, consider redundancy at the provider level: a second payment provider, if the business has a contract with one. Each row is a decision made in advance, coded, and tested. In an incident, there is no time to invent fallbacks.

### Kill switches and feature flags { #s37 data-t=2018 }

Graceful degradation works best when it is planned in advance as switches, often called kill switches or feature flags. During an incident, an engineer can turn off expensive features, such as recommendations or link previews, or serve cached versions of pages, without deploying any code.

<div class="slide"><p class="intro">Switches you can flip during an incident, without deploying:</p><ol><li>Turn off expensive features (recommendations, previews)</li><li>Serve cached or static versions of pages</li><li>Disable a broken new feature in seconds</li><li>Pre-plan them: decide in calm times, flip in emergencies</li></ol></div>

Flags also let a team disable a broken new feature within seconds, instead of waiting for a full rollback. The key is to decide in calm times which features can be switched off, so that in an emergency, nobody has to think, only flip.

### Bulkheads: contain the damage { #s38 data-t=2059 }

Bulkheads are named after the walls inside a ship’s hull: if one compartment floods, the walls stop the water from sinking the whole ship. In software, we give each kind of work its own separate pool of threads or connections. Here, sending messages has 50 threads, link previews have ten, and search has 20.

<figure markdown="span">![A messaging API with separate thread pools: 50 for sending messages, 10 for link previews and 20 for search. The link preview pool is full and fails, but sending and search continue.](../../assets/fig/13-38.webp){ width=1280 height=750 loading=lazy }</figure>

Now the service that fetches link previews becomes very slow. Its ten threads fill up, and preview requests start failing. But that is all that fails. Sending messages still has its own 50 threads, completely unaffected. Users see messages without pretty previews for a while, which is much better than no messages at all. That is a bulkhead turning a total outage into graceful degradation.

### Load shedding: serve some, rather than fail all { #s39 data-t=2111 }

What if traffic exceeds capacity, say 150%, faster than autoscaling can react? Without protection, every request slows down, queues grow, timeouts hit everyone, and [throughput](../../glossary.md#throughput){.term} collapses: the hockey stick from [Chapter 8](../ch08/index.md). Everyone gets nothing. Load shedding deliberately rejects some requests quickly, with 503 and a `Retry-After` header, to keep the load the system accepts at a healthy level.

<figure markdown="span">![Traffic is 150% of what the system can handle. Admission control keeps the load at about 90%. About two thirds are served normally, with checkout and logged-in users first. About one third, the less important requests, quickly get a 503 answer and can try again later.](../../assets/fig/13-39.webp){ width=1280 height=530 loading=lazy }</figure>

The admitted requests are served normally, fast. And shedding is prioritized: checkout and logged-in users are admitted first, while background refreshes and low-value requests are shed first. Serving two thirds of users well is far better than serving everyone badly. Large services like Google’s describe shedding as a core part of handling overload.

### Rate limiting vs load shedding { #s40 data-t=2168 }

Two related tools are often confused. [Rate limiting](../../glossary.md#rate-limit){.term} is about each client: it says “you may send 100 requests per minute”, for example. It protects the system from one noisy or abusive client, and returns 429, “too many requests”. We will build one in [Chapter 26](../ch26/index.md).

<div class="slide sides"><div><b>Rate limiting</b><small>Per client: ‘you may send 100 requests per minute’</small><ul><li>Protects against one noisy or abusive client</li><li>Returns 429 Too Many Requests</li><li>Fair sharing between users</li></ul></div><div><b>Load shedding</b><small>Per server: ‘I am overloaded, I refuse extra work’</small><ul><li>Protects the server from total overload</li><li>Returns 503 + Retry-After</li><li>Drops low-priority work first</li></ul></div></div>

Load shedding is about the server itself: when it is overloaded, it refuses extra work, starting with the least important, and returns 503. Rate limiting is fairness between clients; load shedding is self-protection. Healthy systems use both.

### Quick check

{{ask 13/4}}
