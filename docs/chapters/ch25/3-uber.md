---
title: "Uber"
description: "Chapter 25, lesson 3 of System Design: From Zero to Advanced."
chapter: 25
lesson: 3
---

# Uber

{{where}}

### Uber: the product and its demands { #s31 data-t=1336 }

Case study three: Uber, a real-time, location-based marketplace, connecting Chapters 11, 20, and 24. The product: match a rider with a nearby driver within seconds. Drivers’ positions change every few seconds, so the data the matching depends on is constantly moving. Prices and estimated arrival times are computed live, and payments must be exactly right.

<div class="slide"><ol><li>Match a rider with a nearby driver in seconds</li><li>Drivers’ positions change every few seconds</li><li>Prices and ETAs computed live; payments must be exactly right</li><li>Hundreds of cities, each its own local market</li></ol></div>

And the business operates in hundreds of cities, each its own local market. Location is the key that organizes everything.

### Uber: documented { #s32 data-t=1365 }

What has Uber documented? In 2018, Uber’s engineering blog introduced H3, an open source system that divides the Earth’s surface into hexagonal cells, at multiple resolutions. Uber described using it to analyze and optimize things like pricing and dispatch by area. Uber has also written about growing to thousands of microservices, and the complexity that followed.

<div class="slide sides"><div><b>H3 (Uber engineering blog, 2018)</b><ul><li>Open-source hexagonal grid that divides the Earth into cells</li><li>Used for pricing, dispatch, and analysis by area</li></ul></div><div><b>Microservices, then domains (Uber blog, 2020)</b><ul><li>Grew to thousands of microservices</li><li>Introduced DOMA: domain-oriented microservice architecture</li></ul></div><div><b>Michelangelo (Uber blog, 2017)</b><ul><li>Internal ML platform: features, training, serving</li><li>Used for predictions such as ETAs</li></ul></div></div>

In 2020 it described a domain-oriented microservice architecture, grouping services into domains with clear gateways, a response to the problems of [Chapter 12](../ch12/index.md). And in 2017, Uber described Michelangelo, its internal machine learning platform, covering features, training, and serving, used for predictions such as estimated arrival times. [Chapter 24](../ch24/index.md)’s lifecycle, as a company-wide platform.

### Uber: deep dive: why hexagons? { #s33 data-t=1429 }

Deep dive: why hexagons? With a square grid, each cell has four neighbors sharing an edge, and four touching only at a corner, which are farther away. Distances to neighbors are uneven, which complicates questions like “How many drivers are near here?” In a hexagonal grid, every neighbor shares an edge, and all six neighbor centers are the same distance away.

<div class="slide sides"><div><b>Square grid</b><ul><li>A cell has 4 edge neighbors and 4 corner neighbors</li><li>Corner neighbors are farther away</li><li>Distances to ‘neighbors’ are uneven</li></ul></div><div><b>Hexagonal grid (H3)</b><ul><li>Every neighbor shares an edge: 6 neighbors</li><li>All neighbor centers are the same distance</li><li>‘Nearby’ = this cell + its ring of neighbors</li></ul></div></div>

So “nearby” can be defined simply: this cell, plus a ring of neighbors, plus another ring if needed. Uber’s H3 blog post explains this reasoning. A data structure choice that makes the most common question, “What is near me?”, simple and fast.

### Uber: hypothesis: matching a ride { #s34 data-t=1473 }

Here’s our hypothesis for matching a ride, built from Chapters 11, 20, and 24. Drivers send positions every few seconds. A location service keeps only the latest position for each driver, and updates an index from cell to available drivers, in memory, partitioned by area.

<figure markdown="span">![Finding a driver. Drivers send their GPS position every few seconds to a location service, which updates an index: which available drivers are in each cell of the map. A rider asks for a ride. The dispatch service looks in the cells near the rider, estimates arrival times, and offers the ride to the best driver. If that driver does not accept in time, the next one gets the offer.](../../assets/fig/25-34.webp){ width=1280 height=715 loading=lazy }</figure>

When a rider requests a ride, dispatch looks up drivers in the rider’s cell and the surrounding rings, ranks candidates with an estimated time of arrival model, not straight-line distance, because rivers and one-way streets matter, and offers the ride to the best driver. If they decline or don’t answer in time, it offers it to the next.

Concurrency control from [Chapter 14](../ch14/index.md) ensures one driver isn’t offered two rides at once.

### Uber: hypothesis: a trip is a state machine { #s35 data-t=1526 }

