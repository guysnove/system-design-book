---
title: "Logs and traces"
description: "Chapter 18, lesson 3 of System Design: From Zero to Advanced."
chapter: 18
lesson: 3
---

# Logs and traces

{{where}}

## Logs

### Unstructured vs structured logs { #s16 data-t=780 }

Logs come in two styles. Unstructured logs are free text, like “ERROR could not send msg for ada in chat 7 after 1203ms”. That is easy for a human to read, one line at a time. But with a billion lines a day, searching and counting free text is slow and unreliable.

<div class="slide sides"><div><b>Unstructured</b><small>Free text</small><ul><li>ERROR could not send msg for ada in chat 7 after 1203ms</li><li>Easy for humans to read, one at a time</li><li>Hard to search, count, or filter reliably</li></ul></div><div><b>Structured (JSON)</b><small>Named fields</small><ul><li>{“level”:“error”, “event”:“send_failed”, “user”:“ada”,</li><li>“chat”:7, “ms”:1203, “trace_id”:“4bf9…”}</li><li>Query: count send_failed where ms &gt; 1000, by chat</li></ul></div></div>

Structured logs use named fields, usually as JSON: the level, the event, the user, the chat, the time in milliseconds, and a trace ID. Now a log system can answer precise questions: count the send failures over one second, grouped by chat. Always log in a structured format.

And always include a trace ID, which connects each log line to its request’s trace, as we’ll see.

### Log levels and what to log { #s17 data-t=835 }

Logs have levels. Error means something failed and needs attention. Warn means something unusual happened, but was handled, like a retried database call. Info records important normal events, like a user logging in, or a release starting. Debug is detailed information for developers, usually switched off in production, because of volume.

<div class="slide"><table><thead><tr><th scope="col">Level</th><th scope="col">Use for</th><th scope="col">Example</th></tr></thead><tbody><tr><td>ERROR</td><td>Something failed and needs attention</td><td>Payment provider rejected request</td></tr><tr><td>WARN</td><td>Unusual, but handled</td><td>Retrying DB call (attempt 2 of 3)</td></tr><tr><td>INFO</td><td>Important normal events</td><td>User logged in; release 1.43 started</td></tr><tr><td>DEBUG</td><td>Detail for developers; usually off in production</td><td>Cache key computed: chat:7:members</td></tr></tbody></table></div>

Two rules about content: log enough context to understand the event, such as the route, IDs, and timing. And never log secrets or sensitive personal data: no passwords, no tokens, no card numbers, and no message contents. Logs are copied widely, and kept for a long time.

### One wide log line per request { #s18 data-t=886 }

A very effective habit is to write one wide log line per request, sometimes called a canonical log line, at the end of each request, containing everything interesting about it: the route, status, duration, version, client app, region, and zone.

```{ .json }
{"ts":"21:06:12.481", "event":"request", "service":"chat", "version":"1.47",
 "route":"POST /messages", "status":201, "duration_ms":1240,
 "user_tier":"free", "client":"android 8.2", "region":"eu", "zone":"b",
 "chat_size":2400, "db_ms":1140, "db_queries":3, "cache_hit":false,
 "flags":["big_groups"], "trace_id":"4bf9…"}
```

