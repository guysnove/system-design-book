---
title: "Talking while you design"
description: "Chapter 29, lesson 3 of System Design: From Zero to Advanced."
chapter: 29
lesson: 3
---

# Talking while you design

{{where}}

### The language of trade-offs { #s14 data-t=657 }

The most valuable interview skill is the language of trade-offs. Don’t say “Use Cassandra.” Say: “Writes dominate, and access is always by chat ID, so a wide-column store fits well; we give up joins, which we don’t need here.” Don’t say “Add a cache.”

<div class="slide"><table><thead><tr><th scope="col">Instead of…</th><th scope="col">Say…</th></tr></thead><tbody><tr><td>‘Use Cassandra.’</td><td>‘Writes dominate and access is by chat ID, so a wide-column store fits; we give up joins.’</td></tr><tr><td>‘Add a cache.’</td><td>"Reads are 100× writes and repeat; cache-aside with a 60 s TTL; staleness is acceptable here.'</td></tr><tr><td>‘Microservices.’</td><td>‘Start as a modular monolith; split out the realtime gateway because it scales differently.’</td></tr><tr><td>“It’s scalable.”</td><td>‘Gateways are stateful, so we drain them on deploy; everything else is stateless.’</td></tr></tbody></table></div>

Say: “Reads are a hundred times writes and repeat often, so cache-aside with a 60-second expiry; slight staleness is acceptable here.” Don’t say “Microservices.” Say: “Start as a modular monolith, but split out the real-time gateway, because it scales differently.” And don’t say “It’s scalable.” Say: “Gateways are stateful, so we drain them during deploys; everything else is stateless.” Every sentence: a choice, a reason, and the cost.

### Communicating during the interview { #s15 data-t=710 }

How to communicate during the interview. Think aloud: silence hides your reasoning, and reasoning is what’s being evaluated. Check in at each step: “Does this match what you had in mind?” Sometimes the interviewer wants to steer toward a specific deep dive. Treat hints as gifts: “Good point, that changes the read path, so…” It’s a collaboration, not an exam.

<div class="slide"><ol><li>Think aloud — silence hides your reasoning</li><li>Check in at each step: ‘Does this match what you had in mind?’</li><li>Treat hints as gifts: ‘Good point — that changes X, so…’</li><li>If stuck: state what you know, simplify, try a smaller version</li><li>Keep the diagram tidy; label arrows; number the flow</li></ol></div>

If you’re stuck, say what you know, simplify the problem, and try a smaller version first. And keep the diagram tidy: label the arrows, and number the steps of the main flow. A clear diagram is half of a clear explanation.

### Running out of time gracefully { #s16 data-t=755 }

Running out of time is normal; handle it gracefully. Say it explicitly: “In the interest of time, I’ll assume this and move to the deep dive.” Leave a placeholder box: “authentication service: standard, skipping”. Prioritize: the core flow plus one deep, hard dive beats ten shallow boxes.

<div class="slide"><ol><li>Say it: “In the interest of time, I’ll assume X and move to the deep dive”</li><li>Leave a placeholder box: ‘auth service — standard, skipping’</li><li>Prioritize: the core flow and one hard deep dive beat ten shallow boxes</li><li>In the last 3 minutes, always wrap up — even mid-topic</li></ol></div>

And in the last three minutes, always wrap up, even if you’re in the middle of a topic. A clean summary of priorities and trade-offs leaves the strongest final impression.

### When you don’t know something { #s17 data-t=792 }

What if you don’t know something? Never bluff. Claiming that Kafka guarantees global ordering across partitions, which it doesn’t, as [Chapter 9](../ch09/index.md) explained, invites a probing follow-up, and your credibility collapses. Instead, reason from principles: “I’m not sure of that tool’s exact guarantee, but in general, ordering needs a single sequencer per key, so I’d partition by chat ID.”

<div class="slide sides"><div><b>✗ Bluff</b><ul><li>‘Kafka guarantees global ordering across partitions.’ (it doesn’t)</li><li>Interviewer probes → credibility collapses</li></ul></div><div><b>✓ Reason from principles</b><ul><li>‘I’m not sure of its exact guarantee. From first principles: ordering needs one sequencer per key…’</li><li>Shows understanding, invites help</li></ul></div></div>