Our hypothesis: a trip is a state machine, like the payment in [Chapter 13](../ch13/index.md). `REQUESTED`, when the rider taps “Request”, with an idempotency key against double taps. `MATCHED`, when a driver accepts, with concurrency control so two drivers can’t both accept, as with concert seats in [Chapter 14](../ch14/index.md).

<div class="slide"><table><thead><tr><th scope="col">State</th><th scope="col">Entered when</th><th scope="col">Must be safe against</th></tr></thead><tbody><tr><td>REQUESTED</td><td>Rider taps ‘request’ (idempotency key)</td><td>Double taps (Ch 13)</td></tr><tr><td>MATCHED</td><td>A driver accepts</td><td>Two drivers accepting (Ch 14)</td></tr><tr><td>IN_PROGRESS</td><td>Driver starts the trip</td><td>Phone offline → events queued</td></tr><tr><td>COMPLETED</td><td>Driver ends trip; fare computed</td><td>Duplicate completion events</td></tr><tr><td>PAID</td><td>Payment confirmed</td><td>Double charge (Ch 13)</td></tr></tbody></table></div>

`IN_PROGRESS`, when the trip starts, with events queued on the phone if it goes offline. `COMPLETED`, with the fare computed, safe against duplicate events. And `PAID`, using exactly the idempotent payment design from [Chapter 13](../ch13/index.md). The state machine makes every edge case explicit, which is essential when money and safety are involved.

### Uber: dynamic pricing by area (concept documented; numbers hypothetical) { #s36 data-t=1573 }

Uber has publicly explained the concept of dynamic, or surge, pricing: prices rise where demand exceeds supply. Here’s how it might be computed, with hypothetical numbers. Every minute, per H3 cell, count open ride requests and available drivers. In cell A, 40 requests and only ten drivers: demand far exceeds supply.

<div class="slide sums"><p class="soft">Per H3 cell, every minute: open requests vs available drivers</p><p>Cell A: 40 requests, 10 drivers → demand far exceeds supply</p><p>Price multiplier rises in cell A (and its neighbors, smoothly)</p><p class="key">Effect: some riders wait, more drivers move toward cell A</p><p class="soft">A streaming job (Ch 23) over location + request events</p></div>

The price multiplier rises in that cell, smoothed across neighboring cells so prices don’t jump at a street corner. Some riders choose to wait, and more drivers move toward the area, rebalancing the market. Technically, this is a streaming job, from [Chapter 23](../ch23/index.md), over location and request events, using the hexagonal cells as window keys.

### Uber: hypothetical sizing of location updates { #s37 data-t=1625 }

Let’s size the location updates, with hypothetical round numbers. Assume a million active drivers worldwide at peak. One update every four seconds is 250,000 updates per second, at about a hundred bytes each, about 25 megabytes per second. Large, but very manageable when partitioned.

<div class="slide sums"><p class="soft">Assume 1 million active drivers worldwide at peak</p><p>One update every 4 s → 250,000 updates/s</p><p>Each ~100 bytes → ~25 MB/s of location data</p><p class="key">Partition by city/cell: each city handles only its own drivers</p><p class="key">Keep latest position in memory; stream the history to the data platform (Ch 23)</p></div>

Partition by city, or by cell, so each partition handles only its own area’s drivers; a driver in Lagos never needs to be compared with a rider in Lima. Keep only the latest position in memory for matching, and stream the full history to the data platform of [Chapter 23](../ch23/index.md), for analytics and model training.

### Uber: the data platform (documented: Apache Hudi) { #s38 data-t=1673 }

Uber’s data needs were large enough that it built its own tools. Uber created Apache Hudi, open-sourced in 2017, to manage its data lake. The goal: apply updates and deletes to enormous lake tables incrementally, as trips change state, instead of rewriting whole tables every night.

<div class="slide"><ol><li>Uber created Apache Hudi (open-sourced 2017) for its data lake</li><li>Goal: apply updates and deletes to huge lake tables incrementally</li><li>Instead of rewriting whole tables every night</li><li>One of the table formats behind today’s lakehouses (Ch 23)</li></ol></div>

Hudi is one of the open table formats, alongside Iceberg and Delta Lake, behind the lakehouses of [Chapter 23](../ch23/index.md). A pattern we’ve seen twice now: Netflix with Iceberg, and Uber with Hudi. Companies build what they need, and the community benefits.

### Uber: hypothesis: when things go wrong { #s39 data-t=1715 }

