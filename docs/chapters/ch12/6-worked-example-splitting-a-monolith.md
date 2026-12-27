---
title: "Worked example: splitting a monolith"
description: "Chapter 12, lesson 6 of System Design: From Zero to Advanced."
chapter: 12
lesson: 6
---

# Worked example: splitting a monolith

{{where}}

### Step 1: Map the capabilities and the pain { #s48 data-t=2567 }

This chapter’s worked example: converting the 200-engineer shop monolith, step by step. Step one is not code. It is a map of business capabilities, their owning teams, and the pain each causes today. Notifications are slow and block checkout. The catalog team wants to deploy ten times a day, but is held back by the weekly release train.

<div class="slide wide"><table><thead><tr><th scope="col">Capability</th><th scope="col">Owner team</th><th scope="col">Pain today</th><th scope="col">Extract?</th></tr></thead><tbody><tr><td>Notifications (email, push)</td><td>Engagement</td><td>Slow sends block checkout</td><td>First — easy, async</td></tr><tr><td>Catalog &amp; search</td><td>Catalog</td><td>Deploys 10×/day, blocked by release train</td><td>Second</td></tr><tr><td>Orders + checkout</td><td>Ordering</td><td>Core; changes with payments</td><td>Later, with payments</td></tr><tr><td>Payments</td><td>Payments</td><td>Needs stricter review + compliance</td><td>Later</td></tr><tr><td>Users &amp; accounts</td><td>Identity</td><td>Stable</td><td>Not yet</td></tr></tbody></table></div>

Orders and payments are the core, and change together, so they will come later, together. Users and accounts are stable, so leave them. We choose the first service by two criteria: it relieves real pain, and it is easy to extract safely. Notifications win: they are already a side effect, naturally asynchronous, and low risk.

### Step 2: Extract notifications (events, not calls) { #s49 data-t=2618 }

Step two. Inside the monolith, code that sent emails directly is replaced by publishing “order paid” events through an outbox, as in [Chapter 9](../ch09/index.md). A new notification service, owned by the engagement team, subscribes to those events, and sends emails and push messages, with its own small database of templates and user preferences.

<figure markdown="span">![The first step of the split. The monolith publishes OrderPaid events to Kafka. A new notification service, with its own database, reads them and calls the email and push providers.](../../assets/fig/12-49.webp){ width=1280 height=489 loading=lazy }</figure>

Checkout no longer waits for email at all, and a provider outage no longer affects orders. Because the monolith never calls the new service directly, the two are loosely coupled from day one. This first extraction also forces the organization to build its platform: Kafka, a pipeline template, logging, and tracing.

### Step 3: Extract the catalog, with its data { #s50 data-t=2668 }

Step three: the catalog, which owns data, is harder. First, the product tables are copied into a new catalog database, and kept in sync from the monolith using change data capture, from [Chapter 11](../ch11/index.md). Then the gateway routes product reads to the new catalog service, starting with 1% of traffic, comparing results, and increasing gradually.

<figure markdown="span">![Moving the catalog out of the monolith. 1. Copy the product tables and keep them in sync. 2. Send reads to the catalog service, from 1% to 100%. 3. Move the writes, so the catalog owns the data. 4. Send product changes back as events, so the monolith keeps a read copy. 5. Delete the old code.](../../assets/fig/12-50.webp){ width=1280 height=388 loading=lazy }</figure>

Next, ownership of writes moves: editors now change products through the catalog service, which becomes the source of truth, and publishes “product updated” events. The monolith, which still needs product names for orders, keeps a local read-only copy from those events. Finally, the old product-writing code is deleted from the monolith.

The catalog team now deploys ten times a day, on its own. This step took weeks, not days, which is typical.

### Step 4: Orders and payments, together { #s51 data-t=2727 }

Step four: orders and payments, extracted together because they change together. The orders service runs the checkout saga as an orchestrator, reserving stock from an inventory service. It calls the payments service synchronously, because the shopper waits for the result, with a four second timeout, a circuit breaker, and an idempotency key.

