---
title: "A method for 45 minutes"
description: "Chapter 29, lesson 2 of System Design: From Zero to Advanced."
chapter: 29
lesson: 2
---

# A method for 45 minutes

{{where}}

### A 45-minute framework { #s9 data-t=409 }

Here’s a 45-minute framework, the same method we used in [Chapter 26](../ch26/index.md). Minutes zero to five: clarify the requirements, functional and non-functional, and write them down. Five to ten: estimate, just the few numbers that will drive the design. Ten to 15: the API and the data model: three to five endpoints, and the main entities and their keys.

<div class="slide"><table><thead><tr><th scope="col">Minutes</th><th scope="col">Step</th><th scope="col">Output</th></tr></thead><tbody><tr><td>0-5</td><td>1. Clarify requirements</td><td>Functional + non-functional, written down</td></tr><tr><td>5-10</td><td>2. Estimate</td><td>QPS, storage, bandwidth — a few numbers that matter</td></tr><tr><td>10-15</td><td>3. API + data model</td><td>3-5 endpoints; main entities and keys</td></tr><tr><td>15-25</td><td>4. High-level design</td><td>Boxes and arrows for the core flow</td></tr><tr><td>25-40</td><td>5. Deep dives</td><td>2-3 hard parts: scale, consistency, failures</td></tr><tr><td>40-45</td><td>6. Wrap-up</td><td>Bottlenecks, trade-offs, what you’d do next</td></tr></tbody></table></div>

15 to 25: the high-level design, boxes and arrows for the core flow, simple first. 25 to 40: deep dives into two or three hard parts: scale, consistency, and failures. And 40 to 45: wrap up with bottlenecks, trade-offs, and what you’d do next. For a 60-minute interview, stretch the deep dives. Glance at the clock at each step.

{{simulation}}

### The 60-minute variant { #s10 data-t=466 }

For a 60-minute interview, the same steps stretch. Seven minutes to clarify, with room for a scope discussion. Five for estimates. Six for the API and data model. 12 for the high-level design, walking through both the main write flow and the main read flow. 22 for three deep dives, at least one about failures and operations. And the last eight for wrap-up, and your own questions for the interviewer.

<div class="slide"><table><thead><tr><th scope="col">Minutes</th><th scope="col">Step</th></tr></thead><tbody><tr><td>0-7</td><td>Clarify requirements (more room for scope discussion)</td></tr><tr><td>7-12</td><td>Estimates</td></tr><tr><td>12-18</td><td>API + data model</td></tr><tr><td>18-30</td><td>High-level design, walk through 2 flows (write and read)</td></tr><tr><td>30-52</td><td>3 deep dives; at least one on failures/operations</td></tr><tr><td>52-60</td><td>Wrap-up + your questions</td></tr></tbody></table></div>

### Step 1: clarifying questions that matter { #s11 data-t=500 }

Step one: clarifying questions that actually change the design. Users and scale: “How many daily users? Is it read-heavy or write-heavy?” Core features: which two or three are in scope today? A chat app with voice calls is a different interview. Quality bars: what’s the latency target, can data be slightly stale, and can we ever lose data? These map directly to Chapters 4, 10, and 13.

<div class="slide"><ol><li>Users and scale: ‘How many daily users? Read-heavy or write-heavy?’</li><li>Core features: ‘Which 2-3 features are in scope today?’</li><li>Quality bars: ‘Latency target? Can data be slightly stale? Can we ever lose data?’</li><li>Constraints: ‘Mobile? Global? Any existing systems or compliance needs?’</li><li>Then: write the list, and confirm — ‘Shall I proceed with these?’</li></ol></div>

Constraints: mobile clients? Global users? Existing systems, or compliance requirements? Then write the list where the interviewer can see it, and confirm: “Shall I proceed with these?” If the interviewer says “You decide”, state reasonable assumptions aloud. Making assumptions explicit is itself a strong signal.

### Step 2: estimates: only the numbers that matter { #s12 data-t=556 }

Step two: estimates, as in [Chapter 4](../ch04/index.md). Aim for decisions, not precision. Requests per second, average and peak, tell you how many servers you need, and whether caching is essential. Storage per year tells you whether one database is enough, or sharding is needed. Bandwidth tells you whether a [CDN](../../glossary.md#cdn){.term} is needed.

<div class="slide"><p class="intro">Aim for decisions, not precision:</p><ol><li>Requests per second (average and peak) → how many servers, need caching?</li><li>Storage per year → one database or sharding?</li><li>Bandwidth → CDN needed?</li><li>Round aggressively: 86,400 s/day ≈ 100,000; say ‘about’</li><li>Say what the number MEANS: ‘40 GB/day → ~15 TB/year → we’ll need to shard’</li></ol></div>

Round aggressively: 86,400 seconds per day is about a hundred thousand. And always say what the number means: “40 gigabytes a day is about 15 terabytes a year, so we’ll need to shard the messages.” A number without a conclusion is wasted time.

### An estimate, spoken aloud { #s13 data-t=603 }

Here’s what an estimate sounds like spoken aloud, for a photo-sharing app. Say 50 million daily users, each uploading two photos a day: a hundred million photos a day. A hundred million divided by roughly a hundred thousand seconds is about a thousand uploads per second, maybe 3,000 at peak. Photos around 2 megabytes after resizing: 200 terabytes a day.

<div class="slide sums"><p class="soft">‘Say 50 M daily users, each uploads 2 photos a day → 100 M photos/day’</p><p>‘≈ 100 M ÷ 100k s ≈ 1,000 uploads/s; peak maybe 3,000/s’</p><p>“Photos ~2 MB after resizing → 200 TB/day → that’s a lot: object storage + lifecycle tiers”</p><p class="key">‘Views ~50× uploads → 50,000 photo reads/s → CDN is essential’</p></div>

That’s a lot, so [object storage](../../glossary.md#object-storage){.term} with lifecycle tiers, from [Chapter 21](../ch21/index.md). If views are 50 times uploads, that’s 50,000 photo reads per second, so a CDN is essential. Four sentences, rounded freely, each ending in a design decision. That’s all estimation needs to be.

### Quick check

{{ask 29/2}}
