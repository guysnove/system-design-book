---
title: "Watching it and changing it"
description: "Chapter 30, lesson 7 of System Design: From Zero to Advanced."
chapter: 30
lesson: 7
---

# Watching it and changing it

{{where}}

### Relay: observability plan { #s44 data-t=2028 }

Step eight: observability, from [Chapter 18](../ch18/index.md). Metrics: RED for every service, USE for every resource, and burn rates for every objective, driving dashboards and pages. Traces across the whole send path: gateway, chat service, store, and delivery. Logs: one wide line per request, never containing message content.

<div class="slide"><table><thead><tr><th scope="col">Signal</th><th scope="col">What we collect</th><th scope="col">Used for</th></tr></thead><tbody><tr><td>Metrics</td><td>RED per service, USE per resource, SLO burn rates</td><td>Dashboards, paging (Ch 18)</td></tr><tr><td>Traces</td><td>Send path: gateway → chat → store → delivery</td><td>Latency deep dives</td></tr><tr><td>Logs</td><td>One wide line per request; no message content</td><td>Investigation</td></tr><tr><td>Business</td><td>Messages/s, delivery lag, spam rate, DAU</td><td>Product health</td></tr><tr><td>Synthetic</td><td>Robot users sending across regions every minute</td><td>Early detection (Ch 17)</td></tr></tbody></table></div>

Business signals: messages per second, delivery lag, spam rate, and daily users, which often reveal problems before technical metrics do. And synthetic robot users, sending messages across regions every minute, detecting breakage even at four in the morning.

### The top-level dashboard { #s45 data-t=2073 }

The top-level dashboard. Send success against its objective, with burn rate alerts. Delivery p99 for online recipients. Concurrent connections, and gateway [saturation](../../glossary.md#saturation){.term}, alerting above 70%, which is when we add gateways. Consumer lag for push and safety: a few seconds normally, alerting above a minute.

<div class="slide"><table><thead><tr><th scope="col">Panel</th><th scope="col">Now</th><th scope="col">Alert</th></tr></thead><tbody><tr><td>Send success (SLO 99.95%)</td><td>99.98%</td><td>Burn &gt; 14.4× (1 h &amp; 5 min)</td></tr><tr><td>Delivery p99 (online)</td><td>180 ms</td><td>&gt; 300 ms burn alert</td></tr><tr><td>Concurrent connections / gateway saturation</td><td>6.1M / 52%</td><td>&gt; 70%</td></tr><tr><td>Consumer lag (push, safety)</td><td>2 s / 4 s</td><td>&gt; 60 s</td></tr><tr><td>Spam reports per 1M messages</td><td>3.1</td><td>×3 vs 7-day baseline</td></tr></tbody></table></div>

And spam reports per million messages, alerting at three times the weekly baseline: a business signal that often reveals an attack before any server metric moves. Five panels tell the on-call engineer whether Relay is healthy.

### An on-call night, step by step { #s46 data-t=2115 }

Here’s what an on-call night might look like. At 02:14, the engineer is paged: the delivery latency budget is burning 16 times too fast. The dashboard shows one gateway pool saturated, right after a deployment. So the first move is the boring, safe one: roll back through the pipeline, as [Chapter 17](../ch17/index.md) taught. Users are told on the status page.

<figure markdown="span">![A night alert. At 02:14 the engineer on call gets a page: messages are delivered too slowly. The dashboard shows that one group of gateways is full since the last release. The engineer rolls the release back, and the status page tells: delays for some users in the EU, solved. At 02:31 everything is normal. The next day the team writes a review without blame.](../../assets/fig/30-46.webp){ width=1280 height=444 loading=lazy }</figure>

By 02:31, the burn rate is normal. The next day, the team writes a blameless postmortem: what happened, why the canary didn’t catch it, and which fixes will prevent it. Mitigate first, understand second, and always learn.

### Relay: how changes ship { #s47 data-t=2159 }

How changes ship, from Chapters 16, 17, and 28. Every service starts from the platform template. Continuous integration runs the tests in minutes, builds the image once, and runs contract tests between services. Continuous delivery releases through canaries, 1%, then 10%, then everyone, rolling back automatically when the error budget starts burning fast. Gateways are deployed by draining.

<div class="slide"><ol><li>Monorepo or service repos from the platform template (Ch 28)</li><li>CI: tests in minutes; image built once; contract tests between services</li><li>CD: canary 1% → 10% → 100% with automatic rollback on SLO burn (Ch 17)</li><li>Gateways: drained deploys; DB: expand/contract migrations</li><li>Infrastructure as code; separate accounts per environment (Ch 16)</li></ol></div>

Database changes follow expand and contract. And all infrastructure is code, with separate cloud accounts per environment. The result: many safe deployments a day, which is itself a reliability feature.

### Analytics without touching production { #s48 data-t=2206 }

Analytics, from [Chapter 23](../ch23/index.md), without touching production. Message and app events land in bronze tables. A nightly DAG builds silver and gold tables: daily users, retention, and messages by country, published to the warehouse for dashboards, with quality checks and privacy rules: counts, never message content. The same events feed Flink for real-time windows: spam detection and live metrics. One event stream, two speeds of insight.

<figure markdown="span">![Message events in Kafka feed two paths. One goes to storage, is cleaned and summed up every night, and reaches the warehouse, with daily users, retention and countries. The other goes to Flink, which watches for spam and gives live numbers.](../../assets/fig/30-48.webp){ width=1280 height=503 loading=lazy }</figure>

### The spam model’s lifecycle { #s49 data-t=2240 }

The spam model’s lifecycle, [Chapter 24](../ch24/index.md) applied. Features include account age, the new-contact rate from streaming, and report history from batch, all defined once in a feature store, avoiding [training-serving skew](../../glossary.md#skew){.term}. Training runs weekly on reviewed labels, and is evaluated per language and region, since Relay serves many languages.

<div class="slide"><p class="intro">Chapter 24, applied:</p><ol><li>Features: account age, new-contact rate (streaming), report history (batch) — one feature store</li><li>Training weekly on reviewed labels; evaluated per language and region</li><li>Deploy: shadow → canary 5% → full; thresholds in a separate policy layer</li><li>Monitor: flagged %, appeals, precision on a random reviewed sample</li></ol></div>

New models go through shadow mode, a 5% canary, then everyone, with thresholds kept in a separate policy layer. And monitoring tracks the share of messages flagged, appeals, and precision on a randomly reviewed sample.

### From commit to production { #s50 data-t=2284 }

From commit to production. Unit and contract tests take six minutes, and must all pass. The image is built, scanned for vulnerabilities, and signed. Then staging runs end-to-end journeys: send a message, receive it, reconnect, catch up. Then a canary at 1%, 10%, and 50% over about 90 minutes, compared automatically against the baseline objectives.

<div class="slide"><table><thead><tr><th scope="col">Stage</th><th scope="col">Time</th><th scope="col">Gate</th></tr></thead><tbody><tr><td>Unit + contract tests</td><td>6 min</td><td>All pass</td></tr><tr><td>Build image, scan, sign</td><td>4 min</td><td>No critical vulnerabilities</td></tr><tr><td>Staging + end-to-end tests</td><td>15 min</td><td>Send/receive journeys pass</td></tr><tr><td>Canary 1% → 10% → 50%</td><td>90 min</td><td>SLO metrics vs baseline</td></tr><tr><td>100%</td><td></td><td>Feature flags for risky features</td></tr></tbody></table></div>

Only then does it reach everyone, with risky features still behind flags. Most changes reach users within two hours, safely.

### Quick check

{{ask 30/7}}