That shows real understanding, and invites the interviewer to help. Interviewers respect honesty far more than false confidence.

### What good collaboration sounds like { #s18 data-t=834 }

Here’s what good collaboration sounds like. The candidate states a choice with a reason, and checks in: “Reads are about a hundred times writes, so I’ll cache feeds. Does that sound reasonable?” The interviewer probes: “What about users who follow 5,000 accounts?” The candidate thinks aloud, recognizes the problem, and adjusts: “That makes reading expensive for them, so I’d precompute their feeds on write, capped at 800 IDs, at the cost of more write work.”

<figure markdown="span">![A good conversation in an interview. The candidate says: reads are about 100 times more than writes, so I would cache feeds in Redis. The interviewer asks: what about users who follow 5,000 accounts? The candidate thinks aloud, and then says: I would prepare their feeds when posts are written, with at most 800 IDs; the price is more work for each write. The interviewer: good, let’s go deeper.](../../assets/fig/29-18.webp){ width=1280 height=388 loading=lazy }</figure>

The interviewer is satisfied, and steers to the next topic. Notice the rhythm: choice, reason, check, adapt.

### Whiteboard and online-tool tips { #s19 data-t=879 }

Practical whiteboard tips. Keep requirements and numbers on the left side, visible the whole time, so every decision can point back to them. Put the diagram in the center, with consistent shapes: databases as cylinders, queues as pipes, as in this book. Number the main flow, 1, 2, 3, and walk through it aloud.

<div class="slide"><ol><li>Left side: requirements and numbers — keep them visible all interview</li><li>Center: the diagram; consistent shapes (DB = cylinder, queue = pipe)</li><li>Number the main flow (1, 2, 3…) and walk it aloud</li><li>Right side: open questions and trade-offs to revisit</li><li>Online: practice the tool beforehand (Excalidraw, Miro, etc.)</li></ol></div>

Keep open questions and trade-offs on the right, to revisit at the end. For online interviews, practice the drawing tool beforehand; fumbling with shapes wastes precious minutes.

### Always walk two flows: write and read { #s20 data-t=917 }

A simple habit that impresses interviewers: always walk through two flows, the write path and the read path. The write path is how data gets in: validation, idempotency, storage, and events. It usually needs correctness and durability, and can often become asynchronous after the first durable step. The read path is how data gets out: caches, replicas, precomputed views, and CDNs.

<div class="slide sides"><div><b>Write path</b><small>How data gets in</small><ul><li>Validation, idempotency, storage, events</li><li>Usually needs correctness and durability</li><li>Often asynchronous after the first durable step</li></ul></div><div><b>Read path</b><small>How data gets out</small><ul><li>Caches, replicas, precomputed views, CDN</li><li>Usually needs speed and scale</li><li>Often 10-100× more traffic</li></ul></div></div>

It usually needs speed and scale, with ten to a hundred times more traffic. Many designs, like the feed’s, optimize the two paths very differently, the CQRS idea from [Chapter 15](../ch15/index.md).

### Scaling a design step by step (a great narrative) { #s21 data-t=963 }

A powerful way to present any design is to scale it step by step, as this book did. For a thousand users: one server and one database. Around a hundred thousand: a load balancer, a few stateless servers, a read replica, and a cache, once database reads saturate.

<div class="slide"><table><thead><tr><th scope="col">Users</th><th scope="col">Architecture</th><th scope="col">Trigger for the next step</th></tr></thead><tbody><tr><td>1k</td><td>One server + one database</td><td></td></tr><tr><td>100k</td><td>Load balancer + 3 stateless servers; DB replica; cache</td><td>DB reads saturate</td></tr><tr><td>10M</td><td>CDN; queues for async work; read replicas; search index</td><td>Writes saturate one primary</td></tr><tr><td>100M+</td><td>Sharding; multi-region; dedicated real-time tier</td><td>Latency for distant users; zone/region failures</td></tr></tbody></table></div>

Around 10 million: a CDN, queues for asynchronous work, more replicas, and a search index, until writes saturate a single primary. Beyond a hundred million: sharding, multiple regions, and a dedicated real-time tier, driven by latency for distant users and by zone and region failures. Each step names its trigger. It shows you won’t over-build on day one.

### Quick check

{{ask 29/3}}
