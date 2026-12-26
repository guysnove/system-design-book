---
title: "30. Capstone: a complete messaging platform"
description: "Chapter 30 of System Design: From Zero to Advanced."
chapter: 30
---

# 30. Capstone: a complete messaging platform

{{chapter_header}}

Throughout this book, one example kept returning: a messaging app. In this chapter, we design it completely, from the first question to a running, measured prototype, using every chapter along the way. Think of it as the final project of the book: everything you’ve learned, assembled into one system, with every decision explained.
{ .lead }

### From one server to a platform { #s1 data-t=27 }

In [Chapter 1](../ch01/index.md), our messaging app was one server and one database, and we asked: what happens when a million people use it? Each chapter since then added one tool: networking, APIs, estimation, scaling, databases, caching, load balancing, queues, replication, partitioning, microservices, reliability, concurrency, architecture patterns, the cloud, DevOps, observability, security, real-time delivery, media, search, data platforms, and machine learning.

<figure markdown="span">![Picture: From one server to a platform. It shows: Chapter 1; Chapters 2-29; Chapter 30; one server, one database; one tool at a time; the whole platform](../../assets/fig/30-01.webp){ width=1280 height=149 loading=lazy }</figure>

In this chapter, we put them all together, and, importantly, we measure a real prototype, so our design rests on numbers, not hopes. We’ll call the platform Relay, a fictional product.

### An analogy for the whole design { #s2 data-t=74 }

Here’s an analogy to hold on to for the whole hour. Relay is like a post office that never sleeps. The counters, where people hand in and pick up letters, are the gateways, holding millions of open connections. The sorting room, which decides where each letter goes, is the chat service.

<div class="slide sums"><p>Relay is a post office that never sleeps</p><p class="soft">Counters = gateways · Sorting room = chat service</p><p class="soft">Ledger = messages store · Couriers = async workers</p><p class="soft">Keep this picture in mind for the next hour.</p></div>

The ledger, where every letter is written down before anything else happens, is the messages store. And the couriers, who deliver notifications, process photos, and check for spam later, are the asynchronous workers. Whenever a detail gets confusing, ask yourself: is this the counter, the sorting room, the ledger, or a courier?

## By the end of this chapter you can

- Take a product from requirements to a complete, justified architecture.
- Combine real-time delivery, storage, media, search, security, and machine learning into one coherent design.
- Plan reliability, observability, deployment, and cost, for the whole system, not just one service.
- Measure a running prototype, and turn the measurements into capacity plans.
- Present the design, and its evolution [roadmap](../../glossary.md#roadmap){.term}, clearly.

We’ll follow the method of Chapters 26 and 29, at full depth.

### The capstone’s eleven steps { #s4 data-t=163 }

Here’s the plan, 11 steps. Steps one to three: requirements, estimates, and the API and data model. Steps four and five: the architecture and its [deep dives](../../glossary.md#deep-dive){.term}, drawing on most of the book. Steps six to nine: reliability, security, observability and delivery, and cost. Step ten: a prototype, and real measurements. And step 11: the evolution roadmap, and a final review. The same steps work for any system you’ll ever design.

<div class="slide"><table><thead><tr><th scope="col">Step</th><th scope="col">Question</th><th scope="col">Chapters</th></tr></thead><tbody><tr><td>3</td><td>Requirements, estimates, API and data</td><td>1, 3, 4, 6</td></tr><tr><td>4-5</td><td>Architecture and deep dives</td><td>5–15, 20–24</td></tr><tr><td>6-9</td><td>Reliability, security, observability and delivery, cost</td><td>13, 16–19</td></tr><tr><td>10</td><td>Prototype and measurement</td><td>4,28</td></tr><tr><td>11</td><td>Evolution roadmap and review</td><td>15, 25</td></tr></tbody></table></div>

### Words we’ll use in this chapter { #s5 data-t=197 }

A few words we’ll use in this chapter, in plain terms. DAU means daily active users, the people who open the app on a given day. An SLO, a service level objective, is a reliability target we promise ourselves. Fan-out means copying one message to every recipient.

<div class="slide"><table><thead><tr><th scope="col">Word</th><th scope="col">Plain meaning</th></tr></thead><tbody><tr><td>DAU</td><td>Daily active users: people who open the app on a given day</td></tr><tr><td>SLO</td><td>Service level objective: a reliability target we promise ourselves</td></tr><tr><td>Fan-out</td><td>Copying one message to every recipient</td></tr><tr><td>Outbox</td><td>Saving ‘what to announce’ in the same database write as the data</td></tr><tr><td>Gateway</td><td>Server that holds users’ open connections</td></tr><tr><td>RPO / RTO</td><td>How much data, and how much time, we can lose in a disaster</td></tr></tbody></table></div>

The outbox means saving what we need to announce in the same database write as the data itself, so the two can never disagree. A gateway is a server holding users’ open connections. And RPO and RTO are how much data, and how much time, we can afford to lose in a disaster. If any word later feels unfamiliar, it is in this list.

{{lessons}}