How might the system handle failures? A driver’s phone losing signal mid-trip keeps recording GPS locally, and uploads on reconnecting, so the fare uses the complete path, the offline-first idea of [Chapter 20](../ch20/index.md). A slow matching service in one city affects only that city, because everything is partitioned by city: a small blast radius.

<div class="slide"><table><thead><tr><th scope="col">Failure</th><th scope="col">Design response</th></tr></thead><tbody><tr><td>Driver’s phone loses signal mid-trip</td><td>Phone records GPS locally; uploads on reconnect; fare uses full path</td></tr><tr><td>Matching service slow in one city</td><td>Partitioned by city → other cities unaffected (blast radius)</td></tr><tr><td>Payment provider down</td><td>Complete the trip; charge later (pending state + reconciliation, Ch 13)</td></tr><tr><td>Region outage</td><td>Fail over the city’s services to another region</td></tr></tbody></table></div>

If the payment provider is down, the trip still completes; the charge stays pending, and reconciliation finishes it later, exactly our [Chapter 13](../ch13/index.md) design. And a regional outage fails the city’s services over to another region. Riders shouldn’t be stranded because a server is.

### Uber: predicting arrival times (documented: DeepETA blog, 2022) { #s40 data-t=1763 }

Arrival time estimates matter everywhere in Uber’s product: matching, pricing, and what riders see. In a 2022 engineering blog post about DeepETA, Uber described a hybrid approach: a routing engine computes a path and a baseline estimate from maps and traffic, and a learned model corrects that estimate using real trip outcomes.

<div class="slide"><ol><li>Routing engine computes a path and a physics-based ETA</li><li>A learned model corrects it using real trip outcomes</li><li>Must answer in milliseconds, at very high request rates</li><li>Served through the ML platform (Ch 24): features, monitoring, retraining</li></ol></div>

The model must answer in milliseconds, at very high request rates, so latency budgets, from [Chapter 24](../ch24/index.md), shape the model’s design. And it runs on the ML platform, with features, monitoring, and retraining. Rules and learning together, each doing what it does best.

### Uber: hypothesis: every city is its own system { #s41 data-t=1810 }

Our hypothesis: in a local marketplace, every city behaves like its own system. Products, prices, regulations, and payment methods differ by city, so they live in configuration, not code. Local laws and data residency rules, from Chapters 16 and 19, also vary. Launching a new city then becomes mostly configuration.

<div class="slide"><ol><li>Configuration per city: products, prices, regulations, payment methods</li><li>Data residency and local laws (Ch 16, 19)</li><li>Launch a city = mostly configuration, not new code</li><li>Test changes in one city first — a geographic canary (Ch 17)</li></ol></div>

And a risky change can be tested in one city first, a geographic [canary](../../glossary.md#canary){.term}, from [Chapter 17](../ch17/index.md). Partitioning by geography isn’t only for data; it organizes deployment and the business too.

### Uber: events everywhere (documented: Kafka at Uber) { #s42 data-t=1851 }

Uber’s engineering blog has described running very large Apache Kafka deployments. Trip events, location updates, and payment events flow through Kafka, from [Chapter 9](../ch09/index.md). Many consumers react independently: real-time pricing, fraud detection, analytics, and machine learning features, the event-driven architecture of [Chapter 15](../ch15/index.md), feeding the streaming systems of [Chapter 23](../ch23/index.md).

<div class="slide"><ol><li>Uber has described running very large Apache Kafka deployments</li><li>Trip, location, and payment events flow through Kafka</li><li>Consumers: real-time pricing, fraud, analytics, ML features</li><li>Ch 9 queues + Ch 15 events + Ch 23 streaming, together</li></ol></div>

One event stream, many uses: that’s how a company of this size stays decoupled.

### Uber: lessons { #s43 data-t=1887 }

Lessons from Uber. Choose a partition key that matches the domain: for a local marketplace, geography. Keep hot, fast-changing state in memory, and send the history to the data lake. Use learned estimates, like arrival times, where simple formulas are misleading. And when microservices multiply, add structure: domains and gateways.

<div class="slide"><ol><li>Choose a partition key that matches the domain: geography (Ch 11)</li><li>Keep hot, fast-changing state in memory; send history to the lake</li><li>Use learned estimates (ETAs) where simple formulas are wrong (Ch 24)</li><li>Too many microservices needs structure: domains, gateways (Ch 12)</li></ol></div>

Uber’s own writing about that journey is a valuable, honest record of the costs of [Chapter 12](../ch12/index.md)’s choices.

### Quick check

{{ask 25/3}}
