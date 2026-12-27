---
title: "Worked example: “messages are slow”"
description: "Chapter 18, lesson 6 of System Design: From Zero to Advanced."
chapter: 18
lesson: 6
---

# Worked example: “messages are slow”

{{where}}

### The task: solving “messages are slow”: the situation { #s43 data-t=2116 }

Our demonstration: we solve the slow messages mystery from the opening, step by step, the way a good on-call engineer would. At four minutes past nine, a page arrives: the send latency objective is burning its error budget more than 14 times too fast. Our objective is 99% of sends acknowledged within 300 milliseconds, and p99 is now above a second.

<div class="slide"><table><thead><tr><th scope="col">What we know at 21:04</th><th scope="col">Value</th></tr></thead><tbody><tr><td>Alert</td><td>ChatSendLatencyBurn: latency SLO burning &gt; 14.4×</td></tr><tr><td>SLO</td><td>99% of sends acknowledged within 300 ms</td></tr><tr><td>Recent changes</td><td>18:30 deploy chat-api 1.47 · 20:40 flag ‘big_groups’ 10% → 50%</td></tr><tr><td>Users complaining</td><td>Mostly in large group chats</td></tr></tbody></table></div>

The change log shows two recent changes: a deployment of chat API version 1.47 at 6:30, and at 8:40, a feature flag called big groups increased from 10 to 50% of users. And support says complaints come mostly from people in large group chats. Let’s investigate.

### Step 1: Metrics: narrow it down { #s44 data-t=2172 }

Step one: use metrics to narrow it down. Latency by service shows the time accumulating in members: 1.15 seconds, while push takes only 25 milliseconds. By zone: all three zones are equally slow, so it is not one bad machine or zone. By version: the old and new versions are equally slow, so it is probably not the deployment.

<div class="slide sums"><p class="soft">Send p99 by service: gateway 1.3 s · chat 1.25 s · members 1.15 s · push 25 ms</p><p>By zone: all three zones equally slow → not a bad machine or zone</p><p>By version: 1.46 and 1.47 equally slow → not the deploy</p><p>By chat size: &lt; 50 members 90 ms · &gt; 500 members 1.4 s</p><p class="key">Started 20:41 — one minute after the flag change</p></div>

By chat size: chats with fewer than 50 members are fast, 90 milliseconds, but chats with more than 500 members take 1.4 seconds. And the graph shows it started at 8:41, one minute after the big groups flag went to 50%. We have a strong suspect, without reading a single line of code.

### Step 2: Traces: find where the time goes { #s45 data-t=2226 }

Step two: open a slow trace, using an exemplar from the latency graph. The message was sent to chat seven, with 2,400 members. The chat service asks members for the member list, to fan out the message. Members runs one query, select from chat members where chat ID is seven, ordered by joined at. It takes 1,140 milliseconds.

<figure markdown="span">![The trace of the slow request. A message goes to chat 7 with 2,400 members. Chat asks the members service for the list. Members asks Postgres, and that takes 1,140 ms. So the answer comes back after 1,240 ms, and almost all of it is one database query.](../../assets/fig/18-45.webp){ width=1280 height=444 loading=lazy }</figure>

The whole request took 1.24 seconds, and 92% of it was that single query. The trace tells us where. Now we need to know why.

### Step 3: Logs: find out why { #s46 data-t=2267 }

Step three: the logs for that trace ID. The members service logged a slow query warning: 1,140 milliseconds, returning 2,400 rows. The database’s query plan shows a sequential scan: it read all 38 million rows of the chat members table, because there is no suitable index for this query.

```{ .json }
{"ts":"21:06:12","service":"members","level":"warn","event":"slow_query",
 "trace_id":"4bf9…","ms":1140,"rows":2400,
 "query":"SELECT … FROM chat_members WHERE chat_id=$1 ORDER BY joined_at",
 "plan":"Seq Scan on chat_members (rows scanned: 38,000,000)"}

{"ts":"20:40:03","service":"flags","event":"flag_changed",
 "flag":"big_groups","from":"10%","to":"50%","by":"maya"}
```

