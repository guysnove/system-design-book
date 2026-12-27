---
title: "Metrics"
description: "Chapter 18, lesson 2 of System Design: From Zero to Advanced."
chapter: 18
lesson: 2
---

# Metrics

{{where}}

### Kinds of metrics { #s7 data-t=316 }

Metrics come in three main types. A counter only goes up, like the total number of messages sent since the server started. On its own, the total isn’t interesting. Its rate is: 4,200 messages per second. A gauge goes up and down, showing a current value, like the number of items waiting in a queue, or the memory in use.

<div class="slide"><table><thead><tr><th scope="col">Type</th><th scope="col">What it is</th><th scope="col">Example</th></tr></thead><tbody><tr><td>Counter</td><td>Only goes up; you look at its rate</td><td>messages_sent_total → 4,200 per second</td></tr><tr><td>Gauge</td><td>Goes up and down; a current value</td><td>queue_depth = 1,350 · memory_used = 3.1 GB</td></tr><tr><td>Histogram</td><td>Counts values in buckets → percentiles</td><td>request_duration: how many &lt; 50 ms, &lt; 100 ms…</td></tr></tbody></table></div>

A histogram counts how many measurements fall into buckets, for example how many requests took less than 50 milliseconds, less than 100, and so on. From histograms, we can compute percentiles, which, as [Chapter 4](../ch04/index.md) taught, matter much more than averages.

### How metrics are collected: pull vs push { #s8 data-t=363 }

How do metrics get from a service to the metrics system? In the pull model, used by Prometheus, each service exposes a simple web page, `/metrics`, listing its current numbers. The collector fetches it every 15 seconds or so. Because the collector knows which targets should exist, it notices immediately when one stops answering.

<div class="slide sides"><div><b>Pull (Prometheus style)</b><small>The collector asks every 15 s</small><ul><li>Each service exposes GET /metrics</li><li>Collector knows what should exist → notices if a target is down</li><li>Needs service discovery</li></ul></div><div><b>Push (agents, StatsD, OTLP)</b><small>Services send data out</small><ul><li>Works for short-lived jobs and functions</li><li>Through firewalls more easily</li><li>Silence is ambiguous: dead or just idle?</li></ul></div></div>

