---
title: "Amazon"
description: "Chapter 25, lesson 5 of System Design: From Zero to Advanced."
chapter: 25
lesson: 5
---

# Amazon

{{where}}

### Amazon retail: the product and its demands { #s58 data-t=2531 }

Case study five: Amazon, whose published papers and articles have influenced many of the ideas in this book, from Dynamo to backoff with jitter. The product: an online store with hundreds of millions of products, each with prices and stock levels that change constantly. With huge, predictable peaks, like Prime Day and Black Friday.

<div class="slide"><ol><li>Hundreds of millions of products, prices, and stock levels</li><li>Huge, predictable peaks: Prime Day, Black Friday</li><li>Every second of downtime or slowness loses sales</li><li>Many independent teams shipping constantly</li></ol></div>

Every second of downtime, or slowness, loses sales, so availability and latency are business metrics. And thousands of engineers, in many independent teams, ship changes constantly. The organization is as much a design problem as the software.

### Amazon: hypothesis: placing an order as a saga { #s59 data-t=2565 }

Our hypothesis for placing an order, using [Chapter 12](../ch12/index.md)’s saga pattern. The order service creates the order with an idempotency key. It asks inventory to reserve the items, then payments to authorize the charge. Then fulfillment arranges shipping. If something fails later, for example the warehouse discovers the item is damaged, compensating actions release the reservation and refund the payment.

<figure markdown="span">![An Amazon order as a saga, as we imagine it. The order service creates the order with an idempotency key. It asks inventory to reserve the items, asks payments for authorization, and asks fulfillment to ship. If an item is missing in the warehouse, the steps are undone: release the stock and refund.](../../assets/fig/25-59.webp){ width=1280 height=496 loading=lazy }</figure>

Each service owns its own data, and the order’s state machine coordinates them. Many companies describe order flows this way, built from the patterns of Chapters 12 to 14.

### Amazon: the “API mandate”: checking a famous story { #s60 data-t=2608 }

Let’s practice checking a famous story. It’s often said that around 2002, Amazon’s leadership ordered all teams to communicate only through service interfaces, with no shared databases. But the main public source is a 2011 blog post by Steve Yegge, a former Amazon engineer, that was meant to be private, not an official Amazon document.

<div class="slide"><ol><li>Story: around 2002, all teams were told to communicate only through service interfaces</li><li>Main public source: a 2011 post by ex-Amazon engineer Steve Yegge — not an official document</li><li>Consistent with Amazon’s own later descriptions of service ownership</li><li>So: label it ‘widely reported’, not ‘documented’</li></ol></div>

The story is consistent with how Amazon has later described service ownership and small teams. So the honest label is “widely reported, and consistent with documented practice”, rather than “documented”. This is this chapter’s habit of checking sources, in action. Many famous engineering stories deserve the same care.

### Amazon: documented { #s61 data-t=2660 }

What has Amazon documented? In 2007, Amazon published the Dynamo paper, describing the key-value store behind its shopping cart, designed so that adding to the cart always works, even during failures. It combined consistent hashing, replication, quorums, and versioning with vector clocks, nearly every idea from Chapters 10 and 11, in one system. Dynamo strongly influenced Cassandra and others.

<div class="slide sides"><div><b>Dynamo paper (SOSP 2007)</b><ul><li>Key-value store behind the shopping cart: ‘always writeable’</li><li>Consistent hashing, replication, quorums, vector clocks</li></ul></div><div><b>Item-to-item CF (IEEE Internet Computing, 2003)</b><ul><li>‘Customers who bought this also bought…’</li><li>The method from our Ch 22 program</li></ul></div><div><b>The Builders’ Library (AWS, since 2019)</b><ul><li>Articles by Amazon engineers: timeouts, retries, jitter, shuffle sharding…</li><li>Practices from Ch 13, written by the people who use them</li></ul></div></div>