And the flag service logged the change: big groups, from 10 to 50%, at 8:40. The story is now clear. The big groups feature lets users create very large groups. Before, there were few, so the slow query was rare. At 50%, large groups became common, and the missing index started hurting the tail. Metrics said what and when; traces said where; logs said why.

### Step 4: Mitigate, then resolve { #s47 data-t=2323 }

Step four: mitigate first. At 12 past nine, eight minutes after the page, the engineer reduces the flag back to 10%. By quarter past nine, p99 is back to 280 milliseconds. Users are no longer hurting. Then resolve.

<div class="slide"><table><thead><tr><th scope="col">Time</th><th scope="col">Action</th><th scope="col">Effect</th></tr></thead><tbody><tr><td>21:12</td><td>Mitigate: flag ‘big_groups’ 50% → 10%</td><td>p99 back to 280 ms by 21:15</td></tr><tr><td>21:40</td><td>Resolve: CREATE INDEX CONCURRENTLY ON chat_members (chat_id, joined_at)</td><td>Query 1,140 ms → 4 ms</td></tr><tr><td>Next day</td><td>Flag back to 50%, then 100%, watching p99</td><td>No regression</td></tr><tr><td>Postmortem</td><td>Add ‘slow_query’ metric + load test with 5,000-member groups</td><td>Prevents repeats</td></tr></tbody></table></div>

The team adds an index on chat ID and joined at, created concurrently, so the table stays usable while it builds, a technique from [Chapter 6](../ch06/index.md). The query drops from 1,140 milliseconds to four. The next day, the flag goes back to 50%, then 100, while watching p99.

And the postmortem adds a slow query metric, plus a load test with 5,000 member groups. Time to mitigate: eight minutes, because the system was observable.

### Step 5: Proving the fix and preventing the next one { #s48 data-t=2381 }

Step five: prove the fix. A load test sends messages to 5,000 member groups at three times the peak traffic. p99 send latency stays at 140 milliseconds. Fixed. Then prevent the next one. A new dashboard panel shows send latency by chat size bucket, so a problem with large groups is visible immediately.

<div class="slide"><ol><li>Load test: 5,000-member groups at 3× peak → p99 send 140 ms ✓</li><li>New SLI panel: send p99 by chat_size bucket (small / medium / large)</li><li>New alert: slow_query rate &gt; 1/s for 10 min → ticket</li><li>Postmortem action: big features need a load test before a flag goes past 10%</li></ol></div>

A new alert opens a ticket if slow queries exceed one per second for ten minutes. And a process change from the postmortem: big features need a load test before their flag passes 10%. Observability is not only for fighting fires; it feeds back into how we build.

### Step 6: The incident timeline { #s49 data-t=2431 }

Step six: the postmortem timeline, showing which signal helped at each moment. At 8:40, the flag change, recorded as a change event. At 8:41, p99 starts rising, visible in the histogram metric. The error budget starts burning, and once the fast burn rule is confirmed, the page arrives at four minutes past nine.

<div class="slide"><table><thead><tr><th scope="col">Time</th><th scope="col">Event</th><th scope="col">Signal used</th></tr></thead><tbody><tr><td>20:40</td><td>Flag big_groups 10% → 50%</td><td>Change event</td></tr><tr><td>20:41</td><td>p99 send latency starts rising</td><td>Metric (histogram)</td></tr><tr><td>21:04</td><td>Latency SLO burning &gt; 14.4× (1 h and 5 min) → page</td><td>SLO burn-rate alert</td></tr><tr><td>21:06</td><td>Slow trace → members SELECT, seq scan</td><td>Trace + logs</td></tr><tr><td>21:12</td><td>Flag back to 10% → recovered 21:15</td><td>Mitigation</td></tr></tbody></table></div>

At six past nine, a slow trace and its logs point to the sequential scan. At 12 past nine, the flag is reduced, and by quarter past, the system has recovered. 34 minutes of degraded experience, of which only 11 were after the page. The postmortem asks: could we detect it sooner? Perhaps an alert on latency per chat size bucket.