<figure markdown="span">![The checkout after the split. The gateway calls orders, which leads the saga. Orders reserves stock in inventory, and asks payments to charge, with a timeout of 4 seconds and a circuit breaker. Only payments talks to the card provider. At the end, orders publishes OrderConfirmed to Kafka.](../../assets/fig/12-51.webp){ width=1280 height=551 loading=lazy }</figure>

Isolating payments has a valuable side effect: strict payment industry rules now apply only to this one small service, instead of the entire monolith. When the saga completes, orders publishes “order confirmed”, and the notification service, already built, reacts. Every pattern from this chapter appears here: a clear boundary, a database per service, a saga, events, timeouts, and a breaker.

### Step 5: The card provider slows down { #s52 data-t=2782 }

Step five: the same incident that took down the whole shop earlier in this chapter. The card provider slows to 30 seconds. Payments times out after three seconds, and as failures pass the threshold, its circuit breaker opens. Now checkout calls fail in 5 milliseconds, not 30 seconds. Shoppers see a clear message: “Payment is temporarily unavailable. Your cart is saved.”

<figure markdown="span">![The card provider becomes slow. Payments stops waiting after 3 seconds. When 60% of calls fail, its circuit breaker opens, and calls fail in 5 ms. Shoppers read: payment temporarily unavailable, your cart is saved. The rest of the shop works. After 30 seconds a trial call succeeds, and the breaker closes.](../../assets/fig/12-52.webp){ width=1280 height=445 loading=lazy }</figure>

And because of bulkheads and timeouts, browsing, carts, and order history keep working normally. 30 seconds later, a trial call succeeds, and the circuit closes. The incident cost a few minutes of failed checkouts, instead of a full outage of the entire shop. This is the payoff of designing for failure.

### Step 5b: The trace that explained it { #s53 data-t=2833 }

During that incident, how did the on-call engineer know where to look? The first failed checkout’s trace shows it immediately. The gateway request took about three seconds and returned 503. The orders saga failed. Inventory took 38 milliseconds, healthy. Payments’ charge span took three seconds and timed out, and inside it, the call to the provider hit its three second timeout.

<div class="slide wide"><table><thead><tr><th scope="col">Span</th><th scope="col">Service</th><th scope="col">Start</th><th scope="col">Duration</th><th scope="col">Status</th></tr></thead><tbody><tr><td>POST /v1/orders</td><td>gateway</td><td>0 ms</td><td>3,061 ms</td><td>503</td></tr><tr><td>checkout saga</td><td>orders</td><td>4 ms</td><td>3,052 ms</td><td>error</td></tr><tr><td>reserve stock</td><td>inventory</td><td>9 ms</td><td>38 ms</td><td>ok</td></tr><tr><td>charge</td><td>payments</td><td>52 ms</td><td>3,004 ms</td><td>timeout</td></tr><tr><td>provider call</td><td>payments</td><td>55 ms</td><td>3,000 ms</td><td>timeout (3 s)</td></tr></tbody></table></div>

Diagnosis in under a minute: the external provider is slow, and our timeouts and breaker are working as designed. Without tracing, the team would have checked five services’ dashboards and logs, one by one, while customers waited.

### Step 6: One year later { #s54 data-t=2879 }

Step six: a year later, an honest scorecard, with illustrative figures. Deploys went from one a week to over a hundred, across services. Lead time for a change fell from about ten days to one. And the provider incident became a contained error, not an outage.

<div class="slide"><table><thead><tr><th scope="col">Measure</th><th scope="col">Before (monolith)</th><th scope="col">After (8 services + monolith core)</th></tr></thead><tbody><tr><td>Deploys per week</td><td>1 (whole app)</td><td>~120 (per service)</td></tr><tr><td>Lead time for a change</td><td>~10 days</td><td>~1 day</td></tr><tr><td>Checkout during provider slowness</td><td>Whole site down</td><td>Clear error; rest of site works</td></tr><tr><td>Engineers on platform tooling</td><td>0</td><td>8</td></tr><tr><td>Network calls per checkout</td><td>1 (provider)</td><td>≈ 6</td></tr></tbody></table></div>