In the push model, services send their data out, to an agent or collector. This works better for short-lived jobs and [serverless functions](../../glossary.md#serverless){.term}, which may not live long enough to be scraped. But silence is ambiguous: is the service dead, or just idle? Both models are common, and OpenTelemetry supports both.

### Why averages lie (runnable) { #s9 data-t=412 }

Let’s see why percentiles matter, with a small runnable program. We simulate 10,000 request latencies: nine and a half thousand fast ones, around 80 milliseconds, and 500 slow ones, between 0.4 and two seconds, perhaps caused by cache misses. The average is 137 milliseconds. That looks fine. The median, p50, is 81: the typical user is happy. But p99 is 1,652 milliseconds.

```{ .python }
# 10,000 request latencies: 9,500 fast (≈80 ms), 500 slow (0.4–2 s)
lat = [random.gauss(80, 15) for _ in range(9500)] + \
      [random.uniform(400, 2000) for _ in range(500)]

# Output:
# average    137 ms     ← looks fine!
# p50         81 ms     ← the typical user
# p95        135 ms
# p99       1652 ms     ← 1 in 100 requests waits 1.6 seconds
# p99.9     1969 ms
```

One request in a hundred waits more than a second and a half. And a user who sends 50 messages a day will hit that slow tail almost every day. The average hid the problem completely. Always alert and design on high percentiles.

{{simulation}}

### How histograms estimate percentiles { #s10 data-t=468 }

How does a metrics system compute p99 without storing every request? With histogram buckets. It only counts how many requests fell into each range: 6,100 under 50 milliseconds, 3,300 under 100, and so on. With 10,000 requests, p99 is the 9,900th fastest. Adding up the buckets, we pass 9,900 in the bucket between one and two and a half seconds.

<div class="slide sums"><p class="soft">Buckets: ≤50 ms: 6,100 · ≤100: 3,300 · ≤250: 120 · ≤500: 180 · ≤1,000: 160 · ≤2,500: 140</p><p>Total 10,000 → p99 is the 9,900th fastest request</p><p>Cumulative: 6,100 → 9,400 → 9,520 → 9,700 → 9,860 → 10,000</p><p class="key">The 9,900th falls in the 1,000-2,500 ms bucket → p99 ≈ 1.4 s (interpolated)</p><p class="soft">Choose buckets around your SLO threshold (e.g. 300 ms) for precision</p></div>

So p99 is somewhere in that range, estimated by interpolation at about 1.4 seconds. Histograms are cheap, and can be combined across servers, but precision depends on the buckets, so place bucket boundaries near your objective’s threshold, such as 300 milliseconds.

### Labels (dimensions): and the cardinality trap { #s11 data-t=525 }

Metrics carry labels, also called dimensions. This counter counts HTTP requests, labeled by service, route, status code, and region. Labels let you slice the data: show errors by route, by region, or by software version. That is how you discover that errors come only from version 1.44. But beware.

<div class="slide"><p class="intro">http_requests_total{service=“chat”, route=“/messages”, status=“500”, region=“eu”}</p><ol><li>Labels let you slice: errors by route, by region, by version</li><li>Every unique label combination is a separate time series</li><li>✗ Never use user_id or message_id as a label → millions of series, huge cost</li><li>High-detail data belongs in logs and traces</li></ol></div>

Every unique combination of label values is a separate time series that must be stored. Labeling by user ID, with 10 million users, creates 10 million series, which can overwhelm the metrics system and the budget. This is called the cardinality problem. So keep metric labels to a small number of values, like route, status, region, and version. High-detail information, like which user, belongs in logs and traces.

### Instrumenting code with OpenTelemetry { #s12 data-t=585 }

What does instrumentation look like in code? Here is a sketch with OpenTelemetry in Python. We get a tracer for spans, a counter for messages sent, and a histogram for send duration. In the send function, we start a span called `chat.send`, and attach an attribute: the chat’s size. That attribute would have solved our opening mystery quickly.

```{ .python }
from opentelemetry import trace, metrics
tracer = trace.get_tracer("chat")
sent = metrics.get_meter("chat").create_counter("messages_sent_total")
latency = metrics.get_meter("chat").create_histogram("send_duration_ms")

def send(chat_id, user, text):
    with tracer.start_as_current_span("chat.send") as span:
        span.set_attribute("chat.size", members_count(chat_id))
        t0 = now_ms(); save(chat_id, user, text); fan_out(chat_id)
        latency.record(now_ms() - t0, {"route": "/messages"})
        sent.add(1, {"route": "/messages"})
        log.info("message_sent", chat=chat_id)    # trace_id added automatically
```

We record the duration in the histogram, add one to the counter, both with a low-cardinality route label, and write a structured log line, to which the library adds the trace ID automatically. Many frameworks add most of this automatically; you add the business-specific details, like chat size.

### What to measure: the four golden signals { #s13 data-t=635 }

What should you measure? Google’s Site Reliability Engineering book suggests four golden signals for every user-facing service. Latency: how long do requests take? Measure successful and failed requests separately, because a fast error can make latency look good. Traffic: how much demand is there? For our app, messages per second, and open WebSocket connections. Errors: what fraction of requests fail? Saturation: how full is the system? CPU, database connections in use, and queue depth.

<div class="slide"><table><thead><tr><th scope="col">Signal</th><th scope="col">Question</th><th scope="col">Messaging app example</th></tr></thead><tbody><tr><td>Latency</td><td>How long do requests take? (success and failure separately)</td><td>p99 send-message time</td></tr><tr><td>Traffic</td><td>How much demand?</td><td>Messages per second, open WebSockets</td></tr><tr><td>Errors</td><td>How many requests fail?</td><td>% of sends returning 5xx</td></tr><tr><td>Saturation</td><td>How full is the system?</td><td>CPU, DB connections used, queue depth</td></tr></tbody></table></div>

Saturation predicts trouble: a connection pool at 95% is a problem about to happen. If you measure only these four signals well, you are already ahead of many teams.

### Saturation in action: a connection pool { #s14 data-t=689 }

Here is saturation in action. A chat server handles 200 concurrent requests, but its database connection pool has only 20 connections. All 20 are in use, and 45 requests are waiting in line for one. Meanwhile, the database’s CPU is only 35%. If you looked only at CPU, everything would look fine. But users wait, because the bottleneck is the pool.

<figure markdown="span">![A full connection pool. The chat server has 200 requests at the same time. The pool has only 20 connections, all in use, and 45 requests wait. The database behind it is only at 35% CPU. So the slow part is the pool, not the database.](../../assets/fig/18-14.webp){ width=1280 height=183 loading=lazy }</figure>

Saturation metrics, like connections in use and requests waiting, reveal hidden queues like this. The fix might be a bigger pool, faster queries, or fewer queries per request.

### Two more checklists: RED and USE { #s15 data-t=735 }

Two more checklists are popular. RED is for services that handle requests: rate, errors, and duration. It is the golden signals without saturation, easy to apply to every microservice in the same way, so all dashboards look alike.

<div class="slide sides"><div><b>RED — for services (requests)</b><small>Tom Wilkie</small><ul><li>Rate: requests per second</li><li>Errors: failed requests per second</li><li>Duration: latency distribution</li></ul></div><div><b>USE — for resources (machines, pools)</b><small>Brendan Gregg</small><ul><li>Utilization: % of time busy</li><li>Saturation: work waiting in line</li><li>Errors: device / resource errors</li></ul></div></div>

USE is for resources, like CPUs, disks, and connection pools: utilization, the percentage of time it is busy; saturation, how much work is waiting in line; and errors. A simple way to remember: RED tells you how your users experience a service; USE tells you why, by checking the resources underneath.

### Quick check

{{ask 18/2}}