In 2003, Amazon engineers published the item-to-item [collaborative filtering](../../glossary.md#collaborative){.term} approach behind “Customers who bought this also bought”, the method we implemented in [Chapter 22](../ch22/index.md). And since 2019, the Amazon Builders’ Library has published articles by Amazon engineers on timeouts, retries, backoff with jitter, and shuffle sharding: many practices from [Chapter 13](../ch13/index.md), explained by the people who use them daily.

### Amazon: deep dive: the always-writeable cart (Dynamo paper) { #s62 data-t=2725 }

Deep dive: the always-writeable cart. The Dynamo paper describes a deliberate choice, from [Chapter 10](../ch10/index.md): availability over strict consistency. Adding an item to the cart is accepted even when replicas can’t agree, because refusing a customer who wants to buy is the worst outcome.

<div class="slide sides"><div><b>The choice</b><small>Availability over strict consistency (Ch 10)</small><ul><li>Accept ‘add to cart’ even if replicas disagree</li><li>Keep both versions when they conflict</li><li>Never refuse a customer who wants to buy</li></ul></div><div><b>The consequence</b><small>Conflicts must be merged</small><ul><li>Two versions of the cart → merge (union of items)</li><li>Rarely, a deleted item reappears</li><li>Acceptable: cheaper than a lost sale</li></ul></div></div>

The consequence: sometimes two versions of a cart exist, and must be merged, for example by combining the items of both. The paper notes that, rarely, a deleted item can reappear. That’s an acceptable cost, far cheaper than a lost sale. The lesson is not “use eventual consistency”; it’s “let the business cost of each failure decide the consistency model”. A payment ledger, from [Chapter 13](../ch13/index.md), would choose the opposite.

### Amazon S3: durability as a design target (documented) { #s63 data-t=2778 }

Amazon S3, the [object storage](../../glossary.md#object-storage){.term} of [Chapter 16](../ch16/index.md), is documented as designed for 11 nines of durability, by storing objects redundantly across multiple devices and [availability zones](../../glossary.md#region-zone){.term}. Durability isn’t just copies: background processes continuously check data, and repair corrupted or lost copies before they become a problem.

<div class="slide"><ol><li>Designed for 99.999999999% (11 nines) durability of objects</li><li>Data stored redundantly across multiple devices and availability zones</li><li>Continuous checks detect and repair corrupted or lost copies</li><li>AWS has also written about formally verifying parts of S3’s code</li></ol></div>

AWS engineers have also written about using formal methods, mathematical verification, on parts of S3’s code. Durability, like availability, is an ongoing activity, not a one-time setting.

### AWS: static stability (documented: Builders’ Library) { #s64 data-t=2823 }

A Builders’ Library article describes a principle called static stability. A dynamically reactive system must take action during a zone failure: launch new instances in healthy zones, update configuration. But that depends on control systems working, during the very crisis when things are breaking.

<div class="slide sides"><div><b>Dynamically reactive</b><small>During a zone failure, the system must ACT</small><ul><li>Launch new instances in healthy zones</li><li>Depends on control planes working during the crisis</li><li>Risky exactly when things are breaking</li></ul></div><div><b>Statically stable</b><small>Already has what it needs</small><ul><li>Capacity pre-provisioned in each zone to absorb a zone loss</li><li>Keeps working with NO changes during the failure</li><li>Costs more steady capacity</li></ul></div></div>

A statically stable system already has what it needs: enough capacity pre-provisioned in each zone to absorb the loss of one, so it keeps working without any changes during the failure. It costs more steady capacity, the N + 1 headroom from Chapters 13 and 20. Prefer designs that don’t need to do anything clever when things go wrong.

### Amazon/AWS: cells and shuffle sharding (documented concepts, simplified) { #s65 data-t=2869 }

Amazon and AWS engineers have described cell-based architecture, in Builders’ Library articles and conference talks. Instead of one giant service, you run several complete, independent copies, called cells, each serving a subset of customers. A thin routing layer sends each customer to their cell.

<figure markdown="span">![Cells. A thin routing layer sends each customer to one of three cells. Each cell is a complete copy of the system with its own customers. A bad release or a harmful request hurts only one cell, not everyone.](../../assets/fig/25-65.webp){ width=1280 height=612 loading=lazy }</figure>

If a bad deployment, or a request that crashes servers, hits one cell, only that cell’s customers are affected, and deployments roll out cell by cell, the canary idea at the architecture level. Shuffle sharding goes further, giving each customer a random combination of resources, so two customers rarely share all of them.

It’s the bulkhead pattern from [Chapter 13](../ch13/index.md), applied to the whole system: limit the blast radius.

### Amazon: hypothesis: getting ready for Prime Day { #s66 data-t=2925 }

How might a company prepare for a peak like Prime Day? Our hypothesis, combining earlier chapters. Forecast the peak from past years and marketing plans. Load-test every critical service well above the forecast. Reserve capacity in advance, rather than trusting autoscaling alone, which reacts in minutes, as [Chapter 16](../ch16/index.md) showed. Freeze risky deployments, add extra on-call staff, and run game days beforehand.

<div class="slide sums"><p class="soft">Forecast peak from past years + marketing plans</p><p>Load-test every critical service well above the forecast</p><p>Pre-scale: capacity is reserved ahead, not left to autoscaling alone (Ch 16)</p><p>Change freeze for risky deploys; extra on-call; game days (Ch 13, 17)</p><p class="key">AWS publishes post-event Prime Day statistics on its blog (DOCUMENTED)</p></div>

AWS publishes blog posts after Prime Day sharing statistics about the scale its services handled, which are useful real numbers for your own estimates; just note their year.

### Amazon: learning from incidents (documented: “Correction of Error”) { #s67 data-t=2971 }

Amazon’s practice for learning from incidents, described in AWS Well-Architected guidance, is called a correction of error. It records what happened, with a timeline and customer impact; why it happened, often using “five whys” to dig past the first cause; the data that supports the analysis; and what was learned.

```{ .text }
Correction of Error (COE) — outline described in AWS Well-Architected guidance
  What happened?            timeline, customer impact
  Why? (5 whys)             root causes, contributing factors
  What data supports it?    metrics, logs
  What did we learn?
  Action items              owner + due date, tracked to completion

# Blameless; reviewed widely; the same shape as Ch 13's postmortem
```

And action items, each with an owner and due date, tracked to completion. It’s blameless, and reviewed widely, so lessons spread across teams. It’s the postmortem from [Chapter 13](../ch13/index.md), institutionalized. Much of what makes these companies reliable is culture, written down.

### Amazon: organization as architecture { #s68 data-t=3015 }

Amazon is also famous for organizing people to match its architecture. Werner Vogels, Amazon’s chief technology officer, popularized the phrase “you build it, you run it”, from [Chapter 17](../ch17/index.md): teams own their services end to end. Amazon describes small, autonomous teams, called “two-pizza teams”, small enough to be fed by two pizzas.

<div class="slide"><ol><li>Teams own services end to end: ‘you build it, you run it’ (Ch 17)</li><li>Small teams (‘two-pizza teams’) with clear interfaces between them</li><li>Communication between teams through APIs, not shared databases (Ch 12)</li><li>Conway’s law used deliberately (Ch 15)</li></ol></div>

Teams interact through APIs, never by reaching into each other’s databases, the database-per-service rule of [Chapter 12](../ch12/index.md). This is Conway’s law from [Chapter 15](../ch15/index.md), used deliberately: design the organization you need for the architecture you want.

### Amazon: hypothesis: inventory under contention { #s69 data-t=3062 }

Inventory is a classic contention problem, our lamp from [Chapter 14](../ch14/index.md) at enormous scale. Our hypothesis: be strict at checkout. Reserve stock atomically when the order is placed, sharded by product and warehouse. For lightning deals, with thousands of buyers per second, use a waiting queue and atomic counters.

<div class="slide sides"><div><b>Strict at checkout</b><ul><li>Reserve stock atomically when the order is placed (Ch 14)</li><li>Sharded by product and warehouse</li><li>Lightning deals: queue + atomic counters</li></ul></div><div><b>Relaxed on product pages</b><ul><li>‘Only 3 left’ read from a cache, seconds old</li><li>Occasional mismatch handled at checkout</li><li>Fast pages for millions of shoppers</li></ul></div></div>

Be relaxed on product pages: “Only 3 left” can come from a cache, a few seconds old. An occasional mismatch is handled gracefully at checkout. Strong consistency only where it’s needed, and fast reads everywhere else: the same split we made for concert seats.

### Amazon: lessons { #s70 data-t=3105 }

Lessons from Amazon. Let the business cost of each failure choose the consistency model. Limit the blast radius of every failure, with cells, shuffle sharding, and staged deployments. Write down hard-won practices, and share them, as the Builders’ Library and the Dynamo paper did. And what not to copy too early: cells add routing, operations, and cost.

<div class="slide"><ol><li>Let the business cost of failure choose consistency (cart vs ledger)</li><li>Limit blast radius: cells, shuffle sharding, staged deploys</li><li>Write down hard-won practices and share them</li><li>Don’t copy blindly: cells add routing and operations cost — earn them at scale</li></ol></div>

Most companies should master the basics, redundancy, timeouts, and canaries, long before they need cells.

### Quick check

{{ask 25/5}}
