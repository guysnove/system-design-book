---
title: "Cost and teams"
description: "Chapter 30, lesson 8 of System Design: From Zero to Advanced."
chapter: 30
lesson: 8
---

# Cost and teams

{{where}}

### Relay: monthly cost estimate (illustrative prices) { #s51 data-t=2321 }

Step nine: cost, with illustrative prices. Gateways and chat services, about 40,000 dollars a month, with commitments for the steady baseline. Message stores, Postgres, and Redis, with triple replication, about 45,000. Kafka and [stream processing](../../glossary.md#batch-stream){.term}, about 15,000. Media is the largest item: about 120,000 in the first month. Delivery is 225 terabytes a day at about one cent per gigabyte, roughly 67,000. Storing the first month’s 2,250 terabytes, at about 2.3 cents per gigabyte, is roughly 52,000. So lifecycle rules and modern image formats from [Chapter 21](../ch21/index.md) matter most.

<div class="slide"><table><thead><tr><th scope="col">Item (first month)</th><th scope="col">Estimate</th><th scope="col">Notes</th></tr></thead><tbody><tr><td>Gateways (75) + chat services (45)</td><td>≈ $40,000</td><td>Commitments for the baseline</td></tr><tr><td>Message stores + Postgres + Redis</td><td>≈ $45,000</td><td>3× replication</td></tr><tr><td>Kafka + stream processing</td><td>≈ $15,000</td><td></td></tr><tr><td>Media delivery (CDN)</td><td>≈ $67,000</td><td>225 TB/day at ~$0.01 per GB</td></tr><tr><td>Media storage</td><td>≈ $52,000</td><td>2,250 TB; grows every month!</td></tr><tr><td>Observability + misc</td><td>≈ $15,000</td><td>Log sampling</td></tr><tr><td>Total ≈ $235,000 / 20 M DAU</td><td>≈ $0.012 per DAU</td><td>Above the $0.01 target → cut media first</td></tr></tbody></table></div>

Observability and the rest, about 15,000. In total, around 235,000 dollars in the first month, about 1.2 cents per daily user. That is above our target of one cent, so we revisit the biggest line first.

And there is a catch that a one-month estimate hides. Another 75 terabytes arrive every day and the old files stay, so without a rule for old media, the storage bill grows by about 52,000 dollars **every month**.

### Cost levers, ranked by impact { #s52 data-t=2373 }

Cost levers, ranked by impact. Modern image and video formats, with ladders per media type, could cut CDN cost by around a quarter, at the cost of encoding CPU. Moving media older than 90 days to cold storage could cut media storage by around 40%; old photos load a little slower.

<div class="slide"><table><thead><tr><th scope="col">Lever</th><th scope="col">Saving (est.)</th><th scope="col">Trade-off</th></tr></thead><tbody><tr><td>Modern image/video formats + per-type ladders</td><td>-25% CDN</td><td>Encoding CPU</td></tr><tr><td>Media lifecycle: cold after 90 days</td><td>-40% media storage</td><td>Slower old-media loads</td></tr><tr><td>Connections per gateway 200k → 300k (tuning)</td><td>-30% gateways</td><td>Engineering time; re-test</td></tr><tr><td>Commitments for baseline compute</td><td>-30-40% on that part</td><td>Committed spend</td></tr></tbody></table></div>

Tuning gateways from 200,000 to 300,000 connections each saves about a third of the gateway fleet, after engineering time and re-testing. And commitments for the steady baseline save 30 to 40% on that part. Together, the first and third levers bring the launch cost close to one cent per daily user. But only a rule for old media, such as cold storage and a limit on how long originals are kept, stops the bill from growing. Attack the biggest lines first, exactly as in [Chapter 16](../ch16/index.md).

### Teams that match the architecture { #s53 data-t=2420 }

An architecture also needs people. Teams should match the boundaries of the system, so each team can change its part without waiting for others. Messaging core owns the chat service, the messages store, and the API. Realtime owns the gateways, registry, presence, and receipts. Media owns uploads, processing, and the CDN. Trust and safety owns spam detection, abuse tools, and rate limits.

<div class="slide"><table><thead><tr><th scope="col">Team</th><th scope="col">Owns</th></tr></thead><tbody><tr><td>Messaging core (6)</td><td>Chat service, messages store, ordering, API</td></tr><tr><td>Realtime (5)</td><td>Gateways, registry, presence, receipts</td></tr><tr><td>Media (4)</td><td>Uploads, processing, CDN</td></tr><tr><td>Trust and safety (5)</td><td>Spam, abuse tools, rate limits</td></tr><tr><td>Platform (6)</td><td>CI/CD, observability, Kubernetes, cost</td></tr></tbody></table></div>

And platform owns the delivery pipeline, observability, the clusters, and cost reporting. About 26 engineers for version 1. When teams and services line up, the system stays understandable as it grows.

### Quick check

{{ask 30/8}}