Plus business context: the chat size, time spent in the database, number of queries, whether the cache was hit, which [feature flags](../../glossary.md#feature-flag){.term} were active, and the trace ID. With lines like these, the question “Are slow requests related to chat size, or to a flag?” becomes a single query.

This is the heart of modern observability: rich, wide events you can slice any way.

### Asking “what is different about the slow requests?” { #s19 data-t=934 }

With wide log lines, you can ask a powerful question: what is different about the slow requests? Compare the slowest 1% with all requests, field by field. 91% of slow requests come from chats with more than 500 members, but only 4% of all requests do. A huge difference. The `big_groups` flag is also over-represented.

<div class="slide"><table><thead><tr><th scope="col">Field</th><th scope="col">Slow requests (p99+)</th><th scope="col">All requests</th></tr></thead><tbody><tr><td>chat_size &gt; 500</td><td>91%</td><td>4%</td></tr><tr><td>flag big_groups</td><td>88%</td><td>47%</td></tr><tr><td>client android</td><td>52%</td><td>50%</td></tr><tr><td>version 1.47</td><td>49%</td><td>50%</td></tr><tr><td>zone b</td><td>34%</td><td>33%</td></tr></tbody></table></div>

Android, the new version, and zone B appear in the same proportions as everywhere, so they are innocent. Some tools do this comparison automatically. It points straight at the cause, even when you had no idea what to look for, which is the essence of observability.

### Where logs go { #s20 data-t=982 }

Where do logs go? In modern systems, services simply write JSON lines to standard output. A log agent on each machine collects them, and adds labels like the service name, version, and zone. Logs flow through a buffer, often a queue, so a spike of logs during an incident doesn’t overload the system that stores them.

<figure markdown="span">![The way of the logs. Services write JSON lines. A log agent collects them and adds labels. A buffer helps with sudden peaks. From there the logs go to a store for searching, for 14 to 30 days, and to a cheap archive, for a year or more.](../../assets/fig/18-20.webp){ width=1280 height=561 loading=lazy }</figure>

They are kept in a searchable log store, such as Elasticsearch or Grafana Loki, for perhaps 14 to 30 days, and copied to cheap archive storage for longer, for audits. Logs are often the most expensive part of observability, so sample noisy logs, and choose retention deliberately, as we saw in [Chapter 16](../ch16/index.md)’s cost improvements.

### What logs cost { #s21 data-t=1035 }

Let’s calculate what logs cost. 20,000 requests per second, five log lines each, 500 bytes per line. That is 50 megabytes per second, about 4.3 terabytes per day. Kept searchable for 30 days, that is about 130 terabytes. At typical prices for indexed, searchable logs, this can cost more than the servers producing them.

<div class="slide sums"><p class="soft">20,000 requests/s × 5 log lines × 500 bytes</p><p>= 50 MB/s ≈ 4.3 TB per day</p><p>Indexed and searchable for 30 days ≈ 130 TB kept</p><p class="key">At typical indexed prices, that can cost far more than the servers themselves</p><p class="key">Fixes: one wide line per request, sample successes, drop DEBUG, shorter retention</p></div>

The fixes: write one wide line per request instead of five narrow ones, keep all errors but sample successful requests, turn off debug in production, and keep detailed logs for a shorter time.

## Traces

### Distributed tracing: following one request { #s22 data-t=1082 }

Distributed tracing follows one request across services. When a request arrives, the gateway creates a trace ID, here `4bf9`, and records a span: a named, timed piece of work. Each service it calls records its own span, pointing to its parent span. Chat and members are children of the gateway’s span, and the database query is a child of members.

<figure markdown="span">![One trace through several services. The gateway starts trace 4bf9 with span A. It calls chat, span B, and members, span C. Members calls Postgres, span D, whose parent is C. The trace ID travels along in a header.](../../assets/fig/18-22.webp){ width=1280 height=593 loading=lazy }</figure>

How does the trace ID get from one service to the next? It travels in a header with each request, standardized as the W3C trace context header, called `traceparent`. Every service reads it, and passes it on. Collected together, the spans form a tree that shows exactly where the time went.

OpenTelemetry is the open standard and toolkit for producing traces, metrics, and logs, supported by almost every vendor.

### Traces across queues and async work { #s23 data-t=1142 }

Traces must also cross queues, from [Chapter 9](../ch09/index.md). When the chat service enqueues a push notification, it puts the trace context into the message’s headers, just as it would in an HTTP header. Seconds later, the push worker reads the message, and starts its span linked to the original trace.

<figure markdown="span">![A trace through a queue. The chat service puts a message in the push queue, together with the trace information. Seconds later the push worker takes it, and its own span is linked to the first one.](../../assets/fig/18-23.webp){ width=1280 height=169 loading=lazy }</figure>

Now one trace shows the whole journey: the user sent a message, it was saved, and the push notification was delivered four seconds later. Without propagation through queues, asynchronous systems become invisible exactly where delays usually hide.

### Reading a trace (runnable) { #s24 data-t=1185 }

Here is a trace, printed as a waterfall by a small program. Each line is a span: its name, when it started, how long it took, and a bar showing it on the timeline. The whole request, `POST /messages`, took 1,240 milliseconds. Checking the token took 18. Saving the message took 35.

```{ .text }
POST /messages             0 ms  1240 ms |##################################################
auth.check_token           2 ms    18 ms |#
chat.save_message         22 ms    35 ms |#
members.list              60 ms  1150 ms |  ##############################################
  db SELECT members       62 ms  1140 ms |  #############################################
push.enqueue            1212 ms    20 ms |                                                #
```

Then listing the members took 1,150 milliseconds, and almost all of it was one database query, a `SELECT` on the members table, taking 1,140. Pushing the notification took 20. In two seconds of looking, we know exactly where the time went: one slow database query in the members service. No guessing, no restarting random servers.

### Sampling: you can’t keep every trace { #s25 data-t=1238 }

At a hundred thousand requests per second, keeping every trace would be enormously expensive. So we sample. Head sampling decides when the request starts: keep, say, 1%. It is cheap, but the rare slow request you care about will probably be thrown away.

<div class="slide"><table><thead><tr><th scope="col">Strategy</th><th scope="col">How</th><th scope="col">Trade-off</th></tr></thead><tbody><tr><td>Head sampling</td><td>Decide at the start: keep 1% of requests</td><td>Cheap; may miss rare slow requests</td></tr><tr><td>Tail sampling</td><td>Decide at the end: keep all errors and slow ones + 1% of the rest</td><td>Keeps the interesting traces; needs buffering</td></tr><tr><td>Always for some</td><td>Keep 100% for key routes or test users</td><td>Targeted cost</td></tr></tbody></table></div>

Tail sampling decides after the request finishes: keep every trace with an error or high latency, plus 1% of the normal ones. It keeps the interesting traces, but needs to buffer spans until the decision. And you can always keep 100% for a few key routes, or for test users. Many teams combine these.

## Connecting the pillars

### Connecting metrics, traces, and logs { #s26 data-t=1284 }

The real power comes from connecting the pillars. On a latency graph, you see a p99 spike. Modern tools attach example trace IDs, called exemplars, to metric data points. Click a slow point, and you jump straight to a trace of one of those slow requests. In the trace, you see the slow span.

<figure markdown="span">![Three jumps to find a cause. Start at a peak in a metric and click on a slow example. That opens trace 4bf9, where the slow part is a SELECT on members. Then open the logs with the same trace ID. They say: sequential scan on chat_members.](../../assets/fig/18-26.webp){ width=1280 height=160 loading=lazy }</figure>

Click it, and you jump to the logs with the same trace ID, which explain exactly what happened: here, the database performed a sequential scan on the `chat_members` table. Metric to trace to log, in three clicks. This only works if every log line carries the trace ID, and every service propagates it. Design for it from the start.

### Quick check

{{ask 18/3}}