The costs: eight engineers now work on the platform, deployment, observability, and Kafka, and each checkout makes about six network calls instead of one. And notice what stayed: users and accounts are still in the monolith core, because they were not causing pain. That is a mature outcome. Not microservices everywhere, but services where they paid for themselves.

### Step 6d: Was it worth the cost? { #s55 data-t=2926 }

Finally, the business question: was it worth it? Using illustrative numbers, the company now pays for an eight-person platform team. In exchange, 200 engineers deliver changes in a day instead of ten, and spend far less time blocked by release trains. If that frees even 15% of their time for real feature work, that is roughly 30 engineers’ worth of capacity.

<div class="slide sums"><p class="soft">Platform team: 8 engineers (illustrative)</p><p>Gained: lead time 10 days → 1 day for 200 engineers</p><p>Fewer blocked releases: est. 15% more engineering time on features</p><p class="key">15% of 200 engineers ≈ 30 engineers’ worth of capacity</p><p class="key">30 gained − 8 platform = clearly positive — at this size</p><p class="soft">At 15 engineers, the same platform cost would exceed the gain</p></div>

30 gained, minus eight spent on the platform, is clearly positive, at this size. But for a fifteen-person company, the same platform costs would exceed anything gained. This is the clearest way to think about microservices: as an investment that pays back in proportion to the number of teams it frees.

### Step 6b: Who owns what { #s56 data-t=2977 }

Mature microservice organizations keep a simple ownership catalog like this. For every service: the owning team, its data store, the events it publishes, and who is on call. The checkout team owns both orders and payments, which change together. Notifications use PostgreSQL and Redis.

<div class="slide wide"><table><thead><tr><th scope="col">Service</th><th scope="col">Team</th><th scope="col">Data store</th><th scope="col">Publishes</th><th scope="col">On call</th></tr></thead><tbody><tr><td>Catalog</td><td>Catalog</td><td>PostgreSQL + search index</td><td>ProductUpdated</td><td>Catalog</td></tr><tr><td>Orders</td><td>Checkout</td><td>PostgreSQL</td><td>OrderPlaced, OrderConfirmed</td><td>Checkout</td></tr><tr><td>Payments</td><td>Checkout</td><td>PostgreSQL (PCI zone)</td><td>PaymentSucceeded/Failed</td><td>Checkout</td></tr><tr><td>Inventory</td><td>Fulfilment</td><td>PostgreSQL</td><td>StockReserved</td><td>Fulfilment</td></tr><tr><td>Notifications</td><td>Engagement</td><td>PostgreSQL + Redis</td><td></td><td>Engagement</td></tr><tr><td>Monolith core</td><td>Identity</td><td>PostgreSQL</td><td>UserUpdated</td><td>Identity</td></tr></tbody></table></div>

And the remaining monolith core, users and accounts, is owned by the identity team and publishes “user updated” events. When something breaks at three in the morning, this table answers the first question: whose pager should ring? Unclear ownership is one of the most common reasons microservice systems decay.

### Step 6c: Developing without running everything { #s57 data-t=3023 }

Finally, the developer experience. A checkout engineer runs orders and payments locally, and replaces every other service with fakes that are checked against the same contracts, so they cannot silently drift from reality. A shared staging environment runs the full system for end-to-end tests before release. New code ships hidden behind feature flags, and is enabled gradually, as [Chapter 17](../ch17/index.md) shows.

<div class="slide"><p class="intro">How a checkout engineer works day to day:</p><ol><li>Run orders + payments locally; the rest via contract-tested fakes</li><li>Shared ‘staging’ environment for full end-to-end tests</li><li>Feature flags to ship code dark, then enable gradually (Ch 17)</li><li>One command scaffolds a new service with logging, tracing, CI built in</li></ol></div>

And the platform team provides one command that creates a new service with logging, tracing, [health checks](../../glossary.md#health-check){.term}, and a pipeline already wired in. These conveniences are not luxuries. They are what keep many teams productive in a microservice world.
