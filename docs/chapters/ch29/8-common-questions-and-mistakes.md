---
title: "Common questions and mistakes"
description: "Chapter 29, lesson 8 of System Design: From Zero to Advanced."
chapter: 29
lesson: 8
---

# Common questions and mistakes

{{where}}

## Common questions

### Common questions, and the core idea each tests { #s57 data-t=2563 }

Here are common questions, and the core idea each one tests. A URL shortener tests code generation and read-heavy caching. A rate limiter tests algorithms and atomic shared counters. A chat app tests persistent connections, ordering, and delivery. A news feed tests fan-out on write versus read. A video platform tests the upload pipeline, CDNs, and adaptive streaming.

<div class="slide"><table><thead><tr><th scope="col">Question</th><th scope="col">Core idea being tested</th><th scope="col">Chapter</th></tr></thead><tbody><tr><td>URL shortener</td><td>ID/code generation, read-heavy caching</td><td>26</td></tr><tr><td>Rate limiter</td><td>Algorithms, atomic shared counters</td><td>26</td></tr><tr><td>Chat / WhatsApp</td><td>Persistent connections, ordering, delivery</td><td>20, 25</td></tr><tr><td>News feed / Twitter</td><td>Fan-out on write vs read</td><td>29</td></tr><tr><td>Video platform / YouTube</td><td>Upload pipeline, CDN, adaptive streaming</td><td>21</td></tr><tr><td>Ride sharing / Uber</td><td>Geospatial index, matching, real-time location</td><td>20, 25</td></tr><tr><td>Search autocomplete</td><td>Prefix structures, precomputation</td><td>22</td></tr><tr><td>Payment system</td><td>Idempotency, state machines, reconciliation</td><td>13</td></tr></tbody></table></div>

Ride sharing tests geospatial indexing and real-time matching. Search autocomplete tests prefix structures and precomputation. And a payment system tests idempotency, state machines, and reconciliation. If you can name the core idea within the first minute, you know where to spend your deep dives.

### Big designs are made of small designs { #s58 data-t=2617 }

Big designs are made of small designs. Every design with writes from many servers needs [unique IDs](../../glossary.md#unique-id){.term}. Any public API needs rate limiting. Anything time-based needs a scheduler. Anything that notifies people needs a notification service. And anything involving money needs idempotency and reconciliation.

<div class="slide"><p class="intro">Recognize the sub-problems inside larger questions:</p><ol><li>Every design with writes from many servers → unique IDs (Ch 26)</li><li>Any public API → rate limiting (Ch 26)</li><li>Anything time-based → a scheduler (Ch 26)</li><li>Anything that notifies people → the notification service (Ch 26)</li><li>Anything with money → idempotency + reconciliation (Ch 13)</li></ol></div>

When you recognize a sub-problem, say so in one sentence (“I’d use a Snowflake-style ID generator here”), and move on. That’s how experienced engineers keep big designs manageable.

### Numbers worth remembering (approximate) { #s59 data-t=2659 }

A few approximate numbers are worth remembering, from [Chapter 4](../ch04/index.md). About a hundred thousand seconds per day. A memory read takes about a hundred nanoseconds, an SSD read about a hundred microseconds, and a round trip within a region about half a millisecond to a millisecond. A round trip across continents, a hundred to 200 milliseconds.

<div class="slide"><table><thead><tr><th scope="col">Thing</th><th scope="col">Rough number</th><th scope="col">Use</th></tr></thead><tbody><tr><td>Seconds per day</td><td>~86,400 ≈ 10⁵</td><td>Daily → per second</td></tr><tr><td>Memory read / SSD read / same-region RTT</td><td>~100 ns / ~100 µs / ~0.5-1 ms</td><td>Latency budgets (Ch 4)</td></tr><tr><td>Cross-continent round trip</td><td>~100-200 ms</td><td>Region choice (Ch 16)</td></tr><tr><td>One app server (simple API)</td><td>~1,000s req/s</td><td>Server count</td></tr><tr><td>One Redis node</td><td>~100,000 ops/s</td><td>Cache sizing</td></tr><tr><td>One relational DB primary</td><td>~1,000s-10,000s writes/s</td><td>When to shard</td></tr></tbody></table></div>

A simple API server handles thousands of requests per second; a Redis node, around a hundred thousand operations per second; and a relational primary, thousands to tens of thousands of writes per second, depending heavily on the workload. Say these as approximations, and interviewers will be happy; nobody expects exact benchmarks.

## Preparation

### The most common mistakes { #s60 data-t=2713 }

The most common mistakes. Jumping into boxes before requirements: take five minutes for questions, and write them down. Buzzword architecture, with Kafka and microservices everywhere: start with the simplest design that meets the requirements, and justify every box. Silent thinking: narrate, and check in. Spending 20 minutes on the API: time-box each step, and keep moving toward the hard parts.

<div class="slide"><table><thead><tr><th scope="col">Mistake</th><th scope="col">Instead</th></tr></thead><tbody><tr><td>Jumping into boxes before requirements</td><td>5 minutes of questions; write them down</td></tr><tr><td>Buzzword architecture (Kafka everywhere)</td><td>Simplest design that meets requirements; justify each box</td></tr><tr><td>Silent thinking</td><td>Narrate; check in</td></tr><tr><td>Spending 20 minutes on the API</td><td>Time-box; keep moving to the hard parts</td></tr><tr><td>Ignoring failures and operations</td><td>Raise them yourself in the deep dives</td></tr><tr><td>Defending a choice after a good hint</td><td>‘You’re right — that changes X; let me adjust’</td></tr></tbody></table></div>

Ignoring failures and operations: raise them yourself. And defensively sticking to a choice after the interviewer gives a good hint: say “You’re right, that changes this; let me adjust.” Adapting well is a positive signal, not a failure.

### How to prepare { #s61 data-t=2764 }

How to prepare. Practice aloud, with a timer and a whiteboard or drawing tool; designing silently in your head is a different skill. Work through eight to ten classic questions end to end, then redo them faster. Do mock interviews with peers, and swap roles: being the interviewer teaches you exactly what’s being judged.

<div class="slide"><ol><li>Practice aloud, with a timer and a whiteboard (or a drawing tool)</li><li>Do 8-10 classic questions end to end; then redo them faster</li><li>Mock interviews with peers: swap roles — interviewing teaches you what’s being judged</li><li>Read real engineering blogs (Ch 25), noting trade-offs, not diagrams</li><li>Build small versions (Ch 26-28): nothing beats having done it</li></ol></div>

Read real engineering blogs, as in [Chapter 25](../ch25/index.md), noting the trade-offs, not just the diagrams. And build small versions of these systems, as in Chapters 26 to 28. Candidates who have actually built a rate limiter or a WebSocket server answer follow-up questions with a confidence that can’t be faked.

### Quick check

{{ask 29/8}}
